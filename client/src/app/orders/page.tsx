'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '../../context/AuthContext';
import { apiClient } from '../../lib/api';

export interface OrderItem {
  id: string;
  productId: string;
  name: string;
  quantity: number;
  priceAtPurchase: number;
  subtotal: number;
}

export interface Order {
  id: string;
  userId: string;
  totalAmount: number;
  status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED';
  shippingAddress: any;
  items: OrderItem[];
  payment?: {
    id: string;
    transactionId: string;
    provider: string;
    amount: number;
    status: string;
  };
  createdAt: string;
}

export default function OrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    apiClient<{ orders: Order[]; totalCount: number }>('/orders?limit=20')
      .then((res) => {
        setOrders(res.data.orders || []);
      })
      .catch((err) => {
        setError(err.message || 'Failed to retrieve order history');
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [user]);

  if (!user) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="text-4xl">🔐</div>
        <h2 className="text-2xl font-bold text-white">Sign In to Track Orders</h2>
        <p className="text-sm text-slate-400">View your transactional history and asynchronous invoice status.</p>
        <Link
          href="/login"
          className="inline-block mt-4 bg-brand-600 hover:bg-brand-500 text-white font-semibold text-xs px-5 py-2.5 rounded-xl shadow-lg shadow-brand-600/30 transition-all"
        >
          Sign In Now
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-black text-white">Order Tracking & History</h1>
        <p className="text-xs text-slate-400 mt-1">
          Tracking orders placed across PostgreSQL Primary and offloaded to PostgreSQL Read Replica
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-40 bg-slate-900 rounded-2xl border border-slate-800 animate-pulse p-6"></div>
          ))}
        </div>
      ) : error ? (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 p-6 rounded-2xl text-center space-y-2">
          <p className="font-bold">Error loading order history</p>
          <p className="text-xs text-slate-400">{error}</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="text-center py-20 bg-slate-900/40 rounded-2xl border border-slate-800/60 space-y-4">
          <div className="text-4xl">📦</div>
          <h3 className="text-lg font-bold text-white">No Orders Placed Yet</h3>
          <p className="text-sm text-slate-400 max-w-sm mx-auto">
            Once you complete a 7-step checkout transaction, your orders will appear here.
          </p>
          <Link
            href="/"
            className="inline-block bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold px-4 py-2 rounded-xl transition-colors"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const formattedDate = new Date(order.createdAt).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            const shipping =
              typeof order.shippingAddress === 'object' && order.shippingAddress !== null
                ? `${order.shippingAddress.street || ''}, ${order.shippingAddress.city || ''}, ${order.shippingAddress.state || ''}`
                : String(order.shippingAddress || 'Express Delivery');

            return (
              <div
                key={order.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4"
              >
                {/* Header Bar */}
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-400">Order ID:</span>
                      <span className="font-mono text-xs font-bold text-white bg-slate-800 px-2.5 py-1 rounded-md">
                        {order.id}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">Placed on {formattedDate}</p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="text-[10px] text-slate-400 uppercase">Total Amount</div>
                      <div className="font-mono text-lg font-black text-brand-400">
                        ₹{Number(order.totalAmount).toFixed(2)}
                      </div>
                    </div>

                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold border ${
                        order.status === 'PAID'
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                          : order.status === 'FAILED'
                          ? 'bg-rose-500/20 text-rose-400 border-rose-500/30'
                          : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>
                </div>

                {/* Line Items Table */}
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Purchased Items
                  </h4>
                  <div className="bg-slate-950 rounded-xl border border-slate-800/80 divide-y divide-slate-850 overflow-hidden">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="p-3 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-3">
                          <span className="text-slate-600 font-mono text-[10px]">{idx + 1}.</span>
                          <span className="font-semibold text-white">{item.name}</span>
                        </div>
                        <div className="flex items-center gap-6 font-mono text-slate-300">
                          <span className="text-slate-500">Qty: {item.quantity}</span>
                          <span>₹{Number(item.priceAtPurchase).toFixed(2)}</span>
                          <span className="font-bold text-white">
                            ₹{(item.priceAtPurchase * item.quantity).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Transaction & Delivery Metadata */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 text-xs text-slate-400 border-t border-slate-800/80">
                  <div>
                    <span className="text-slate-500">Shipping To:</span>{' '}
                    <span className="text-slate-300 font-medium">{shipping}</span>
                  </div>
                  {order.payment && (
                    <div className="md:text-right">
                      <span className="text-slate-500">Payment TxID:</span>{' '}
                      <span className="font-mono text-slate-300 font-semibold">
                        {order.payment.transactionId}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
