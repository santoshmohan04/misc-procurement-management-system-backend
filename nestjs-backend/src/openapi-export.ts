import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from "@nestjs/platform-fastify";
import { AppModule } from "./app.module.js";
import type { EnvConfig } from "./config/env.js";
import { buildOpenApiDocument } from "./openapi.js";

async function exportOpenApi(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
    { logger: false },
  );
  const config = app.get<ConfigService<EnvConfig, true>>(ConfigService);
  const version = config.get("APP_VERSION", { infer: true });
  const document = buildOpenApiDocument(app, version);

  const outPath = resolve(process.cwd(), "openapi.json");
  await writeFile(outPath, `${JSON.stringify(document, null, 2)}\n`, "utf8");
  await app.close();
}

await exportOpenApi();
