# Data model

| Entity | Existing source and relationship |
| --- | --- |
| User | Legacy `migration-reference/models/user.model.js`: supplier string, password/refresh token; Nest Prisma user has supplier UUID, passwordHash and token tables. |
| Supplier | Legacy supplier model; Nest Supplier owns products/orders/delivery advices and linked users. |
| Product | Legacy `Product.image` and `supplierID` string; Nest product has `supplierId`, `imageUrl/imageKey`, unique supplier/item and order-item relation. |
| Order | Both old routes share `Order`; manager/supplier ObjectId, embedded items; Nest Order has UUID manager/supplier and separate OrderItem snapshots. |
| DeliveryAdvice | Legacy order/supplier/manager string IDs, quantity string, supplied total; Nest UUID FKs and calculated total/PoD metadata. |
| Payment | Legacy manager string and amount string; Nest amount Decimal, manager FK and optional order FK. |
| Bill | Legacy model/repository retained; `childId`, `item`, `totalBill`, `status`; no Nest counterpart. |
| Term | Legacy model/repository retained; `title`, `description`, `accept`, `userID`; no Nest counterpart. |
| RefreshToken / PasswordResetToken / AuditLog | Nest Prisma only; sessions, reset tokens and audit history. |

Prisma `schema.prisma` declares 10 models; only `manual_search_indexes.sql` is checked in under migrations. Nest order creation/stock decrement and audit writes are transactional.
