create table public.telegram_admins (
  chat_id bigint primary key,
  user_id uuid not null,
  linked_at timestamptz not null default now()
);
create index telegram_admins_user_id_idx on public.telegram_admins (user_id);
grant select, delete on public.telegram_admins to authenticated;
grant all on public.telegram_admins to service_role;
alter table public.telegram_admins enable row level security;
create policy "Admins read own bot links" on public.telegram_admins for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Admins remove own bot links" on public.telegram_admins for delete to authenticated
  using (user_id = (select auth.uid()));

create table public.telegram_link_codes (
  code text primary key,
  user_id uuid not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index telegram_link_codes_user_id_idx on public.telegram_link_codes (user_id);
grant insert, delete on public.telegram_link_codes to authenticated;
grant all on public.telegram_link_codes to service_role;
alter table public.telegram_link_codes enable row level security;
create policy "Admins create own link codes" on public.telegram_link_codes for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete own link codes" on public.telegram_link_codes for delete to authenticated
  using (user_id = (select auth.uid()));

create table public.telegram_drafts (
  id uuid primary key default gen_random_uuid(),
  chat_id bigint not null,
  step text not null default 'category' check (step in ('category', 'price', 'done')),
  media jsonb not null default '[]'::jsonb,
  hint text not null default '',
  category_id uuid references public.categories(id) on delete set null,
  product_id uuid references public.products(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index telegram_drafts_chat_id_idx on public.telegram_drafts (chat_id, created_at desc);
create index telegram_drafts_category_id_idx on public.telegram_drafts (category_id);
create index telegram_drafts_product_id_idx on public.telegram_drafts (product_id);
grant all on public.telegram_drafts to service_role;
alter table public.telegram_drafts enable row level security;

create table public.telegram_updates (
  update_id bigint primary key,
  created_at timestamptz not null default now()
);
grant all on public.telegram_updates to service_role;
alter table public.telegram_updates enable row level security;

-- Appends one file to a draft without losing files that arrive at the same moment (albums).
create or replace function public.telegram_draft_add_media(_draft_id uuid, _path text, _kind text)
returns integer language plpgsql set search_path = public as $$
declare n integer;
begin
  update public.telegram_drafts
     set media = media || jsonb_build_array(jsonb_build_object('path', _path, 'kind', _kind)),
         updated_at = now()
   where id = _draft_id and step <> 'done' and jsonb_array_length(media) < 10
   returning jsonb_array_length(media) into n;
  return coalesce(n, 0);
end $$;
revoke execute on function public.telegram_draft_add_media(uuid, text, text) from public, anon, authenticated;
grant execute on function public.telegram_draft_add_media(uuid, text, text) to service_role;