-- Secure owner/trainer/member access and atomic membership payment confirmation.

alter table public.members add column if not exists auth_user_id uuid unique references auth.users(id) on delete set null;
alter table public.members add column if not exists is_archived boolean not null default false;
alter table public.members alter column password drop not null;
-- Existing member records and passwords are intentionally left untouched.
-- New account login uses Supabase Auth; legacy accounts need a reviewed,
-- account-preserving Auth migration before they can sign in to the new app.
drop index if exists public.members_username_lower_unique;
create unique index if not exists members_username_lower_unique
on public.members (lower(username)) where is_archived = false;

-- Create/link the one initial owner profile to the real owner Auth email.
-- Add that user in Supabase Dashboard > Authentication > Users if absent.
do $$
declare
  owner_auth_id uuid;
  just4you_gym_id uuid;
begin
  select id into owner_auth_id from auth.users
  where lower(email) = 'just4youladiesgym@gmail.com';
  if owner_auth_id is null then
    raise exception 'Create just4youladiesgym@gmail.com in Supabase Auth first, then rerun this SQL.';
  end if;

  select id into just4you_gym_id from public.gyms where name = 'Just4You';
  if just4you_gym_id is null then
    raise exception 'The Just4You gym record was not found.';
  end if;

  if exists (select 1 from public.members where auth_user_id = owner_auth_id and role <> 'owner') then
    raise exception 'The owner Auth user is already linked to a non-owner profile; resolve it manually.';
  end if;

  if exists (select 1 from public.members where auth_user_id = owner_auth_id and role = 'owner') then
    update public.members set is_archived = false, gym_id = just4you_gym_id,
      full_name = 'Just4You Owner'
    where auth_user_id = owner_auth_id;
  else
    insert into public.members
      (id, full_name, username, password, role, gym_id, auth_user_id, join_date, is_archived)
    values
      (gen_random_uuid(), 'Just4You Owner', 'owner', null, 'owner',
       just4you_gym_id, owner_auth_id, current_date, false);
  end if;
end $$;

do $$
begin
  if not exists (select 1 from public.members where role = 'owner' and auth_user_id is not null and is_archived = false) then
    raise exception 'No active owner profile is linked to Supabase Auth.';
  end if;
end $$;

create or replace function public.current_member_id()
returns uuid language sql stable security definer set search_path = public, pg_temp
as $$ select id from public.members where auth_user_id = auth.uid() and is_archived = false limit 1 $$;

create or replace function public.current_member_role()
returns text language sql stable security definer set search_path = public, pg_temp
as $$ select role from public.members where auth_user_id = auth.uid() and is_archived = false limit 1 $$;

create or replace function public.can_access_member(target_member_id uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.members target
    where target.id = target_member_id
      and target.is_archived = false
      and (
        public.current_member_role() = 'owner'
        or target_member_id = public.current_member_id()
        or (public.current_member_role() = 'trainer' and target.added_by_user_id = public.current_member_id())
      )
  )
$$;

revoke all on function public.current_member_id() from public, anon;
revoke all on function public.current_member_role() from public, anon;
revoke all on function public.can_access_member(uuid) from public, anon;
grant execute on function public.current_member_id() to authenticated;
grant execute on function public.current_member_role() to authenticated;
grant execute on function public.can_access_member(uuid) to authenticated;

-- All client tables are closed by default and receive explicit role policies.
alter table public.members enable row level security;
alter table public.upi_payments enable row level security;
alter table public.assessment_history enable row level security;
alter table public.member_workout_plans enable row level security;
alter table public.member_diet_plans enable row level security;
alter table public.weight_history enable row level security;
alter table public.renewal_reminders enable row level security;
alter table public.gyms enable row level security;
alter table public.tea_orders enable row level security;
alter table public.workout_plans enable row level security;
alter table public.diet_plans enable row level security;
alter table public.workouts enable row level security;

-- Remove any earlier permissive policies on these tables so they cannot
-- accidentally widen the role-specific rules installed below.
do $$
declare policy_row record;
begin
  for policy_row in
    select schemaname, tablename, policyname from pg_policies
    where schemaname = 'public' and tablename = any(array[
      'members','upi_payments','assessment_history','member_workout_plans','member_diet_plans',
      'weight_history','renewal_reminders','gyms','tea_orders','workout_plans','diet_plans','workouts'
    ])
  loop
    execute format('drop policy if exists %I on %I.%I', policy_row.policyname, policy_row.schemaname, policy_row.tablename);
  end loop;
end $$;

