import { describe, expect, it } from "vitest";
import { addItem, cartCount, cartTotal, setQuantity, type CartItem } from "@/lib/cart-math";

const rose = { productId: "a", name: "Atirgul", price: 650000, imageUrl: null };
const choco = { productId: "b", name: "Shokolad", price: 220000, imageUrl: null };

describe("cart", () => {
  it("sums mixed products: flowers and chocolate in one order", () => {
    let items: CartItem[] = [];
    items = addItem(items, rose, 1);
    items = addItem(items, choco, 2);
    expect(cartTotal(items)).toBe(650000 + 2 * 220000);
    expect(cartCount(items)).toBe(3);
  });

  it("adding the same product again raises its quantity instead of duplicating it", () => {
    const items = addItem(addItem([], rose, 1), rose, 2);
    expect(items).toHaveLength(1);
    expect(items[0]?.quantity).toBe(3);
  });

  it("setting quantity below one removes the product", () => {
    const items = setQuantity(addItem([], rose, 1), "a", 0);
    expect(items).toHaveLength(0);
  });
});
