'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiClient } from '../lib/api';
import { useAuth } from './AuthContext';

export interface CartItem {
  productId: string;
  name: string;
  currentPrice: number;
  quantity: number;
  imageUrl?: string;
  inStock?: boolean;
  availableStock?: number;
}

interface CartContextType {
  items: CartItem[];
  totalAmount: number;
  itemCount: number;
  isCartOpen: boolean;
  isLoading: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  addToCart: (productId: string, quantity?: number, meta?: Partial<CartItem>) => Promise<void>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  removeFromCart: (productId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [totalAmount, setTotalAmount] = useState<number>(0);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const calculateTotal = (cartItems: CartItem[]) => {
    return cartItems.reduce((acc, it) => acc + (it.currentPrice || 0) * it.quantity, 0);
  };

  const refreshCart = useCallback(async () => {
    if (!user) {
      // Local storage fallback for guest
      const local = localStorage.getItem('shopscale_local_cart');
      if (local) {
        try {
          const parsed = JSON.parse(local);
          setItems(parsed);
          setTotalAmount(calculateTotal(parsed));
        } catch {
          setItems([]);
        }
      }
      return;
    }

    setIsLoading(true);
    try {
      const res = await apiClient<{ items: CartItem[]; totalAmount: number }>('/cart');
      if (res.data) {
        setItems(res.data.items || []);
        setTotalAmount(res.data.totalAmount || 0);
      }
    } catch {
      // Fallback
      const local = localStorage.getItem('shopscale_local_cart');
      if (local) {
        try {
          const parsed = JSON.parse(local);
          setItems(parsed);
          setTotalAmount(calculateTotal(parsed));
        } catch {}
      }
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const saveLocalCart = (newItems: CartItem[]) => {
    setItems(newItems);
    setTotalAmount(calculateTotal(newItems));
    localStorage.setItem('shopscale_local_cart', JSON.stringify(newItems));
  };

  const addToCart = async (productId: string, quantity: number = 1, meta?: Partial<CartItem>) => {
    if (!user) {
      // Guest cart
      const existing = [...items];
      const idx = existing.findIndex((i) => i.productId === productId);
      if (idx > -1) {
        existing[idx].quantity += quantity;
      } else {
        existing.push({
          productId,
          name: meta?.name || 'ShopScale Product',
          currentPrice: meta?.currentPrice || 0,
          quantity,
          imageUrl: meta?.imageUrl,
          inStock: true,
        });
      }
      saveLocalCart(existing);
      setIsCartOpen(true);
      return;
    }

    try {
      await apiClient('/cart/items', {
        method: 'POST',
        body: JSON.stringify({ productId, quantity }),
      });
      await refreshCart();
      setIsCartOpen(true);
    } catch (err: any) {
      // Optimistic local update fallback
      const existing = [...items];
      const idx = existing.findIndex((i) => i.productId === productId);
      if (idx > -1) {
        existing[idx].quantity += quantity;
      } else {
        existing.push({
          productId,
          name: meta?.name || 'ShopScale Product',
          currentPrice: meta?.currentPrice || 0,
          quantity,
          imageUrl: meta?.imageUrl,
          inStock: true,
        });
      }
      saveLocalCart(existing);
      setIsCartOpen(true);
    }
  };

  const updateQuantity = async (productId: string, quantity: number) => {
    if (quantity <= 0) {
      return removeFromCart(productId);
    }

    if (!user) {
      const updated = items.map((i) => (i.productId === productId ? { ...i, quantity } : i));
      saveLocalCart(updated);
      return;
    }

    try {
      await apiClient(`/cart/items/${productId}`, {
        method: 'PATCH',
        body: JSON.stringify({ quantity }),
      });
      await refreshCart();
    } catch {
      const updated = items.map((i) => (i.productId === productId ? { ...i, quantity } : i));
      saveLocalCart(updated);
    }
  };

  const removeFromCart = async (productId: string) => {
    if (!user) {
      const filtered = items.filter((i) => i.productId !== productId);
      saveLocalCart(filtered);
      return;
    }

    try {
      await apiClient(`/cart/items/${productId}`, {
        method: 'DELETE',
      });
      await refreshCart();
    } catch {
      const filtered = items.filter((i) => i.productId !== productId);
      saveLocalCart(filtered);
    }
  };

  const clearCart = async () => {
    if (!user) {
      saveLocalCart([]);
      return;
    }

    try {
      await apiClient('/cart', {
        method: 'DELETE',
      });
      setItems([]);
      setTotalAmount(0);
    } catch {
      saveLocalCart([]);
    }
  };

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        totalAmount,
        itemCount,
        isCartOpen,
        isLoading,
        openCart: () => setIsCartOpen(true),
        closeCart: () => setIsCartOpen(false),
        toggleCart: () => setIsCartOpen(!isCartOpen),
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        refreshCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = (): CartContextType => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
