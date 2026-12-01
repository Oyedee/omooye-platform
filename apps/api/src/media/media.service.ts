import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import type { Actor } from '../common/actor.js';
import { conflict, notFound, ruleBroken, validationFailed } from '../common/http/errors.js';
import { ListingStatus, type Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { VehiclesRepository } from '../vehicles/vehicles.repository.js';
import { VehiclesService } from '../vehicles/vehicles.service.js';
import { CloudinaryService } from './cloudinary.service.js';

export const ALLOWED_FORMATS = ['jpg', 'jpeg', 'png', 'webp'] as const;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGES_PER_VEHICLE = 30;

/** Each vehicle's uploads live in their own folder, so an id from another vehicle is refused. */
export const vehicleFolder = (vehicleId: string) => `omooye/vehicles/${vehicleId}`;

/** Vehicle images (MED-002 to MED-008). Changes are refused on archived vehicles. */
@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
    private readonly vehicles: VehiclesRepository,
    private readonly vehicleService: VehiclesService,
    private readonly audit: AuditService,
  ) {}

  /** MED-002: a signed, short-lived upload for one vehicle's folder, jpg/png/webp only. */
  async uploadSignature(vehicleId: string) {
    const vehicle = await this.editableVehicle(vehicleId);
    const folder = vehicleFolder(vehicleId);
    const allowedFormats = ALLOWED_FORMATS.join(',');
    const timestamp = Math.floor(Date.now() / 1000);
    const signed = this.cloudinary.signUpload({
      allowed_formats: allowedFormats,
      folder,
      timestamp,
    });
    return {
      ...signed,
      folder,
      allowedFormats,
      maxBytes: MAX_IMAGE_BYTES,
      // MED-008: the form suggests "{year} {make} {model} – {shot}".
      altTextSuggestion: `${vehicle.year} ${vehicle.make.name} ${vehicle.model.name} – `,
    };
  }

  /**
   * MED-003, MED-004: never trusts the browser's URL. The upload must be in this vehicle's
   * folder, and its URL, format and size come from Cloudinary. A bad file is deleted.
   * The first image becomes the primary one.
   */
  async attach(vehicleId: string, publicId: string, altText: string | undefined, actor: Actor) {
    const vehicle = await this.editableVehicle(vehicleId);
    if (!publicId.startsWith(`${vehicleFolder(vehicleId)}/`)) {
      throw validationFailed([
        { field: 'publicId', message: 'This upload is not for this vehicle' },
      ]);
    }
    if (vehicle.images.some((image) => image.publicId === publicId)) {
      throw conflict('This image is already attached');
    }
    if (vehicle.images.length >= MAX_IMAGES_PER_VEHICLE) {
      throw ruleBroken(`A vehicle can have at most ${MAX_IMAGES_PER_VEHICLE} images`);
    }

    const asset = await this.cloudinary.getAsset(publicId);
    if (!asset) {
      throw validationFailed([{ field: 'publicId', message: 'Upload not found on Cloudinary' }]);
    }
    const formatOk = (ALLOWED_FORMATS as readonly string[]).includes(asset.format);
    if (!formatOk || asset.bytes > MAX_IMAGE_BYTES) {
      await this.cloudinary.destroy(publicId);
      throw validationFailed([
        {
          field: 'publicId',
          message: formatOk ? 'Images must be 10 MB or smaller' : 'Images must be JPG, PNG or WebP',
        },
      ]);
    }

    return this.write(vehicleId, actor, 'vehicle.image_added', { publicId }, async (tx) => {
      const last = await tx.vehicleImage.findFirst({
        where: { vehicleId },
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      });
      const hasPrimary = await tx.vehicleImage.count({ where: { vehicleId, isPrimary: true } });
      await tx.vehicleImage.create({
        data: {
          vehicleId,
          publicId: asset.publicId,
          imageUrl: asset.secureUrl,
          altText: altText || `${vehicle.year} ${vehicle.make.name} ${vehicle.model.name}`,
          sortOrder: (last?.sortOrder ?? -1) + 1,
          isPrimary: hasPrimary === 0,
        },
      });
    });
  }

  /** MED-006: the request lists every image of the vehicle once, in the new order. */
  async reorder(vehicleId: string, imageIds: string[], actor: Actor) {
    const vehicle = await this.editableVehicle(vehicleId);
    const current = new Set(vehicle.images.map((image) => image.id));
    if (imageIds.length !== current.size || !imageIds.every((id) => current.has(id))) {
      throw validationFailed([
        { field: 'imageIds', message: "List each of this vehicle's images exactly once" },
      ]);
    }
    return this.write(vehicleId, actor, 'vehicle.images_reordered', {}, async (tx) => {
      for (const [sortOrder, id] of imageIds.entries()) {
        await tx.vehicleImage.update({ where: { id }, data: { sortOrder } });
      }
    });
  }

  /** MED-005 */
  async setPrimary(vehicleId: string, imageId: string, actor: Actor) {
    const vehicle = await this.editableVehicle(vehicleId);
    if (!vehicle.images.some((image) => image.id === imageId)) throw notFound('Image not found');
    return this.write(vehicleId, actor, 'vehicle.primary_image_set', { imageId }, async (tx) => {
      // Clear first: a partial unique index allows one primary image per vehicle.
      await tx.vehicleImage.updateMany({
        where: { vehicleId, isPrimary: true },
        data: { isPrimary: false },
      });
      await tx.vehicleImage.update({ where: { id: imageId }, data: { isPrimary: true } });
    });
  }

  /**
   * MED-007: removing the primary image promotes the next one. A published vehicle keeps at
   * least one image (BR-005). The Cloudinary file is deleted once the database commits.
   */
  async remove(vehicleId: string, imageId: string, actor: Actor) {
    const vehicle = await this.editableVehicle(vehicleId);
    const image = vehicle.images.find((candidate) => candidate.id === imageId);
    if (!image) throw notFound('Image not found');
    if (vehicle.listingStatus === ListingStatus.PUBLISHED && vehicle.images.length === 1) {
      throw ruleBroken(
        'A published vehicle needs an image. Unpublish it before removing this one.',
      );
    }

    const updated = await this.write(
      vehicleId,
      actor,
      'vehicle.image_removed',
      { publicId: image.publicId },
      async (tx) => {
        await tx.vehicleImage.delete({ where: { id: imageId } });
        if (image.isPrimary) {
          const next = await tx.vehicleImage.findFirst({
            where: { vehicleId },
            orderBy: { sortOrder: 'asc' },
          });
          if (next) {
            await tx.vehicleImage.update({ where: { id: next.id }, data: { isPrimary: true } });
          }
        }
      },
    );
    await this.cloudinary.destroy(image.publicId);
    return updated;
  }

  private async editableVehicle(id: string) {
    const vehicle = await this.vehicleService.getOrThrow(id);
    if (vehicle.listingStatus === ListingStatus.ARCHIVED) {
      throw conflict('Restore this vehicle before changing its images');
    }
    return vehicle;
  }

  private write(
    vehicleId: string,
    actor: Actor,
    action: string,
    metadata: Record<string, string>,
    change: (tx: Prisma.TransactionClient) => Promise<void>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await change(tx);
      await tx.vehicle.update({ where: { id: vehicleId }, data: { updatedById: actor.user.id } });
      await this.audit.record(tx, {
        userId: actor.user.id,
        action,
        entityType: 'Vehicle',
        entityId: vehicleId,
        metadata,
        ipAddress: actor.ipAddress,
      });
      const vehicle = await this.vehicles.findById(vehicleId, tx);
      return vehicle!;
    });
  }
}
