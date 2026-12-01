"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Product } from "@/data/products";

export type CartLine = { productId: string; name: string; vendor: string; price: number; image: string; quantity: number; options: Record<string, string> };
type CartProduct = Pick<Product, "name" | "vendor" | "price" | "image"> & { id: string | number };
type CartContextValue = {
  items: CartLine[]; cartCount: number; subtotal: number; couponCode: string;
  setCouponCode: (code: string) => void;
  addItem: (product: CartProduct, options: Record<string, string>, quantity?: number) => void;
  updateQuantity: (productId: string | number, options: Record<string, string>, quantity: number) => void;
  removeItem: (productId: string | number, options: Record<string, string>) => void;
  clearCart: () => void;
};
const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "marketly-cart-v1";
const COUPON_KEY = "marketly-coupon-v1";
const sameLine = (item: CartLine, productId: string | number, options: Record<string, string>) => item.productId === String(productId) && JSON.stringify(item.options) === JSON.stringify(options);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartLine[]>([]);
  const [couponCode, setCouponCodeState] = useState("");
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) setItems((JSON.parse(stored) as CartLine[]).map(line => ({ ...line, productId: String(line.productId) })));
      setCouponCodeState(window.localStorage.getItem(COUPON_KEY) ?? "");
    } catch {
      window.localStorage.removeItem(STORAGE_KEY); window.localStorage.removeItem(COUPON_KEY);
    } finally { setHydrated(true); }
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    if (couponCode) window.localStorage.setItem(COUPON_KEY, couponCode); else window.localStorage.removeItem(COUPON_KEY);
  }, [items, couponCode, hydrated]);
  const setCouponCode = useCallback((code: string) => setCouponCodeState(code), []);
  const addItem = useCallback((product: CartProduct, options: Record<string, string>, quantity = 1) => {
    const id = String(product.id);
    setItems(current => {
      const existing = current.find(item => sameLine(item, id, options));
      if (existing) return current.map(item => sameLine(item, id, options) ? { ...item, quantity: Math.min(99, item.quantity + quantity) } : item);
      return [...current, { productId: id, name: product.name, vendor: product.vendor, price: product.price, image: product.image, quantity: Math.min(99, quantity), options }];
    });
  }, []);
  const updateQuantity = useCallback((productId: string | number, options: Record<string, string>, quantity: number) => {
    setItems(current => quantity <= 0 ? current.filter(item => !sameLine(item, productId, options)) : current.map(item => sameLine(item, productId, options) ? { ...item, quantity: Math.min(quantity, 99) } : item));
  }, []);
  const removeItem = useCallback((productId: string | number, options: Record<string, string>) => setItems(current => current.filter(item => !sameLine(item, productId, options))), []);
  const clearCart = useCallback(() => { setItems([]); setCouponCodeState(""); }, []);
  const value = useMemo(() => ({ items, cartCount: items.reduce((n, item) => n + item.quantity, 0), subtotal: items.reduce((n, item) => n + item.price * item.quantity, 0), couponCode, setCouponCode, addItem, updateQuantity, removeItem, clearCart }), [items, couponCode, setCouponCode, addItem, updateQuantity, removeItem, clearCart]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
export function useCart() { const context = useContext(CartContext); if (!context) throw new Error("useCart must be used inside CartProvider"); return context; }
