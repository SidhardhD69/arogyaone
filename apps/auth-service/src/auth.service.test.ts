import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { randomUUID } from 'crypto';

import { AuthService } from './application/auth.service';
import { InMemoryEventBus } from './application/event-bus';
import { InMemoryOtpStore } from './application/otp-store';
import { TokenService } from './application/token.service';
import { DomainError } from './common/errors';
import { Identity, IdentityRepository } from './infra/postgres/identity.repository';
import { SessionRecord, SessionRepository } from './infra/postgres/session.repository';

class InMemoryIdentityRepository implements IdentityRepository {
  private readonly items = new Map<string, Identity>();

  async findByIdentifier(channel: 'phone' | 'email', identifier: string): Promise<Identity | null> {
    for (const identity of this.items.values()) {
      if ((channel === 'phone' ? identity.phone : identity.email) === identifier) {
        return identity;
      }
    }
    return null;
  }

  async findById(id: string): Promise<Identity | null> {
    return this.items.get(id) ?? null;
  }

  async createIdentity(channel: 'phone' | 'email', identifier: string): Promise<Identity> {
    const id = randomUUID();
    const identity: Identity = {
      id,
      phone: channel === 'phone' ? identifier : null,
      email: channel === 'email' ? identifier : null,
      status: 'ACTIVE'
    };
    this.items.set(id, identity);
    return identity;
  }
}

class InMemorySessionRepository implements SessionRepository {
  private readonly items = new Map<string, SessionRecord>();

  async createSession(session: Omit<SessionRecord, 'createdAt'>): Promise<void> {
    this.items.set(session.id, { ...session, createdAt: new Date() });
  }

  async findValidById(id: string): Promise<SessionRecord | null> {
    const record = this.items.get(id);
    if (!record) return null;
    if (record.expiresAt.getTime() <= Date.now()) return null;
    return record;
  }

  async deleteSession(id: string): Promise<void> {
    this.items.delete(id);
  }
}

describe('AuthService', () => {
  let service: AuthService;
  let identities: InMemoryIdentityRepository;
  let sessions: InMemorySessionRepository;

  beforeEach(() => {
    identities = new InMemoryIdentityRepository();
    sessions = new InMemorySessionRepository();
    const tokenService = new TokenService('test-secret', 60 * 60);
    const otpStore = new InMemoryOtpStore();
    const events = new InMemoryEventBus();
    service = new AuthService(identities, sessions, tokenService, otpStore, events);
  });

  it('creates identity and issues transaction', async () => {
    const res = await service.initiateLogin({ channel: 'phone', identifier: '+1000000000' });
    assert.ok(res.transactionId);
    const identity = await identities.findByIdentifier('phone', '+1000000000');
    assert.ok(identity);
  });

  it('verifies OTP and returns session with token', async () => {
    const login = await service.initiateLogin({ channel: 'phone', identifier: '+1000000001' });
    const session = await service.verifyOtp(login.transactionId, '000000');
    assert.ok(session.token);
    const sessionView = await service.getSessionFromToken(session.token!);
    assert.equal(sessionView.identityId, session.identityId);
  });

  it('rejects invalid OTP', async () => {
    const login = await service.initiateLogin({ channel: 'email', identifier: 'user@example.com' });
    await assert.rejects(() => service.verifyOtp(login.transactionId, '111111'), (err) => {
      return err instanceof DomainError && err.code === 'AUTH_INVALID_OTP';
    });
  });

  it('revokes session on logout', async () => {
    const login = await service.initiateLogin({ channel: 'phone', identifier: '+1999999999' });
    const session = await service.verifyOtp(login.transactionId, '000000');
    await service.logout(session.token!);
    await assert.rejects(() => service.getSessionFromToken(session.token!), (err) => {
      return err instanceof DomainError;
    });
  });
});
