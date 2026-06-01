import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';
import { ErrorResponse } from '../dto/api-response.dto';
import { Sentry, isSentryEnabled } from '../../infrastructure/sentry/sentry';

interface HttpExceptionBody {
  code?: string;
  message?: string | string[];
  error?: string;
  details?: unknown;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { id?: string }>();

    const { status, payload } = this.mapException(exception);

    if (status >= 500) {
      this.logger.error(
        `[${request.method}] ${request.url} → ${status} ${payload.code}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
      if (isSentryEnabled()) {
        Sentry.withScope((scope) => {
          scope.setTag('code', payload.code);
          scope.setContext('request', {
            method: request.method,
            url: request.url,
            requestId: request.id,
          });
          Sentry.captureException(exception);
        });
      }
    }

    const body: ErrorResponse = {
      success: false,
      error: payload,
      meta: {
        requestId: request.id,
        timestamp: new Date().toISOString(),
      },
    };

    response.status(status).json(body);
  }

  private mapException(exception: unknown): {
    status: number;
    payload: { code: string; message: string; details?: unknown };
  } {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const resp = exception.getResponse();
      const body: HttpExceptionBody =
        typeof resp === 'string' ? { message: resp } : (resp as HttpExceptionBody);

      const message = Array.isArray(body.message)
        ? body.message.join('; ')
        : (body.message ?? body.error ?? 'Error');

      return {
        status,
        payload: {
          code: body.code ?? this.defaultCodeForStatus(status),
          message,
          details: body.details,
        },
      };
    }

    if (exception instanceof QueryFailedError) {
      return {
        status: HttpStatus.BAD_REQUEST,
        payload: {
          code: 'DATABASE_ERROR',
          message: exception.message,
        },
      };
    }

    const err = exception as Error;
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      payload: {
        code: 'INTERNAL_SERVER_ERROR',
        message: err?.message ?? 'Ichki server xatosi',
      },
    };
  }

  private defaultCodeForStatus(status: number): string {
    switch (status) {
      case 400:
        return 'BAD_REQUEST';
      case 401:
        return 'UNAUTHORIZED';
      case 403:
        return 'FORBIDDEN';
      case 404:
        return 'NOT_FOUND';
      case 409:
        return 'CONFLICT';
      case 422:
        return 'UNPROCESSABLE_ENTITY';
      case 429:
        return 'TOO_MANY_REQUESTS';
      default:
        return status >= 500 ? 'INTERNAL_SERVER_ERROR' : 'ERROR';
    }
  }
}
