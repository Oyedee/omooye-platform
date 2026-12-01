import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { AuthenticatedRequest, SessionUser } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { INVENTORY_ROLES } from '../auth/roles.js';
import { ok } from '../common/http/api-response.js';
import { uuid } from '../common/http/params.js';
import { toAdminVehicle } from '../vehicles/vehicle.mapper.js';
import { AttachImageDto, ReorderImagesDto, UploadSignatureDto } from './dto/media.dto.js';
import { MediaService } from './media.service.js';

/** Vehicle media, API spec §6. Image changes return the whole vehicle with its images. */
@Controller('admin')
@Roles(...INVENTORY_ROLES)
export class MediaController {
  constructor(private readonly media: MediaService) {}

  /** Rate-limited (API spec §16): 30 a minute is plenty for a photo session. */
  @Post('media/signature')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async signature(@Body() body: UploadSignatureDto) {
    return ok(await this.media.uploadSignature(body.vehicleId), 'Upload signature created');
  }

  @Post('vehicles/:id/images')
  async attach(
    @Param('id', uuid) id: string,
    @Body() body: AttachImageDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const vehicle = await this.media.attach(id, body.publicId, body.altText, {
      user,
      ipAddress: req.ip,
    });
    return ok(toAdminVehicle(vehicle), 'Image added');
  }

  @Patch('vehicles/:id/images/reorder')
  async reorder(
    @Param('id', uuid) id: string,
    @Body() body: ReorderImagesDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const vehicle = await this.media.reorder(id, body.imageIds, { user, ipAddress: req.ip });
    return ok(toAdminVehicle(vehicle), 'Images reordered');
  }

  @Patch('vehicles/:id/images/:imageId/primary')
  async setPrimary(
    @Param('id', uuid) id: string,
    @Param('imageId', uuid) imageId: string,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const vehicle = await this.media.setPrimary(id, imageId, { user, ipAddress: req.ip });
    return ok(toAdminVehicle(vehicle), 'Primary image set');
  }

  @Delete('vehicles/:id/images/:imageId')
  async remove(
    @Param('id', uuid) id: string,
    @Param('imageId', uuid) imageId: string,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const vehicle = await this.media.remove(id, imageId, { user, ipAddress: req.ip });
    return ok(toAdminVehicle(vehicle), 'Image removed');
  }
}
