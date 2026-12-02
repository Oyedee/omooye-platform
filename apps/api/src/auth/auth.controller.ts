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
import { ForgotPasswordDto, ResetPasswordDto } from './dto/password-reset.dto.js';
import { PasswordResetService } from './password-reset.service.js';
import { SESSION_COOKIE } from './session-token.js';

@Controller('auth')
export class AuthController {
  private readonly cookieBase: CookieOptions;

  constructor(
    private readonly auth: AuthService,
    private readonly passwordReset: PasswordResetService,
    config: ConfigService<Env, true>,
  ) {
    const sameSite = config.get('COOKIE_SAME_SITE', { infer: true });
    this.cookieBase = {
      httpOnly: true,
      // SameSite=None is only accepted on Secure cookies.
      secure: config.get('NODE_ENV', { infer: true }) === 'production' || sameSite === 'none',
      sameSite,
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

  /** AUTH-006. Same answer whether or not the email has an account. */
  @Public()
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() body: ForgotPasswordDto) {
    await this.passwordReset.request(body.email);
    return ok(null, 'If that email has an account, a reset link is on its way.');
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() body: ResetPasswordDto, @Req() req: AuthenticatedRequest) {
    await this.passwordReset.reset(body.token, body.password, req.ip);
    return ok(null, 'Password changed. Sign in with your new password.');
  }
}
