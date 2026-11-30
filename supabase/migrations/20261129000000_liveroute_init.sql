-- LiveRoute schema (delivery-partner app).
-- Partners own their orders, calls and corrections. Address memory is shared
-- doorstep knowledge keyed by a normalised address, readable only by partners who
-- currently (or very recently) have an order to that address. Customers never use
-- LiveRoute and have no rows here beyond the masked reference the platform provides.

create extension if not exists pgcrypto;

do $$ begin
  create type public.platform_id as enum ('swiggy', 'zomato', 'other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum ('assigned', 'picked_up', 'en_route', 'arriving', 'delivered');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
-- Same normalisation as the app (mobile/src/services/memory/addressKey.ts).
create or replace function public.address_key(t text)
returns text language sql immutable as $$
  select trim(regexp_replace(
    regexp_replace(
      regexp_replace(lower(coalesce(t, '')), '[#,./\\-]', ' ', 'g'),
      '\m(no|number|flat|house|h|door|plot|near|opp|opposite|the|and|bengaluru|bangalore|karnataka|india)\M', ' ', 'g'),
    '\s+', ' ', 'g'));
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- partners
-- ---------------------------------------------------------------------------
create table if not exists public.partners (
  id                 uuid primary key references auth.users (id) on delete cascade,
  name               text not null check (char_length(name) between 1 and 120),
  phone              text,
  email              text,
  preferred_language text not null default 'hi',
  active_platform    public.platform_id,
  created_at         timestamptz not null default now()
);

-- Platform links. `demo` until an authorised partner integration is connected.
create table if not exists public.platform_connections (
  partner_id   uuid not null references public.partners (id) on delete cascade,
  platform     public.platform_id not null,
  status       text not null default 'demo' check (status in ('demo', 'connected', 'unavailable')),
  connected_at timestamptz,
  primary key (partner_id, platform)
);

-- ---------------------------------------------------------------------------
-- orders (synced from the platform adapter)
-- ---------------------------------------------------------------------------
create table if not exists public.orders (
  id              uuid primary key default gen_random_uuid(),
  partner_id      uuid not null references public.partners (id) on delete cascade,
  platform        public.platform_id not null,
  order_code      text not null,
  customer_ref    text not null,               -- masked reference as shown by the platform
  customer_language text not null default 'en',
  address_text    text not null,
  address_key     text generated always as (public.address_key(address_text)) stored,
  locality        text not null default '',
  latitude        double precision check (latitude between -90 and 90),
  longitude       double precision check (longitude between -180 and 180),
  landmarks       jsonb not null default '[]'::jsonb,
  instructions    text not null default '',
  status          public.order_status not null default 'assigned',
  call_directions jsonb,                        -- structured directions from a confirmed customer call
  placed_at       timestamptz not null default now(),
  picked_up_at    timestamptz,
  delivered_at    timestamptz,
  unique (partner_id, platform, order_code)
);
create index if not exists orders_partner_idx on public.orders (partner_id, status);
create index if not exists orders_address_key_idx on public.orders (address_key);

-- ---------------------------------------------------------------------------
-- address_memories (shared doorstep knowledge)
-- ---------------------------------------------------------------------------
create table if not exists public.address_memories (
  id           uuid primary key default gen_random_uuid(),
  address_key  text not null unique,
  address_text text not null,
  locality     text not null default '',
  latitude     double precision,
  longitude    double precision,
  structured   jsonb not null,                  -- landmarks, directions, visual clues, gate, floor…
  digipin      text check (digipin is null or digipin ~ '^[2-9CFJKLMPT]{10}$'),
  version      integer not null default 1,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

drop trigger if exists address_memories_touch on public.address_memories;
create trigger address_memories_touch before update on public.address_memories
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- address_corrections (agents' spoken corrections; history is append-only)
-- ---------------------------------------------------------------------------
create table if not exists public.address_corrections (
  id                     uuid primary key default gen_random_uuid(),
  memory_id              uuid not null references public.address_memories (id) on delete cascade,
  order_id               uuid references public.orders (id) on delete set null,
  partner_id             uuid not null references public.partners (id) on delete cascade,
  original_instructions  jsonb not null,
  corrected_instructions jsonb not null,
  voice_transcript       text not null,
  summary                text,
  created_at             timestamptz not null default now()
);
create index if not exists corrections_memory_idx on public.address_corrections (memory_id);

-- ---------------------------------------------------------------------------
-- call_sessions (consented call captures and the partner's match decision)
-- ---------------------------------------------------------------------------
create table if not exists public.call_sessions (
  id                  uuid primary key default gen_random_uuid(),
  partner_id          uuid not null references public.partners (id) on delete cascade,
  platform            public.platform_id not null,
  language            text not null,
  transcript          text not null,
  structured          jsonb not null,
  candidate_order_ids uuid[] not null default '{}',
  matched_order_id    uuid references public.orders (id) on delete set null,
  created_at          timestamptz not null default now()
);
create index if not exists call_sessions_partner_idx on public.call_sessions (partner_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Access helpers
-- ---------------------------------------------------------------------------
-- A partner may read a memory while they have an open order to that address,
-- or for 24 hours after delivering there (to record a correction).
create or replace function public.partner_can_access_memory(key text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.orders o
    where o.address_key = key
      and o.partner_id = auth.uid()
      and (o.status <> 'delivered' or o.delivered_at > now() - interval '24 hours')
  );
$$;

-- Partners may only move an order's status forward and attach call directions.
create or replace function public.guard_order_update()
returns trigger language plpgsql as $$
begin
  if new.partner_id <> old.partner_id or new.platform <> old.platform or new.order_code <> old.order_code
     or new.address_text <> old.address_text or new.customer_ref <> old.customer_ref then
    raise exception 'Only status and call directions can change' using errcode = '42501';
  end if;
  if new.status < old.status then
    raise exception 'Order status cannot move backwards' using errcode = '42501';
  end if;
  if new.status = 'delivered' and old.status <> 'delivered' then
    new.delivered_at := now();
  end if;
  return new;
end $$;

drop trigger if exists orders_guard on public.orders;
create trigger orders_guard before update on public.orders
  for each row execute function public.guard_order_update();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.partners enable row level security;
alter table public.platform_connections enable row level security;
alter table public.orders enable row level security;
alter table public.address_memories enable row level security;
alter table public.address_corrections enable row level security;
alter table public.call_sessions enable row level security;

drop policy if exists partners_self on public.partners;
create policy partners_self on public.partners for all using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists connections_self on public.platform_connections;
create policy connections_self on public.platform_connections for all using (partner_id = auth.uid()) with check (partner_id = auth.uid());

drop policy if exists orders_select_own on public.orders;
create policy orders_select_own on public.orders for select using (partner_id = auth.uid());
drop policy if exists orders_insert_own on public.orders;
create policy orders_insert_own on public.orders for insert with check (partner_id = auth.uid());
drop policy if exists orders_update_own on public.orders;
create policy orders_update_own on public.orders for update using (partner_id = auth.uid()) with check (partner_id = auth.uid());

drop policy if exists memories_read_assigned on public.address_memories;
create policy memories_read_assigned on public.address_memories for select using (public.partner_can_access_memory(address_key));
-- No insert/update policies: memories change only through apply_memory_correction.

drop policy if exists corrections_read on public.address_corrections;
create policy corrections_read on public.address_corrections for select using (
  partner_id = auth.uid()
  or exists (select 1 from public.address_memories m where m.id = memory_id and public.partner_can_access_memory(m.address_key))
);

drop policy if exists calls_self on public.call_sessions;
create policy calls_self on public.call_sessions for all using (partner_id = auth.uid()) with check (partner_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Spoken correction → address memory (atomic, assignment-checked).
-- ---------------------------------------------------------------------------
create or replace function public.apply_memory_correction(
  p_order_id uuid,
  p_voice_transcript text,
  p_base_structured jsonb,
  p_corrected_instructions jsonb,
  p_added_visual_clues jsonb default '[]'::jsonb,
  p_gate_description text default null,
  p_summary text default null,
  p_digipin text default null
) returns public.address_corrections
language plpgsql security definer set search_path = public as $$
declare
  v_order public.orders;
  v_memory public.address_memories;
  v_row public.address_corrections;
begin
  select * into v_order from public.orders
   where id = p_order_id and partner_id = auth.uid()
     and (status <> 'delivered' or delivered_at > now() - interval '24 hours');
  if not found then
    raise exception 'Not your active or recent order' using errcode = '42501';
  end if;

  if jsonb_typeof(p_corrected_instructions) <> 'array' or jsonb_array_length(p_corrected_instructions) > 40 then
    raise exception 'Invalid instructions' using errcode = '22023';
  end if;

  insert into public.address_memories (address_key, address_text, locality, latitude, longitude, structured, digipin, version)
  values (v_order.address_key, v_order.address_text, v_order.locality, v_order.latitude, v_order.longitude, p_base_structured, p_digipin, 0)
  on conflict (address_key) do nothing;

  select * into v_memory from public.address_memories where address_key = v_order.address_key for update;

  insert into public.address_corrections (memory_id, order_id, partner_id, original_instructions, corrected_instructions, voice_transcript, summary)
  values (v_memory.id, p_order_id, auth.uid(), coalesce(v_memory.structured -> 'directions', '[]'::jsonb), p_corrected_instructions,
          left(p_voice_transcript, 2000), left(p_summary, 300))
  returning * into v_row;

  update public.address_memories
     set structured = jsonb_set(
           jsonb_set(
             jsonb_set(structured, '{directions}', p_corrected_instructions),
             '{visualClues}',
             (select coalesce(jsonb_agg(distinct v), '[]'::jsonb)
                from jsonb_array_elements(coalesce(structured -> 'visualClues', '[]'::jsonb) || coalesce(p_added_visual_clues, '[]'::jsonb)) as t(v))),
           '{gateDescription}', coalesce(to_jsonb(p_gate_description), structured -> 'gateDescription', 'null'::jsonb)),
         version = v_memory.version + 1
   where id = v_memory.id;

  return v_row;
end $$;

revoke all on function public.apply_memory_correction(uuid, text, jsonb, jsonb, jsonb, text, text, text) from public;
grant execute on function public.apply_memory_correction(uuid, text, jsonb, jsonb, jsonb, text, text, text) to authenticated;
