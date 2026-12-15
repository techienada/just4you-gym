-- Owner-first setup preflight. Existing member rows and their stored
-- credentials are preserved; legacy logins require a separate Auth migration.
create extension if not exists pgcrypto;

create table if not exists public.gyms (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);
insert into public.gyms (name) values ('Just4You') on conflict (name) do nothing;

alter table public.members
  add column if not exists role text default 'member',
  add column if not exists gym_id uuid references public.gyms(id),
  add column if not exists join_date date default current_date,
  add column if not exists expiry_date date,
  add column if not exists fee_status text default 'unpaid',
  add column if not exists fee_amount numeric default 0,
  add column if not exists fee_paid_date date,
  add column if not exists package_type text,
  add column if not exists payment_status text default 'pending',
  add column if not exists last_payment_date date,
  add column if not exists last_payment_amount numeric,
  add column if not exists added_by uuid references public.members(id),
  add column if not exists added_by_user_id uuid references public.members(id),
  add column if not exists added_by_name text,
  add column if not exists added_by_role text,
  add column if not exists is_archived boolean not null default false,
  add column if not exists auth_user_id uuid unique references auth.users(id) on delete set null;

update public.members set role = 'member' where role is null;
update public.members set gym_id = (select id from public.gyms where name = 'Just4You') where gym_id is null;

alter table public.members alter column password drop not null;
create unique index if not exists members_username_lower_unique on public.members (lower(username));
