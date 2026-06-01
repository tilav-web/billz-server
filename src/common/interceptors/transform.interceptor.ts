import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Request } from 'express';
import { SuccessResponse } from '../dto/api-response.dto';

/**
 * Yagona javob formatini ta'minlaydi: { success: true, data, meta }.
 * Agar controller allaqachon { success, data, meta } qaytarsa, qayta o'rab olmaydi.
 * Stream/buffer (fayl) javoblariga tegmaydi.
 */
@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, SuccessResponse<T> | T> {
  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<SuccessResponse<T> | T> {
    const req = context.switchToHttp().getRequest<Request & { id?: string }>();

    return next.handle().pipe(
      map((data) => {
        if (data && typeof data === 'object' && 'success' in (data as object)) {
          return data;
        }
        if (Buffer.isBuffer(data) || data instanceof Uint8Array) {
          return data;
        }
        return {
          success: true,
          data: this.extractData(data),
          meta: {
            requestId: req.id,
            timestamp: new Date().toISOString(),
            ...this.extractPagination(data),
          },
        } as SuccessResponse<T>;
      }),
    );
  }

  private extractData(data: unknown): T {
    if (data && typeof data === 'object' && 'items' in data && 'pagination' in data) {
      return (data as { items: T }).items;
    }
    return data as T;
  }

  private extractPagination(data: unknown): Partial<{
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  }> {
    if (
      data &&
      typeof data === 'object' &&
      'pagination' in data &&
      data.pagination &&
      typeof data.pagination === 'object'
    ) {
      return data.pagination as Record<string, number>;
    }
    return {};
  }
}
