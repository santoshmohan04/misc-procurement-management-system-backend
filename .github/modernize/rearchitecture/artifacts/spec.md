# Feature Specification: Phase 0 migration readiness

**Feature Branch**: `app-modernisation`  
**Status**: Phase 0 inventory; not implementation authorization.

## Scope Baseline

- Discovery: all tracked legacy routes/controllers/services/repositories/models plus Nest controllers/services/Prisma/scripts/configuration.
- 45 legacy API operations across 2 mounts; 8 public surfaces grouped for architecture evidence; Bills/Terms are unwired and not retired.

## User Scenarios & Testing

- P1: A maintainer identifies the active backend and runs it from root or its package; verify build/lint/tests/schema and HTTP startup.
- P1: A migration engineer compares legacy and Nest endpoints, including old/new order and user gaps; verify inventory and parity.
- P2: A business owner determines Bills/Terms and user administration requirements before Phase 1; retain all legacy evidence.

## Requirements

- **REQ-001**: Nest must be the only active backend and have accurate package metadata.
- **REQ-002**: Legacy business code and ETL must remain accessible.
- **REQ-003**: The complete legacy API surface and differences must be documented.
- **REQ-004**: Bills and Terms must not be classified as obsolete without business confirmation.
- **REQ-005**: Active build/lint/tests/schema validation must be run and reported honestly.
- **REQ-006**: Production configuration and live records must remain untouched.
- **REQ-007**: Verify all 45 legacy operations against Nest and identify exactly three missing user-management operations.
- **REQ-008**: Document Bills/Terms business disposition and the distinct old/new order behavior without implementing unapproved changes.
- **REQ-009**: Review all npm advisory rows, distinguish production exposure, and document approved upgrade options without forcing them.
- **REQ-010**: Define a reconciliation contract for counts, relationships, inventory and financial totals without executing ETL.
- **REQ-011**: Verify archived manifests and active standalone installation/build independently.

## Key Entities

User, Supplier, Product, Order/OrderItem, DeliveryAdvice, Payment, Bill and Term.

## Success Criteria

- All 45 legacy operations are accounted for, including 3 absent user operations.
- 22 existing Nest tests and all requested static validations are reported with actual outcomes.
- No live data change; Phase 1 not started.
