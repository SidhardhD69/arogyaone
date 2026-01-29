import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';
import { randomUUID } from 'crypto';

import { DomainError, ErrorCode } from './errors';

@Catch()
export class EnvelopeExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const traceId = (request.headers['x-request-id'] as string | undefined) ?? randomUUID();

    if (exception instanceof DomainError) {
      response.status(exception.status).json({
        status: 'error',
        error: { code: exception.code, message: exception.message, traceId }
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse() as { message?: string | string[] } | string;
      const message = typeof payload === 'string' ? payload : payload?.message ?? 'Unexpected error';
      const code: ErrorCode =
        status === HttpStatus.UNAUTHORIZED
          ? 'UNAUTHORIZED'
          : status === HttpStatus.FORBIDDEN
            ? 'FORBIDDEN'
            : status === HttpStatus.NOT_FOUND
              ? 'NOT_FOUND'
              : 'INVALID_REQUEST';

      response.status(status).json({
        status: 'error',
        error: { code, message: Array.isArray(message) ? message.join('; ') : message, traceId }
      });
      return;
    }

    // Fallback for unexpected errors
    console.error('[unhandled-error]', exception);

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      status: 'error',
      error: { code: 'INVALID_REQUEST', message: 'Unexpected error', traceId }
    });
  }
}
