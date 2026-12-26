import {
  Catch,
  HttpException,
  HttpStatus,
  Inject,
  type ArgumentsHost,
  type ExceptionFilter,
} from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import type { FastifyRequest } from "fastify";
import { PinoLogger } from "nestjs-pino";

export interface ApiErrorEnvelope {
  statusCode: number;
  errorCode: string;
  message: string;
  details: unknown;
  requestId: string;
  timestamp: string;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(
    @Inject(HttpAdapterHost) private readonly httpAdapterHost: HttpAdapterHost,
    @Inject(PinoLogger) private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(AllExceptionsFilter.name);
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost;
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<FastifyRequest>();
    const requestId = String(req?.id ?? req?.headers?.["x-request-id"] ?? "");

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let errorCode = "INTERNAL_SERVER_ERROR";
    let message = "An unexpected error occurred.";
    let details: unknown = null;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const resBody = exception.getResponse();
      errorCode = this.deriveErrorCode(statusCode, exception.name);

      if (typeof resBody === "string") {
        message = resBody;
      } else if (resBody && typeof resBody === "object") {
        const record = resBody as Record<string, unknown>;
        if (typeof record.errorCode === "string") {
          errorCode = record.errorCode;
        }
        if (Array.isArray(record.message)) {
          message = "Validation failed";
          details = record.message;
        } else if (typeof record.message === "string") {
          message = record.message;
        }
        if (record.details !== undefined) {
          details = record.details;
        }
      }
    } else if (exception instanceof Error) {
      message = exception.message || message;
    }

    if (statusCode >= 500) {
      this.logger.error(
        { err: exception, requestId, statusCode },
        `Unhandled exception: ${message}`,
      );
    } else {
      this.logger.warn(
        { requestId, statusCode, errorCode },
        `HTTP exception: ${message}`,
      );
    }

    const body: ApiErrorEnvelope = {
      statusCode,
      errorCode,
      message,
      details,
      requestId,
      timestamp: new Date().toISOString(),
    };

    httpAdapter.reply(ctx.getResponse(), body, statusCode);
  }

  private deriveErrorCode(status: number, fallbackName: string): string {
    const map: Record<number, string> = {
      400: "BAD_REQUEST",
      401: "UNAUTHORIZED",
      403: "FORBIDDEN",
      404: "NOT_FOUND",
      409: "CONFLICT",
      422: "UNPROCESSABLE_ENTITY",
      429: "TOO_MANY_REQUESTS",
      500: "INTERNAL_SERVER_ERROR",
      503: "SERVICE_UNAVAILABLE",
    };
    return (
      map[status] ??
      fallbackName
        .replace(/Exception$/, "")
        .replace(/([a-z])([A-Z])/g, "$1_$2")
        .toUpperCase()
    );
  }
}
