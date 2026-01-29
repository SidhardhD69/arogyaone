import { HttpException, HttpStatus } from '@nestjs/common';

export type ErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'INVALID_REQUEST'
  | 'NOT_FOUND'
  | 'AUTH_INVALID_OTP'
  | 'AUTH_SESSION_EXPIRED'
  | 'AUTH_BLOCKED'
  | 'USER_ALREADY_EXISTS'
  | 'INVALID_ADDRESS';

export class DomainError extends HttpException {
  constructor(readonly httpStatus: number, readonly code: ErrorCode, message: string) {
    super(message, httpStatus);
    this.name = 'DomainError';
  }

  static unauthorized(message = 'Unauthorized'): DomainError {
    return new DomainError(HttpStatus.UNAUTHORIZED, 'UNAUTHORIZED', message);
  }

  static forbidden(message = 'Forbidden'): DomainError {
    return new DomainError(HttpStatus.FORBIDDEN, 'FORBIDDEN', message);
  }

  static badRequest(code: ErrorCode = 'INVALID_REQUEST', message = 'Invalid request'): DomainError {
    return new DomainError(HttpStatus.BAD_REQUEST, code, message);
  }

  static notFound(message = 'Not found'): DomainError {
    return new DomainError(HttpStatus.NOT_FOUND, 'NOT_FOUND', message);
  }

  static conflict(message = 'Conflict'): DomainError {
    return new DomainError(HttpStatus.CONFLICT, 'USER_ALREADY_EXISTS', message);
  }
}
