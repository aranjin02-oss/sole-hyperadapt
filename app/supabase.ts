import { createClient } from "@supabase/supabase-js";

import type { Product, Item, Line, Store, Order, Delivery } from "./types";
type Table<Row> = {
  Row: Row;
  Insert: Row;
  Update: Partial<Row>;
  Relationships: [];
};
type Database = {
  public: {
    Tables: {
      sole_products: Table<{
        id: number;
        details: Omit<Product, "id">;
        stock: number;
      }>;
      sole_profiles: Table<{
        id: string;
        name: string;
        phone: string;
        address: string;
      }>;
      sole_admins: Table<{ id: string }>;
      sole_orders: Table<Order>;
    };
    Views: Record<never, never>;
    Functions: {
      sole_checkout: {
        Args: {
          cart: Pick<Line, "id" | "size" | "qty" | "colorName" | "price">[];
          shipping: Delivery;
        };
        Returns: string;
      };
    };
  };
};
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const cloud = Boolean(url || key);
let client: ReturnType<typeof createClient<Database>> | undefined;
export function supabase() {
  if (!url || !key) throw Error("Supabase configuration incomplete");
  return (client ??= createClient<Database>(url, key));
}

export async function catalog(): Promise<Item[]> {
  const { data, error } = await supabase()
    .from("sole_products")
    .select("id,details,stock")
    .order("id");
  if (error) throw error;
  if (!data.length) throw Error("Empty catalog");
  return data.map(({ details, id, stock }) => ({ ...details, id, stock }));
}

export async function snapshot(): Promise<Store> {
  const api = supabase();
  const {
    data: { session },
    error,
  } = await api.auth.getSession();
  if (error) throw error;
  const items = await catalog();
  if (!session)
    return { items, accounts: [], session: "", orders: [], admin: false };
  const { user } = session;
  const email = user.email;
  if (!email) throw Error("Email required");
  const [profile, role, history] = await Promise.all([
    api.from("sole_profiles").select("*").eq("id", user.id).maybeSingle(),
    api.from("sole_admins").select("id").eq("id", user.id).maybeSingle(),
    api.from("sole_orders").select("*").order("created", { ascending: false }),
  ]);
  for (const result of [profile, role, history])
    if (result.error) throw result.error;
  const account = {
    name: user.user_metadata?.name || email.split("@")[0],
    ...profile.data,
    email,
  };
  return {
    items,
    accounts: [account],
    session: email,
    admin: !!role.data,
    orders: (history.data ?? []).map((o) => ({
      ...o,
      owner: o.owner === user.id ? email : o.owner,
    })),
  };
}

export async function saveAdmin(current: Store, next: Store) {
  const api = supabase();
  const order = next.orders.find(
    (o) => o.stage !== current.orders.find((p) => p.id === o.id)?.stage,
  );
  const removed = current.items.find(
    (item) => !next.items.some((p) => p.id === item.id),
  );
  let mutation;
  if (order) {
    mutation = api
      .from("sole_orders")
      .update({ stage: order.stage })
      .eq("id", order.id)
      .eq("stage", order.stage - 1);
  } else if (removed) {
    mutation = api.from("sole_products").delete().eq("id", removed.id);
  } else {
    const item = next.items.find((p) => !current.items.includes(p));
    if (!item) throw Error("Product changed");
    const { id, stock, ...details } = item;
    const old = current.items.find((p) => p.id === id);
    const table = api.from("sole_products");
    mutation = old
      ? table.update({ stock, details }).eq("id", id).eq("stock", old.stock)
      : table.insert({ id, stock, details });
  }
  const { error } = await mutation.select("id").single();
  if (error) throw error;
}

export async function placeOrder(lines: Line[], shipping: Delivery) {
  const cart = lines.map(({ id, size, qty, colorName, price }) => ({
    id,
    size,
    qty,
    colorName,
    price,
  }));
  const { error } = await supabase().rpc("sole_checkout", { cart, shipping });
  if (error) throw error;
}