drop policy if exists members_read_scoped on public.members;
create policy members_read_scoped on public.members for select to authenticated
using (public.can_access_member(id));
drop policy if exists members_insert_staff on public.members;
create policy members_insert_staff on public.members for insert to authenticated
with check (false); -- Account creation must go through the create-account Edge Function.
drop policy if exists members_update_staff on public.members;
create policy members_update_staff on public.members for update to authenticated
using (public.current_member_role() in ('owner','trainer') and public.can_access_member(id))
with check (public.current_member_role() in ('owner','trainer') and public.can_access_member(id));
drop policy if exists members_delete_owner on public.members;
create policy members_delete_owner on public.members for delete to authenticated
using (public.current_member_role() = 'owner');

create or replace function public.guard_trainer_member_identity()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if public.current_member_role() = 'trainer' and (
    new.role is distinct from old.role or new.auth_user_id is distinct from old.auth_user_id
    or new.username is distinct from old.username or new.added_by_user_id is distinct from old.added_by_user_id
    or new.added_by is distinct from old.added_by or new.added_by_role is distinct from old.added_by_role
    or new.password is distinct from old.password or new.is_archived is distinct from old.is_archived
  ) then raise exception 'Trainers cannot change account identity or member ownership' using errcode = '42501'; end if;
  return new;
end $$;
drop trigger if exists guard_trainer_member_identity on public.members;
create trigger guard_trainer_member_identity before update on public.members for each row execute function public.guard_trainer_member_identity();

drop policy if exists payments_read_scoped on public.upi_payments;
create policy payments_read_scoped on public.upi_payments for select to authenticated
using (member_id is not null and public.can_access_member(member_id));
drop policy if exists payments_submit_self on public.upi_payments;
create policy payments_submit_self on public.upi_payments for insert to authenticated
with check (member_id = public.current_member_id() and status = 'pending');
drop policy if exists payments_update_staff on public.upi_payments;
revoke update, delete on public.upi_payments from authenticated;

drop policy if exists assessments_scoped on public.assessment_history;
create policy assessments_scoped on public.assessment_history for select to authenticated using (public.can_access_member(member_id));
drop policy if exists assessments_insert_scoped on public.assessment_history;
create policy assessments_insert_scoped on public.assessment_history for insert to authenticated
with check (public.can_access_member(member_id));
drop policy if exists assessments_update_staff on public.assessment_history;
create policy assessments_update_staff on public.assessment_history for update to authenticated
using (public.can_access_member(member_id))
with check (public.can_access_member(member_id));
create or replace function public.guard_member_assessment_remarks()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if public.current_member_role() = 'member' and new.remarks is distinct from old.remarks then
    raise exception 'Members cannot edit trainer remarks' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists guard_member_assessment_remarks on public.assessment_history;
create trigger guard_member_assessment_remarks before update on public.assessment_history
for each row execute function public.guard_member_assessment_remarks();
drop policy if exists assessments_delete_staff on public.assessment_history;
create policy assessments_delete_staff on public.assessment_history for delete to authenticated
using (public.current_member_role() in ('owner','trainer') and public.can_access_member(member_id));

drop policy if exists workouts_read_scoped on public.member_workout_plans;
create policy workouts_read_scoped on public.member_workout_plans for select to authenticated using (public.can_access_member(member_id));
drop policy if exists workouts_write_staff on public.member_workout_plans;
create policy workouts_write_staff on public.member_workout_plans for all to authenticated
using (public.current_member_role() in ('owner','trainer') and public.can_access_member(member_id))
with check (public.current_member_role() in ('owner','trainer') and public.can_access_member(member_id));

drop policy if exists diets_read_scoped on public.member_diet_plans;
create policy diets_read_scoped on public.member_diet_plans for select to authenticated using (public.can_access_member(member_id));
drop policy if exists diets_write_staff on public.member_diet_plans;
create policy diets_write_staff on public.member_diet_plans for all to authenticated
using (public.current_member_role() in ('owner','trainer') and public.can_access_member(member_id))
with check (public.current_member_role() in ('owner','trainer') and public.can_access_member(member_id));

drop policy if exists weight_history_read_scoped on public.weight_history;
create policy weight_history_read_scoped on public.weight_history for select to authenticated using (public.can_access_member(member_id));
drop policy if exists weight_history_insert_scoped on public.weight_history;
create policy weight_history_insert_scoped on public.weight_history for insert to authenticated with check (public.can_access_member(member_id));
drop policy if exists weight_history_update_staff on public.weight_history;
create policy weight_history_update_staff on public.weight_history for update to authenticated
using (public.current_member_role() in ('owner','trainer') and public.can_access_member(member_id))
with check (public.current_member_role() in ('owner','trainer') and public.can_access_member(member_id));
drop policy if exists weight_history_delete_owner on public.weight_history;
create policy weight_history_delete_owner on public.weight_history for delete to authenticated using (public.current_member_role() = 'owner');

