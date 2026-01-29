import { randomUUID } from 'crypto';

import { DomainError } from '../common/errors';

export type OtpTransaction = {
  transactionId: string;
  identityId: string;
  otp: string;
  expiresAt: Date;
};

export interface OtpStore {
  issue(identityId: string): Promise<OtpTransaction>;
  verify(transactionId: string, otp: string): Promise<OtpTransaction>;
}

const DEFAULT_OTP = '000000';
const DEFAULT_TTL_MS = 5 * 60 * 1000;

export class InMemoryOtpStore implements OtpStore {
  private readonly transactions = new Map<string, OtpTransaction>();

  async issue(identityId: string): Promise<OtpTransaction> {
    const transactionId = randomUUID();
    const expiresAt = new Date(Date.now() + DEFAULT_TTL_MS);
    const txn: OtpTransaction = { transactionId, identityId, otp: DEFAULT_OTP, expiresAt };
    this.transactions.set(transactionId, txn);
    return txn;
  }

  async verify(transactionId: string, otp: string): Promise<OtpTransaction> {
    const txn = this.transactions.get(transactionId);
    if (!txn) {
      throw DomainError.badRequest('AUTH_INVALID_OTP', 'Invalid or expired OTP');
    }
    if (txn.expiresAt.getTime() < Date.now()) {
      this.transactions.delete(transactionId);
      throw DomainError.badRequest('AUTH_SESSION_EXPIRED', 'OTP expired');
    }
    if (otp !== txn.otp) {
      throw DomainError.badRequest('AUTH_INVALID_OTP', 'Invalid OTP');
    }
    this.transactions.delete(transactionId);
    return txn;
  }
}
