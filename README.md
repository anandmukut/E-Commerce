# ShopScale: Scalable E-Commerce Platform with Advanced Backend System Design

**ShopScale** is an enterprise-grade, distributed e-commerce backend platform built to demonstrate high-concurrency patterns, distributed system design, and horizontal scalability across multiple service replicas.

---

## 🏛 System Architecture Overview

```
                            [ Incoming Client Traffic ]
                                         │
                                         ▼
                            ┌────────────────────────┐
                            │      Nginx Proxy       │
                            │ (Load Balancer & WAF)  │
                            └────────────┬───────────┘
                                         │
        ┌────────────────────────────────┼────────────────────────────────┐
        │                                │                                │
        ▼                                ▼                                ▼
┌───────────────┐                ┌───────────────┐                ┌───────────────┐
│ Backend API 1 │                │ Backend API 2 │                │ Backend API 3 │
│ (Node/Express)│                │ (Node/Express)│                │ (Node/Express)│
└───────┬───────┘                └───────┬───────┘                └───────┬───────┘
        │                                │                                │
        ├────────────────────────────────┴────────────────────────────────┤
        │                                                                 │
        ▼                                                                 ▼
┌─────────────────────────────────┐                     ┌──────────────────────────────────┐
│  Redis Distributed Store        │                     │   PostgreSQL Replication Pool    │
│  - Redlock Distributed Locking  │                     │   - Primary Node (Writes/Txns)   │
│  - Session Carts & Rate Limits  │                     │   - Read Replica (Query Read)    │
│  - Products Cache-Aside         │                     └──────────────────────────────────┘
└─────────────────────────────────┘                                       ▲
        │                                                                 │
        ▼                                                                 │
┌────────────────────────────────────────────────────────┐                │
│ RabbitMQ Event Bus (Topic Exchange + DLX)              │                │
│ - Exchange: `shopscale.events`                         │                │
│ - Queues: `email_queue`, `invoice_queue`               │                │
└───────────────────────────┬────────────────────────────┘                │
                            │                                             │
                            ▼                                             │
┌────────────────────────────────────────────────────────┐                │
│ Worker Microservice (Async Consumers)                  │                │
│ - Order Confirmation Email Dispatcher                  │                │
│ - Asynchronous PDF Invoice Generation                  │                │
└────────────────────────────────────────────────────────┘                │
                                                                          │
┌──────────────────────────┐                                              │
│ Mock Payment Gateway     │◀─────────────────────────────────────────────┘
│ - Webhook Simulation     │
└──────────────────────────┘

┌────────────────────────────────────────────────────────┐
│ Observability Stack                                    │
│ - Prometheus (Scraping Replicas 1, 2, 3 @ /metrics)    │
│ - Grafana (Pre-provisioned Cluster Dashboards)         │
└────────────────────────────────────────────────────────┘
```

---

## 📂 Repository Directory Tree

```
├── .env.example                         # Master environment configuration template
├── docker-compose.yml                   # Production-grade multi-service orchestrator
├── README.md                            # Documentation and architecture guide
│
├── backend-api/                         # Modular Express + TypeScript Backend API (Horizontally Scaled)
│   ├── Dockerfile                       # Multi-stage production container build
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── app.ts                       # Express setup, middleware, security & metrics
│       ├── server.ts                    # Server bootstrap & graceful shutdown hooks
│       ├── routes.ts                    # Central API routing table
│       ├── config/
│       │   ├── database.ts              # PostgreSQL Primary + Read Replica connection pool
│       │   ├── env.ts                   # Typed environment configuration
│       │   ├── rabbitmq.ts              # RabbitMQ channel manager & event producer
│       │   └── redis.ts                 # Redis client manager & caching utilities
│       ├── middlewares/
│       │   ├── auth.middleware.ts       # JWT authentication & Role-Based Access Control (RBAC)
│       │   ├── errorHandler.middleware.ts # Standardized error handling
│       │   ├── metrics.middleware.ts    # Prometheus latency & request counters
│       │   ├── rateLimiter.middleware.ts# Redis-backed distributed rate limiter
│       │   └── validate.middleware.ts   # Zod schema validation
│       ├── utils/
│       │   ├── apiResponse.ts           # Standardized JSON response formatting
│       │   ├── distributedLock.ts       # Redis Redlock distributed lock implementation
│       │   └── logger.ts                # Structured JSON logging
│       └── modules/
│           ├── auth/                    # Registration, JWT authentication, user profile
│           ├── products/                # Product catalog with Redis Cache-Aside layer
│           ├── inventory/               # Atomic stock reservation with distributed lock
│           ├── cart/                    # High-throughput Redis session cart
│           ├── orders/                  # Order placement & `order.created` event publishing
│           └── payments/                # Payment gateway handling & `payment.completed` event
│
├── worker-service/                      # Independent Event-Driven Async Microservice
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── worker.ts                    # Worker entrypoint & queue consumers bootstrap
│       ├── config/                      # RabbitMQ connection & DLX assertion
│       ├── consumers/
│       │   ├── emailConsumer.ts         # Consumes `email_queue` for order confirmation
│       │   └── invoiceConsumer.ts       # Consumes `invoice_queue` for PDF invoice generation
│       ├── services/                    # Email and invoice business logic
│       └── utils/
│
├── payment-mock-service/                # Lightweight External Payment Gateway Microservice
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       └── index.ts                     # Charge processing, refunds, and webhook simulation
│
├── nginx/                               # Reverse Proxy & Load Balancer
│   └── nginx.conf                       # Least-connections upstream across 3 replicas, rate limit zones
│
├── monitoring/                          # Full Observability Stack
│   ├── prometheus/
│   │   └── prometheus.yml               # Scrape configuration for all 3 backend replicas
│   └── grafana/
│       └── provisioning/
│           ├── datasources/             # Pre-configured Prometheus datasource
│           └── dashboards/              # Pre-loaded latency & throughput dashboards
│
├── client/                              # Next.js 14 Frontend Placeholder
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   ├── next.config.js
│   └── src/app/
│       ├── layout.tsx
│       └── page.tsx                     # Architecture dashboard & API quick links
│
└── docker/
    └── postgres/
        └── init.sql                     # Automatic schema creation & seed data
```

