import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Response } from 'express';
import { ok } from '../common/http/api-response.js';
import type { Env } from '../config/env.js';
import { AuthService } from './auth.service.js';
import type { AuthenticatedRequest, SessionUser } from './auth.types.js';
import { CurrentUser, Public } from './decorators.js';
import { LoginDto } from './dto/login.dto.js';
import { SESSION_COOKIE } from './session-token.js';

@Controller('auth')
export class AuthController {
  private readonly cookieBase: CookieOptions;

  constructor(
    private readonly auth: AuthService,
    config: ConfigService<Env, true>,
  ) {
    this.cookieBase = {
      httpOnly: true,
      secure: config.get('NODE_ENV', { infer: true }) === 'production',
      sameSite: 'lax',
      path: '/',
    };
  }

  /** AUTH-001. Five attempts per minute per IP and email (AUTH-008). */
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: LoginDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.login(body.email, body.password, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
    if (!result) {
      throw new UnauthorizedException({
        success: false,
        message: 'Email or password is incorrect',
      });
    }
    res.cookie(SESSION_COOKIE, result.token, { ...this.cookieBase, expires: result.expiresAt });
    return ok({ user: result.user }, 'Login successful');
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    if (req.sessionTokenHash) await this.auth.logout(req.sessionTokenHash);
    res.clearCookie(SESSION_COOKIE, this.cookieBase);
  }

  @Get('me')
  me(@CurrentUser() user: SessionUser) {
    return ok({ user }, 'Current administrator');
  }
}
