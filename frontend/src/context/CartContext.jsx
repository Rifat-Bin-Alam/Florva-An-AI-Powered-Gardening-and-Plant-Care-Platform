import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user, showToast } = useAuth();
  const storageKey = user?._id ? `florva_cart_${user._id}` : 'florva_cart_guest';
  const [cartItems, setCartItems] = useState([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setCartItems(parsed);
          return;
        }
      }
      setCartItems([]);
    } catch {
      setCartItems([]);
    }
  }, [storageKey]);

  const persist = useCallback(
    (nextItems) => {
      setCartItems(nextItems);
      try {
        localStorage.setItem(storageKey, JSON.stringify(nextItems));
      } catch {
        // Ignore storage quota errors
      }
    },
    [storageKey]
  );

  const addToCart = useCallback(
    (product, quantity = 1) => {
      if (!product || !product._id) return false;
      if (!product.inStock || product.stock <= 0 || product.status !== 'in_stock') {
        showToast('This product is currently out of stock.', 'error');
        return false;
      }

      const qty = Math.max(1, Math.floor(Number(quantity) || 1));
      const existingIndex = cartItems.findIndex((item) => item.productId === product._id);

      if (existingIndex >= 0) {
        const current = cartItems[existingIndex];
        const maxStock = Number(product.stock);
        const nextQty = Math.min(current.quantity + qty, maxStock);

        if (current.quantity >= maxStock) {
          showToast(`Maximum available stock (${maxStock}) already in your cart.`, 'info');
          return false;
        }

        const updated = cartItems.map((item, idx) =>
          idx === existingIndex
            ? {
                ...item,
                quantity: nextQty,
                price: Number(product.price),
                stock: maxStock,
                name: product.name,
                image: product.image,
                category: product.category,
              }
            : item
        );
        persist(updated);
        showToast(`Updated "${product.name}" quantity in cart.`, 'success');
        return true;
      }

      const clampedQty = Math.min(qty, Number(product.stock));
      persist([
        ...cartItems,
        {
          productId: product._id,
          name: product.name,
          price: Number(product.price),
          image: product.image,
          category: product.category,
          stock: Number(product.stock),
          quantity: clampedQty,
        },
      ]);
      showToast(`Added "${product.name}" to your cart.`, 'success');
      return true;
    },
    [cartItems, persist, showToast]
  );

  const updateQuantity = useCallback(
    (productId, nextQuantity) => {
      const qty = Math.floor(Number(nextQuantity) || 0);
      if (qty <= 0) {
        persist(cartItems.filter((item) => item.productId !== productId));
        return;
      }

      const updated = cartItems.map((item) => {
        if (item.productId !== productId) return item;
        const max = item.stock ? Math.min(qty, item.stock) : qty;
        return { ...item, quantity: max };
      });
      persist(updated);
    },
    [cartItems, persist]
  );

  const removeFromCart = useCallback(
    (productId) => {
      persist(cartItems.filter((item) => item.productId !== productId));
    },
    [cartItems, persist]
  );

  const clearCart = useCallback(() => {
    persist([]);
  }, [persist]);

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shippingFee = cartItems.length === 0 ? 0 : cartSubtotal >= 2500 ? 0 : 80;
  const cartTotal = cartSubtotal + shippingFee;

  return (
    <CartContext.Provider
      value={{
        cartItems,
        cartCount,
        cartSubtotal,
        shippingFee,
        cartTotal,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
