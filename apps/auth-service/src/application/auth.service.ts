import { randomUUID } from 'crypto';

import { DomainError } from '../common/errors';
import { IdentityRepository } from '../infra/postgres/identity.repository';
import { SessionRepository } from '../infra/postgres/session.repository';
import { EventBus } from './event-bus';
import { InMemoryOtpStore, OtpStore } from './otp-store';
import { TokenPayload, TokenService } from './token.service';

export type LoginRequestInput = { channel: 'phone' | 'email'; identifier: string };
export type LoginResponse = { transactionId: string; expiresAt: Date };
export type SessionView = { sessionId: string; identityId: string; roles: string[]; expiresAt: Date; token?: string };

const DEFAULT_ROLES = ['USER'];

export class AuthService {
  constructor(
    private readonly identities: IdentityRepository,
    private readonly sessions: SessionRepository,
    private readonly tokenService: TokenService,
    private readonly otpStore: OtpStore = new InMemoryOtpStore(),
    private readonly events: EventBus
  ) {}

  async initiateLogin(input: LoginRequestInput): Promise<LoginResponse> {
    this.validateLoginInput(input);
    const existing = await this.identities.findByIdentifier(input.channel, input.identifier);
    if (existing?.status === 'BLOCKED') {
      throw DomainError.forbidden('Identity is blocked');
    }

    const identity = existing ?? (await this.identities.createIdentity(input.channel, input.identifier));
    if (!existing) {
      await this.events.publish({ name: 'IdentityCreated', payload: { identityId: identity.id, channel: input.channel } });
    }

    const transaction = await this.otpStore.issue(identity.id);
    return { transactionId: transaction.transactionId, expiresAt: transaction.expiresAt };
  }

  async verifyOtp(transactionId: string, otp: string, deviceFingerprint = 'unknown'): Promise<SessionView> {
    if (!transactionId || !otp) {
      throw DomainError.badRequest('AUTH_INVALID_OTP', 'OTP and transactionId are required');
    }

    const txn = await this.otpStore.verify(transactionId, otp);
    const identity = await this.identities.findById(txn.identityId);
    if (!identity) {
      throw DomainError.badRequest('INVALID_REQUEST', 'Identity missing');
    }
    if (identity.status === 'BLOCKED') {
      throw DomainError.forbidden('Identity is blocked');
    }

    const sessionId = randomUUID();
    const expiresAt = this.tokenService.sessionExpiry();
    await this.sessions.createSession({
      id: sessionId,
      identityId: identity.id,
      deviceFingerprint,
      expiresAt
    });

    const tokenPayload: TokenPayload = { sid: sessionId, sub: identity.id, roles: DEFAULT_ROLES };
    const token = this.tokenService.sign(tokenPayload, expiresAt);

    return { sessionId, identityId: identity.id, roles: DEFAULT_ROLES, expiresAt, token };
  }

  async getSessionFromToken(token: string): Promise<SessionView> {
    const payload = this.tokenService.verify(token);
    const session = await this.sessions.findValidById(payload.sid);
    if (!session) {
      throw DomainError.badRequest('AUTH_SESSION_EXPIRED', 'Session expired or revoked');
    }

    return {
      sessionId: session.id,
      identityId: session.identityId,
      roles: payload.roles ?? DEFAULT_ROLES,
      expiresAt: session.expiresAt
    };
  }

  async logout(token: string): Promise<void> {
    const payload = this.tokenService.verify(token);
    await this.sessions.deleteSession(payload.sid);
  }

  private validateLoginInput(input: LoginRequestInput): void {
    const allowedChannels: Array<LoginRequestInput['channel']> = ['phone', 'email'];
    if (!allowedChannels.includes(input.channel)) {
      throw DomainError.badRequest('INVALID_REQUEST', 'Unsupported login channel');
    }
    if (!input.identifier?.trim()) {
      throw DomainError.badRequest('INVALID_REQUEST', 'Identifier is required');
    }
  }
}
