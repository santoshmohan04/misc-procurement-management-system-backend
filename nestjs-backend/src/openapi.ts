import type { INestApplication } from "@nestjs/common";
import {
  DocumentBuilder,
  SwaggerModule,
  type OpenAPIObject,
} from "@nestjs/swagger";

export function buildOpenApiDocument(
  app: INestApplication,
  version: string,
): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle("Procurement Management System API")
    .setDescription(
      "NestJS 12 ESM REST API for procurement workflows, suppliers, orders, deliveries, and payments.",
    )
    .setVersion(version)
    .addBearerAuth(
      { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      "bearer",
    )
    .build();

  return SwaggerModule.createDocument(app, config);
}
