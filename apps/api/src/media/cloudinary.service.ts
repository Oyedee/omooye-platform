import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { signParams } from './cloudinary.js';

export interface CloudinaryAsset {
  publicId: string;
  secureUrl: string;
  format: string;
  bytes: number;
  width: number;
  height: number;
}

export interface SignedUpload {
  uploadUrl: string;
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
}

interface Credentials {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

/**
 * MED-001: talks to Cloudinary over its REST API. Browsers upload straight to Cloudinary
 * with a signature from here; the API never handles the file itself (API spec §6).
 */
@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);
  private readonly credentials: Credentials | null;

  constructor(config: ConfigService<Env, true>) {
    const cloudName = config.get('CLOUDINARY_CLOUD_NAME', { infer: true });
    const apiKey = config.get('CLOUDINARY_API_KEY', { infer: true });
    const apiSecret = config.get('CLOUDINARY_API_SECRET', { infer: true });
    this.credentials = cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
  }

  /** Signs upload parameters for the browser. */
  signUpload(params: Record<string, string | number>): SignedUpload {
    const { cloudName, apiKey, apiSecret } = this.require();
    const timestamp = Number(params.timestamp);
    return {
      uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      cloudName,
      apiKey,
      timestamp,
      signature: signParams(params, apiSecret),
    };
  }

  /** MED-003: what Cloudinary itself says about an upload, or null if it doesn't exist. */
  async getAsset(publicId: string): Promise<CloudinaryAsset | null> {
    const { cloudName, apiKey, apiSecret } = this.require();
    const path = publicId.split('/').map(encodeURIComponent).join('/');
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/resources/image/upload/${path}`,
      {
        headers: {
          Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}`,
        },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (response.status === 404) return null;
    if (!response.ok) {
      throw new ServiceUnavailableException({
        success: false,
        message: 'Could not check the upload with Cloudinary. Try again.',
      });
    }
    const body = (await response.json()) as {
      public_id: string;
      secure_url: string;
      format: string;
      bytes: number;
      width: number;
      height: number;
    };
    return {
      publicId: body.public_id,
      secureUrl: body.secure_url,
      format: body.format,
      bytes: body.bytes,
      width: body.width,
      height: body.height,
    };
  }

  /** MED-007: delete from Cloudinary. Best effort: a failure is logged, not thrown. */
  async destroy(publicId: string): Promise<void> {
    if (!this.credentials) return;
    const { cloudName, apiKey, apiSecret } = this.credentials;
    const timestamp = Math.floor(Date.now() / 1000);
    const form = new URLSearchParams({
      public_id: publicId,
      timestamp: String(timestamp),
      api_key: apiKey,
      signature: signParams({ public_id: publicId, timestamp }, apiSecret),
    });
    try {
      const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) this.logger.warn(`Cloudinary kept ${publicId}: HTTP ${response.status}`);
    } catch (error) {
      this.logger.warn(`Could not delete ${publicId} from Cloudinary: ${(error as Error).message}`);
    }
  }

  private require(): Credentials {
    if (!this.credentials) {
      throw new ServiceUnavailableException({
        success: false,
        message: 'Image uploads are not set up. Add the Cloudinary settings to the API.',
      });
    }
    return this.credentials;
  }
}
