# MongoDB to PostgreSQL reconciliation contract

This is a proposed migration contract, **not an executed migration**. Current
evidence: `scripts/migrate-mongo-to-postgres.ts`, legacy models
in `migration-reference/models/`, and `prisma/schema.prisma`.
No source/target database was accessed, migrated, seeded or modified.
The script still has the issues below; the current checkout does not have a
Prisma baseline migration. See [readiness](MIGRATION_READINESS.md) and the
[audit](AUDIT_REPORT.md) for sequencing and other blockers.

## Required ETL fixes before relying on a report

| Area | Current behavior / source | Required fix and evidence |
| --- | --- | --- |
| Passwords / sessions | Lines 281-297 copy `doc.password` or `MIGRATED_RESET_REQUIRED`; existing target users are updated without changing their password. `AuthService.login` line 132 only calls `argon2.verify`. Legacy bcrypt hashes and refresh JWTs are not compatible. | Choose explicit bcrypt-to-Argon2 lazy upgrade (approved dependency and tests) or mandatory reset; do not pass unknown hash formats to Argon2. Detect supported bcrypt and Argon2 formats, handle missing/invalid hashes, preserve existing target policy on rerun, and revoke/reissue sessions. Never report passwords/token values. |
| Supplier references | Lines 268-294, 310-317, 390-404, 487-493: exact string ID matches only; legacy user `supplier` may be `"Supplier N"` (seed), legacy order `supplier` can be a manager user ID from `/order`, product/advice use string IDs. | Build an explicit crosswalk for user, product, order and advice references; accept approved supplier-name/seed aliases only with a unique match; surface ambiguous and missing references. Resolve old order misassignments with business evidence, not guessed IDs. |
| ID conflicts / reruns | Supplier/user email, product `(supplierId,itemName)`, advice `(orderId,description)`, payment `paymentName`, and order `MIG-<last 8 Mongo ID chars>` are upsert keys. Predicted IDs are recorded before upsert and are not replaced by the actual target ID. | Report predicted vs actual IDs; record aliases and conflicts; fail or quarantine ambiguous natural-key collisions; use stable full source ID mapping and explicit rerun semantics. Distinguish inserted, updated, unchanged and skipped records; never use a predicted ID for FK writes when it differs from target. |
| Product images | Lines 320-353: HTTP(S) URLs are retained; all other nonempty strings only receive key `migrated/<mongoId>`. No object bytes are uploaded. | Classify HTTP(S), data URI/base64, raw base64, empty and invalid values. Transfer approved bytes to object storage with MIME/size policy, deterministic key, checksum and verification; preserve original URL when appropriate. Report failure and never claim an upload exists merely because a key was written. |
| Duplicate orders | Lines 364-388: combines `orders` and optional `ordernews`; dedup signature is manager/supplier/description/required-date, even within `orders`. It ignores ID, items, status and address; first record wins, duplicate IDs have no alias and dependents can orphan. Missing/failed optional collection is silently swallowed. | Verify whether `ordernews` exists; distinguish same logical order across collections from legitimate distinct orders; require same source ID or approved evidence, compare conflicting fields/items, and record all source IDs as aliases. Separate unknown duplicates for review. Surface optional collection read failures except a verified absence. |
| Order items / inventory | Lines 449-474: unknown product is silently skipped; repeated product rows can overwrite each other; `qtyAvailable` is omitted; `unitPriceSnapshot` is `0.00` on insert and is not updated on rerun; `qty` and delivered quantities are coerced with `Number`. | Count embedded items separately; preserve approved quantity values and availability mapping; distinguish unavailable historical price from known price. Use approved price source or explicit unknown policy (do not fabricate zero). Preserve source order-item IDs if present; reconcile repeated product rows and stock baselines without decrementing migrated stock a second time. |
| Delivery / payment data | Lines 486-575: skipped delivery/payment relationships are counted but not warned. Delivery quantity is parsed and `0`/invalid becomes `1`; payment status/type fall back silently and payment `orderId` is not imported. Mongo `Payment` has no order reference. | Record invalid fields and relationship failures with source IDs; preserve valid zero, missing vs invalid, and approved mappings; do not infer payment/order links from names without business evidence. Handle duplicate descriptions/names and target key collisions. |
| Numeric/enum conversion | Lines 88-138: unknown role defaults SITE_MANAGER, department OTHER, approval PENDING, status PLACED, availability PENDING, payment type BANK_TRANSFER/status PENDING; invalid/negative amounts become zero; JS `Number` sums monetary values. | Classify unknown values and fail/quarantine where business approval is needed (especially roles, financial data and statuses). Preserve exact decimal strings, use decimal arithmetic, and record precision/negative/invalid exceptions rather than silently coercing them. |
| Dry run / totals | Lines 577-605: dry-run copies Mongo sums to PostgreSQL fields and reports `matched:true`; live aggregates include all target rows, not just the migrated cohort. `migratedCount` increments for dry-run candidates. | Define `dryRun` as read-only/source planning; use `null`/`not_checked` for unqueried target measures, never copy source totals. Support explicit read-only target comparison when approved; filter target rows to the migration cohort and separately report entire target totals. Distinguish planned, inserted, updated, unchanged and skipped. |
| Timestamps / schema | Mongo User/Supplier/Product/Order/Advice do not declare timestamps; Payment does. Target defaults currently generate `createdAt/updatedAt` and missing dates default to now. | Preserve source timestamps when present, report absent source dates as unavailable, and approve defaults separately. Do not claim source/target timestamp equality where source never recorded them. |
| Bills / Terms | Current `stats`/`idMapping` and ETL only cover suppliers, users, products, orders, advices and payments; no Bills/Terms. | Decide retain, archive, migrate or explicitly retire with business signoff. Inventory actual Mongo collection names/counts before deciding; do not assume collections exist or are empty. |

