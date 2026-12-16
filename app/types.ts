export type Language = "mn" | "en";
export type Translate = (key: string) => string;
export type Signup = boolean | "reset";
export type Cut = "jeans" | "wide" | "joggers" | "shorts";
export type Fit = {
  length: number;
  size: number;
  inside: boolean;
  cut: Cut;
  fabric: string;
};
export type Product = {
  id: number;
  brand: string;
  name: string;
  category: string;
  price: number;
  listPrice: number;
  color: string;
  image: string;
  rating: string;
  colorName?: string;
  palette?: string[];
};
export type Item = Product & { stock: number };
export type Line = Item & { key: string; size: number; qty: number };
export type Delivery = {
  name: string;
  phone: string;
  address: string;
  payment: string;
};
export type Order = {
  id: string;
  owner: string;
  created: number | string;
  lines: Line[];
  delivery: Delivery;
  total: number;
  stage: number;
};
export type AccountData = {
  email: string;
  name: string;
  address?: string;
  phone?: string;
  salt?: string;
  hash?: string;
  recovery?: string;
};
export type Store = {
  items: Item[];
  accounts: AccountData[];
  orders: Order[];
  session: string;
  admin?: boolean;
};
export type Save = (store: Store) => void | Promise<boolean | void>;
export type AccountProps = {
  db: Store;
  t: Translate;
  signup: Signup;
  open: (panel: string) => void;
};
export function formFields(form: HTMLFormElement): Record<string, string> {
  return Object.fromEntries(
    Array.from(new FormData(form), ([key, value]) => [key, String(value)]),
  );
}
export function deliveryFields(form: HTMLFormElement): Delivery {
  const { name, phone, address, payment } = formFields(form);
  return { name, phone, address, payment };
}
