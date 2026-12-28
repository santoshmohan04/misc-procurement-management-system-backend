# Dependency security review (Phase 0)

> **Historical Phase 0 snapshot.** The audit command below ran before the backend
> moved to root. A root `npm ci` in Phase 6 still reported four high-severity
> package advisories, but a full `npm audit` was not rerun then. Treat the
> detailed affected versions and remediation notes below as the Phase 0
> evidence, not a live registry status. No automatic fix or upgrade was run.

## Evidence and exposure

Command: `npm --prefix nestjs-backend audit --json`. The npm registry reported
**4 high, 0 critical, 0 moderate, 0 low** package rows; the GitHub advisory
scan found **2 distinct underlying CVEs**. The other two npm rows are
propagation through `@prisma/config` and `prisma`.
`npm --prefix nestjs-backend audit --omit=dev --json` returned **0**
vulnerabilities. `npm --prefix nestjs-backend explain prisma` confirms
`prisma@6.19.3` is directly declared in `devDependencies`; it is not an
application runtime import. The active application imports `@prisma/client`,
whose current version is `6.19.3` and is not one of these findings. No
application source imports `deepmerge-ts` or `effect`.

| npm row | Resolved / affected range | Underlying advisory / fix | Exposure and risk |
| --- | --- | --- | --- |
| `deepmerge-ts` | `7.1.5`; affected `<8.0.0` | [CVE-2026-40345 / GHSA-ggr8-5vv4-36mx](https://github.com/advisories/GHSA-ggr8-5vv4-36mx), stack exhaustion merging recursive object graphs; fix `8.0.0+` | Transitive dev/CLI dependency of `@prisma/config`; not imported by runtime source. Affected when the vulnerable merge path processes hostile recursive input; no production HTTP exposure shown. |
| `effect` | `3.21.0`; affected `<=3.22.0` | [CVE-2026-121707 / GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw), ReDoS in `Schema.TemplateLiteral` compiled regex; fix `3.22.1+` | Transitive dev/CLI dependency of `@prisma/config`; not runtime-imported. Risk if a developer/CI process feeds attacker-controlled template patterns to that API; no production HTTP exposure shown. |
| `@prisma/config` | `6.19.3`; npm reports `>=6.13.0-dev.1` | Propagates `deepmerge-ts` and `effect`; not a third independent CVE | Pinned by `prisma@6.19.3`; direct overrides would bypass its exact pins and require compatibility tests. |
| `prisma` | `6.19.3`; npm range `6.13.0-dev.1 - 7.10.0` or `8.1.0-dev.1 - 8.1.0-dev.4` | Propagates `@prisma/config`; npm's suggested direct fix is `8.0.1` (major) | CLI/build/seed/migration tooling; used in `postinstall`, validation and Prisma commands. It is not evidence of production exposure in this checkout. |

## Fix options and risks (no upgrades applied)

- `prisma@7.10.1` and `@prisma/client@7.10.1` are published; CLI engines
  are `^20.19 || ^22.12 || >=24.0`. But published `@prisma/config@7.10.1`
  pins `deepmerge-ts@8.0.2` (clears one finding) and `effect@3.20.0` (still
  vulnerable). A Prisma 7 move alone is therefore **not** a verified complete
  fix; the other advisory would still need an approved compatible dependency
  resolution. It also changes the Prisma major line: verify generated client,
  schema configuration, migrations, and seed/ETL tooling together.
- npm suggests `prisma@8.0.1`; it is published and declares Node
  `^22.18.0 || ^24.11.0 || >=26.0.0`. Registry checks found no
  `@prisma/client@8.0.1` or `@prisma/config@8.0.1`; the 8 CLI package is
  described as a CLI for ORM/Composer/Developer Platform, with a different
  dependency set. Do not assume it is a drop-in replacement for the existing
  `@prisma/client` 6 generator or that `npm audit fix --force` is safe.
- Published patched transitive versions include `deepmerge-ts@8.0.0` and
  `effect@3.22.1`; an approved targeted override could be explored if it
  remains compatible with Prisma 6's exact pins. Do not apply a broad or
  forced override in Phase 0; test CLI/config parsing, Prisma generation,
  schema validation, build and tests before accepting it.
- Keep Prisma CLI/client major versions aligned if a migration is approved.
  Production-only audit is clean today; dev/CI/tooling risk remains. No
  manifests, lockfiles or dependency versions were changed in this review.
