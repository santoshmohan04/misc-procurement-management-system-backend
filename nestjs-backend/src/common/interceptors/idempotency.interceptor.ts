import {
  Injectable,
  Inject,
  ConflictException,
  type NestInterceptor,
  type ExecutionContext,
  type CallHandler,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { FastifyReply, FastifyRequest } from "fastify";
import { of, tap, throwError, catchError, type Observable } from "rxjs";
import type { EnvConfig } from "../../config/env.js";

interface IdempotencyEntry {
  status: "IN_PROGRESS" | "COMPLETED";
  statusCode?: number;
  body?: unknown;
  expiresAt: number;
}

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * In-memory Idempotency-Key interceptor skeleton.
 * Replace the backing Map with Redis/PostgreSQL for multi-instance deployments.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly store = new Map<string, IdempotencyEntry>();
  private readonly ttlMs: number;

  constructor(
    @Inject(ConfigService)
    private readonly configService: ConfigService<EnvConfig, true>,
  ) {
    this.ttlMs =
      this.configService.get("IDEMPOTENCY_TTL_MS", { infer: true }) ??
      86_400_000;
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<FastifyRequest>();
    const res = http.getResponse<FastifyReply>();

    if (!MUTATING_METHODS.has(req.method.toUpperCase())) {
      return next.handle();
    }

    const rawKey = req.headers["idempotency-key"];
    const key = Array.isArray(rawKey) ? rawKey[0] : rawKey;
    if (!key) {
      return next.handle();
    }

    const cacheKey = `${req.method}:${req.url}:${key}`;
    const now = Date.now();
    const existing = this.store.get(cacheKey);

    if (existing && existing.expiresAt > now) {
      if (existing.status === "IN_PROGRESS") {
        return throwError(
          () =>
            new ConflictException(
              "A request with this Idempotency-Key is currently in progress.",
            ),
        );
      }

      res.header("X-Idempotent-Replay", "true");
      if (existing.statusCode) {
        res.status(existing.statusCode);
      }
      return of(existing.body);
    }

    this.store.set(cacheKey, {
      status: "IN_PROGRESS",
      expiresAt: now + this.ttlMs,
    });

    return next.handle().pipe(
      tap((body) => {
        this.store.set(cacheKey, {
          status: "COMPLETED",
          statusCode: res.statusCode || 200,
          body,
          expiresAt: Date.now() + this.ttlMs,
        });
      }),
      catchError((err: unknown) => {
        this.store.delete(cacheKey);
        return throwError(() => err);
      }),
    );
  }
}
