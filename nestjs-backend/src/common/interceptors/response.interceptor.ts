import {
  Injectable,
  Inject,
  type NestInterceptor,
  type ExecutionContext,
  type CallHandler,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { FastifyReply, FastifyRequest } from "fastify";
import { map, type Observable } from "rxjs";
import { RAW_RESPONSE_KEY } from "../decorators/raw-response.decorator.js";

export interface ApiSuccessEnvelope<T> {
  statusCode: number;
  data: T;
  message: string;
  requestId: string;
  timestamp: string;
}

@Injectable()
export class ResponseInterceptor<T>
  implements NestInterceptor<T, ApiSuccessEnvelope<T> | T>
{
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiSuccessEnvelope<T> | T> {
    const isRaw = this.reflector.getAllAndOverride<boolean>(RAW_RESPONSE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isRaw) {
      return next.handle();
    }

    const http = context.switchToHttp();
    const req = http.getRequest<FastifyRequest>();
    const res = http.getResponse<FastifyReply>();

    return next.handle().pipe(
      map((payload) => {
        const statusCode = res.statusCode || 200;
        const requestId = String(req.id ?? req.headers["x-request-id"] ?? "");

        if (
          payload &&
          typeof payload === "object" &&
          "statusCode" in payload &&
          "timestamp" in payload &&
          "requestId" in payload
        ) {
          return payload;
        }

        return {
          statusCode,
          data: payload,
          message: "Success",
          requestId,
          timestamp: new Date().toISOString(),
        };
      }),
    );
  }
}
