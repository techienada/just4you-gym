-- Just4You Ladies Gym: base schema plus owner / trainer / member features
-- Run once in the Supabase SQL Editor. The existing members table must already exist.

create extension if not exists pgcrypto;

-- MEMBERS
alter table if exists members
  add column if not exists join_date date default current_date,
  add column if not exists expiry_date date,
  add column if not exists fee_status text default 'unpaid',
  add column if not exists fee_amount numeric default 0,
  add column if not exists fee_paid_date date,
  add column if not exists package_type text,
  add column if not exists payment_status text default 'pending',
  add column if not exists last_payment_date date,
  add column if not exists last_payment_amount numeric,
  add column if not exists role text default 'member',
  add column if not exists is_archived boolean not null default false,
  add column if not exists added_by uuid references members(id),
  add column if not exists added_by_user_id uuid references members(id),
  add column if not exists added_by_name text,
  add column if not exists added_by_role text;

update members set role = 'member' where role is null;

-- One Just4You organization. Legacy gym rows are consolidated below.
create table if not exists gyms (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

insert into gyms (name) values ('Just4You') on conflict (name) do nothing;

alter table if exists members
  add column if not exists gym_id uuid references gyms(id);

update members
set gym_id = (select id from gyms where name = 'Just4You')
where gym_id is null;

create index if not exists members_gym_id_idx on members(gym_id);
create index if not exists members_added_by_user_id_idx on members(added_by_user_id);

-- TEA ORDERS
create table if not exists tea_orders (
  id uuid default gen_random_uuid() primary key,
  product_id text not null,
  product_name text not null,
  customer_name text not null,
  phone text not null,
  quantity integer not null default 1,
  notes text,
  address text,
  payment_method text default 'upi',
  cod_extra_charge numeric default 0,
  total_amount numeric not null default 0,
  status text not null default 'new',
  ordered_on timestamp default now(),
  created_at timestamp default now()
);

alter table if exists tea_orders
  add column if not exists address text,
  add column if not exists payment_method text default 'upi',
  add column if not exists cod_extra_charge numeric default 0,
  add column if not exists gym_id uuid references gyms(id);

-- Existing public tea orders have no member link; associate them with Just4You.
update tea_orders
set gym_id = (select id from gyms where name = 'Just4You')
where gym_id is null;

create index if not exists tea_orders_gym_id_idx on tea_orders(gym_id);

-- UPI PAYMENTS
create table if not exists upi_payments (
  id uuid default gen_random_uuid() primary key,
  member_id uuid references members(id) on delete cascade,
  member_name text,
  amount numeric not null,
  package_type text,
  status text default 'pending',
  submitted_at timestamp default now(),
  confirmed_at timestamp
);

alter table if exists upi_payments
  add column if not exists member_name text,
  add column if not exists package_type text,
  add column if not exists status text default 'pending',
  add column if not exists submitted_at timestamp default now(),
  add column if not exists confirmed_at timestamp,
  add column if not exists gym_id uuid references gyms(id);

update upi_payments p
set gym_id = m.gym_id
from members m
where p.gym_id is null and p.member_id = m.id;

update upi_payments
set gym_id = (select id from gyms where name = 'Just4You')
where gym_id is null;

create index if not exists upi_payments_gym_id_idx on upi_payments(gym_id);

-- LEGACY shared-workout table retained for old records. The active app uses
-- member_workout_plans below, so members never receive a common gym plan.
create table if not exists workout_plans (
  id uuid primary key default gen_random_uuid(),
  gym_id uuid not null references gyms(id) on delete cascade,
  day_of_week text not null check (day_of_week in ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')),
  body_part text not null,
  exercises jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  unique (gym_id, day_of_week)
);

-- Consolidate membership, tea, and payment records under Just4You.
-- Existing shared workout plans are preserved but are not assigned to members.
do $$
declare
  just4you_id uuid;
begin
  select id into just4you_id from gyms where name = 'Just4You';
  update members set gym_id = just4you_id where gym_id is distinct from just4you_id;
  update tea_orders set gym_id = just4you_id where gym_id is distinct from just4you_id;
  update upi_payments set gym_id = just4you_id where gym_id is distinct from just4you_id;
end $$;

-- LEGACY one-plan-per-member table. Existing rows are preserved as Monday
-- entries in member_diet_plans below; the active app uses the weekly table.
create table if not exists diet_plans (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null unique references members(id) on delete cascade,
  goal text,
  meals jsonb not null default '[]'::jsonb,
  notes text,
  updated_at timestamptz not null default now()
);

create index if not exists diet_plans_member_id_idx on diet_plans(member_id);

-- PERSONALISED WEEKLY WORKOUTS: one plan per member and weekday.
create table if not exists member_workout_plans (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id) on delete cascade,
  gym_id uuid not null references gyms(id),
  day_of_week text not null check (day_of_week in ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')),
  body_part text not null,
  exercises jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  unique (member_id, day_of_week)
);

create index if not exists member_workout_plans_member_idx on member_workout_plans(member_id);

-- PERSONALISED WEEKLY DIETS: each member can have a different meal plan each day.
create table if not exists member_diet_plans (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references members(id) on delete cascade,
  gym_id uuid not null references gyms(id),
  day_of_week text not null check (day_of_week in ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')),
  goal text,
  meals jsonb not null default '[]'::jsonb,
  notes text,
  updated_at timestamptz not null default now(),
  unique (member_id, day_of_week)
);

create index if not exists member_diet_plans_member_idx on member_diet_plans(member_id);

-- Preserve any existing member-specific diet as that member's Monday plan.
insert into member_diet_plans (member_id, gym_id, day_of_week, goal, meals, notes, updated_at)
select d.member_id, coalesce(m.gym_id, (select id from gyms where name = 'Just4You')),
  'Monday', d.goal, d.meals, d.notes, coalesce(d.updated_at, now())
from diet_plans d
join members m on m.id = d.member_id
on conflict (member_id, day_of_week) do nothing;

-- ASSESSMENT HISTORY
create table if not exists assessment_history (
  id uuid default gen_random_uuid() primary key,
  member_id uuid not null references members(id) on delete cascade,
  assessment_date date default current_date,
  height numeric,
  weight numeric,
  body_fat numeric,
  visceral_fat numeric,
  bmr numeric,
  body_age numeric,
  trunk_fat numeric,
  skeletal_muscle numeric,
  profile_note text,
  remarks text,
  created_at timestamp default now(),
  updated_at timestamp default now()
);

create index if not exists assessment_history_member_id_idx on assessment_history(member_id);
create index if not exists assessment_history_member_date_idx on assessment_history(member_id, assessment_date desc);

-- RENEWAL REMINDERS
create table if not exists renewal_reminders (
  id uuid default gen_random_uuid() primary key,
  member_id uuid not null references members(id) on delete cascade,
  reminder_type text not null,
  reminder_date date not null default current_date,
  status text not null default 'queued',
  provider_message text,
  response_payload jsonb,
  created_at timestamp default now(),
  updated_at timestamp default now(),
  unique (member_id, reminder_type, reminder_date)
);

create index if not exists renewal_reminders_member_idx on renewal_reminders(member_id);
create index if not exists renewal_reminders_date_idx on renewal_reminders(reminder_date desc);

-- Enable live dashboard updates for shared records when Supabase Realtime is available.
do $$
declare
  table_name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach table_name in array array['members', 'upi_payments', 'tea_orders', 'member_workout_plans', 'member_diet_plans'] loop
      if to_regclass(format('public.%I', table_name)) is not null
        and not exists (
          select 1 from pg_publication_tables
          where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = table_name
        ) then
        execute format('alter publication supabase_realtime add table public.%I', table_name);
      end if;
    end loop;
  end if;
end $$;


