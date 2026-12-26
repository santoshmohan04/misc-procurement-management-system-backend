import { randomUUID } from "node:crypto";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from "@nestjs/platform-fastify";
import { WsAdapter } from "@nestjs/platform-ws";
import { apiReference } from "@scalar/nestjs-api-reference";
import { Logger } from "nestjs-pino";
import { AppModule } from "./app.module.js";
import { parseCorsOrigins, type EnvConfig } from "./config/env.js";
import { buildOpenApiDocument } from "./openapi.js";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      genReqId: (req: {
        headers: Record<string, string | string[] | undefined>;
      }) => {
        const header = req.headers["x-request-id"];
        return Array.isArray(header) ? header[0] : header ?? randomUUID();
      },
    }),
    { bufferLogs: true },
  );

  app.useLogger(app.get(Logger));
  app.useWebSocketAdapter(new WsAdapter(app));
  app.enableShutdownHooks();

  const config = app.get<ConfigService<EnvConfig, true>>(ConfigService);
  const port = config.get("PORT", { infer: true });
  const version = config.get("APP_VERSION", { infer: true });
  const allowedOrigins = parseCorsOrigins(
    config.get("CORS_ORIGINS", { infer: true }),
  );

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
        imgSrc: ["'self'", "data:", "https:"],
        fontSrc: ["'self'", "data:", "https://cdn.jsdelivr.net"],
      },
    },
  });

  await app.register(cookie);

  await app.register(cors, {
    origin: allowedOrigins,
    credentials: true,
  });

  const isProd = config.get("NODE_ENV", { infer: true }) === "production";
  if (!isProd) {
    const openApiDoc = buildOpenApiDocument(app, version);
    const fastify = app.getHttpAdapter().getInstance();

    fastify.get("/openapi.json", async () => openApiDoc);

    app.use(
      "/docs",
      apiReference({
        content: openApiDoc,
        withFastify: true,
      }),
    );
  }

  await app.listen(port, "0.0.0.0");
}

await bootstrap();
