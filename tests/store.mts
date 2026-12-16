import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const a = "11111111-1111-1111-1111-111111111111",
  b = "22222222-2222-2222-2222-222222222222";
await db.exec(`create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key);
insert into auth.users values ('${a}'),('${b}');
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid',true)::uuid $$;
grant usage on schema auth to authenticated,anon;`);
await db.exec(
  readFileSync("supabase/migrations/202612160001_sole.sql", "utf8"),
);
const q = async (sql: string) =>
  (await db.query<Record<string, unknown>>(sql)).rows;
await db.exec("set role anon");
assert.equal((await q("select * from sole_products")).length, 14);
await assert.rejects(q("select * from sole_orders"));
await db.exec(`set role authenticated;set test.uid='${a}'`);
const line = { id: 1, qty: 2, price: 140, size: 42 };
const buy = (lines: (typeof line)[]) =>
  db.query("select sole_checkout($1::jsonb,$2::jsonb)", [
    JSON.stringify(lines),
    JSON.stringify({
      name: "Test",
      address: "Test",
      phone: "0",
      payment: "Demo card",
    }),
  ]);
await assert.rejects(buy([{ ...line, price: 1 }]));
await assert.rejects(buy([line, { ...line, qty: 19 }]));
assert.equal(
  (await q("select stock from sole_products where id=1"))[0].stock,
  20,
);
await buy([line]);
assert.equal(
  (await q("select stock from sole_products where id=1"))[0].stock,
  18,
);
assert.equal((await q("select total from sole_orders"))[0].total, 280);
assert.equal(
  (await q("update sole_products set stock=0 returning id")).length,
  0,
);
await assert.rejects(q(`insert into sole_admins values ('${a}')`));
await db.exec(`set test.uid='${b}'`);
assert.equal((await q("select * from sole_orders")).length, 0);
await db.exec(
  `reset role;insert into sole_admins values ('${b}');set role authenticated`,
);
assert.equal(
  (await q("update sole_orders set stage=1 returning id")).length,
  1,
);
console.log(
  "PASS: catalog, RLS, checkout, price validation, rollback, inventory, admin",
);
await db.close();