## Required reconciliation report

Use a stable report per run. Counts and sums must be independently measured;
`0` means measured zero, `null` means unavailable/not checked, and a dry run
must not mark a target as matched when it was not read.

| Report section | Required fields / checks |
| --- | --- |
| Run and provenance | `runId`, `mode` (`dry-run`/approved execution), start/end, source/target identifiers without credentials, source snapshot/point-in-time, schema/ETL version, target cohort/filter, operator/approval reference, status `PASS/FAIL/NOT_CHECKED`, warnings/errors with record IDs. |
| Collection counts | For suppliers, users, products, orders, order items, delivery advices, payments and, when in scope, Bills/Terms: source count, target cohort count, entire target count, planned/inserted/updated/unchanged/skipped/duplicate/quarantined counts, delta and reason. Report `orders` and `ordernews` separately plus merged/retained/alias counts. |
| Crosswalk / identity | Per entity: source collection/ID, target UUID, actual vs predicted ID, alias IDs, natural key, resolution (`new`, `existing`, `conflict`, `unresolved`), duplicate keys and collisions. Include existing-target conflicts and deduplicated order aliases used by dependent records. |
| Relationships | User-to-supplier; product-to-supplier; order-to-manager/supplier; order item-to-order/product; advice-to-order/supplier/manager; payment-to-manager and optional order (source relation absent); Bill child/Term user if business includes them. Report orphans, unresolved, ambiguous and target FK failures; verify all non-null target FKs resolve and record nulls/unknowns explicitly. |
| Inventory | Product `availableQty` and `inStock` per product, supplier and global; order item quantities requested, available (when historically known), delivered; advice quantity; totals and deltas. Keep `qtyAvailable` null/unknown if no source quantity exists (do not infer from availability label). Compare stock baseline separately from post-migration operational decrements; flag negative/invalid quantities and stock/status inconsistencies. |
| Financial totals | Exact decimal: catalog sum of unit prices (not inventory value), inventory value `sum(availableQty × price)`, order line totals `sum(qty × approved unit-price snapshot)`, delivery stored totals vs `unitPrice × quantity`, and payment amounts grouped by status/type plus grand total. Compare source, migrated cohort and whole target; report deltas, precision loss, negative/invalid/duplicate values and unknown historical prices. No currency field exists: confirm the currency policy rather than infer it. Keep paid/pending/failed distinct; never equate payments with deliveries or catalog prices. |
| Images / files | Source URL/data/empty/invalid counts; approved upload count; target URL/key count; per-file object existence, MIME/size/checksum and failures. Do not call a non-HTTP source value migrated solely because a key exists. |
| Identity / auth | Bcrypt/Argon2/unknown/missing hash counts, reset-required counts, supplier-linked user counts and session policy; never include passwords, tokens or email payloads in the report. |
| Exceptions and gates | Every warning/error with entity, source ID, field, reason and action (`skip`, `quarantine`, `manual`, `retry`); approved exception count; any unresolved critical mismatch blocks signoff. Provide checksum/record sample and a rerun comparison. |

### Example shape (no measured values)

```json
{
  "runId": "operator-provided",
  "mode": "dry-run",
  "status": "NOT_CHECKED",
  "collections": {
    "orders": {
      "source": null, "targetCohort": null, "targetAll": null,
      "planned": null, "inserted": null, "updated": null, "unchanged": null,
      "skipped": null, "duplicates": null, "quarantined": null, "delta": null
    }
  },
  "relationships": { "orphanOrderItems": null, "unresolvedSuppliers": null },
  "inventory": { "availableQty": {"source": null, "target": null, "delta": null} },
  "financial": {
    "currencyPolicy": "business confirmation required",
    "paymentAmount": {"source": null, "targetCohort": null, "targetAll": null, "delta": null}
  },
  "images": {"sourceBytes": null, "verifiedObjects": null},
  "crosswalk": [], "warnings": [], "approvedExceptions": []
}
```

Acceptance for a future execution: record counts reconcile after documented
exclusions; all required relationships resolve; all approved inventory and
financial deltas are zero or explicitly signed off; no unresolved critical
warnings; images verified where required; rerun produces no unintended
duplicates or overwrites. PostgreSQL setup and actual execution are outside
this Phase 0 review.
