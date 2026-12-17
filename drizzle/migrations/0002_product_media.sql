create table public.product_media (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  path text not null,
  kind text not null default 'image' check (kind in ('image', 'video')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index product_media_product_id_idx on public.product_media (product_id, sort_order);

grant select on public.product_media to anon;
grant select, insert, update, delete on public.product_media to authenticated;
grant all on public.product_media to service_role;
alter table public.product_media enable row level security;

create policy "Public reads product media" on public.product_media for select to anon using (true);
create policy "Signed-in reads product media" on public.product_media for select to authenticated using (true);
create policy "Admins insert product media" on public.product_media for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update product media" on public.product_media for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete product media" on public.product_media for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- A product holds at most 10 photos and videos.
create or replace function public.enforce_product_media_limit()
returns trigger language plpgsql set search_path = public as $$
begin
  perform 1 from public.products where id = new.product_id for update;
  if (select count(*) from public.product_media where product_id = new.product_id) >= 10 then
    raise exception 'media_limit_reached';
  end if;
  return new;
end $$;
create trigger product_media_limit before insert on public.product_media
  for each row execute function public.enforce_product_media_limit();

insert into public.product_media (product_id, path, kind, sort_order)
select id, image_path, 'image', 0 from public.products where image_path is not null;