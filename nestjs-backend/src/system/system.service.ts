import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Pool } from "pg";
import type { EnvConfig } from "../config/env.js";
import { PG_POOL } from "../database/database.module.js";

@Injectable()
export class SystemService {
  constructor(
    @Inject(ConfigService)
    private readonly config: ConfigService<EnvConfig, true>,
    @Inject(PG_POOL) private readonly pool: Pool,
  ) {}

  async getStatusPageHtml(): Promise<string> {
    const version = this.config.get("APP_VERSION", { infer: true });
    const env = this.config.get("NODE_ENV", { infer: true });
    const uptimeSec = Math.floor(process.uptime());
    const dbConnected = await this.isDbConnected();

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>PMS Backend v${version} — Status</title>
  <style>
    :root { color-scheme: dark; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0b1020; color: #e2e8f0; }
    .card { width: min(560px, 92vw); background: #131b31; border: 1px solid #243152; border-radius: 16px; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,.45); }
    h1 { margin: 0 0 6px; font-size: 1.35rem; }
    .sub { color: #94a3b8; margin: 0 0 20px; font-size: 0.92rem; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-bottom: 22px; }
    .metric { background: #0e1528; border: 1px solid #1e2947; border-radius: 10px; padding: 12px 14px; }
    .label { font-size: 0.75rem; text-transform: uppercase; letter-spacing: .06em; color: #94a3b8; }
    .value { margin-top: 4px; font-size: 1.05rem; font-weight: 600; }
    .ok { color: #34d399; }
    .warn { color: #fbbf24; }
    .links { display: flex; flex-wrap: wrap; gap: 10px; }
    a { color: #93c5fd; text-decoration: none; background: #172340; border: 1px solid #283a66; padding: 8px 13px; border-radius: 8px; font-size: 0.88rem; }
    a:hover { background: #1f2f54; }
  </style>
</head>
<body>
  <main class="card">
    <h1>Procurement Management System API</h1>
    <p class="sub">NestJS 12 ESM · Fastify · PostgreSQL 18 (Prisma)</p>
    <section class="grid">
      <div class="metric">
        <div class="label">Version</div>
        <div class="value">v${this.escapeHtml(version)}</div>
      </div>
      <div class="metric">
        <div class="label">Environment</div>
        <div class="value">${this.escapeHtml(env)}</div>
      </div>
      <div class="metric">
        <div class="label">Uptime</div>
        <div class="value">${uptimeSec}s</div>
      </div>
      <div class="metric">
        <div class="label">Database</div>
        <div class="value ${dbConnected ? "ok" : "warn"}">${
      dbConnected ? "Connected" : "Disconnected"
    }</div>
      </div>
    </section>
    <nav class="links">
      <a href="/docs">API Docs (Scalar)</a>
      <a href="/health">Health Check</a>
      <a href="/changelog">Changelog</a>
      <a href="/auth-guide">Auth Guide</a>
    </nav>
  </main>
</body>
</html>`;
  }

  getChangelogHtml(): string {
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>PMS Backend — Changelog</title>
  <style>
    :root { color-scheme: dark; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; padding: 40px 20px; background: #0b1020; color: #e2e8f0; }
    main { max-width: 760px; margin: 0 auto; background: #131b31; border: 1px solid #243152; border-radius: 16px; padding: 28px; }
    h1 { margin-top: 0; }
    h2 { color: #93c5fd; margin-top: 24px; }
    li { margin: 6px 0; line-height: 1.5; color: #cbd5e1; }
    a { color: #93c5fd; }
  </style>
</head>
<body>
  <main>
    <p><a href="/">&larr; Back to Status</a></p>
    <h1>Changelog</h1>
    <h2>v2.0.0 — NestJS 12 ESM Platform</h2>
    <ul>
      <li>Scaffolded ESM NestJS 12 backend on Fastify with strict Helmet &amp; env-driven CORS.</li>
      <li>Added Zod environment validation, structured logging (<code>nestjs-pino</code>), and rate limiting (<code>@nestjs/throttler</code>).</li>
      <li>Added global <code>ResponseInterceptor</code>, <code>AllExceptionsFilter</code>, and <code>IdempotencyInterceptor</code>.</li>
      <li>Added non-throwing Terminus <code>/health</code> checks for PostgreSQL 18 (Prisma; pg for connectivity), MinIO, and Mailpit.</li>
      <li>Added OpenAPI 3 specification at <code>/openapi.json</code> and Scalar UI at <code>/docs</code>.</li>
    </ul>
    <h2>v1.0.0 — Legacy Express + MongoDB Backend</h2>
    <ul>
      <li>Initial Express.js + Mongoose REST API in repository root.</li>
    </ul>
  </main>
</body>
</html>`;
  }

  getAuthGuideHtml(): string {
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>PMS Backend — Auth Guide &amp; Role Matrix</title>
  <style>
    :root { color-scheme: dark; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; padding: 40px 20px; background: #0b1020; color: #e2e8f0; }
    main { max-width: 900px; margin: 0 auto; background: #131b31; border: 1px solid #243152; border-radius: 16px; padding: 28px; }
    h1 { margin-top: 0; }
    h2 { color: #93c5fd; margin-top: 26px; }
    table { width: 100%; border-collapse: collapse; margin: 12px 0 20px; font-size: 0.92rem; }
    th, td { border: 1px solid #243152; padding: 10px 12px; text-align: left; }
    th { background: #0e1528; color: #93c5fd; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
    .box { background: #0e1528; border: 1px solid #1e2947; border-radius: 12px; padding: 16px; }
    a { color: #93c5fd; }
    code { background: #1e293b; padding: 2px 6px; border-radius: 4px; }
  </style>
</head>
<body>
  <main>
    <p><a href="/">&larr; Back to Status</a></p>
    <h1>Authentication &amp; Authorization Guide</h1>
    <h2>Role Matrix</h2>
    <table>
      <thead>
        <tr>
          <th>Resource / Action</th>
          <th>SITE_MANAGER</th>
          <th>PROCUREMENT</th>
          <th>SENIOR</th>
          <th>SUPPLIER</th>
        </tr>
      </thead>
      <tbody>
        <tr><td>Users: List / Manage</td><td>Read / Delete</td><td>Read</td><td>Read / Delete</td><td>Own Profile Only</td></tr>
        <tr><td>Suppliers: Manage</td><td>Full</td><td>Full</td><td>Full</td><td>Read</td></tr>
        <tr><td>Products: Catalog</td><td>Read / Update / Delete</td><td>Read / Update / Delete</td><td>Read / Update / Delete</td><td>Own Products CRUD</td></tr>
        <tr><td>Orders: Create / View</td><td>Create / Own / All</td><td>All / Approve / Bulk</td><td>All / Approve / Bulk</td><td>Assigned Orders</td></tr>
        <tr><td>Delivery Advice</td><td>Create / Own / All</td><td>All / Manage</td><td>All / Manage</td><td>Assigned / Update</td></tr>
        <tr><td>Payments</td><td>Create / Own / All</td><td>All / Manage</td><td>All / Manage</td><td>&mdash;</td></tr>
        <tr><td>Dashboard Analytics</td><td>Full</td><td>Full</td><td>Full</td><td>&mdash;</td></tr>
      </tbody>
    </table>

    <h2>Web Cookie vs. Mobile Bearer Strategy</h2>
    <div class="cards">
      <div class="box">
        <h3>Web SPA (Cookie-Based)</h3>
        <ul>
          <li>Access &amp; refresh tokens stored in <code>HttpOnly; Secure; SameSite=Lax</code> cookies.</li>
          <li>CORS restricted to <code>CORS_ORIGINS</code> with credentials enabled.</li>
          <li>Protected against XSS token theft; pair with CSRF protection on state-changing routes.</li>
        </ul>
      </div>
      <div class="box">
        <h3>Mobile / CLI (Bearer Token)</h3>
        <ul>
          <li>Send <code>Authorization: Bearer &lt;accessToken&gt;</code> on protected requests.</li>
          <li>Short-lived access token (e.g. <code>15m-1h</code>) + rotating refresh token stored in secure keychain.</li>
          <li>Use <code>Idempotency-Key</code> header on mutating requests for safe mobile retries.</li>
        </ul>
      </div>
    </div>
  </main>
</body>
</html>`;
  }

  private async isDbConnected(): Promise<boolean> {
    try {
      await this.pool.query("SELECT 1");
      return true;
    } catch {
      return false;
    }
  }

  private escapeHtml(value: string): string {
    return value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }
}
