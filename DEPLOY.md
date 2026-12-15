## Deploy

This project is a Vite static app and can be deployed directly to Vercel or Netlify.

### Required environment variables

Set these in your hosting dashboard:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_KEY`

Use the project's Supabase **publishable/anon** key for `VITE_SUPABASE_KEY`. Never put a service-role key in a `VITE_` variable or browser code.

### Supabase Edge Functions

Trainer creation and owner-managed trainer password changes require the `create-account` and `reset-member-password` functions. Deploy them to the same Supabase project configured in the website:

```powershell
npx supabase login
npx supabase link --project-ref eryaxgsfhscgihnsmxer
npx supabase functions deploy create-account
npx supabase functions deploy reset-member-password
```

In the Supabase Dashboard, confirm both functions show **ACTIVE**. Their server-side owner checks remain required; do not disable JWT verification. The Edge Functions use Supabase's built-in `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` secrets.

For local development on another device, the exact `http://<computer-LAN-IP>:5173` origin must be listed in both function CORS allow-lists and the functions redeployed. Production domains are listed separately in the function source.

If using automatic MSG91 renewal reminders through the Vercel relay, also add:

- `RENEWAL_RELAY_SECRET`
- `MSG91_RENEWAL_API_URL`
- `MSG91_AUTH_KEY`
- `MSG91_WHATSAPP_NUMBER`
- `MSG91_TEMPLATE_LANGUAGE`
- `MSG91_TEMPLATE_THREE_DAYS_BEFORE`
- `MSG91_TEMPLATE_EXPIRY_DAY`
- `MSG91_TEMPLATE_EXPIRED_FOLLOWUP`

You can copy the names from [.env.example](C:/Users/AD/OneDrive/Desktop/Just4youladiesgym/just4you-gym/.env.example).

### Recommended launch flow

1. Import this folder into Vercel with the project root set to this app directory.
2. Add the two `VITE_...` environment variables.
3. Deploy the site. Vercel uses the default Vite build command (`npm run build`) and output directory (`dist`).
4. Add your custom domain in Vercel.
5. Update the domain DNS records where your domain is managed.

### Notes

- If your domain originally came from Google Domains, DNS is now commonly managed in Squarespace Domains after the Google Domains migration.
- Supabase bucket and database setup must already exist for tea orders, member photos, and payments to work in production.
- For automatic reminders, point Supabase secret `RENEWAL_REMINDER_WEBHOOK_URL` to your deployed Vercel endpoint:
  `https://your-domain.vercel.app/api/msg91-renewal-relay`
- Set Supabase secret `RENEWAL_REMINDER_WEBHOOK_SECRET` to match `RENEWAL_RELAY_SECRET`.
