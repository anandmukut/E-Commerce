-- ==============================================================================
-- Clean existing hardware products and seed authentic Supermarket Catalog
-- ==============================================================================

-- 1. Remove old products & inventory (cascade handles inventory and cart)
DELETE FROM "order_items";
DELETE FROM "payments";
DELETE FROM "orders";
DELETE FROM "inventory";
DELETE FROM "products";

-- 2. Insert 21 Supermarket Products
INSERT INTO "products" ("id", "sku", "name", "slug", "description", "category", "price", "image_url", "is_active")
VALUES
    (gen_random_uuid(), 'SWT-GULAB-1KG', 'Royal Gulab Jamun (1kg Tin)', 'royal-gulab-jamun-1kg', 'Soft, melt-in-mouth milk-solid dumplings soaked in traditional cardamom-infused saffron sugar syrup.', 'Sweets & Desserts', 320.00, 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=800&q=80', true),
    (gen_random_uuid(), 'SWT-KAJU-500G', 'Premium Kaju Katli (500g Box)', 'premium-kaju-katli-500g', 'Authentic diamond-cut cashew fudge made with premium Goan cashews and pure edible silver vark.', 'Sweets & Desserts', 450.00, 'https://images.unsplash.com/photo-1599785209707-a456fc1337bb?w=800&q=80', true),
    (gen_random_uuid(), 'SWT-RASGULLA-1KG', 'Bikaji Spongy Rasgulla (1kg)', 'bikaji-spongy-rasgulla-1kg', 'Traditional spongy cottage-cheese dumplings simmered in light sweet syrup for authentic Kolkata taste.', 'Sweets & Desserts', 260.00, 'https://images.unsplash.com/photo-1541781774459-bb2af2f05b55?w=800&q=80', true),
    (gen_random_uuid(), 'SWT-MOTICHOOR-500G', 'Desi Ghee Motichoor Laddoo (500g)', 'desi-ghee-motichoor-laddoo-500g', 'Golden gram flour pearls slow-fried in pure cow ghee, flavored with saffron and pistachios.', 'Sweets & Desserts', 380.00, 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=800&q=80', true),
    (gen_random_uuid(), 'DAI-AMUL-GHEE-1L', 'Amul Pure Cow Ghee (1 Litre)', 'amul-pure-cow-ghee-1l', 'Rich aromatic granular golden ghee made from fresh cow milk, perfect for daily cooking, rotis, and sweets.', 'Dairy & Breakfast', 650.00, 'https://images.unsplash.com/photo-1631451095765-2c91616fc9e6?w=800&q=80', true),
    (gen_random_uuid(), 'DAI-AMUL-MILK-1L', 'Amul Gold Full Cream Fresh Milk (2 x 500ml)', 'amul-gold-full-cream-fresh-milk-1l', 'Pasteurized homogenized high-cream fresh milk rich in protein and calcium for daily family wellness.', 'Dairy & Breakfast', 66.00, 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=800&q=80', true),
    (gen_random_uuid(), 'DAI-PANEER-500G', 'Fresh Malai Paneer (500g Block)', 'fresh-malai-paneer-500g', 'Ultra-soft, vacuum-sealed cottage cheese crafted from pure whole milk, ideal for curries, gravies, and tikka.', 'Dairy & Breakfast', 195.00, 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=800&q=80', true),
    (gen_random_uuid(), 'DAI-AMUL-BUTTER-500G', 'Amul Salted Butter (500g Brick)', 'amul-salted-butter-500g', 'The classic Utterly Butterly Delicious salted table butter, churned from pure cow and buffalo cream.', 'Dairy & Breakfast', 275.00, 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=800&q=80', true),
    (gen_random_uuid(), 'SNK-ALOO-BHUJIA-1KG', 'Haldirams Aloo Bhujia Namkeen (1kg Pouch)', 'haldirams-aloo-bhujia-namkeen-1kg', 'Crispy, spicy potato and gram flour noodles tossed in authentic mint and traditional Indian spice seasoning.', 'Snacks & Beverages', 240.00, 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=800&q=80', true),
    (gen_random_uuid(), 'BEV-TATA-TEA-1KG', 'Tata Tea Gold Royal Blend (1kg)', 'tata-tea-gold-royal-blend-1kg', 'Rich blend of aromatic Assam orthodox tea leaves and gently rolled long Darjeeling tea leaves.', 'Snacks & Beverages', 480.00, 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=800&q=80', true),
    (gen_random_uuid(), 'SNK-DRYFRUITS-500G', 'Royal California Almonds & Cashews (500g)', 'royal-california-almonds-cashews-500g', 'Crispy hand-sorted jumbo almonds and rich whole cashews vacuum-sealed for daily energy snacking.', 'Snacks & Beverages', 550.00, 'https://images.unsplash.com/photo-1508061252445-535e5f435f33?w=800&q=80', true),
    (gen_random_uuid(), 'BEV-MANGO-JUICE-2L', 'Real Alphonso Mango Pulp Juice (2L Pack)', 'real-alphonso-mango-pulp-juice-2l', 'Sweet, refreshing juice extracted from hand-picked Ratnagiri Alphonso mangoes with vitamins.', 'Snacks & Beverages', 155.00, 'https://images.unsplash.com/photo-1546173159-315724a31696?w=800&q=80', true),
    (gen_random_uuid(), 'STP-BASMATI-5KG', 'Daawat Rozana Super Basmati Rice (5kg Bag)', 'daawat-rozana-super-basmati-rice-5kg', 'Long, aromatic aged basmati grains that cook into fluffy, non-sticky rice for biryanis and pulao.', 'Staples & Grains', 425.00, 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=800&q=80', true),
    (gen_random_uuid(), 'STP-AASHIRVAAD-10KG', 'Aashirvaad Shudh Chakki Wheat Atta (10kg)', 'aashirvaad-shudh-chakki-atta-10kg', '100% whole grain wheat flour ground through traditional chakki stones for soft, nutrient-rich rotis.', 'Staples & Grains', 465.00, 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=800&q=80', true),
    (gen_random_uuid(), 'STP-TOOR-DAL-1KG', 'Organic Unpolished Toor Arhar Dal (1kg)', 'organic-unpolished-toor-arhar-dal-1kg', 'Naturally sun-dried, pesticide-free pigeon peas rich in dietary fiber and essential plant protein.', 'Staples & Grains', 175.00, 'https://images.unsplash.com/photo-1585994192701-f1a505c817ea?w=800&q=80', true),
    (gen_random_uuid(), 'STP-FORTUNE-OIL-1L', 'Fortune Sunlite Refined Sunflower Oil (1L)', 'fortune-sunlite-refined-sunflower-oil-1l', 'Light, heart-healthy refined cooking oil enriched with vitamins A, D & E for healthy family meals.', 'Staples & Grains', 138.00, 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=800&q=80', true),
    (gen_random_uuid(), 'FRU-KASHMIR-APPLE-1KG', 'Crisp Kashmiri Red Apples (1kg Box)', 'crisp-kashmiri-red-apples-1kg', 'Sweet, crunchy, ruby-red orchard apples hand-picked and sorted from the valleys of Kashmir.', 'Fruits & Vegetables', 180.00, 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=800&q=80', true),
    (gen_random_uuid(), 'VEG-NASHIK-ONION-5KG', 'Farm Fresh Nashik Red Onions (5kg Net)', 'farm-fresh-nashik-red-onions-5kg', 'Pungent, dry, premium-grade red onions sourced directly from Maharashtra farmer cooperatives.', 'Fruits & Vegetables', 190.00, 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?w=800&q=80', true),
    (gen_random_uuid(), 'FRU-BANANAS-1DOZ', 'Organic Fresh Robusta Bananas (1 Dozen)', 'organic-fresh-robusta-bananas-1doz', 'Naturally ripened potassium-rich sweet golden bananas, free from chemical carbide ripening.', 'Fruits & Vegetables', 65.00, 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=800&q=80', true),
    (gen_random_uuid(), 'HOU-SURF-EXCEL-4KG', 'Surf Excel Matic Front Load Detergent (4kg)', 'surf-excel-matic-front-load-detergent-4kg', 'Advanced optical brightening enzyme formula engineered for tough stain removal in washing machines.', 'Household & Personal Care', 799.00, 'https://images.unsplash.com/photo-1583947215259-38e31be8751f?w=800&q=80', true),
    (gen_random_uuid(), 'HOU-DETTOL-750ML', 'Dettol Germ Protection Handwash (750ml Refill)', 'dettol-germ-protection-handwash-750ml', 'Antibacterial pH-balanced liquid soap with 10x better germ protection and moisturizing glycerin.', 'Household & Personal Care', 119.00, 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=800&q=80', true);

-- 3. Create Inventory for all products
INSERT INTO "inventory" ("id", "product_id", "available_stock", "reserved_stock", "version")
SELECT 
    gen_random_uuid(),
    p.id,
    CASE 
        WHEN p.sku LIKE 'SWT%' THEN 45
        WHEN p.sku LIKE 'DAI%' THEN 60
        WHEN p.sku LIKE 'SNK%' THEN 55
        WHEN p.sku LIKE 'STP%' THEN 80
        WHEN p.sku LIKE 'FRU%' OR p.sku LIKE 'VEG%' THEN 50
        ELSE 40
    END as available_stock,
    0 as reserved_stock,
    1 as version
FROM "products" p;
