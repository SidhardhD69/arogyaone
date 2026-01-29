import jwt from 'jsonwebtoken';

import { DomainError } from '../common/errors';

export type TokenPayload = {
  sid: string;
  sub: string;
  roles: string[];
};

const DEFAULT_SECRET = process.env.AUTH_JWT_SECRET ?? 'dev-secret';
const SESSION_TTL_SECONDS = Number(process.env.AUTH_SESSION_TTL_SECONDS ?? 60 * 60); // default 1 hour

export class TokenService {
  constructor(private readonly secret: string = DEFAULT_SECRET, private readonly ttlSeconds = SESSION_TTL_SECONDS) {}

  sign(payload: TokenPayload, expiresAt: Date): string {
    const expSeconds = Math.floor((expiresAt.getTime() - Date.now()) / 1000);
    const ttl = expSeconds > 0 ? expSeconds : this.ttlSeconds;
    return jwt.sign(payload, this.secret, { algorithm: 'HS256', expiresIn: ttl });
  }

  verify(token: string): TokenPayload {
    try {
      const decoded = jwt.verify(token, this.secret) as jwt.JwtPayload;
      const sid = decoded.sid as string | undefined;
      const sub = decoded.sub as string | undefined;
      const roles = (decoded.roles as string[] | undefined) ?? [];
      if (!sid || !sub) {
        throw DomainError.unauthorized('Invalid token');
      }
      return { sid, sub, roles };
    } catch {
      throw DomainError.unauthorized('Invalid or expired token');
    }
  }

  sessionExpiry(): Date {
    return new Date(Date.now() + this.ttlSeconds * 1000);
  }
}
