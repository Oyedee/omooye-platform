import { Body, Controller, HttpCode, HttpStatus, Injectable, Module, Post } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { IsEnum, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { Public } from '../auth/decorators.js';
import { validationFailed } from '../common/http/errors.js';
import type { Env } from '../config/env.js';
import { AnalyticsEventType, ListingStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { sessionHash, stripQuery } from './analytics.js';

export const PLACEMENTS = ['HOMEPAGE', 'LISTING_CARD', 'VEHICLE_DETAIL', 'CONTACT'] as const;

export class AnalyticsEventDto {
  @IsEnum(AnalyticsEventType)
  type!: AnalyticsEventType;

  @IsOptional()
  @IsUUID()
  vehicleId?: string;

  @IsOptional()
  @IsIn(PLACEMENTS)
  placement?: (typeof PLACEMENTS)[number];

  /** A random ID the website keeps in the visitor's browser. Only its daily hash is stored. */
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{16,64}$/)
  visitorId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  path?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  referrer?: string;
}

@Injectable()
export class AnalyticsService {
  private readonly secret: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.secret = config.get('ANALYTICS_HASH_SALT_SECRET', { infer: true });
  }

  /** ENQ-009: a WhatsApp click is an event, never an enquiry (BR-013). */
  async record(dto: AnalyticsEventDto) {
    if (dto.type === AnalyticsEventType.VEHICLE_VIEW && !dto.vehicleId) {
      throw validationFailed([{ field: 'vehicleId', message: 'A vehicle view needs vehicleId' }]);
    }
    if (dto.vehicleId) {
      const published = await this.prisma.vehicle.count({
        where: { id: dto.vehicleId, listingStatus: ListingStatus.PUBLISHED },
      });
      if (!published)
        throw validationFailed([{ field: 'vehicleId', message: 'Vehicle not found' }]);
    }
    await this.prisma.analyticsEvent.create({
      data: {
        type: dto.type,
        vehicleId: dto.vehicleId ?? null,
        placement: dto.placement ?? null,
        sessionHash: sessionHash(dto.visitorId, this.secret),
        path: stripQuery(dto.path),
        referrer: stripQuery(dto.referrer),
      },
    });
  }
}

/** API spec §8 (AM-11). */
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  /** Rate-limited per IP (API spec §16); the IP itself is never stored. */
  @Public()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Post('events')
  @HttpCode(HttpStatus.NO_CONTENT)
  async record(@Body() body: AnalyticsEventDto) {
    await this.analytics.record(body);
  }
}

@Module({ controllers: [AnalyticsController], providers: [AnalyticsService] })
export class AnalyticsModule {}