drop policy if exists renewals_read_scoped on public.renewal_reminders;
create policy renewals_read_scoped on public.renewal_reminders for select to authenticated using (public.can_access_member(member_id));
drop policy if exists renewals_write_staff on public.renewal_reminders;
create policy renewals_write_staff on public.renewal_reminders for all to authenticated
using (public.current_member_role() in ('owner','trainer') and public.can_access_member(member_id))
with check (public.current_member_role() in ('owner','trainer') and public.can_access_member(member_id));

drop policy if exists gyms_read_signed_in on public.gyms;
create policy gyms_read_signed_in on public.gyms for select to anon, authenticated using (true);
drop policy if exists gyms_manage_owner on public.gyms;
create policy gyms_manage_owner on public.gyms for all to authenticated
using (public.current_member_role() = 'owner') with check (public.current_member_role() = 'owner');

-- The public tea-order form can still submit orders. Only signed-in owners can read/manage them.
drop policy if exists tea_orders_public_insert on public.tea_orders;
create policy tea_orders_public_insert on public.tea_orders for insert to anon, authenticated with check (true);
drop policy if exists tea_orders_owner_read on public.tea_orders;
create policy tea_orders_owner_read on public.tea_orders for select to authenticated using (public.current_member_role() = 'owner');
drop policy if exists tea_orders_owner_update on public.tea_orders;
create policy tea_orders_owner_update on public.tea_orders for update to authenticated
using (public.current_member_role() = 'owner') with check (public.current_member_role() = 'owner');
drop policy if exists tea_orders_owner_delete on public.tea_orders;
create policy tea_orders_owner_delete on public.tea_orders for delete to authenticated using (public.current_member_role() = 'owner');

drop policy if exists legacy_workouts_owner on public.workout_plans;
create policy legacy_workouts_owner on public.workout_plans for all to authenticated
using (public.current_member_role() = 'owner') with check (public.current_member_role() = 'owner');
drop policy if exists legacy_diets_owner on public.diet_plans;
create policy legacy_diets_owner on public.diet_plans for all to authenticated
using (public.current_member_role() = 'owner') with check (public.current_member_role() = 'owner');

-- Protect the separately existing workouts table too. If it is member-linked,
-- trainers see only their assigned members and each member sees her own rows.
-- If it is gym-level catalog data, only staff can read or manage it.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'workouts' and column_name = 'member_id'
  ) then
    execute 'create policy workouts_read_scoped on public.workouts for select to authenticated using (public.can_access_member(member_id))';
    execute 'create policy workouts_write_staff on public.workouts for all to authenticated using (public.current_member_role() in (''owner'',''trainer'') and public.can_access_member(member_id)) with check (public.current_member_role() in (''owner'',''trainer'') and public.can_access_member(member_id))';
  else
    execute 'create policy workouts_staff_only on public.workouts for all to authenticated using (public.current_member_role() in (''owner'',''trainer'')) with check (public.current_member_role() in (''owner'',''trainer''))';
  end if;
end $$;

