/**
 * ==============================================================================
 * ShopScale Supermarket Catalog Seeder Script
 * ==============================================================================
 * Populates 21 authentic supermarket items across 6 categories (Sweets, Dairy,
 * Snacks, Staples, Fruits & Vegetables, Household) with Indian Rupee (₹) pricing.
 * ==============================================================================
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost';

const SUPERMARKET_PRODUCTS = [
  // 1. Sweets & Desserts
  {
    sku: 'SWT-GULAB-1KG',
    name: 'Royal Gulab Jamun (1kg Tin)',
    category: 'Sweets & Desserts',
    price: 320.0,
    initialStock: 50,
    description: 'Soft, melt-in-mouth milk-solid dumplings soaked in traditional cardamom-infused saffron sugar syrup.',
    imageUrl: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=800&q=80',
  },
  {
    sku: 'SWT-KAJU-500G',
    name: 'Premium Kaju Katli (500g Box)',
    category: 'Sweets & Desserts',
    price: 450.0,
    initialStock: 40,
    description: 'Authentic diamond-cut cashew fudge made with premium Goan cashews and pure edible silver vark.',
    imageUrl: 'https://images.unsplash.com/photo-1599785209707-a456fc1337bb?w=800&q=80',
  },
  {
    sku: 'SWT-RASGULLA-1KG',
    name: 'Bikaji Spongy Rasgulla (1kg)',
    category: 'Sweets & Desserts',
    price: 260.0,
    initialStock: 35,
    description: 'Traditional spongy cottage-cheese dumplings simmered in light sweet syrup for authentic Kolkata taste.',
    imageUrl: 'https://images.unsplash.com/photo-1541781774459-bb2af2f05b55?w=800&q=80',
  },
  {
    sku: 'SWT-MOTICHOOR-500G',
    name: 'Desi Ghee Motichoor Laddoo (500g)',
    category: 'Sweets & Desserts',
    price: 380.0,
    initialStock: 45,
    description: 'Golden gram flour pearls slow-fried in pure cow ghee, flavored with saffron and pistachios.',
    imageUrl: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=800&q=80',
  },

  // 2. Dairy & Breakfast
  {
    sku: 'DAI-AMUL-GHEE-1L',
    name: 'Amul Pure Cow Ghee (1 Litre)',
    category: 'Dairy & Breakfast',
    price: 650.0,
    initialStock: 60,
    description: 'Rich aromatic granular golden ghee made from fresh cow milk, perfect for daily cooking, rotis, and sweets.',
    imageUrl: 'https://images.unsplash.com/photo-1631451095765-2c91616fc9e6?w=800&q=80',
  },
  {
    sku: 'DAI-AMUL-MILK-1L',
    name: 'Amul Gold Full Cream Fresh Milk (2 x 500ml)',
    category: 'Dairy & Breakfast',
    price: 66.0,
    initialStock: 100,
    description: 'Pasteurized homogenized high-cream fresh milk rich in protein and calcium for daily family wellness.',
    imageUrl: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=800&q=80',
  },
  {
    sku: 'DAI-PANEER-500G',
    name: 'Fresh Malai Paneer (500g Block)',
    category: 'Dairy & Breakfast',
    price: 195.0,
    initialStock: 40,
    description: 'Ultra-soft, vacuum-sealed cottage cheese crafted from pure whole milk, ideal for curries, gravies, and tikka.',
    imageUrl: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=800&q=80',
  },
  {
    sku: 'DAI-AMUL-BUTTER-500G',
    name: 'Amul Salted Butter (500g Brick)',
    category: 'Dairy & Breakfast',
    price: 275.0,
    initialStock: 55,
    description: 'The classic Utterly Butterly Delicious salted table butter, churned from pure cow and buffalo cream.',
    imageUrl: 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=800&q=80',
  },

  // 3. Snacks & Beverages
  {
    sku: 'SNK-ALOO-BHUJIA-1KG',
    name: 'Haldirams Aloo Bhujia Namkeen (1kg Pouch)',
    category: 'Snacks & Beverages',
    price: 240.0,
    initialStock: 70,
    description: 'Crispy, spicy potato and gram flour noodles tossed in authentic mint and traditional Indian spice seasoning.',
    imageUrl: 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=800&q=80',
  },
  {
    sku: 'BEV-TATA-TEA-1KG',
    name: 'Tata Tea Gold Royal Blend (1kg)',
    category: 'Snacks & Beverages',
    price: 480.0,
    initialStock: 45,
    description: 'Rich blend of aromatic Assam orthodox tea leaves and gently rolled long Darjeeling tea leaves.',
    imageUrl: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=800&q=80',
  },
  {
    sku: 'SNK-DRYFRUITS-500G',
    name: 'Royal California Almonds & Cashews (500g)',
    category: 'Snacks & Beverages',
    price: 550.0,
    initialStock: 50,
    description: 'Crispy hand-sorted jumbo almonds and rich whole cashews vacuum-sealed for daily energy snacking.',
    imageUrl: 'https://images.unsplash.com/photo-1508061252445-535e5f435f33?w=800&q=80',
  },
  {
    sku: 'BEV-MANGO-JUICE-2L',
    name: 'Real Alphonso Mango Pulp Juice (2L Pack)',
    category: 'Snacks & Beverages',
    price: 155.0,
    initialStock: 65,
    description: 'Sweet, refreshing juice extracted from hand-picked Ratnagiri Alphonso mangoes with vitamins.',
    imageUrl: 'https://images.unsplash.com/photo-1546173159-315724a31696?w=800&q=80',
  },

  // 4. Staples & Grains
  {
    sku: 'STP-BASMATI-5KG',
    name: 'Daawat Rozana Super Basmati Rice (5kg Bag)',
    category: 'Staples & Grains',
    price: 425.0,
    initialStock: 80,
    description: 'Long, aromatic aged basmati grains that cook into fluffy, non-sticky rice for biryanis and pulao.',
    imageUrl: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=800&q=80',
  },
  {
    sku: 'STP-AASHIRVAAD-10KG',
    name: 'Aashirvaad Shudh Chakki Wheat Atta (10kg)',
    category: 'Staples & Grains',
    price: 465.0,
    initialStock: 75,
    description: '100% whole grain wheat flour ground through traditional chakki stones for soft, nutrient-rich rotis.',
    imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=800&q=80',
  },
  {
    sku: 'STP-TOOR-DAL-1KG',
    name: 'Organic Unpolished Toor Arhar Dal (1kg)',
    category: 'Staples & Grains',
    price: 175.0,
    initialStock: 90,
    description: 'Naturally sun-dried, pesticide-free pigeon peas rich in dietary fiber and essential plant protein.',
    imageUrl: 'https://images.unsplash.com/photo-1585994192701-f1a505c817ea?w=800&q=80',
  },
  {
    sku: 'STP-FORTUNE-OIL-1L',
    name: 'Fortune Sunlite Refined Sunflower Oil (1L)',
    category: 'Staples & Grains',
    price: 138.0,
    initialStock: 85,
    description: 'Light, heart-healthy refined cooking oil enriched with vitamins A, D & E for healthy family meals.',
    imageUrl: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=800&q=80',
  },

  // 5. Fruits & Vegetables
  {
    sku: 'FRU-KASHMIR-APPLE-1KG',
    name: 'Crisp Kashmiri Red Apples (1kg Box)',
    category: 'Fruits & Vegetables',
    price: 180.0,
    initialStock: 40,
    description: 'Sweet, crunchy, ruby-red orchard apples hand-picked and sorted from the valleys of Kashmir.',
    imageUrl: 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=800&q=80',
  },
  {
    sku: 'VEG-NASHIK-ONION-5KG',
    name: 'Farm Fresh Nashik Red Onions (5kg Net)',
    category: 'Fruits & Vegetables',
    price: 190.0,
    initialStock: 50,
    description: 'Pungent, dry, premium-grade red onions sourced directly from Maharashtra farmer cooperatives.',
    imageUrl: 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?w=800&q=80',
  },
  {
    sku: 'FRU-BANANAS-1DOZ',
    name: 'Organic Fresh Robusta Bananas (1 Dozen)',
    category: 'Fruits & Vegetables',
    price: 65.0,
    initialStock: 60,
    description: 'Naturally ripened potassium-rich sweet golden bananas, free from chemical carbide ripening.',
    imageUrl: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=800&q=80',
  },

  // 6. Household & Personal Care
  {
    sku: 'HOU-SURF-EXCEL-4KG',
    name: 'Surf Excel Matic Front Load Detergent (4kg)',
    category: 'Household & Personal Care',
    price: 799.0,
    initialStock: 30,
    description: 'Advanced optical brightening enzyme formula engineered for tough stain removal in washing machines.',
    imageUrl: 'https://images.unsplash.com/photo-1583947215259-38e31be8751f?w=800&q=80',
  },
  {
    sku: 'HOU-DETTOL-750ML',
    name: 'Dettol Germ Protection Handwash (750ml Refill)',
    category: 'Household & Personal Care',
    price: 119.0,
    initialStock: 70,
    description: 'Antibacterial pH-balanced liquid soap with 10x better germ protection and moisturizing glycerin.',
    imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=800&q=80',
  },
];

async function main() {
  console.log('\n================================================================');
  console.log('   🛒 SHOPSCALE SUPERMARKET CATALOG SEEDER (RUPEES ₹)');
  console.log('================================================================\n');

  // Step 1: Admin Authentication
  console.log('🔐 Authenticating Administrator...');
  let adminToken = '';
  const adminEmail = 'admin@shopscale.io';
  const adminPassword = 'Admin@ShopScale2026!';

  try {
    const loginRes = await fetch(`${BASE_URL}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: adminPassword }),
    });

    const loginData = await loginRes.json();
    if (loginRes.ok && loginData.data?.tokens?.accessToken) {
      adminToken = loginData.data.tokens.accessToken;
      console.log('✓ Admin authenticated successfully.');
    } else {
      // Register admin if login failed
      const regRes = await fetch(`${BASE_URL}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Supermarket Admin',
          email: adminEmail,
          password: adminPassword,
          role: 'ADMIN',
        }),
      });
      const regData = await regRes.json();
      adminToken = regData.data?.tokens?.accessToken || '';
      console.log('✓ Admin registered and authenticated.');
    }
  } catch (err) {
    console.error(`✗ Auth failed: ${err.message}`);
    process.exit(1);
  }

  // Step 2: Fetch existing products
  console.log('\n📦 Checking existing products in catalog...');
  const existingRes = await fetch(`${BASE_URL}/api/v1/products?limit=100`);
  const existingData = await existingRes.json();
  const existingSkus = new Set((existingData.data?.items || []).map((it) => it.sku));
  console.log(`Found ${existingSkus.size} existing items in catalog.`);

  // Step 3: Seed Supermarket Products
  console.log('\n🚀 Seeding Supermarket Products...\n');
  let addedCount = 0;

  for (const item of SUPERMARKET_PRODUCTS) {
    if (existingSkus.has(item.sku)) {
      console.log(`  ↷ Skipping [${item.sku}] (already exists): ${item.name}`);
      continue;
    }

    try {
      const res = await fetch(`${BASE_URL}/api/v1/products`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(item),
      });

      const json = await res.json();
      if (res.ok) {
        console.log(`  ✓ Added [${item.category}] ${item.name} - ₹${item.price} (Stock: ${item.initialStock})`);
        addedCount++;
      } else {
        console.warn(`  ✗ Failed to add [${item.sku}]: ${json.message}`);
      }
    } catch (err) {
      console.warn(`  ✗ Request error for [${item.sku}]: ${err.message}`);
    }

    // Small delay between products
    await new Promise((r) => setTimeout(r, 80));
  }

  console.log(`\n================================================================`);
  console.log(`🎉 Supermarket Seeding Complete! Added ${addedCount} new products.`);
  console.log(`   Refresh http://localhost to explore your brand new supermarket!`);
  console.log(`================================================================\n`);
}

main().catch((err) => {
  console.error(`Fatal seeder error: ${err.message}`);
  process.exit(1);
});
