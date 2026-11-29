-- ============================================================================
-- ShopScale Production Relational Database Initialization
-- Matches Prisma Schema definitions for PostgreSQL
-- ============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Create Enums
DO $$ BEGIN
    CREATE TYPE "Role" AS ENUM ('CUSTOMER', 'ADMIN');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'PAID', 'PROCESSING', 'SHIPPED', 'CANCELLED', 'FAILED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "PaymentProvider" AS ENUM ('MOCK_GATEWAY', 'STRIPE', 'RAZORPAY');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "PaymentStatus" AS ENUM ('INITIATED', 'SUCCESS', 'FAILED', 'REFUNDED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. Create Users Table
CREATE TABLE IF NOT EXISTS "users" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "name" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255) UNIQUE NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'CUSTOMER',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "users_email_idx" ON "users"("email");
CREATE INDEX IF NOT EXISTS "users_role_idx" ON "users"("role");

-- 3. Create Products Table
CREATE TABLE IF NOT EXISTS "products" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "sku" VARCHAR(100) UNIQUE NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "slug" VARCHAR(255) UNIQUE NOT NULL,
    "description" TEXT,
    "category" VARCHAR(100) NOT NULL,
    "price" DECIMAL(12, 2) NOT NULL,
    "image_url" VARCHAR(1024),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "products_sku_idx" ON "products"("sku");
CREATE INDEX IF NOT EXISTS "products_slug_idx" ON "products"("slug");
CREATE INDEX IF NOT EXISTS "products_category_idx" ON "products"("category");
CREATE INDEX IF NOT EXISTS "products_is_active_idx" ON "products"("is_active");

-- 4. Create Inventory Table (with optimistic locking version)
CREATE TABLE IF NOT EXISTS "inventory" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "product_id" UUID UNIQUE NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
    "available_stock" INTEGER NOT NULL DEFAULT 0,
    "reserved_stock" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "inventory_product_id_idx" ON "inventory"("product_id");

-- 5. Create Orders Table
CREATE TABLE IF NOT EXISTS "orders" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
    "total_amount" DECIMAL(12, 2) NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "shipping_address" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "orders_user_id_idx" ON "orders"("user_id");
CREATE INDEX IF NOT EXISTS "orders_status_idx" ON "orders"("status");
CREATE INDEX IF NOT EXISTS "orders_created_at_idx" ON "orders"("created_at");

-- 6. Create Order Items Table
CREATE TABLE IF NOT EXISTS "order_items" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "order_id" UUID NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
    "product_id" UUID NOT NULL REFERENCES "products"("id") ON DELETE RESTRICT,
    "quantity" INTEGER NOT NULL,
    "price_at_purchase" DECIMAL(12, 2) NOT NULL
);

CREATE INDEX IF NOT EXISTS "order_items_order_id_idx" ON "order_items"("order_id");
CREATE INDEX IF NOT EXISTS "order_items_product_id_idx" ON "order_items"("product_id");

