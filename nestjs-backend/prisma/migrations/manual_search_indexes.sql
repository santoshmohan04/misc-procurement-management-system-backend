-- ============================================================================
-- PostgreSQL 18 Full-Text & Trigram (pg_trgm) Search Indexes
-- ============================================================================
-- Prisma does not natively express GIN + gin_trgm_ops or generated tsvector
-- indexes in schema.prisma. Apply this file inside a custom migration:
--
--   1. npx prisma migrate dev --create-only --name add_search_indexes
--   2. Append this SQL to the generated migration.sql
--   3. npx prisma migrate dev
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Trigram GIN indexes for fast ILIKE / similarity() search on orders
CREATE INDEX IF NOT EXISTS idx_orders_order_number_trgm
  ON orders USING GIN (order_number gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_orders_order_type_trgm
  ON orders USING GIN (order_type gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_orders_description_trgm
  ON orders USING GIN (description gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_orders_delivery_address_trgm
  ON orders USING GIN (delivery_address gin_trgm_ops);

-- Full-text GIN index on orders (replaces MongoDB OrderSchema.index text index)
CREATE INDEX IF NOT EXISTS idx_orders_fts
  ON orders USING GIN (
    to_tsvector(
      'english',
      coalesce(order_number, '') || ' ' ||
      coalesce(order_type, '') || ' ' ||
      coalesce(description, '') || ' ' ||
      coalesce(delivery_address, '')
    )
  );

-- Trigram GIN indexes for fast ILIKE / similarity() search on products
CREATE INDEX IF NOT EXISTS idx_products_title_trgm
  ON products USING GIN (title gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_products_item_name_trgm
  ON products USING GIN (item_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_products_item_brand_trgm
  ON products USING GIN (item_brand gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_products_description_trgm
  ON products USING GIN (description gin_trgm_ops);

-- Full-text GIN index on products (active non-deleted rows)
CREATE INDEX IF NOT EXISTS idx_products_fts
  ON products USING GIN (
    to_tsvector(
      'english',
      coalesce(title, '') || ' ' ||
      coalesce(item_name, '') || ' ' ||
      coalesce(item_brand, '') || ' ' ||
      coalesce(description, '')
    )
  )
  WHERE deleted_at IS NULL;
