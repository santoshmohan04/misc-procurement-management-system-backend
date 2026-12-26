# Architecture index

This index is not the full contract. Do not implement from this file alone; follow the artifact paths below.

## Implementation Guide

Global paths (relative to this index):

- `unit_graph.yaml`: read your unit, its source anchors, dependencies and shared refs; anchors are not rewrite targets.
- `migration_boundary.yaml`: implementation scope and frozen legacy boundary; Phase 0 only.
- `wire_contracts.yaml`: filter `unit` equal to assigned unit or `global`; preserve stability and semantic divergence.
- `shared_modules.yaml`: filter `used_by_units` for assigned unit; whitelist fields from that unit's shared refs.
- `cross_unit_state.yaml`: filter `writer.unit` or `reader.unit`; runtime confirmation is required when pairing is not matched.
- `seams.yaml`: filter `cut_between`; declared cuts are authoritative; frozen side must not be modified.
- `project-structure.md`, `tech-stack.md`, `data-model.md`: global evidence.

For each unit read `units/<unit>/behavior.yaml` (effects/branches/errors/transaction),
`units/<unit>/bindings.yaml` (framework wiring/config), and
`units/<unit>/unit_decomposition.yaml` (advisory splits only).

| Unit | Trigger | Exact unit artifacts |
| --- | --- | --- |
| auth | `/user`, `/forgot-password`, `/reset-password`; Nest `/api/v1/auth` | `units/auth/behavior.yaml`, `units/auth/bindings.yaml`, `units/auth/unit_decomposition.yaml` |
| suppliers | `/supplier`; Nest `/api/v1/suppliers` | `units/suppliers/behavior.yaml`, `units/suppliers/bindings.yaml`, `units/suppliers/unit_decomposition.yaml` |
| products | `/product`; Nest `/api/v1/products` | `units/products/behavior.yaml`, `units/products/bindings.yaml`, `units/products/unit_decomposition.yaml` |
| orders | `/order` and `/orderNew`; Nest `/api/v1/orders` | `units/orders/behavior.yaml`, `units/orders/bindings.yaml`, `units/orders/unit_decomposition.yaml` |
| delivery-advices | `/deliveryAdvice`; Nest `/api/v1/delivery-advices` | `units/delivery-advices/behavior.yaml`, `units/delivery-advices/bindings.yaml`, `units/delivery-advices/unit_decomposition.yaml` |
| payments | `/payment`; Nest `/api/v1/payments` | `units/payments/behavior.yaml`, `units/payments/bindings.yaml`, `units/payments/unit_decomposition.yaml` |
| dashboard | `/dashboard`; Nest `/api/v1/dashboard` | `units/dashboard/behavior.yaml`, `units/dashboard/bindings.yaml`, `units/dashboard/unit_decomposition.yaml` |
| system | `/`, `/health`, `/changelog`, `/auth-guide` | `units/system/behavior.yaml`, `units/system/bindings.yaml`, `units/system/unit_decomposition.yaml` |

Before DONE report: `artifacts_read`, `implemented_must_preserve`,
`unresolved_or_deferred`, and verification evidence (tests/build/runtime).
