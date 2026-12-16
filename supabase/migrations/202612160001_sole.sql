begin;
create table public.sole_admins (
  id uuid primary key references auth.users(id) on delete cascade
);
create table public.sole_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  address text not null default '' check (length(address)<=400),
  phone text not null default '' check (length(phone)<=50)
);
create table public.sole_products (
  id bigint primary key,
  details jsonb not null check (jsonb_typeof(details)='object' and details ?& array['name','brand','image','category','price']),
  stock integer not null check (stock between 0 and 1000000),
  constraint sole_price check ((details->>'price')::integer between 1 and 1000000)
);
create table public.sole_orders (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id),
  created timestamptz not null default now(),
  lines jsonb not null, delivery jsonb not null,
  total bigint not null check (total>0),
  stage smallint not null default 0 check (stage between 0 and 3)
);
create index sole_order_history on public.sole_orders(owner, created desc);
alter table public.sole_admins enable row level security;
alter table public.sole_profiles enable row level security;
alter table public.sole_products enable row level security;
alter table public.sole_orders enable row level security;
revoke all on public.sole_admins, public.sole_profiles, public.sole_products, public.sole_orders from public, anon, authenticated;
grant select on public.sole_products to anon, authenticated;
grant select on public.sole_admins,public.sole_profiles,public.sole_orders to authenticated;
grant insert,update on public.sole_profiles to authenticated;
grant insert,update,delete on public.sole_products to authenticated;
grant update(stage) on public.sole_orders to authenticated;
create policy own_role on public.sole_admins for select to authenticated using(id=(select auth.uid()));
create policy own_profile on public.sole_profiles to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy catalog_read on public.sole_products for select to anon,authenticated using(true);
create policy catalog_admin on public.sole_products to authenticated
 using(exists(select 1 from public.sole_admins where id=(select auth.uid())))
 with check(exists(select 1 from public.sole_admins where id=(select auth.uid())));
create policy own_orders on public.sole_orders for select to authenticated
 using(owner=(select auth.uid()) or exists(select 1 from public.sole_admins where id=(select auth.uid())));
create policy dispatch on public.sole_orders for update to authenticated
 using(exists(select 1 from public.sole_admins where id=(select auth.uid())));

create function public.sole_checkout(cart jsonb, shipping jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  buyer uuid:=auth.uid();
  entry jsonb;
  product public.sole_products%rowtype;
  qty integer;
  amount bigint:=0;
  receipt jsonb:='[]';
  order_id uuid;
begin
  if buyer is null then raise exception 'Sign in required'; end if;
  if cart is null or jsonb_typeof(cart)<>'array' or jsonb_array_length(cart) not between 1 and 100
    or shipping is null or jsonb_typeof(shipping)<>'object' or length(shipping::text)>2000
    or coalesce(shipping->>'payment','') not in ('Cash on delivery','Demo card')
    or length(trim(coalesce(shipping->>'address','')))=0
    or length(trim(coalesce(shipping->>'name','')))=0
    or length(trim(coalesce(shipping->>'phone','')))=0 then raise exception 'Invalid delivery or cart'; end if;
  for entry in select value from jsonb_array_elements(cart) order by (value->>'id')::bigint loop
    qty:=(entry->>'qty')::integer;
    if qty is null or qty not between 1 and 999 or coalesce((entry->>'size')::int,0) not between 38 and 45
      or coalesce(entry->>'colorName','Original') not in ('Original','Graphite','Dune','Varsity Red','Clay','Forest','Sea Glass','Glacier','Royal','Iris','Rose')
      then raise exception 'Invalid variant'; end if;
    select * into product from public.sole_products where id=(entry->>'id')::bigint for update;
    if not found or product.stock<qty then raise exception 'Stock limit reached'; end if;
    if (entry->>'price')::int is distinct from (product.details->>'price')::int then raise exception 'Product changed'; end if;
    update public.sole_products set stock=stock-qty where id=product.id;
    amount:=amount+qty*(product.details->>'price')::bigint;
    receipt:=receipt||jsonb_build_array(product.details||jsonb_build_object('id',product.id,'key',gen_random_uuid(),
      'qty',qty,'size',(entry->>'size')::int,'colorName',coalesce(entry->>'colorName','Original')));
  end loop;
  insert into public.sole_orders(owner,lines,delivery,total) values(buyer,receipt,
    jsonb_build_object('name',shipping->>'name','address',shipping->>'address','phone',shipping->>'phone','payment',shipping->>'payment'),amount)
    returning id into order_id;
  return order_id;
end $$;
revoke all on function public.sole_checkout(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.sole_checkout(jsonb,jsonb) to authenticated;

insert into public.sole_products(id,details,stock) values
(1, '{"brand":"Nike","name":"Nike Air Max 1","category":"Lifestyle","price":140,"color":"#bfc2cf","image":"shoe1-hd","rating":"4.8","listPrice":0}', 20),
(6, '{"brand":"adidas","name":"adidas Samba OG","category":"Lifestyle","price":100,"color":"#e7e4df","image":"shoe6","rating":"4.9","listPrice":125}', 20),
(8, '{"brand":"New Balance","name":"New Balance 574","category":"Lifestyle","price":95,"color":"#bba991","image":"shoe8","rating":"4.7","listPrice":110}', 20),
(10, '{"brand":"PUMA","name":"PUMA Suede Classic","category":"Lifestyle","price":85,"color":"#225343","image":"shoe10","rating":"4.6","listPrice":100}', 20),
(12, '{"brand":"ASICS","name":"ASICS GEL-KAYANO 14","category":"Running","price":150,"color":"#abbcd1","image":"shoe12","rating":"4.8","listPrice":0}', 20),
(13, '{"brand":"Salomon","name":"Salomon XT-6","category":"Outdoor","price":180,"color":"#73734b","image":"shoe13","rating":"4.9","listPrice":0}', 20),
(14, '{"brand":"Reebok","name":"Reebok Club C 85","category":"Lifestyle","price":90,"color":"#f0ebe6","image":"shoe14","rating":"4.7","listPrice":129}', 20),
(2, '{"brand":"Nike","name":"Nike Air Zoom Pegasus 40","category":"Running","price":160,"color":"#36304e","image":"shoe2-hd","rating":"4.7","listPrice":0}', 20),
(7, '{"brand":"adidas","name":"adidas Gazelle","category":"Lifestyle","price":100,"color":"#214697","image":"shoe7","rating":"4.8","listPrice":125}', 20),
(9, '{"brand":"New Balance","name":"New Balance 530","category":"Running","price":110,"color":"#babec8","image":"shoe9","rating":"4.8","listPrice":0}', 20),
(11, '{"brand":"PUMA","name":"PUMA Palermo","category":"Lifestyle","price":95,"color":"#d7bea4","image":"shoe11","rating":"4.7","listPrice":115}', 20),
(3, '{"brand":"Nike","name":"Nike Air Force 1 ’07","category":"Lifestyle","price":110,"color":"#eeeeee","image":"shoe3-hd","rating":"4.8","listPrice":0}', 20),
(4, '{"brand":"Nike","name":"Nike Dunk Low","category":"Basketball","price":96,"color":"#a83d48","image":"shoe4-hd","rating":"4.6","listPrice":120}', 20),
(5, '{"brand":"Nike","name":"Nike HyperAdapt","category":"Training","price":220,"color":"#20232b","image":"hyperadapt","rating":"4.8","listPrice":0}', 20);
commit;
