'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { apiClient } from '../../lib/api';

export default function CheckoutPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { items, totalAmount, clearCart } = useCart();

  const [simulateFailure, setSimulateFailure] = useState<boolean>(false);
  const [shippingAddress, setShippingAddress] = useState({
    street: '100 Silicon Way, Suite 400',
    city: 'San Francisco',
    state: 'CA',
    postalCode: '94107',
    country: 'USA',
  });

  const [isProcessing, setIsProcessing] = useState(false);
  const [currentStep, setCurrentStep] = useState<string | null>(null);
  const [result, setResult] = useState<{
    success: boolean;
    orderId?: string;
    transactionId?: string;
    message?: string;
    steps?: string[];
  } | null>(null);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push('/login');
      return;
    }

    setIsProcessing(true);
    setResult(null);
    setCurrentStep('1. Validating Redis shopping cart & reserving atomic stock locks...');

    try {
      const res = await apiClient<{
        order: { id: string };
        payment: { transactionId: string; status: string };
        checkoutFlowSteps: string[];
      }>('/orders/checkout', {
        method: 'POST',
        body: JSON.stringify({
          shippingAddress,
          paymentProvider: 'MOCK_GATEWAY',
          simulateFailure,
        }),
      });

      setCurrentStep('Completed! ACID transaction committed on PostgreSQL Primary.');
      setResult({
        success: true,
        orderId: res.data.order.id,
        transactionId: res.data.payment.transactionId,
        steps: res.data.checkoutFlowSteps || [],
      });

      await clearCart();
    } catch (err: any) {
      setResult({
        success: false,
        message: err.message || 'Payment simulation failed',
        steps: [
          '1. Fetched Redis cart',
          '2. Acquired Redis stock locks',
          '3. Simulated payment gateway decline',
          '4. Automatically released all Redis distributed stock locks',
        ],
      });
    } finally {
      setIsProcessing(false);
    }
  };

  if (items.length === 0 && !result) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="text-4xl">🛒</div>
        <h2 className="text-2xl font-bold text-white">Your Cart is Empty</h2>
        <p className="text-sm text-slate-400">Add enterprise hardware from the catalog before checking out.</p>
        <Link
          href="/"
          className="inline-block mt-4 bg-brand-600 hover:bg-brand-500 text-white font-semibold text-xs px-5 py-2.5 rounded-xl shadow-lg shadow-brand-600/30 transition-all"
        >
          Explore Catalog
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-black text-white">Checkout</h1>
        <p className="text-xs text-slate-400 mt-1">
          7-Step High-Level Design (HLD) distributed checkout transaction flow
        </p>
      </div>

      {/* Transaction Result Modal / Banner */}
      {result && (
        <div
          className={`p-6 rounded-2xl border ${
            result.success
              ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
              : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
          } shadow-2xl space-y-4`}
        >
          <div className="flex items-center gap-3">
            <span className="text-2xl">{result.success ? '✅' : '🛑'}</span>
            <div>
              <h3 className="text-lg font-bold text-white">
                {result.success ? 'Order Placed & Confirmed!' : 'Checkout Transaction Declined'}
              </h3>
              <p className="text-xs text-slate-300">
                {result.success
                  ? `Order ID: ${result.orderId} (Payment TxID: ${result.transactionId})`
                  : result.message}
              </p>
            </div>
          </div>

          {/* Step Trace */}
          {result.steps && result.steps.length > 0 && (
            <div className="bg-slate-950/80 p-4 rounded-xl border border-slate-800 text-xs font-mono space-y-1.5">
              <div className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-2">
                Distributed Flow Execution Log:
              </div>
              {result.steps.map((st, i) => (
                <div key={i} className="flex items-center gap-2 text-slate-300">
                  <span className="text-emerald-400">✓</span>
                  <span>{st}</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            {result.success ? (
              <Link
                href="/orders"
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-lg shadow-emerald-600/30 transition-all"
              >
                View Order in History →
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setResult(null)}
                className="bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-lg shadow-rose-600/30 transition-all"
              >
                Retry Transaction
              </button>
            )}
            <Link
              href="/"
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs px-4 py-2.5 rounded-xl border border-slate-700 transition-colors"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      )}

      {/* Main Grid: Form + Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Shipping & Simulation Toggle */}
        <form onSubmit={handleCheckout} className="lg:col-span-7 space-y-6">
          {/* Mock Gateway Simulation Toggle Card */}
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>⚡ Mock Payment Gateway Simulation</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Simulate external payment responses to demonstrate transactional rollback
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSimulateFailure(false)}
                className={`p-3.5 rounded-xl text-xs font-bold border flex flex-col items-start gap-1 transition-all ${
                  !simulateFailure
                    ? 'bg-emerald-500/10 border-emerald-500 text-emerald-300 shadow-md shadow-emerald-500/10'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                  <span>Simulate SUCCESS</span>
                </div>
                <span className="text-[10px] font-normal text-slate-400 text-left">
                  Commit ACID DB tx & dispatch RabbitMQ event
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSimulateFailure(true)}
                className={`p-3.5 rounded-xl text-xs font-bold border flex flex-col items-start gap-1 transition-all ${
                  simulateFailure
                    ? 'bg-rose-500/10 border-rose-500 text-rose-300 shadow-md shadow-rose-500/10'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-rose-500"></span>
                  <span>Simulate FAILURE</span>
                </div>
                <span className="text-[10px] font-normal text-slate-400 text-left">
                  Simulate decline & rollback Redis stock locks
                </span>
              </button>
            </div>
          </div>

          {/* Shipping Address */}
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-white">Shipping Address</h3>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Street Address</label>
                <input
                  type="text"
                  required
                  value={shippingAddress.street}
                  onChange={(e) => setShippingAddress({ ...shippingAddress, street: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-brand-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">City</label>
                  <input
                    type="text"
                    required
                    value={shippingAddress.city}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, city: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">State / Province</label>
                  <input
                    type="text"
                    required
                    value={shippingAddress.state}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, state: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Postal Code</label>
                  <input
                    type="text"
                    required
                    value={shippingAddress.postalCode}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, postalCode: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Country</label>
                  <input
                    type="text"
                    required
                    value={shippingAddress.country}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, country: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isProcessing}
            className={`w-full font-bold py-4 rounded-xl shadow-xl flex items-center justify-center gap-2 text-sm transition-all ${
              simulateFailure
                ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/30'
                : 'bg-brand-600 hover:bg-brand-500 text-white shadow-brand-600/30'
            } disabled:opacity-50`}
          >
            {isProcessing ? (
              <span className="flex items-center gap-2">
                <span className="animate-spin">↻</span>
                <span>Executing 7-Step HLD Flow...</span>
              </span>
            ) : (
              <span>
                {simulateFailure
                  ? `Simulate Failed Checkout (₹${totalAmount.toFixed(2)})`
                  : `Authorize & Place Order (₹${totalAmount.toFixed(2)})`}
              </span>
            )}
          </button>
        </form>

        {/* Right: Order Items Summary */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-4">
          <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-3">Order Summary</h3>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {items.map((it) => (
              <div key={it.productId} className="flex justify-between items-center text-xs">
                <div className="truncate max-w-[200px]">
                  <p className="font-semibold text-white truncate">{it.name}</p>
                  <p className="text-slate-400">Qty: {it.quantity}</p>
                </div>
                <div className="font-mono text-slate-200">
                  ₹{(it.currentPrice * it.quantity).toFixed(2)}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-800 pt-3 space-y-2 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Subtotal</span>
              <span className="font-mono text-slate-300">₹{totalAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Shipping & Handling</span>
              <span className="text-emerald-400 font-semibold">FREE (Express Delivery)</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Estimated Tax</span>
              <span className="font-mono text-slate-300">₹0.00</span>
            </div>
            <div className="flex justify-between text-base font-bold text-white pt-2 border-t border-slate-800">
              <span>Total Due</span>
              <span className="font-mono text-brand-400">₹{totalAmount.toFixed(2)}</span>
            </div>
          </div>

          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-[11px] text-slate-400 space-y-1">
            <div className="font-semibold text-slate-300">Transaction Guarantee:</div>
            <p>1. Stock is reserved with a 10-minute Redis lock window.</p>
            <p>2. Database write occurs on PostgreSQL Primary.</p>
            <p>3. Invoice & email dispatched asynchronously via RabbitMQ.</p>
          </div>
        </div>
      </div>
    </main>
  );
}
