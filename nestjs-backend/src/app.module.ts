import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { LoggerModule } from "nestjs-pino";
import { AllExceptionsFilter } from "./common/filters/all-exceptions.filter.js";
import { IdempotencyInterceptor } from "./common/interceptors/idempotency.interceptor.js";
import { ResponseInterceptor } from "./common/interceptors/response.interceptor.js";
import { type EnvConfig, validateEnv } from "./config/env.js";
import { DatabaseModule } from "./database/database.module.js";
import { HealthModule } from "./health/health.module.js";
import { SystemModule } from "./system/system.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvConfig, true>) => {
        const isProd = config.get("NODE_ENV", { infer: true }) === "production";
        return {
          pinoHttp: {
            level: config.get("LOG_LEVEL", { infer: true }),
            transport: isProd
              ? undefined
              : {
                  target: "pino-pretty",
                  options: { singleLine: true, colorize: true },
                },
          },
        };
      },
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvConfig, true>) => [
        {
          ttl: config.get("THROTTLE_TTL_MS", { infer: true }),
          limit: config.get("THROTTLE_LIMIT", { infer: true }),
        },
      ],
    }),
    DatabaseModule,
    HealthModule,
    SystemModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
  ],
})
export class AppModule {}
