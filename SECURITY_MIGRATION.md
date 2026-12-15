# Just4You official setup

This setup keeps existing member rows and stored password values in place. It does not archive or delete members, does not clear passwords, and retains membership start (`join_date`) and end (`expiry_date`) dates. Browser roles cannot read or update the legacy password column. Attendance is not part of the app; if an attendance table already exists, its rows are retained and client access is locked.

## Important login limitation

The new app uses Supabase Auth. Keeping a legacy password value in `public.members` does not link that member to Supabase Auth, so old member accounts cannot sign in through the new login until a separate, reviewed account migration is completed. The setup does not alter those password values. Do not deploy `legacy-login` or run `scripts/migrate-legacy-users.mjs` as a shortcut; they need a dedicated review before official use.

## Before running the SQL

1. Back up the official Supabase project and verify that the backup can be restored.
2. In Supabase Dashboard → Authentication → Users, find the Auth user with the owner email `just4youladiesgym@gmail.com`. If it is not listed, add a confirmed user with that email and set its password privately. Never put the password or service-role key in SQL or browser code.
3. Check that `public.members` and the existing app tables match the schema assumptions in the combined SQL. The script updates security policies and consolidates gym-linked records under Just4You.
4. Run `supabase/sql/gym_complete_setup.sql` in Supabase SQL Editor. It adds the owner profile and role features, retains existing member rows/password values, protects the password column from browser clients, and applies RLS.
5. After the SQL succeeds, deploy the reviewed `create-account` and `reset-member-password` Edge Functions. The owner can create trainer accounts; owners can see all active members, and trainers can see members attributed to them. Existing members without trainer attribution remain visible to the owner.
6. Sign in as username `j4y.demo.owner` using the password for `just4youladiesgym@gmail.com` in Supabase Auth. Add a trainer and verify the trainer can add and manage assigned members.

## Included behavior

- One initial owner profile, authenticated through Supabase Auth.
- Owner-created trainer accounts and trainer-created member accounts.
- Trainers see members assigned to their profile; the owner sees all active members and can filter by trainer.
- Individual weekly workout and diet plans per member.
- Membership dates, payment tracking, and existing member records are retained.
- No attendance feature or new attendance table.

Nothing in this guide means the SQL has been run or deployed. Review the SQL and confirm the official database backup before executing it.
