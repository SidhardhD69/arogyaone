import { HttpException, HttpStatus } from '@nestjs/common';

export type ErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'INVALID_REQUEST'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INTERNAL_ERROR';

export class DomainError extends HttpException {
  constructor(status: number, public readonly code: ErrorCode, message: string) {
    super({ code, message }, status);
    this.name = 'DomainError';
  }

  static badRequest(code: ErrorCode = 'INVALID_REQUEST', message = 'Invalid request'): DomainError {
    return new DomainError(HttpStatus.BAD_REQUEST, code, message);
  }

  static notFound(message = 'Not found'): DomainError {
    return new DomainError(HttpStatus.NOT_FOUND, 'NOT_FOUND', message);
  }

  static conflict(message = 'Conflict'): DomainError {
    return new DomainError(HttpStatus.CONFLICT, 'CONFLICT', message);
  }

  static internal(message = 'Unexpected error'): DomainError {
    return new DomainError(HttpStatus.INTERNAL_SERVER_ERROR, 'INTERNAL_ERROR', message);
  }
}
