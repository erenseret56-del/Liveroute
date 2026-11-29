-- LiveRoute schema: users, addresses, deliveries, address_corrections
-- Row Level Security: customers only see their own data; agents only see
-- addresses for deliveries assigned to them; corrections go through a checked function.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('customer', 'agent');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.delivery_status as enum ('confirmed', 'assigned', 'picked_up', 'approaching', 'near', 'delivered');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- users (profile row per auth user)
-- ---------------------------------------------------------------------------
create table if not exists public.users (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 120),
  email       text,
  phone       text,
  role        public.user_role not null default 'customer',
  preferred_language text not null default 'en',
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- addresses
-- ---------------------------------------------------------------------------
create table if not exists public.addresses (
  id                      uuid primary key default gen_random_uuid(),
  customer_id             uuid not null references public.users (id) on delete cascade,
  label                   text not null check (char_length(label) between 1 and 60),
  original_transcript     text not null default '',
  language                text not null default 'en',
  latitude                double precision check (latitude between -90 and 90),
  longitude               double precision check (longitude between -180 and 180),
  landmarks               jsonb not null default '[]'::jsonb,
  directions              jsonb not null default '[]'::jsonb,
  visual_clues            jsonb not null default '[]'::jsonb,
  house_number            text,
  floor                   text,
  gate_description        text,
  additional_instructions text not null default '',
  digipin                 text check (digipin is null or digipin ~ '^[2-9CFJKLMPT]{10}$'),
  is_default              boolean not null default false,
  version                 integer not null default 1,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
create index if not exists addresses_customer_idx on public.addresses (customer_id);
create unique index if not exists addresses_one_default_per_customer on public.addresses (customer_id) where is_default;

-- ---------------------------------------------------------------------------
-- deliveries
-- ---------------------------------------------------------------------------
create table if not exists public.deliveries (
  id           uuid primary key default gen_random_uuid(),
  customer_id  uuid not null references public.users (id) on delete cascade,
  agent_id     uuid references public.users (id) on delete set null,
  address_id   uuid not null references public.addresses (id) on delete restrict,
  status       public.delivery_status not null default 'confirmed',
  assigned_at  timestamptz,
  delivered_at timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists deliveries_customer_idx on public.deliveries (customer_id);
create index if not exists deliveries_agent_idx on public.deliveries (agent_id);
create index if not exists deliveries_address_idx on public.deliveries (address_id);

-- ---------------------------------------------------------------------------
-- address_corrections (agent voice feedback)
-- ---------------------------------------------------------------------------
create table if not exists public.address_corrections (
  id                     uuid primary key default gen_random_uuid(),
  address_id             uuid not null references public.addresses (id) on delete cascade,
  delivery_id            uuid references public.deliveries (id) on delete set null,
  agent_id               uuid not null references public.users (id) on delete cascade,
  original_instructions  jsonb not null,
  corrected_instructions jsonb not null,
  voice_transcript       text not null,
  summary                text,
  created_at             timestamptz not null default now()
);
create index if not exists corrections_address_idx on public.address_corrections (address_id);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.current_role_is(r public.user_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.users u where u.id = auth.uid() and u.role = r);
$$;

-- An agent may read an address while assigned to an open delivery there,
-- or for 24 hours after delivering it (to record a correction).
create or replace function public.agent_can_access_address(a_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.deliveries d
    where d.address_id = a_id
      and d.agent_id = auth.uid()
      and (d.status <> 'delivered' or d.delivered_at > now() - interval '24 hours')
  );
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists addresses_touch on public.addresses;
create trigger addresses_touch before update on public.addresses
  for each row execute function public.touch_updated_at();

-- Agents may only move a delivery's status forward; they cannot reassign or edit other fields.
create or replace function public.guard_delivery_update()
returns trigger language plpgsql as $$
begin
  if auth.uid() = old.agent_id and auth.uid() <> old.customer_id then
    if new.customer_id <> old.customer_id or new.agent_id is distinct from old.agent_id or new.address_id <> old.address_id then
      raise exception 'Agents can only update delivery status' using errcode = '42501';
    end if;
    if new.status < old.status then
      raise exception 'Delivery status cannot move backwards' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists deliveries_guard on public.deliveries;
create trigger deliveries_guard before update on public.deliveries
  for each row execute function public.guard_delivery_update();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.addresses enable row level security;
alter table public.deliveries enable row level security;
alter table public.address_corrections enable row level security;

-- users
drop policy if exists users_select_self on public.users;
create policy users_select_self on public.users for select using (id = auth.uid());

drop policy if exists users_select_delivery_counterparts on public.users;
create policy users_select_delivery_counterparts on public.users for select using (
  exists (
    select 1 from public.deliveries d
    where (d.agent_id = auth.uid() and d.customer_id = users.id)
       or (d.customer_id = auth.uid() and d.agent_id = users.id)
  )
);

drop policy if exists users_insert_self on public.users;
create policy users_insert_self on public.users for insert with check (id = auth.uid());

drop policy if exists users_update_self on public.users;
create policy users_update_self on public.users for update using (id = auth.uid()) with check (id = auth.uid());

-- addresses
drop policy if exists addresses_customer_all on public.addresses;
create policy addresses_customer_all on public.addresses for all
  using (customer_id = auth.uid()) with check (customer_id = auth.uid());

drop policy if exists addresses_agent_read_assigned on public.addresses;
create policy addresses_agent_read_assigned on public.addresses for select
  using (public.agent_can_access_address(id));
-- (No agent UPDATE policy: agent corrections go through apply_address_correction.)

-- deliveries
drop policy if exists deliveries_customer_read on public.deliveries;
create policy deliveries_customer_read on public.deliveries for select using (customer_id = auth.uid());

drop policy if exists deliveries_customer_insert on public.deliveries;
create policy deliveries_customer_insert on public.deliveries for insert with check (
  customer_id = auth.uid()
  and exists (select 1 from public.addresses a where a.id = address_id and a.customer_id = auth.uid())
);

drop policy if exists deliveries_agent_read on public.deliveries;
create policy deliveries_agent_read on public.deliveries for select using (agent_id = auth.uid());

drop policy if exists deliveries_agent_update on public.deliveries;
create policy deliveries_agent_update on public.deliveries for update
  using (agent_id = auth.uid()) with check (agent_id = auth.uid());

-- address_corrections
drop policy if exists corrections_customer_read on public.address_corrections;
create policy corrections_customer_read on public.address_corrections for select using (
  exists (select 1 from public.addresses a where a.id = address_id and a.customer_id = auth.uid())
);

drop policy if exists corrections_agent_read_own on public.address_corrections;
create policy corrections_agent_read_own on public.address_corrections for select using (agent_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Agent correction: validate assignment, record history and update the address atomically.
-- ---------------------------------------------------------------------------
create or replace function public.apply_address_correction(
  p_address_id uuid,
  p_delivery_id uuid,
  p_voice_transcript text,
  p_corrected_instructions jsonb,
  p_added_visual_clues jsonb default '[]'::jsonb,
  p_gate_description text default null,
  p_summary text default null
) returns public.address_corrections
language plpgsql security definer set search_path = public as $$
declare
  v_address public.addresses;
  v_row public.address_corrections;
begin
  if not exists (
    select 1 from public.deliveries d
    where d.id = p_delivery_id and d.address_id = p_address_id and d.agent_id = auth.uid()
      and (d.status <> 'delivered' or d.delivered_at > now() - interval '24 hours')
  ) then
    raise exception 'Not assigned to this delivery' using errcode = '42501';
  end if;

  if jsonb_typeof(p_corrected_instructions) <> 'array' or jsonb_array_length(p_corrected_instructions) > 40 then
    raise exception 'Invalid instructions' using errcode = '22023';
  end if;

  select * into v_address from public.addresses where id = p_address_id for update;

  insert into public.address_corrections (address_id, delivery_id, agent_id, original_instructions, corrected_instructions, voice_transcript, summary)
  values (p_address_id, p_delivery_id, auth.uid(), v_address.directions, p_corrected_instructions, left(p_voice_transcript, 2000), left(p_summary, 300))
  returning * into v_row;

  update public.addresses
     set directions = p_corrected_instructions,
         visual_clues = (
           select coalesce(jsonb_agg(distinct v), '[]'::jsonb)
           from jsonb_array_elements(v_address.visual_clues || coalesce(p_added_visual_clues, '[]'::jsonb)) as t(v)
         ),
         gate_description = coalesce(p_gate_description, v_address.gate_description),
         version = v_address.version + 1
   where id = p_address_id;

  return v_row;
end $$;

revoke all on function public.apply_address_correction(uuid, uuid, text, jsonb, jsonb, text, text) from public;
grant execute on function public.apply_address_correction(uuid, uuid, text, jsonb, jsonb, text, text) to authenticated;
