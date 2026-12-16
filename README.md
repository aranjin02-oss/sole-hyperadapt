# SOLE

Next.js and TypeScript sneaker store with Mongolian and English UI, illustrated 3D previews and demo checkout. Payments and delivery are simulated.

Run `npm ci`, then `npm run dev`. Open http://localhost:3000. Use Node 22 or newer.

## Supabase

1. In a Supabase project, run `supabase/migrations/202612160001_sole.sql` once in SQL Editor. It creates four SOLE tables, policies and a checkout function, and inserts 14 sample products.
2. Copy `.env.example` to `.env.local`. Fill in the project URL and publishable key from the dashboard. Never put a secret or service role key in browser variables.
3. In Authentication → URL Configuration allow the app origin for signup and password reset redirects. Use http://localhost:3000 for local development, then set the deployed site URL when deploying.
4. Restart `npm run dev` after changing environment variables. Sign up, confirm your email if requested, then sign in.
5. To grant admin access, verify the intended user in Authentication → Users. Run this in SQL Editor after replacing the placeholder with the verified user ID.

```sql
insert into public.sole_admins (id) values ('YOUR-VERIFIED-USER-UUID');
```

Refresh the page after changing permissions. Only grant this role to trusted staff. Admin access includes order delivery details.

With both environment variables absent the local demo remains available. Existing browser demo accounts and orders are separate from Supabase. The bag, favorites and language remain browser-local in both modes. Supabase checkout requires sign-in. A local demo password cannot be used to sign into Supabase.

## Checks

Run `npm run typecheck` for strict TypeScript checks. Run `npm test` for isolated PostgreSQL tests using PGlite and stubbed Auth roles. Run `npm run build` for the production build. Live email redirects and API access require a connected Supabase project.
