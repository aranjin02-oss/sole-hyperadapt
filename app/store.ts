import type { Store, Item, Line, Delivery } from "./types";
import { products } from "./catalog";

export const initial: Store = {
  items: products.map((p) => ({ ...p, stock: 20 })),
  accounts: [],
  orders: [],
  session: "",
};
export const stages = ["Pending", "Confirmed", "Shipped", "Delivered"];
export const inventory = (items: Item[], cart: Line[]) =>
  items.map((p) => ({
    ...p,
    stock:
      p.stock -
      cart.filter((x) => x.id === p.id).reduce((sum, x) => sum + x.qty, 0),
  }));
export function checkout(
  db: Store,
  cart: Line[],
  delivery: Delivery,
): Store | null {
  const items = inventory(db.items, cart);
  if (
    !cart.length ||
    items.some((p) => p.stock < 0) ||
    cart.some(
      (x) =>
        !Number.isInteger(x.qty) ||
        x.qty < 1 ||
        !db.items.some((p) => p.id === x.id && p.price === x.price),
    )
  )
    return null;
  const order = {
    id: crypto.randomUUID(),
    created: Date.now(),
    owner: db.session,
    total: cart.reduce((sum, x) => sum + x.qty * x.price, 0),
    lines: cart,
    delivery,
    stage: 0,
  };
  return { ...db, items, orders: [order, ...db.orders] };
}
export async function digest(value: string, salt: string) {
  const encode = (s: string) => new TextEncoder().encode(s);
  const key = await crypto.subtle.importKey(
    "raw",
    encode(value),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bytes = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: encode(salt), iterations: 600000 },
    key,
    256,
  );
  return Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
