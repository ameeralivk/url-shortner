import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, Observable } from 'rxjs';
import type {
  ApiSuccessResponse,
  ControllerResponse,
} from '../interfaces/api-response.interface.js';

function isControllerResponse(value: unknown): value is ControllerResponse<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'message' in value &&
    'data' in value
  );
}

@Injectable()
export class ResponseInterceptor<T>
  implements NestInterceptor<T, ApiSuccessResponse<T>>
{
  intercept(
    _context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiSuccessResponse<T>> {
    return next.handle().pipe(
      map((result) => {
        if (isControllerResponse(result)) {
          return {
            success: true,
            message: result.message,
            data: result.data as T,
          };
        }

        return {
          success: true,
          message: 'Success',
          data: result,
        };
      }),
    );
  }
}
