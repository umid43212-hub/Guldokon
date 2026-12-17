alter table public.orders
  add column public_token text not null default replace(gen_random_uuid()::text, '-', ''),
  add column customer_chat_id bigint,
  add column notified_at timestamptz,
  add column received_at timestamptz,
  add column received_notified_at timestamptz;
create unique index orders_public_token_idx on public.orders (public_token);
create index orders_customer_chat_id_idx on public.orders (customer_chat_id);

-- Same rules as place_order; also hands the buyer the secret tracking token of the new order.
create or replace function public.place_order_v2(
  _customer_name text, _phone text, _telegram_username text,
  _delivery_address text, _note text, _items jsonb
) returns jsonb language plpgsql security definer set search_path = public as $$
declare n bigint; t text;
begin
  n := public.place_order(_customer_name, _phone, _telegram_username, _delivery_address, _note, _items);
  select public_token into t from public.orders where number = n;
  return jsonb_build_object('number', n, 'token', t);
end $$;
revoke execute on function public.place_order_v2(text, text, text, text, text, jsonb) from public;
grant execute on function public.place_order_v2(text, text, text, text, text, jsonb) to anon, authenticated, service_role;

-- What the buyer sees on the tracking page: no name, phone or address.
create or replace function public.order_status(_token text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'number', o.number, 'status', o.status, 'total', o.total,
    'created_at', o.created_at, 'received_at', o.received_at,
    'items', coalesce((select jsonb_agg(jsonb_build_object('name', i.product_name, 'price', i.unit_price, 'quantity', i.quantity) order by i.id)
                         from public.order_items i where i.order_id = o.id), '[]'::jsonb))
  from public.orders o
  where length(_token) = 32 and o.public_token = _token
$$;
revoke execute on function public.order_status(text) from public;
grant execute on function public.order_status(text) to anon, authenticated, service_role;

-- The buyer confirms receipt only once the order is on its way or delivered.
create or replace function public.confirm_order_received(_token text)
returns boolean language plpgsql security definer set search_path = public as $$
declare hit uuid;
begin
  update public.orders set status = 'received', received_at = now()
   where length(_token) = 32 and public_token = _token and status in ('delivering', 'done')
   returning id into hit;
  return hit is not null;
end $$;
revoke execute on function public.confirm_order_received(text) from public;
grant execute on function public.confirm_order_received(text) to anon, authenticated, service_role;

-- Sales numbers for the admin; runs as the caller, so only admins (and the server) see any orders.
create or replace function public.sales_report()
returns jsonb language sql stable set search_path = public as $$
  with live as (select * from public.orders where status <> 'cancelled'),
  day_start as (select (date_trunc('day', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent') as ts)
  select jsonb_build_object(
    'today', (select jsonb_build_object('orders', count(*), 'total', coalesce(sum(total), 0)) from live, day_start where created_at >= ts),
    'week',  (select jsonb_build_object('orders', count(*), 'total', coalesce(sum(total), 0)) from live where created_at >= now() - interval '7 days'),
    'month', (select jsonb_build_object('orders', count(*), 'total', coalesce(sum(total), 0)) from live where created_at >= now() - interval '30 days'),
    'all',   (select jsonb_build_object('orders', count(*), 'total', coalesce(sum(total), 0)) from live),
    'by_status', (select coalesce(jsonb_object_agg(status, c), '{}'::jsonb) from (select status, count(*) as c from public.orders group by status) s),
    'customers', (select count(distinct regexp_replace(phone, '\D', '', 'g')) from live),
    'top', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (
              select i.product_name as name, sum(i.quantity)::int as quantity, sum(i.quantity * i.unit_price)::bigint as total
                from public.order_items i join live on live.id = i.order_id
               where live.created_at >= now() - interval '30 days'
               group by i.product_name order by sum(i.quantity) desc, i.product_name limit 5) t)
  )
$$;
revoke execute on function public.sales_report() from public, anon;
grant execute on function public.sales_report() to authenticated, service_role;

-- Keys that open the admin panel from the owner's Telegram chat; only the server reads them.
create table public.telegram_admin_sessions (
  token_hash text primary key,
  chat_id bigint not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index telegram_admin_sessions_chat_id_idx on public.telegram_admin_sessions (chat_id);
grant all on public.telegram_admin_sessions to service_role;
alter table public.telegram_admin_sessions enable row level security;