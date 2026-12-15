-- Set the active Just4You owner profile's username to `owner`.
-- Run this in the Supabase SQL Editor for the Just4You project.
do $$
declare
  owner_auth_id uuid;
  updated_profiles integer;
begin
  select id into owner_auth_id
  from auth.users
  where lower(email) = 'just4youladiesgym@gmail.com';

  if owner_auth_id is null then
    raise exception 'The Just4You owner Auth account was not found.';
  end if;

  if exists (
    select 1
    from public.members
    where lower(username) = 'owner'
      and is_archived = false
      and auth_user_id is distinct from owner_auth_id
  ) then
    raise exception 'The username "owner" is already assigned to another active account.';
  end if;

  update public.members
  set username = 'owner'
  where auth_user_id = owner_auth_id
    and role = 'owner'
    and is_archived = false;

  get diagnostics updated_profiles = row_count;
  if updated_profiles <> 1 then
    raise exception 'Expected exactly one active owner profile; updated %.', updated_profiles;
  end if;
end $$;
