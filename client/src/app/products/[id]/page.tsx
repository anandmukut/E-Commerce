'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { apiClient } from '../../../lib/api';
import { useCart } from '../../../context/CartContext';
import { Product } from '../../page';

export default function ProductDetailPage() {
  const params = useParams();
  const productId = params?.id as string;
  const { addToCart } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!productId) return;

    setIsLoading(true);
    apiClient<Product>(`/products/${productId}`)
      .then((res) => {
        setProduct(res.data);
      })
      .catch((err) => {
        setError(err.message || 'Product not found');
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [productId]);

  if (isLoading) {
    return (
      <main className="max-w-5xl mx-auto px-4 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 animate-pulse">
          <div className="h-96 bg-slate-900 rounded-2xl border border-slate-800"></div>
          <div className="space-y-4 py-4">
            <div className="h-8 bg-slate-800 rounded w-3/4"></div>
            <div className="h-5 bg-slate-800 rounded w-1/3"></div>
            <div className="h-24 bg-slate-800 rounded w-full"></div>
          </div>
        </div>
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="text-4xl">⚠️</div>
        <h2 className="text-xl font-bold text-white">Product Not Found</h2>
        <p className="text-slate-400 text-sm">{error || "The requested item could not be retrieved."}</p>
        <Link
          href="/"
          className="inline-block mt-4 bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
        >
          ← Return to Catalog
        </Link>
      </main>
    );
  }

  const available = product.inventory?.availableStock ?? 100;
  const reserved = product.inventory?.reservedStock ?? 0;
  const inStock = available > 0;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-slate-400">
        <Link href="/" className="hover:text-brand-400 transition-colors">
          Catalog
        </Link>
        <span>/</span>
        <span className="text-slate-300">{product.category}</span>
        <span>/</span>
        <span className="text-white font-medium truncate max-w-[200px]">{product.name}</span>
      </nav>

      {/* Main Product Container */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 lg:gap-14 bg-slate-900/60 border border-slate-800 p-6 sm:p-10 rounded-3xl shadow-xl">
        {/* Left: Product Image */}
        <div className="h-96 sm:h-[450px] rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center p-4">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              className="w-full h-full object-contain hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="text-7xl">🖥️</div>
          )}
        </div>

        {/* Right: Product Info & Actions */}
        <div className="flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-slate-500 bg-slate-800 px-2.5 py-1 rounded-md">
                SKU: {product.sku}
              </span>
              <span className="text-xs font-semibold text-brand-400 bg-brand-500/10 border border-brand-500/20 px-3 py-1 rounded-full">
                {product.category}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
              {product.name}
            </h1>

            <div className="text-3xl font-black font-mono text-white">
              ₹{Number(product.price).toFixed(2)}
            </div>

            <p className="text-sm text-slate-300 leading-relaxed pt-2 border-t border-slate-800">
              {product.description}
            </p>

            {/* Real-Time Stock Availability Card */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-2 mt-4">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-slate-400 uppercase tracking-wider text-[10px]">
                  Real-Time Inventory Status
                </span>
                {inStock ? (
                  <span className="text-emerald-400 flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    In Stock
                  </span>
                ) : (
                  <span className="text-rose-400">Out of Stock</span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                  <div className="text-slate-400 text-[10px]">Available Units:</div>
                  <div className="font-mono text-lg font-bold text-white">{available}</div>
                </div>
                <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                  <div className="text-slate-400 text-[10px]">Active Stock Locks:</div>
                  <div className="font-mono text-lg font-bold text-amber-400">{reserved}</div>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 italic mt-1">
                Stock is protected by atomic Redis distributed locking during checkout transactions.
              </p>
            </div>
          </div>

          {/* Add to Cart Actions */}
          <div className="pt-6 border-t border-slate-800 space-y-4">
            <div className="flex items-center gap-4">
              {/* Quantity Adjuster */}
              <div className="flex items-center bg-slate-800 border border-slate-700 rounded-xl p-1">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="h-9 w-9 text-slate-300 hover:text-white rounded-lg flex items-center justify-center font-bold text-base hover:bg-slate-700 transition-colors"
                >
                  -
                </button>
                <span className="font-mono font-bold text-sm px-4 text-white">{quantity}</span>
                <button
                  onClick={() => setQuantity(Math.min(available, quantity + 1))}
                  disabled={quantity >= available}
                  className="h-9 w-9 text-slate-300 hover:text-white rounded-lg flex items-center justify-center font-bold text-base hover:bg-slate-700 transition-colors disabled:opacity-40"
                >
                  +
                </button>
              </div>

              {/* Add Button */}
              <button
                onClick={() =>
                  addToCart(product.id, quantity, {
                    name: product.name,
                    currentPrice: product.price,
                    imageUrl: product.imageUrl,
                  })
                }
                disabled={!inStock}
                className="flex-1 bg-brand-600 hover:bg-brand-500 disabled:bg-slate-800 disabled:text-slate-600 text-white font-bold py-3.5 px-6 rounded-xl shadow-lg shadow-brand-600/30 flex items-center justify-center gap-2 transition-all"
              >
                <span>Add to Cart ({quantity})</span>
                <span>🛒</span>
              </button>
            </div>

            <Link
              href="/"
              className="inline-block text-xs text-slate-400 hover:text-brand-400 transition-colors"
            >
              ← Back to Catalog
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
