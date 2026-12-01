import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import type { AuthenticatedRequest, SessionUser } from '../auth/auth.types.js';
import { CurrentUser, Public, Roles } from '../auth/decorators.js';
import { ok, paginated } from '../common/http/api-response.js';
import { uuid } from '../common/http/params.js';
import { AdminRole } from '../generated/prisma/client.js';
import {
  AddNoteDto,
  AssignEnquiryDto,
  ChangeEnquiryStatusDto,
  ListEnquiriesQuery,
  SetFollowUpDto,
  StaffEnquiryDto,
  WebsiteEnquiryDto,
} from './dto/enquiry.dto.js';
import { EnquiriesService } from './enquiries.service.js';
import { toEnquiryDetail, toEnquirySummary } from './enquiry.mapper.js';

const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,64}$/;

/** POST /enquiries: the website form (FR-006). */
@Controller('enquiries')
export class PublicEnquiriesController {
  constructor(private readonly enquiries: EnquiriesService) {}

  /**
   * 201 with `{ reference, createdAt }` only; 200 with the first enquiry's when the
   * Idempotency-Key repeats within 24 hours. Five a minute per visitor (API spec §16).
   */
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post()
  async submit(
    @Body() body: WebsiteEnquiryDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (idempotencyKey !== undefined && !IDEMPOTENCY_KEY.test(idempotencyKey)) {
      throw new BadRequestException({
        success: false,
        message: 'Idempotency-Key must be 8–64 letters, digits, hyphens or underscores',
      });
    }
    // Honeypot filled in: answer like a success so the bot moves on, but store nothing.
    if (body.website) {
      res.status(HttpStatus.CREATED);
      return ok({ reference: null, createdAt: new Date() }, 'Enquiry received');
    }
    const { enquiry, replayed } = await this.enquiries.submitFromWebsite(body, idempotencyKey);
    res.status(replayed ? HttpStatus.OK : HttpStatus.CREATED);
    return ok(
      { reference: enquiry.reference, createdAt: enquiry.createdAt },
      replayed ? 'Enquiry already received' : 'Enquiry received',
    );
  }
}

/** Admin enquiries, API spec §7. Sales Representatives see only their own. */
@Controller('admin/enquiries')
export class AdminEnquiriesController {
  constructor(private readonly enquiries: EnquiriesService) {}

  /** ENQ-014 (AM-10): log a phone, showroom or WhatsApp conversation. */
  @Post()
  async log(
    @Body() body: StaffEnquiryDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const { enquiry, history } = await this.enquiries.logFromStaff(body, {
      user,
      ipAddress: req.ip,
    });
    return ok(toEnquiryDetail(enquiry, history), 'Enquiry logged');
  }

  @Get()
  async list(@Query() query: ListEnquiriesQuery, @CurrentUser() user: SessionUser) {
    const [items, total] = await this.enquiries.list(query, { user });
    return paginated(
      items.map(toEnquirySummary),
      { page: query.page, limit: query.limit, total },
      'Enquiries retrieved successfully',
    );
  }

  @Get(':id')
  async get(@Param('id', uuid) id: string, @CurrentUser() user: SessionUser) {
    const { enquiry, history } = await this.enquiries.detailOrThrow(id, { user });
    return ok(toEnquiryDetail(enquiry, history), 'Enquiry retrieved successfully');
  }

  @Patch(':id/status')
  async status(
    @Param('id', uuid) id: string,
    @Body() body: ChangeEnquiryStatusDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const { enquiry, history } = await this.enquiries.changeStatus(id, body.status, {
      user,
      ipAddress: req.ip,
    });
    return ok(toEnquiryDetail(enquiry, history), 'Status updated');
  }

  @Patch(':id/assign')
  @Roles(AdminRole.SUPER_ADMIN)
  async assign(
    @Param('id', uuid) id: string,
    @Body() body: AssignEnquiryDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const { enquiry, history } = await this.enquiries.assign(id, body.assignedToId, {
      user,
      ipAddress: req.ip,
    });
    return ok(
      toEnquiryDetail(enquiry, history),
      body.assignedToId ? 'Enquiry assigned' : 'Enquiry unassigned',
    );
  }

  @Post(':id/notes')
  async addNote(
    @Param('id', uuid) id: string,
    @Body() body: AddNoteDto,
    @CurrentUser() user: SessionUser,
  ) {
    const note = await this.enquiries.addNote(id, body.content, { user });
    return ok(
      { id: note.id, content: note.content, author: note.author, createdAt: note.createdAt },
      'Note added',
    );
  }

  @Patch(':id/follow-up')
  async followUp(
    @Param('id', uuid) id: string,
    @Body() body: SetFollowUpDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const { enquiry, history } = await this.enquiries.setFollowUp(id, body.followUpAt, {
      user,
      ipAddress: req.ip,
    });
    return ok(
      toEnquiryDetail(enquiry, history),
      body.followUpAt ? 'Follow-up set' : 'Follow-up cleared',
    );
  }
}