---

## ⚡ Key Backend System Design Concepts

### 1. Horizontal Scalability (3 Replicas + Nginx Load Balancer)
- The backend API runs across 3 stateless Docker container replicas (`backend-api-1`, `backend-api-2`, `backend-api-3`).
- Nginx proxies traffic using the `least_conn` load balancing algorithm with active health checking.
- The `X-Served-By` HTTP response header reveals which replica serviced each request.

### 2. Read-Write Database Segregation
- **Write Operations:** (Orders, user registration, inventory updates) route to `PostgreSQL Primary`.
- **Read Operations:** (Product catalog, order queries) route to `PostgreSQL Read Replica`.
- In the event of replica failover, queries automatically fallback to the primary node.

### 3. Distributed Concurrency Control (Redis Redlock)
- When multiple users concurrently purchase the last remaining item during high-traffic flash sales, race conditions could cause double-spending or negative inventory.
- `inventoryService.reserveStock()` acquires a Redis distributed lock (`lock:inventory:<productId>`) before validating stock and applying deductions, releasing it via an atomic Lua script.

### 4. Event-Driven Asynchronous Processing (RabbitMQ + Worker)
- Slow operations like transactional email delivery and PDF invoice rendering are decoupled from the HTTP request-response cycle.
- The API publishes domain events (`order.created`, `payment.completed`) to a durable RabbitMQ topic exchange.
- The dedicated `worker-service` consumes events with dead-letter exchange (DLX) failover.

### 5. Multi-Node Distributed Rate Limiting
- Rate limiting is not stored in local process memory (which fails when scaled across 3 nodes).
- Middleware utilizes Redis atomic counters to enforce global limits across all replicas per client IP.

### 6. Prometheus & Grafana Telemetry
- Every backend replica exposes standard metrics at `/metrics` via `prom-client` (P95 latency, request rates, memory).
- Prometheus continuously scrapes all 3 replicas.
- Grafana renders cluster throughput and latency distribution out-of-the-box.

---

## 🚀 Getting Started

### Prerequisites
- [Docker](https://www.docker.com/) & Docker Compose installed.
- Node.js 20+ (for local development without Docker).

### Quickstart with Docker Compose

1. **Clone and enter the repository:**
   ```bash
   cd FULL-STACK
   ```

2. **Configure environment:**
   ```bash
   cp .env.example .env
   ```

3. **Build and launch all services:**
   ```bash
   docker-compose up --build -d
   ```

4. **Verify running containers:**
   ```bash
   docker-compose ps
   ```

---

## 🌐 Service Ports & Access URLs

| Service | Host Port | Purpose |
| :--- | :--- | :--- |
| **Nginx (Load Balancer)** | `http://localhost:80` | Public API & frontend gateway |
| **Frontend Client (Next.js)** | `http://localhost:3001` | Architecture dashboard UI |
| **Backend Replica 1** | `http://localhost:4001` | Direct API replica 1 endpoint |
| **Backend Replica 2** | `http://localhost:4002` | Direct API replica 2 endpoint |
| **Backend Replica 3** | `http://localhost:4003` | Direct API replica 3 endpoint |
| **RabbitMQ Management** | `http://localhost:15672` | Broker dashboard (`guest` / `guest`) |
| **Prometheus** | `http://localhost:9090` | Time-series metrics engine |
| **Grafana** | `http://localhost:3000` | Telemetry dashboards (`admin` / `admin`) |
| **Payment Mock Service** | `http://localhost:5001` | Mock payment gateway API |
| **PostgreSQL Primary** | `localhost:5432` | Write database instance |
| **PostgreSQL Read Replica** | `localhost:5433` | Read database instance |
| **Redis** | `localhost:6379` | Distributed cache & Redlock |

---

## 🧪 API Usage & Testing Flow

### 1. Healthcheck (Inspect Replica Load Balancing)
```bash
curl -i http://localhost/api/v1/health
```
*(Check the `X-Served-By` response header to observe round-robin distribution between `backend-api-1`, `backend-api-2`, and `backend-api-3`)*.

### 2. User Registration & Authentication
```bash
# Register
curl -X POST http://localhost/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name": "Dev User", "email": "dev@shopscale.io", "password": "password123"}'

# Login
curl -X POST http://localhost/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "dev@shopscale.io", "password": "password123"}'
```

### 3. Fetch Products (Read Replica + Redis Cache-Aside)
```bash
curl http://localhost/api/v1/products
```

### 4. Create Order & Trigger Worker Event
```bash
curl -X POST http://localhost/api/v1/orders \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \
  -d '{
    "shippingAddress": "42 Cloud Parkway, Suite 100",
    "items": [
      { "productId": "prod-001", "name": "ShopScale High-Performance Server Rack", "price": 1299.99, "quantity": 1 }
    ]
  }'
```
*Observe the `worker-service` container logs (`docker-compose logs -f worker-service`) to see the asynchronous email confirmation event processed in real time!*

### 5. Process Payment & Trigger PDF Invoice Generation
```bash
curl -X POST http://localhost/api/v1/payments/charge \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \
  -d '{
    "orderId": "<ORDER_ID_FROM_STEP_4>",
    "amount": 1299.99,
    "currency": "USD"
  }'
```
*Observe the `worker-service` container generating the invoice and logging the event.*
