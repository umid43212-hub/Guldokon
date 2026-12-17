create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- The first signed-in user becomes the shop admin; later callers only learn whether they are one.
create or replace function public.claim_admin()
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return false; end if;
  perform pg_advisory_xact_lock(748211);
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (uid, 'admin');
  end if;
  return exists (select 1 from public.user_roles where user_id = uid and role = 'admin');
end $$;
revoke execute on function public.claim_admin() from public, anon;
grant execute on function public.claim_admin() to authenticated;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  image_path text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  name text not null,
  description text not null default '',
  price integer not null check (price >= 0),
  image_path text,
  is_active boolean not null default true,
  is_featured boolean not null default false,
  created_at timestamptz not null default now()
);
create index products_category_id_idx on public.products (category_id, created_at desc);

create table public.shop_settings (
  id boolean primary key default true check (id),
  shop_name text not null default 'Guldokon',
  tagline text not null default '',
  phone text not null default '',
  telegram_username text not null default '',
  address text not null default '',
  working_hours text not null default '',
  delivery_note text not null default ''
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001) unique,
  customer_name text not null,
  phone text not null,
  telegram_username text not null default '',
  delivery_address text not null default '',
  note text not null default '',
  total integer not null default 0,
  status text not null default 'new',
  created_at timestamptz not null default now()
);
create index orders_created_at_idx on public.orders (created_at desc);
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit_price integer not null,
  quantity integer not null check (quantity > 0)
);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_product_id_idx on public.order_items (product_id);

