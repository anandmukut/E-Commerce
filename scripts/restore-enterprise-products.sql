-- ==============================================================================
-- Restore Enterprise Hardware Catalog & Balances
-- Currency: INR (₹)
-- ==============================================================================

-- 1. Remove old products & dependent records cleanly
DELETE FROM "order_items";
DELETE FROM "payments";
DELETE FROM "orders";
DELETE FROM "inventory";
DELETE FROM "products";

-- 2. Insert 8 Enterprise Hardware Products
INSERT INTO "products" ("id", "sku", "name", "slug", "description", "category", "price", "image_url", "is_active")
VALUES
    ('c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a31', 'SRV-APEX-750', 'ShopScale Apex R750 2U Rackmount Server', 'shopscale-apex-r750-2u-rackmount-server', 'Enterprise 2U dual-socket rack server with 64-core AMD EPYC, 256GB ECC DDR5 RAM, and redundant 1100W platinum hot-swap PSUs.', 'Enterprise Servers', 4299.99, 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=800&q=80', true),
    ('c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a32', 'NET-NXF-100G', 'NexusFlow 100GbE 32-Port Spine Switch', 'nexusflow-100gbe-32-port-spine-switch', 'Ultra-low latency datacenter leaf-spine switch with 32x 100GbE QSFP28 ports, hardware telemetry, and wire-speed L2/L3 forwarding.', 'Networking', 7850.00, 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=800&q=80', true),
    ('c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33', 'ACC-TSV-100', 'TensorScale V100 AI Inference Accelerator', 'tensorscale-v100-ai-inference-accelerator', 'High-throughput PCIe 5.0 neural processing unit engineered for real-time LLM inference, BF16 tensor ops, and KV-cache acceleration.', 'Accelerators & GPUs', 2499.50, 'https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?w=800&q=80', true),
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

-- 3. Insert Inventory Balances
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
