'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { apiClient } from '../lib/api';
import { useCart } from '../context/CartContext';

export interface Product {
  id: string;
  sku: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  price: number;
  imageUrl?: string;
  inventory?: {
    availableStock: number;
    reservedStock: number;
    totalStock: number;
    inStock: boolean;
  };
}

export default function CatalogPage() {
  const { addToCart } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState<string>('');
  const [sort, setSort] = useState<string>('newest');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [totalCount, setTotalCount] = useState<number>(0);

  const fetchProducts = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.append('search', search.trim());
      if (sort) params.append('sortBy', sort);
      params.append('limit', '20');

      const res = await apiClient<{ items: Product[]; pagination: { totalCount: number } }>(
        `/products?${params.toString()}`
      );

      setProducts(res.data.items || []);
      setTotalCount(res.data.pagination?.totalCount || (res.data.items || []).length);
    } catch {
      // Fallback sample products if backend is warming up
      setProducts([
        {
          id: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a31',
          sku: 'SRV-APEX-750',
          name: 'ShopScale Apex R750 2U Rackmount Server',
          slug: 'shopscale-apex-r750-2u-rackmount-server',
          description: 'Enterprise 2U dual-socket rack server with 64-core AMD EPYC, 256GB ECC DDR5 RAM',
          category: 'Enterprise Servers',
          price: 4299.99,
          imageUrl: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=800&q=80',
          inventory: { availableStock: 45, reservedStock: 5, totalStock: 50, inStock: true },
        },
        {
          id: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a32',
          sku: 'SW-CORE-100G',
          name: 'ShopScale Quantum 32-Port 100GbE Spine Switch',
          slug: 'shopscale-quantum-32-port-100gbe-spine-switch',
          description: 'Ultra-low-latency 3.2Tbps switching capacity with redundant hot-swap power supplies',
          category: 'Networking',
          price: 2899.5,
          imageUrl: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=800&q=80',
          inventory: { availableStock: 80, reservedStock: 0, totalStock: 80, inStock: true },
        },
        {
          id: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33',
          sku: 'NVME-SAN-30TB',
          name: 'ShopScale Titan 30TB NVMe All-Flash SAN Array',
          slug: 'shopscale-titan-30tb-nvme-all-flash-san-array',
          description: 'High-density PCIe Gen5 NVMe storage array with dual active-active controllers and sub-millisecond latency',
          category: 'Storage',
          price: 5499.0,
          imageUrl: 'https://images.unsplash.com/photo-1597852074816-d933c4d2b988?w=800&q=80',
          inventory: { availableStock: 25, reservedStock: 2, totalStock: 27, inStock: true },
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }, [search, sort]);

  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      fetchProducts();
    }, 200);
    return () => clearTimeout(debounceTimer);
  }, [fetchProducts]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-brand-950 border border-slate-800 p-8 sm:p-12 shadow-2xl">
        <div className="relative z-10 max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-500/10 border border-brand-500/20 text-brand-400 text-xs font-semibold uppercase tracking-wider">
            ⚡ Redis Cache-Aside & 3x Nginx Load Balancing Active
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
            High-Performance <span className="bg-gradient-to-r from-brand-400 to-sky-300 bg-clip-text text-transparent">Enterprise Hardware</span>
          </h1>
          <p className="text-slate-400 text-sm sm:text-base leading-relaxed">
            Engineered for resilient cloud compute, high-throughput clustering, and distributed enterprise scale.
          </p>
        </div>
      </section>

      {/* Search and Sort Bar */}
      <section className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-2">
        <div className="text-xs text-slate-400 font-medium">
          Showing <span className="text-white font-semibold">{totalCount || products.length}</span> products
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
          {/* Search Box */}
          <div className="relative w-full sm:w-72">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products or SKU..."
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3.5 py-2 pl-9 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500 transition-colors"
            />
            <span className="absolute left-3 top-2.5 text-slate-500 text-xs">🔍</span>
          </div>

          {/* Sort Dropdown */}
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="w-full sm:w-auto bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-brand-500 transition-colors"
          >
            <option value="newest">Newest First</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </section>

      {/* Products Grid */}
      <section>
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-80 bg-slate-900/60 rounded-2xl border border-slate-800/80 animate-pulse p-4 flex flex-col justify-between">
                <div className="h-44 bg-slate-800/50 rounded-xl"></div>
                <div className="space-y-2">
                  <div className="h-4 bg-slate-800/60 rounded w-3/4"></div>
                  <div className="h-3 bg-slate-800/40 rounded w-1/2"></div>
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-20 bg-slate-900/40 rounded-2xl border border-slate-800/60">
            <div className="text-4xl mb-3">🔍</div>
            <h3 className="text-lg font-bold text-white mb-1">No hardware products found</h3>
            <p className="text-sm text-slate-400">Try adjusting your search terms.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((p) => {
              const available = p.inventory?.availableStock ?? 100;
              const inStock = available > 0;

              return (
                <div
                  key={p.id}
                  className="group bg-slate-900/70 hover:bg-slate-900 border border-slate-800 hover:border-slate-700/80 rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl hover:shadow-brand-500/5 transition-all flex flex-col"
                >
                  {/* Image & Stock Badge */}
                  <Link href={`/products/${p.id}`} className="relative h-48 bg-slate-800 overflow-hidden block">
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-4xl bg-slate-800">
                        🖥️
                      </div>
                    )}

                    {/* Stock Pill */}
                    <div className="absolute top-3 right-3">
                      {inStock ? (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 backdrop-blur-md">
                          In Stock ({available})
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30 backdrop-blur-md">
                          Out of Stock
                        </span>
                      )}
                    </div>

                    <div className="absolute bottom-3 left-3">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-950/80 text-slate-300 border border-slate-800 backdrop-blur-md">
                        {p.category}
                      </span>
                    </div>
                  </Link>

                  {/* Body Content */}
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-[11px] font-mono text-slate-500 mb-1">{p.sku}</div>
                      <Link href={`/products/${p.id}`}>
                        <h3 className="font-bold text-white group-hover:text-brand-400 transition-colors line-clamp-1 text-base">
                          {p.name}
                        </h3>
                      </Link>
                      <p className="text-xs text-slate-400 mt-2 line-clamp-2 leading-relaxed">
                        {p.description}
                      </p>
                    </div>

                    {/* Price and Cart Action */}
                    <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-slate-400 block uppercase">Price</span>
                        <span className="text-xl font-black font-mono text-white">
                          ₹{Number(p.price).toFixed(2)}
                        </span>
                      </div>

                      <button
                        onClick={() =>
                          addToCart(p.id, 1, {
                            name: p.name,
                            currentPrice: p.price,
                            imageUrl: p.imageUrl,
                          })
                        }
                        disabled={!inStock}
                        className="bg-brand-600 hover:bg-brand-500 disabled:bg-slate-800 disabled:text-slate-600 text-white font-semibold text-xs px-4 py-2.5 rounded-xl shadow-md shadow-brand-600/20 flex items-center gap-1.5 transition-all"
                      >
                        <span>Add to Cart</span>
                        <span>+</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
