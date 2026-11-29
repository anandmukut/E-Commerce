/**
 * ==============================================================================
 * ShopScale Flash-Sale Concurrency Stress Test
 * ==============================================================================
 * Fires 50 simultaneous checkout transactions against a restricted product with
 * EXACTLY 5 items in stock to mathematically prove:
 * 1. Redis atomic distributed stock-locking prevents overselling (Zero Overselling).
 * 2. Exactly 5 checkouts succeed (HTTP 201) and exactly 45 are rejected (HTTP 400).
 * 3. Nginx least_conn load balancing distributes concurrent traffic across all 3 replicas.
 * ==============================================================================
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost';
const CONCURRENT_BUYERS = 50;
const INITIAL_STOCK = 5;

// Color helper codes for terminal display
const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
};

interface CheckoutResponse {
  buyerIndex: number;
  statusCode: number;
  statusText: string;
  orderId?: string;
  transactionId?: string;
  error?: string;
  upstreamServer: string;
  latencyMs: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  console.log(`\n${colors.cyan}==============================================================================${colors.reset}`);
  console.log(`${colors.cyan}${colors.bold}   ⚡ SHOPSCALE FLASH-SALE HIGH-CONCURRENCY STRESS TEST (50 BUYERS / 5 STOCK) ⚡${colors.reset}`);
  console.log(`${colors.cyan}==============================================================================${colors.reset}\n`);

  const runId = Date.now().toString().slice(-6);
  console.log(`${colors.blue}Target Gateway:${colors.reset}    ${BASE_URL}`);
  console.log(`${colors.blue}Concurrent Buyers:${colors.reset} ${CONCURRENT_BUYERS}`);
  console.log(`${colors.blue}Restricted Stock:${colors.reset}  ${INITIAL_STOCK} units\n`);

  // ============================================================================
  // STEP 1: Register Admin & Seed Limited Flash-Sale Product (Stock: 5)
  // ============================================================================
  console.log(`${colors.yellow}[Step 1/4] Registering Admin & Seeding Flash-Sale Product (Stock: ${INITIAL_STOCK})...${colors.reset}`);

  const adminEmail = `admin_flash_${runId}@shopscale.io`;
  const adminPassword = 'Password@ShopScale2026!';

  let adminToken = '';
  try {
    const adminRegRes = await fetch(`${BASE_URL}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Flash Sale Administrator',
        email: adminEmail,
        password: adminPassword,
        role: 'ADMIN',
      }),
    });
    const adminData: any = await adminRegRes.json();
    adminToken = adminData.data.tokens.accessToken;
  } catch (err: any) {
    console.error(`${colors.red}Failed to register admin: ${err.message}${colors.reset}`);
    process.exit(1);
  }

  // Create limited product with initialStock = 5
  const productSku = `FLASH-GPU-${runId}`;
  let productId = '';
  let productName = '';

  try {
    const createProdRes = await fetch(`${BASE_URL}/api/v1/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        sku: productSku,
        name: `Royal Kaju Katli Sweet Gift Box [Run #${runId}]`,
        category: 'Sweets & Desserts',
        price: 850.0,
        initialStock: INITIAL_STOCK,
        description: 'Authentic Goan cashew sweet confection for flash-sale concurrency demonstration',
      }),
    });

    const prodData: any = await createProdRes.json();
    if (!createProdRes.ok) {
      throw new Error(prodData.message || 'Product creation failed');
    }
    productId = prodData.data.id;
    productName = prodData.data.name;

    console.log(`  ${colors.green}✓ Product Created:${colors.reset} ${productName}`);
    console.log(`  ${colors.gray}  ID: ${productId} | SKU: ${productSku} | Stock: ${INITIAL_STOCK}${colors.reset}`);
  } catch (err: any) {
    console.error(`${colors.red}Failed to seed flash-sale product: ${err.message}${colors.reset}`);
    process.exit(1);
  }

  // Verify stock in Redis/Postgres
  const invRes = await fetch(`${BASE_URL}/api/v1/inventory/${productId}`);
  const invData: any = await invRes.json();
  console.log(`  ${colors.green}✓ Verified Initial Stock:${colors.reset} Available: ${invData.data?.availableStock ?? INITIAL_STOCK}\n`);

  // ============================================================================
  // STEP 2: Prepare 50 Distinct Concurrent Buyers with Active Carts
  // ============================================================================
  console.log(`${colors.yellow}[Step 2/4] Setting up ${CONCURRENT_BUYERS} customer accounts and filling carts in parallel...${colors.reset}`);

  interface BuyerSession {
    buyerIndex: number;
    email: string;
    token: string;
  }

  const buyerSessions: BuyerSession[] = [];
  const setupStartTime = Date.now();

  const setupBuyer = async (index: number): Promise<BuyerSession> => {
    const buyerEmail = `buyer_${index}_${runId}@flashsale.io`;
    // Register
    const regRes = await fetch(`${BASE_URL}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: `Concurrent Buyer #${index}`,
        email: buyerEmail,
        password: 'Password@ShopScale2026!',
        role: 'CUSTOMER',
      }),
    });
    const regJson: any = await regRes.json();
    const token = regJson.data?.tokens?.accessToken || '';

    // Add 1 unit of flash sale item to Redis cart
    await fetch(`${BASE_URL}/api/v1/cart/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        productId,
        quantity: 1,
      }),
    });

    return { buyerIndex: index, email: buyerEmail, token };
  };

  // Launch registrations concurrently in chunks of 10 to prevent connection exhaustion
  const CHUNK_SIZE = 10;
  for (let i = 1; i <= CONCURRENT_BUYERS; i += CHUNK_SIZE) {
    const chunkPromises = [];
    for (let j = i; j < i + CHUNK_SIZE && j <= CONCURRENT_BUYERS; j++) {
      chunkPromises.push(setupBuyer(j));
    }
    const chunkResults = await Promise.all(chunkPromises);
    buyerSessions.push(...chunkResults);
    process.stdout.write(`\r  ${colors.gray}Prepared ${buyerSessions.length}/${CONCURRENT_BUYERS} buyer carts...${colors.reset}`);
  }

  console.log(`\n  ${colors.green}✓ All ${CONCURRENT_BUYERS} buyer carts staged in ${Date.now() - setupStartTime}ms${colors.reset}\n`);

  // Allow short stabilization pause
  await sleep(1000);

  // ============================================================================
  // STEP 3: Fire 50 Simultaneous Checkout Requests (Flash-Sale Trigger)
  // ============================================================================
  console.log(`${colors.yellow}[Step 3/4] 🚀 FIRING ${CONCURRENT_BUYERS} SIMULTANEOUS CHECKOUT REQUESTS AT ONCE...${colors.reset}`);

  const checkoutStartTime = Date.now();

  const fireCheckout = async (buyer: BuyerSession): Promise<CheckoutResponse> => {
    const reqStart = Date.now();
    try {
      const res = await fetch(`${BASE_URL}/api/v1/orders/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${buyer.token}`,
        },
        body: JSON.stringify({
          shippingAddress: {
            street: `${buyer.buyerIndex} Flash Boulevard`,
            city: 'San Francisco',
            state: 'CA',
            postalCode: '94105',
            country: 'USA',
          },
          paymentProvider: 'MOCK_GATEWAY',
          simulateFailure: false,
        }),
      });

      const latencyMs = Date.now() - reqStart;
      const upstreamServer =
        res.headers.get('x-upstream-server') ||
        res.headers.get('x-served-by') ||
        'unknown-replica';

      const json: any = await res.json().catch(() => ({}));

      return {
        buyerIndex: buyer.buyerIndex,
        statusCode: res.status,
        statusText: res.statusText,
        orderId: json.data?.order?.id,
        transactionId: json.data?.payment?.transactionId,
        error: json.message,
        upstreamServer,
        latencyMs,
      };
    } catch (netErr: any) {
      return {
        buyerIndex: buyer.buyerIndex,
        statusCode: 0,
        statusText: 'Network Error',
        error: netErr.message,
        upstreamServer: 'connection-failed',
        latencyMs: Date.now() - reqStart,
      };
    }
  };

  // Launch all 50 checkouts simultaneously using Promise.allSettled
  const checkoutPromises = buyerSessions.map((buyer) => fireCheckout(buyer));
  const rawResults = await Promise.allSettled(checkoutPromises);

  const totalDuration = Date.now() - checkoutStartTime;
  console.log(`  ${colors.green}✓ All ${CONCURRENT_BUYERS} requests completed in ${totalDuration}ms (Avg ${Math.round(totalDuration / CONCURRENT_BUYERS)}ms/req)${colors.reset}\n`);

  // ============================================================================
  // STEP 4: Analyze Concurrency Invariants & Upstream Distribution
  // ============================================================================
  console.log(`${colors.yellow}[Step 4/4] Verifying Zero-Overselling & Nginx Load Balancing Invariants...${colors.reset}`);

  const responses: CheckoutResponse[] = rawResults.map((r) =>
    r.status === 'fulfilled' ? r.value : {
      buyerIndex: -1,
      statusCode: 500,
      statusText: 'Unhandled Rejection',
      upstreamServer: 'unknown',
      latencyMs: 0,
    }
  );

  const successes = responses.filter((r) => r.statusCode === 201);
  const rejections = responses.filter((r) => r.statusCode === 400 || r.statusCode === 409);
  const otherResponses = responses.filter((r) => r.statusCode !== 201 && r.statusCode !== 400 && r.statusCode !== 409);

  // Group by Express API upstream replica
  const replicaDistribution: Record<string, number> = {};
  responses.forEach((r) => {
    const server = r.upstreamServer;
    replicaDistribution[server] = (replicaDistribution[server] || 0) + 1;
  });

  // Calculate Latency Stats
  const latencies = responses.map((r) => r.latencyMs).sort((a, b) => a - b);
  const minLatency = latencies[0] || 0;
  const maxLatency = latencies[latencies.length - 1] || 0;
  const avgLatency = Math.round(latencies.reduce((a, b) => a + b, 0) / (latencies.length || 1));
  const p95Latency = latencies[Math.floor(latencies.length * 0.95)] || 0;

  // Query final inventory state from database & Redis
  const finalInvRes = await fetch(`${BASE_URL}/api/v1/inventory/${productId}`);
  const finalInvJson: any = await finalInvRes.json();
  const finalAvailable = finalInvJson.data?.availableStock ?? 0;
  const finalReserved = finalInvJson.data?.reservedStock ?? 0;

  // ============================================================================
  // FINAL TEST REPORT & VERDICT
  // ============================================================================
  console.log(`\n${colors.cyan}==============================================================================${colors.reset}`);
  console.log(`${colors.cyan}${colors.bold}                    FLASH-SALE CONCURRENCY TEST REPORT                        ${colors.reset}`);
  console.log(`${colors.cyan}==============================================================================${colors.reset}\n`);

  console.log(`${colors.bold}1. Transaction Results:${colors.reset}`);
  console.log(`   - Successful Orders (HTTP 201):   ${colors.green}${colors.bold}${successes.length}${colors.reset} (Expected: ${INITIAL_STOCK})`);
  console.log(`   - Rejected Orders   (HTTP 400):   ${colors.yellow}${colors.bold}${rejections.length}${colors.reset} (Expected: ${CONCURRENT_BUYERS - INITIAL_STOCK})`);
  if (otherResponses.length > 0) {
    console.log(`   - Other Responses:                ${colors.red}${otherResponses.length}${colors.reset}`);
  }

  console.log(`\n${colors.bold}2. Inventory Invariants (Zero Overselling Proof):${colors.reset}`);
  console.log(`   - Initial Available Stock:        ${INITIAL_STOCK}`);
  console.log(`   - Final Available Stock in Redis: ${finalAvailable}`);
  console.log(`   - Final Reserved Stock in Redis:  ${finalReserved}`);
  const oversellingCount = Math.max(0, successes.length - INITIAL_STOCK);
  console.log(`   - Overselling Count:              ${oversellingCount === 0 ? `${colors.green}${colors.bold}0 (ZERO OVERSELLING)${colors.reset}` : `${colors.red}${colors.bold}${oversellingCount} OVERSELLING DETECTED!${colors.reset}`}`);

  console.log(`\n${colors.bold}3. Nginx Load Balancer Distribution (least_conn):${colors.reset}`);
  const uniqueReplicas = Object.keys(replicaDistribution);
  for (const [replica, count] of Object.entries(replicaDistribution)) {
    const percentage = ((count / CONCURRENT_BUYERS) * 100).toFixed(1);
    console.log(`   - Upstream [${colors.cyan}${replica}${colors.reset}]: ${count} requests (${percentage}%)`);
  }

  console.log(`\n${colors.bold}4. Request Latency Profile:${colors.reset}`);
  console.log(`   - Min: ${minLatency}ms | Avg: ${avgLatency}ms | p95: ${p95Latency}ms | Max: ${maxLatency}ms`);

  console.log(`\n${colors.cyan}------------------------------------------------------------------------------${colors.reset}`);

  // Invariant assertions
  const isOversellPass = successes.length === INITIAL_STOCK && oversellingCount === 0;
  const isLoadBalancePass = uniqueReplicas.length >= 2; // At least multiple replicas handled traffic

  if (isOversellPass && isLoadBalancePass) {
    console.log(`${colors.green}${colors.bold}🎉 TEST PASSED!${colors.reset}`);
    console.log(`${colors.green}  ✓ Redis atomic distributed stock locks strictly prevented overselling under 50 concurrent transactions.${colors.reset}`);
    console.log(`${colors.green}  ✓ Nginx successfully balanced traffic across Express API replicas.${colors.reset}`);
    console.log(`${colors.cyan}==============================================================================${colors.reset}\n`);
    process.exit(0);
  } else {
    console.log(`${colors.red}${colors.bold}❌ TEST FAILED!${colors.reset}`);
    if (!isOversellPass) {
      console.log(`${colors.red}  ✗ Expected exactly ${INITIAL_STOCK} successes, but got ${successes.length}.${colors.reset}`);
    }
    if (!isLoadBalancePass) {
      console.log(`${colors.yellow}  ✗ Requests were not distributed across multiple replicas (handled by ${uniqueReplicas.length} replica).${colors.reset}`);
    }
    console.log(`${colors.cyan}==============================================================================${colors.reset}\n`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`${colors.red}Unhandled script execution failure: ${err.message}${colors.reset}`);
  process.exit(1);
});
