import { Request } from 'express';

import { DomainError } from './errors';

export const extractBearerToken = (req: Request): string => {
  const header = req.headers.authorization;
  if (!header) {
    throw DomainError.unauthorized('Missing Authorization header');
  }
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    throw DomainError.unauthorized('Invalid Authorization header');
  }
  return token;
};
