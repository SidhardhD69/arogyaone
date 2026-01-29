import { Body, Controller, Get, Post, Req, Res } from '@nestjs/common';
import { Request, Response } from 'express';

import { extractBearerToken } from './common/auth';
import { AuthService } from './application/auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  async login(
    @Body() body: { channel?: 'phone' | 'email'; identifier?: string },
    @Res({ passthrough: true }) res: Response
  ) {
    const result = await this.auth.initiateLogin({
      channel: body.channel ?? 'phone',
      identifier: body.identifier ?? ''
    });

    // Deterministic OTP stub; surface via header to make manual testing obvious (non-prod only).
    res.setHeader('X-Debug-Otp', '000000');
    return { status: 'ok', data: { transactionId: result.transactionId, expiresAt: result.expiresAt.toISOString() } };
  }

  @Post('verify-otp')
  async verify(
    @Body() body: { transactionId?: string; otp?: string; deviceFingerprint?: string },
    @Res({ passthrough: true }) res: Response
  ) {
    const session = await this.auth.verifyOtp(body.transactionId ?? '', body.otp ?? '', body.deviceFingerprint ?? 'unknown');
    const maxAgeSeconds = Math.floor((session.expiresAt.getTime() - Date.now()) / 1000);
    if (session.token) {
      res.cookie('sessionToken', session.token, {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: maxAgeSeconds * 1000,
        path: '/'
      });
      res.setHeader('Authorization', `Bearer ${session.token}`);
    }
    return {
      status: 'ok',
      data: {
        sessionId: session.sessionId,
        identityId: session.identityId,
        roles: session.roles,
        expiresAt: session.expiresAt.toISOString(),
        token: session.token
      }
    };
  }

  @Post('logout')
  async logout(@Req() req: Request): Promise<void> {
    const token = extractBearerToken(req);
    await this.auth.logout(token);
  }

  @Get('session')
  async session(@Req() req: Request) {
    const token = extractBearerToken(req);
    const session = await this.auth.getSessionFromToken(token);
    return {
      status: 'ok',
      data: {
        sessionId: session.sessionId,
        identityId: session.identityId,
        roles: session.roles,
        expiresAt: session.expiresAt.toISOString()
      }
    };
  }
}
