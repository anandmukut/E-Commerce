import { PrismaClient, Role, OrderStatus, PaymentProvider, PaymentStatus, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting ShopScale database seeding...');

  // ==========================================================================
  // 1. Clean existing records (in dependency order)
  // ==========================================================================
  console.log('🧹 Cleaning existing data...');
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.inventory.deleteMany();
  await prisma.product.deleteMany();
  await prisma.user.deleteMany();

  // ==========================================================================
  // 2. Seed Users
  // ==========================================================================
  console.log('👤 Seeding test users...');
  const salt = await bcrypt.genSalt(10);
  const adminPasswordHash = await bcrypt.hash('Admin@ShopScale2026!', salt);
  const alicePasswordHash = await bcrypt.hash('AliceSecurePass123!', salt);
  const bobPasswordHash = await bcrypt.hash('BobSecurePass123!', salt);

  const admin = await prisma.user.create({
    data: {
      name: 'Platform Administrator',
      email: 'admin@shopscale.io',
      passwordHash: adminPasswordHash,
      role: Role.ADMIN,
    },
  });

  const alice = await prisma.user.create({
    data: {
      name: 'Alice Johnson',
      email: 'alice@shopscale.io',
      passwordHash: alicePasswordHash,
      role: Role.CUSTOMER,
    },
  });

  const bob = await prisma.user.create({
    data: {
      name: 'Bob Smith',
      email: 'bob@shopscale.io',
      passwordHash: bobPasswordHash,
      role: Role.CUSTOMER,
    },
  });

  console.log(`✅ Seeded 3 users: 1 Admin (${admin.email}), 2 Customers (${alice.email}, ${bob.email})`);

  // ==========================================================================
  // 3. Seed Products & Initial Inventory
  // ==========================================================================
  console.log('📦 Seeding products and inventory balances...');

  const productsData = [
    {
      sku: 'SRV-APEX-750',
      name: 'ShopScale Apex R750 2U Rackmount Server',
      slug: 'shopscale-apex-r750-2u-rackmount-server',
      description: 'Enterprise 2U dual-socket rack server with 64-core AMD EPYC, 256GB ECC DDR5 RAM, and redundant 1100W platinum hot-swap PSUs.',
      category: 'Enterprise Servers',
      price: new Prisma.Decimal('4299.99'),
      imageUrl: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=800&q=80',
      isActive: true,
      initialStock: 45,
    },
    {
      sku: 'NET-NXF-100G',
      name: 'NexusFlow 100GbE 32-Port Spine Switch',
      slug: 'nexusflow-100gbe-32-port-spine-switch',
      description: 'Ultra-low latency datacenter leaf-spine switch with 32x 100GbE QSFP28 ports, hardware telemetry, and wire-speed L2/L3 forwarding.',
      category: 'Networking',
      price: new Prisma.Decimal('7850.00'),
      imageUrl: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=800&q=80',
      isActive: true,
      initialStock: 18,
    },
    {
      sku: 'ACC-TSV-100',
      name: 'TensorScale V100 AI Inference Accelerator',
      slug: 'tensorscale-v100-ai-inference-accelerator',
      description: 'High-throughput PCIe 5.0 neural processing unit engineered for real-time LLM inference, BF16 tensor ops, and KV-cache acceleration.',
      category: 'Accelerators & GPUs',
      price: new Prisma.Decimal('2499.50'),
      imageUrl: 'https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?w=800&q=80',
      isActive: true,
      initialStock: 50,
    },
    {
      sku: 'STO-NVM-30TB',
      name: 'NVMe Over Fabric 30TB Flash Storage Array',
      slug: 'nvme-over-fabric-30tb-flash-storage-array',
      description: 'Sub-millisecond NVMe-oF array providing 30TB usable enterprise flash storage with hardware AES-256 encryption.',
      category: 'Storage Solutions',
      price: new Prisma.Decimal('5600.00'),
      imageUrl: 'https://images.unsplash.com/photo-1597852074816-d933c4d2b988?w=800&q=80',
      isActive: true,
      initialStock: 25,
    },
    {
      sku: 'SEC-VAULT-HSM',
      name: 'SecureVault Hardware Security Module (HSM)',
      slug: 'securevault-hardware-security-module-hsm',
      description: 'FIPS 140-3 Level 4 certified physical crypto module for root-key generation, tokenization, and digital signature acceleration.',
      category: 'Security Hardware',
      price: new Prisma.Decimal('3150.00'),
      imageUrl: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=800&q=80',
      isActive: true,
      initialStock: 40,
    },
    {
      sku: 'WKS-DF-64C',
      name: 'DevForge Threadripper PRO 64-Core Station',
      slug: 'devforge-threadripper-pro-64-core-station',
      description: 'Liquid-cooled engineering workstation for container orchestration testing, kernel compilation, and heavy CAD simulations.',
      category: 'Developer Workstations',
      price: new Prisma.Decimal('6200.00'),
      imageUrl: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?w=800&q=80',
      isActive: true,
      initialStock: 12,
    },
    {
      sku: 'INF-CDU-500',
      name: 'Direct-to-Chip Liquid Cooling Distribution Unit',
      slug: 'direct-to-chip-liquid-cooling-distribution-unit',
      description: 'Closed-loop 500kW rack CDU distribution manifold designed to maintain thermal equilibrium for hyper-dense GPU clusters.',
      category: 'Cooling & Infrastructure',
      price: new Prisma.Decimal('1850.00'),
      imageUrl: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&q=80',
      isActive: true,
      initialStock: 30,
    },
    {
      sku: 'PWR-TP-10K',
      name: 'TitanPower 10kVA Online Modular UPS',
      slug: 'titanpower-10kva-online-modular-ups',
      description: 'Zero-transfer double-conversion UPS rack unit offering N+1 power redundancy with hot-swappable battery modules.',
      category: 'Power & Reliability',
      price: new Prisma.Decimal('3400.00'),
      imageUrl: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800&q=80',
      isActive: true,
      initialStock: 20,
    },
  ];

  const createdProducts: Array<any> = [];

  for (const item of productsData) {
    const { initialStock, ...productFields } = item;
    const product = await prisma.product.create({
      data: {
        ...productFields,
        inventory: {
          create: {
            availableStock: initialStock,
            reservedStock: 0,
            version: 1, // initial optimistic lock version
          },
        },
      },
      include: {
        inventory: true,
      },
    });
    createdProducts.push(product);
  }

  console.log(`✅ Seeded ${createdProducts.length} products with associated inventory records`);

  // ==========================================================================
  // 4. Seed Sample Orders & Order Items
  // ==========================================================================
  console.log('🛍 Seeding sample orders, order items, and payments...');

  // Order 1: Completed & Paid Order for Alice
  const p1 = createdProducts[0]; // Server
  const p3 = createdProducts[2]; // AI Accelerator
  const aliceOrderTotal = p1.price.plus(p3.price);

  const order1 = await prisma.order.create({
    data: {
      userId: alice.id,
      totalAmount: aliceOrderTotal,
      status: OrderStatus.PAID,
      shippingAddress: {
        recipient: 'Alice Johnson',
        street: '100 Silicon Boulevard, Suite 400',
        city: 'San Francisco',
        state: 'CA',
        postalCode: '94105',
        country: 'USA',
      },
      items: {
        create: [
          {
            productId: p1.id,
            quantity: 1,
            priceAtPurchase: p1.price,
          },
          {
            productId: p3.id,
            quantity: 1,
            priceAtPurchase: p3.price,
          },
        ],
      },
      payment: {
        create: {
          transactionId: `tx_mock_${Date.now()}_001`,
          provider: PaymentProvider.MOCK_GATEWAY,
          amount: aliceOrderTotal,
          status: PaymentStatus.SUCCESS,
          idempotencyKey: `idemp_${alice.id}_order_1`,
        },
      },
    },
    include: {
      items: true,
      payment: true,
    },
  });

  // Order 2: Pending Order for Bob
  const p2 = createdProducts[1]; // Switch
  const bobOrderTotal = p2.price;

  const order2 = await prisma.order.create({
    data: {
      userId: bob.id,
      totalAmount: bobOrderTotal,
      status: OrderStatus.PENDING,
      shippingAddress: {
        recipient: 'Bob Smith',
        street: '42 Enterprise Way, Building B',
        city: 'Austin',
        state: 'TX',
        postalCode: '78701',
        country: 'USA',
      },
      items: {
        create: [
          {
            productId: p2.id,
            quantity: 1,
            priceAtPurchase: p2.price,
          },
        ],
      },
    },
    include: {
      items: true,
    },
  });

  console.log(`✅ Seeded 2 sample orders:`);
  console.log(`   - Order 1 (PAID): ${order1.id} for ${alice.email} (₹${order1.totalAmount})`);
  console.log(`   - Order 2 (PENDING): ${order2.id} for ${bob.email} (₹${order2.totalAmount})`);

  console.log('🎉 Seeding successfully completed!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