create or replace function public.confirm_member_payment(p_payment_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  payment_row public.upi_payments%rowtype;
  member_row public.members%rowtype;
  payment_day date := (now() at time zone 'Asia/Kolkata')::date;
  next_expiry date;
  duration_months integer;
begin
  if auth.uid() is null or public.current_member_role() not in ('owner','trainer') then
    raise exception 'Only an owner or trainer can confirm payments' using errcode = '42501';
  end if;

  select * into payment_row from public.upi_payments where id = p_payment_id for update;
  if not found then raise exception 'Payment not found'; end if;
  if not public.can_access_member(payment_row.member_id) or public.current_member_role() = 'member' then
    raise exception 'You cannot confirm this member payment' using errcode = '42501';
  end if;

  if payment_row.status = 'confirmed' then
    return jsonb_build_object('status', 'already_confirmed', 'payment_id', payment_row.id);
  end if;
  if payment_row.status <> 'pending' then raise exception 'Only pending payments can be confirmed'; end if;

  select * into member_row from public.members where id = payment_row.member_id for update;
  if not found then raise exception 'Member not found'; end if;
  duration_months := case when payment_row.package_type = '3 Months' then 3 else 1 end;
  next_expiry := greatest(coalesce(member_row.expiry_date, payment_day), payment_day) + make_interval(months => duration_months);

  update public.upi_payments set status = 'confirmed', confirmed_at = now() where id = payment_row.id;
  update public.members set
    payment_status = 'confirmed', fee_status = 'paid', fee_paid_date = payment_day,
    last_payment_date = payment_day, last_payment_amount = payment_row.amount,
    package_type = payment_row.package_type, expiry_date = next_expiry
  where id = member_row.id;

  return jsonb_build_object('status', 'confirmed', 'payment_id', payment_row.id, 'member_id', member_row.id, 'expiry_date', next_expiry);
end $$;

revoke all on function public.confirm_member_payment(uuid) from public, anon;
grant execute on function public.confirm_member_payment(uuid) to authenticated;

create or replace function public.reject_member_payment(p_payment_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare payment_row public.upi_payments%rowtype;
begin
  if auth.uid() is null or public.current_member_role() not in ('owner','trainer') then
    raise exception 'Only an owner or trainer can reject payments' using errcode = '42501';
  end if;
  select * into payment_row from public.upi_payments where id = p_payment_id for update;
  if not found then raise exception 'Payment not found'; end if;
  if not public.can_access_member(payment_row.member_id) then
    raise exception 'You cannot reject this member payment' using errcode = '42501';
  end if;
  if payment_row.status = 'rejected' then return jsonb_build_object('status','already_rejected','payment_id',payment_row.id); end if;
  if payment_row.status <> 'pending' then raise exception 'Only pending payments can be rejected'; end if;
  update public.upi_payments set status = 'rejected' where id = payment_row.id;
  update public.members set payment_status = null where id = payment_row.member_id
    and not exists (select 1 from public.upi_payments p where p.member_id = payment_row.member_id and p.status = 'pending' and p.id <> payment_row.id);
  return jsonb_build_object('status','rejected','payment_id',payment_row.id);
end $$;
revoke all on function public.reject_member_payment(uuid) from public, anon;
grant execute on function public.reject_member_payment(uuid) to authenticated;

create table if not exists public.payment_status_audit (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.upi_payments(id) on delete cascade,
  member_id uuid references public.members(id) on delete set null,
  old_status text,
  new_status text not null,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now()
);
alter table public.payment_status_audit enable row level security;
drop policy if exists payment_audit_owner_read on public.payment_status_audit;
create policy payment_audit_owner_read on public.payment_status_audit for select to authenticated
using (public.current_member_role() = 'owner');
revoke insert, update, delete on public.payment_status_audit from anon, authenticated;

create or replace function public.log_payment_status_change()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if new.status is distinct from old.status then
    insert into public.payment_status_audit(payment_id, member_id, old_status, new_status, changed_by)
    values (new.id, new.member_id, old.status, new.status, auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists upi_payment_status_audit on public.upi_payments;
create trigger upi_payment_status_audit after update of status on public.upi_payments
for each row execute function public.log_payment_status_change();

create table if not exists public.account_password_reset_audit (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  changed_by uuid not null references auth.users(id) on delete restrict,
  changed_at timestamptz not null default now()
);
alter table public.account_password_reset_audit enable row level security;
drop policy if exists password_reset_audit_owner_read on public.account_password_reset_audit;
create policy password_reset_audit_owner_read on public.account_password_reset_audit for select to authenticated
using (public.current_member_role() = 'owner');
revoke insert, update, delete on public.account_password_reset_audit from anon, authenticated;

-- Keep legacy password values in place for the planned account migration, but
-- do not allow browser roles to select the password column.
revoke select on public.members from public, anon, authenticated;
revoke update (password) on public.members from public, anon, authenticated;
do $$
declare column_row record;
begin
  for column_row in
    select column_name from information_schema.columns
    where table_schema = 'public' and table_name = 'members' and column_name <> 'password'
  loop
    execute format('grant select (%I) on public.members to authenticated', column_row.column_name);
  end loop;
end $$;

-- Attendance is no longer part of the app. Keep any old records in place,
-- but remove client access rather than deleting them.
do $$
declare policy_row record;
begin
  if to_regclass('public.attendance') is not null then
    execute 'alter table public.attendance enable row level security';
    execute 'revoke all on table public.attendance from anon, authenticated';
    for policy_row in
      select policyname from pg_policies
      where schemaname = 'public' and tablename = 'attendance'
    loop
      execute format('drop policy if exists %I on public.attendance', policy_row.policyname);
    end loop;
  end if;
end $$;