-- 7. Create Payments Table
CREATE TABLE IF NOT EXISTS "payments" (
    "id" UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    "order_id" UUID UNIQUE NOT NULL REFERENCES "orders"("id") ON DELETE RESTRICT,
    "transaction_id" VARCHAR(255) UNIQUE NOT NULL,
    "provider" "PaymentProvider" NOT NULL DEFAULT 'MOCK_GATEWAY',
    "amount" DECIMAL(12, 2) NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'INITIATED',
    "idempotency_key" VARCHAR(255) UNIQUE NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "payments_transaction_id_idx" ON "payments"("transaction_id");
CREATE INDEX IF NOT EXISTS "payments_idempotency_key_idx" ON "payments"("idempotency_key");
CREATE INDEX IF NOT EXISTS "payments_status_idx" ON "payments"("status");
CREATE INDEX IF NOT EXISTS "payments_created_at_idx" ON "payments"("created_at");

-- ============================================================================
-- Initial Seed Data
-- ============================================================================

-- Users (bcrypt hash for: Admin@ShopScale2026!, AliceSecurePass123!)
INSERT INTO "users" ("id", "name", "email", "password_hash", "role")
VALUES
    ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Platform Administrator', 'admin@shopscale.io', '$2a$10$wK1VqJz4x6X2G1v6M/05m.f9c4l3S0e4G8x3B1w2N5v7k9P1q3Z8e', 'ADMIN'),
    ('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22', 'Alice Johnson', 'alice@shopscale.io', '$2a$10$wK1VqJz4x6X2G1v6M/05m.f9c4l3S0e4G8x3B1w2N5v7k9P1q3Z8e', 'CUSTOMER')
ON CONFLICT ("email") DO NOTHING;

-- Products & Inventory (High-Performance Hardware Catalog)
INSERT INTO "products" ("id", "sku", "name", "slug", "description", "category", "price", "image_url", "is_active")
VALUES
    ('c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a31', 'SRV-APEX-750', 'ShopScale Apex R750 2U Rackmount Server', 'shopscale-apex-r750-2u-rackmount-server', 'Enterprise 2U dual-socket rack server with 64-core AMD EPYC, 256GB ECC DDR5 RAM', 'Enterprise Servers', 4299.99, 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=800&q=80', true),
    ('c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a32', 'NET-NXF-100G', 'NexusFlow 100GbE 32-Port Spine Switch', 'nexusflow-100gbe-32-port-spine-switch', 'Ultra-low latency datacenter leaf-spine switch with 32x 100GbE QSFP28 ports', 'Networking', 7850.00, 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=800&q=80', true),
    ('c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33', 'ACC-TSV-100', 'TensorScale V100 AI Inference Accelerator', 'tensorscale-v100-ai-inference-accelerator', 'High-throughput PCIe 5.0 neural processing unit for real-time LLM inference', 'Accelerators & GPUs', 2499.50, 'https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?w=800&q=80', true),
    ('c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a34', 'STO-NVM-30TB', 'NVMe Over Fabric 30TB Flash Storage Array', 'nvme-over-fabric-30tb-flash-storage-array', 'Sub-millisecond NVMe-oF array providing 30TB usable enterprise flash storage with hardware AES-256 encryption.', 'Storage Solutions', 5600.00, 'https://images.unsplash.com/photo-1597852074816-d933c4d2b988?w=800&q=80', true),
    ('c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a35', 'SEC-VAULT-HSM', 'SecureVault Hardware Security Module (HSM)', 'securevault-hardware-security-module-hsm', 'FIPS 140-3 Level 4 certified physical crypto module for root-key generation, tokenization, and digital signature acceleration.', 'Security Hardware', 3150.00, 'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=800&q=80', true),
    ('c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a36', 'WKS-DF-64C', 'DevForge Threadripper PRO 64-Core Station', 'devforge-threadripper-pro-64-core-station', 'Liquid-cooled engineering workstation for container orchestration testing, kernel compilation, and heavy CAD simulations.', 'Developer Workstations', 6200.00, 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?w=800&q=80', true),
    ('c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a37', 'INF-CDU-500', 'Direct-to-Chip Liquid Cooling Distribution Unit', 'direct-to-chip-liquid-cooling-distribution-unit', 'Closed-loop 500kW rack CDU distribution manifold designed to maintain thermal equilibrium for hyper-dense GPU clusters.', 'Cooling & Infrastructure', 1850.00, 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&q=80', true),
    ('c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a38', 'PWR-TP-10K', 'TitanPower 10kVA Online Modular UPS', 'titanpower-10kva-online-modular-ups', 'Zero-transfer double-conversion UPS rack unit offering N+1 power redundancy with hot-swappable battery modules.', 'Power & Reliability', 3400.00, 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800&q=80', true)
ON CONFLICT ("sku") DO UPDATE SET
    "name" = EXCLUDED."name",
    "slug" = EXCLUDED."slug",
    "description" = EXCLUDED."description",
    "category" = EXCLUDED."category",
    "price" = EXCLUDED."price",
    "image_url" = EXCLUDED."image_url",
    "is_active" = EXCLUDED."is_active";

INSERT INTO "inventory" ("id", "product_id", "available_stock", "reserved_stock", "version")
VALUES
    ('d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a41', 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a31', 35, 0, 1),
    ('d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a42', 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a32', 18, 0, 1),
    ('d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a43', 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33', 50, 0, 1),
    ('d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a44', 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a34', 25, 0, 1),
    ('d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a45', 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a35', 40, 0, 1),
    ('d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a46', 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a36', 12, 0, 1),
    ('d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a47', 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a37', 30, 0, 1),
    ('d0eebc99-9c0b-4ef8-bb6d-6bb9bd380a48', 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a38', 20, 0, 1)
ON CONFLICT ("product_id") DO UPDATE SET
    "available_stock" = EXCLUDED."available_stock",
    "reserved_stock" = EXCLUDED."reserved_stock";
