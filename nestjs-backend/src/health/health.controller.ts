import {
  Controller,
  Get,
  Inject,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  HealthCheckService,
  HealthIndicatorService,
  type HealthCheckResult,
} from "@nestjs/terminus";
import { SkipThrottle } from "@nestjs/throttler";
import type { Pool } from "pg";
import { Public } from "../auth/decorators/public.decorator.js";
import { RawResponse } from "../common/decorators/raw-response.decorator.js";
import type { EnvConfig } from "../config/env.js";
import { PG_POOL } from "../database/database.module.js";

@ApiTags("Health")
@Public()
@SkipThrottle()
@Controller("health")
export class HealthController {
  constructor(
    @Inject(HealthCheckService) private readonly health: HealthCheckService,
    @Inject(HealthIndicatorService)
    private readonly indicator: HealthIndicatorService,
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(ConfigService)
    private readonly config: ConfigService<EnvConfig, true>,
  ) {}

  @Get()
  @RawResponse()
  @ApiOperation({
    summary: "Non-throwing Terminus health check for DB, storage, and mail",
  })
  async check(): Promise<HealthCheckResult> {
    try {
      return await this.health.check([
        () => this.checkDatabase(),
        () => this.checkMinio(),
        () => this.checkMailpit(),
      ]);
    } catch (err) {
      if (err instanceof ServiceUnavailableException) {
        return err.getResponse() as HealthCheckResult;
      }
      throw err;
    }
  }

  private async checkDatabase() {
    const check = this.indicator.check("database");
    try {
      await this.pool.query("SELECT 1");
      return check.up({ engine: "postgresql-18" });
    } catch (err) {
      return check.down({
        message: err instanceof Error ? err.message : "DB connection failed",
      });
    }
  }

  private async checkMinio() {
    const check = this.indicator.check("storage");
    const endpoint = this.config.get("MINIO_ENDPOINT", { infer: true });
    const isProd =
      this.config.get("NODE_ENV", { infer: true }) === "production";
    try {
      const res = await fetch(`${endpoint}/minio/health/live`, {
        signal: AbortSignal.timeout(1500),
      });
      if (!res.ok) {
        return check.down({
          message: `MinIO returned HTTP ${res.status}`,
          httpStatus: res.status,
          ...(isProd ? {} : { endpoint }),
        });
      }
      return check.up({
        provider: "minio",
        ...(isProd ? {} : { endpoint }),
      });
    } catch (err) {
      return check.down({
        ...(isProd ? {} : { endpoint }),
        message: err instanceof Error ? err.message : "MinIO unreachable",
      });
    }
  }

  private async checkMailpit() {
    const check = this.indicator.check("mail");
    const mailpitUrl = this.config.get("MAILPIT_HTTP_URL", { infer: true });
    const isProd =
      this.config.get("NODE_ENV", { infer: true }) === "production";
    try {
      const res = await fetch(`${mailpitUrl}/api/v1/info`, {
        signal: AbortSignal.timeout(1500),
      });
      if (!res.ok) {
        return check.down({
          message: `Mailpit returned HTTP ${res.status}`,
          httpStatus: res.status,
          ...(isProd ? {} : { mailpitUrl }),
        });
      }
      return check.up({
        provider: "mailpit",
        ...(isProd ? {} : { mailpitUrl }),
      });
    } catch (err) {
      return check.down({
        ...(isProd ? {} : { mailpitUrl }),
        message: err instanceof Error ? err.message : "Mailpit unreachable",
      });
    }
  }
}