grant select on public.categories, public.products, public.shop_settings to anon;
grant select, insert, update, delete on public.categories, public.products, public.orders, public.order_items to authenticated;
grant select, update on public.shop_settings to authenticated;
grant all on public.categories, public.products, public.shop_settings, public.orders, public.order_items to service_role;

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.shop_settings enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "Public reads active categories" on public.categories for select to anon using (is_active);
create policy "Signed-in reads categories" on public.categories for select to authenticated
  using (is_active or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins insert categories" on public.categories for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update categories" on public.categories for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete categories" on public.categories for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Public reads active products" on public.products for select to anon using (is_active);
create policy "Signed-in reads products" on public.products for select to authenticated
  using (is_active or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins insert products" on public.products for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update products" on public.products for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete products" on public.products for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Public reads shop settings" on public.shop_settings for select to anon using (true);
create policy "Signed-in reads shop settings" on public.shop_settings for select to authenticated using (true);
create policy "Admins update shop settings" on public.shop_settings for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

create policy "Admins read orders" on public.orders for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update orders" on public.orders for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete orders" on public.orders for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins read order items" on public.order_items for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- Guests place orders only through this function: prices and names come from the products table.
create or replace function public.place_order(
  _customer_name text, _phone text, _telegram_username text,
  _delivery_address text, _note text, _items jsonb
) returns bigint language plpgsql security definer set search_path = public as $$
declare
  new_id uuid; new_number bigint; item jsonb; p record; qty integer; sum_total integer := 0;
begin
  if length(trim(coalesce(_customer_name, ''))) < 2 or length(_customer_name) > 100 then
    raise exception 'invalid_name';
  end if;
  if length(regexp_replace(coalesce(_phone, ''), '\D', '', 'g')) < 9 or length(_phone) > 30 then
    raise exception 'invalid_phone';
  end if;
  if _items is null or jsonb_typeof(_items) <> 'array'
     or jsonb_array_length(_items) < 1 or jsonb_array_length(_items) > 50 then
    raise exception 'invalid_items';
  end if;
  insert into public.orders (customer_name, phone, telegram_username, delivery_address, note)
  values (trim(_customer_name), trim(_phone), left(trim(coalesce(_telegram_username, '')), 64),
          left(trim(coalesce(_delivery_address, '')), 300), left(trim(coalesce(_note, '')), 500))
  returning id, number into new_id, new_number;
  for item in select * from jsonb_array_elements(_items) loop
    qty := (item->>'quantity')::integer;
    if qty is null or qty < 1 or qty > 99 then raise exception 'invalid_quantity'; end if;
    select id, name, price into p from public.products
      where id = (item->>'product_id')::uuid and is_active;
    if not found then raise exception 'product_unavailable'; end if;
    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity)
    values (new_id, p.id, p.name, p.price, qty);
    sum_total := sum_total + p.price * qty;
  end loop;
  update public.orders set total = sum_total where id = new_id;
  return new_number;
end $$;
revoke execute on function public.place_order(text, text, text, text, text, jsonb) from public;
grant execute on function public.place_order(text, text, text, text, text, jsonb) to anon, authenticated, service_role;

insert into public.shop_settings (shop_name, tagline, phone, telegram_username, address, working_hours, delivery_note)
values ('Guldokon', 'Gullar, shokolad va bayram kostyumlari', '+998 90 000 00 00', 'guldokon',
        'Toshkent shahri', 'Har kuni 09:00 – 22:00', 'Shahar bo''ylab yetkazib beramiz');

insert into public.categories (id, slug, name, description, image_path, sort_order) values
  ('11111111-0000-0000-0000-000000000001', 'gullar', 'Gullar', 'Yangi uzilgan gullardan mualliflik guldastalari', 'seed/cat-gullar.jpg', 1),
  ('11111111-0000-0000-0000-000000000002', 'shokolad', 'Shokolad', 'Qo''lda tayyorlangan shokolad to''plamlari', 'seed/cat-shokolad.jpg', 2),
  ('11111111-0000-0000-0000-000000000003', 'ayiq-kostyumlari', 'Ayiq kostyumlari', 'Kiyiladigan katta ayiq kostyumlari bilan tabrik', 'seed/cat-ayiq.jpg', 3),
  ('11111111-0000-0000-0000-000000000004', 'qahramon-kostyumlari', 'Qahramon kostyumlari', 'Bayramlar uchun qahramon liboslari', 'seed/cat-qahramon.jpg', 4);

insert into public.products (category_id, name, description, price, image_path, is_featured) values
  ('11111111-0000-0000-0000-000000000001', '51 dona qizil atirgul', 'Uzun poyali qizil atirgullardan yig''ilgan mumtoz guldasta. Atlas lenta va qalin qog''oz o''ramida topshiriladi.', 650000, 'seed/p-atirgul.jpg', true),
  ('11111111-0000-0000-0000-000000000001', 'Pushti pion guldastasi', 'Mayin pushti pionlar va evkalipt novdalaridan iborat nafis kompozitsiya.', 480000, 'seed/p-pion.jpg', true),
  ('11111111-0000-0000-0000-000000000001', 'Oq lolalar savati', 'To''qilgan savatda oq lolalar. Uy va ofis uchun yengil bahoriy sovg''a.', 390000, 'seed/p-lola.jpg', false),
  ('11111111-0000-0000-0000-000000000002', 'Assorti shokolad to''plami', 'Sutli, achchiq va oq shokoladdan qo''lda tayyorlangan 24 dona konfet, sovg''a qutisida.', 220000, 'seed/p-assorti.jpg', true),
  ('11111111-0000-0000-0000-000000000002', 'Shokoladli qulupnay qutisi', 'Belgiya shokoladiga botirilgan yangi qulupnaylar, 16 dona.', 260000, 'seed/p-qulupnay.jpg', false),
  ('11111111-0000-0000-0000-000000000002', 'Tryufel to''plami', 'Kakao kukuniga belangan klassik tryufellar, 12 dona.', 180000, 'seed/p-tryufel.jpg', false),
  ('11111111-0000-0000-0000-000000000003', 'Jigarrang ayiq kostyumi', 'Bo''yi ikki metrga yaqin, yumshoq jigarrang ayiq kostyumi. Tug''ilgan kun va kutib olish marosimlari uchun.', 350000, 'seed/p-ayiq-jigarrang.jpg', true),
  ('11111111-0000-0000-0000-000000000003', 'Oq ayiq kostyumi', 'Qor rangidagi katta ayiq kostyumi, bo''ynida qizil bant bilan.', 380000, 'seed/p-ayiq-oq.jpg', false),
  ('11111111-0000-0000-0000-000000000003', 'Pushti ayiq kostyumi', 'Sevgi izhori va tug''ruqxonadan kutib olish uchun pushti ayiq kostyumi.', 380000, 'seed/p-ayiq-pushti.jpg', false),
  ('11111111-0000-0000-0000-000000000004', 'Ritsar libosi', 'Kumush rang zirh va qizil yopinchiqli ritsar libosi. Bolalar bayramlari uchun.', 300000, 'seed/p-ritsar.jpg', false),
  ('11111111-0000-0000-0000-000000000004', 'Malika libosi', 'Uzun moviy ko''ylak va tojdan iborat ertak malikasi libosi.', 320000, 'seed/p-malika.jpg', true),
  ('11111111-0000-0000-0000-000000000004', 'Kosmonavt libosi', 'Oq skafandr va dubulg''a bilan kosmonavt libosi.', 300000, 'seed/p-kosmonavt.jpg', false);
