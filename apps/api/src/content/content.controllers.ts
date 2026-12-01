import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Module,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { AuthenticatedRequest, SessionUser } from '../auth/auth.types.js';
import { CurrentUser, Public, Roles } from '../auth/decorators.js';
import { ok } from '../common/http/api-response.js';
import { uuid } from '../common/http/params.js';
import { AdminRole } from '../generated/prisma/client.js';
import {
  CreateFaqDto,
  CreateTestimonialDto,
  ReorderDto,
  UpdateFaqDto,
  UpdateTestimonialDto,
} from './content.dto.js';
import { ContentService } from './content.service.js';

/** API spec §12: published content for the website. */
@Public()
@SkipThrottle()
@Controller()
export class PublicContentController {
  constructor(private readonly content: ContentService) {}

  @Get('faqs')
  async faqs() {
    return ok(await this.content.publishedFaqs(), 'FAQs retrieved');
  }

  @Get('testimonials')
  async testimonials() {
    return ok(await this.content.publishedTestimonials(), 'Testimonials retrieved');
  }
}

/** API spec §12. Super Admin only. */
@Controller('admin')
@Roles(AdminRole.SUPER_ADMIN)
export class AdminContentController {
  constructor(private readonly content: ContentService) {}

  @Get('faqs')
  async faqs() {
    return ok(await this.content.allFaqs(), 'FAQs retrieved');
  }

  @Post('faqs')
  async createFaq(
    @Body() body: CreateFaqDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return ok(await this.content.createFaq(body, { user, ipAddress: req.ip }), 'FAQ created');
  }

  /** Declared before `faqs/:id` so "reorder" isn't read as an id. */
  @Patch('faqs/reorder')
  async reorder(
    @Body() body: ReorderDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return ok(
      await this.content.reorderFaqs(body.ids, { user, ipAddress: req.ip }),
      'FAQs reordered',
    );
  }

  @Patch('faqs/:id')
  async updateFaq(
    @Param('id', uuid) id: string,
    @Body() body: UpdateFaqDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return ok(await this.content.updateFaq(id, body, { user, ipAddress: req.ip }), 'FAQ saved');
  }

  @Delete('faqs/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteFaq(
    @Param('id', uuid) id: string,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.content.deleteFaq(id, { user, ipAddress: req.ip });
  }

  @Get('testimonials')
  async testimonials() {
    return ok(await this.content.allTestimonials(), 'Testimonials retrieved');
  }

  @Post('testimonials')
  async createTestimonial(
    @Body() body: CreateTestimonialDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return ok(
      await this.content.createTestimonial(body, { user, ipAddress: req.ip }),
      'Testimonial created',
    );
  }

  @Patch('testimonials/:id')
  async updateTestimonial(
    @Param('id', uuid) id: string,
    @Body() body: UpdateTestimonialDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return ok(
      await this.content.updateTestimonial(id, body, { user, ipAddress: req.ip }),
      'Testimonial saved',
    );
  }

  @Delete('testimonials/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteTestimonial(
    @Param('id', uuid) id: string,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.content.deleteTestimonial(id, { user, ipAddress: req.ip });
  }
}

@Module({
  controllers: [PublicContentController, AdminContentController],
  providers: [ContentService],
})
export class ContentModule {}
