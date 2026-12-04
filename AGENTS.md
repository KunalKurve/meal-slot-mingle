# AGENTS.md

## Application rules

- Keep outlet permissions in the protected `user_roles` table; profile edits must never grant access.
- Apply schema changes as new, numbered files in `drizzle/migrations/`, then run them in the Supabase SQL editor. Use explicit grants and authenticated outlet-scoped policies to protect private rows.
- Count checked-in parties until staff marks them left; arrival intervals reserve future seats but cannot prove a diner has departed.
- Implement booking and coupon changes as database transactions, so simultaneous counter actions cannot violate capacity or balance.

## This repository

- Deployed on Vercel from the `rebuild` branch. **Not managed by Lovable any more** — do not assume Lovable tooling, its AI gateway, connectors or MCP exist.
- Secrets live in Vercel environment variables and Supabase. Never commit a key. The publishable key is public by design; a `service_role` or `sb_secret_` key must never appear in this repo or in any `VITE_` variable.
- Do not modify `public.customer_book`, `public.customer_cancel`, `public.seats_free_at` or `public.customer_availability` unless explicitly asked. They are correct and already in use.
- Never rewrite history on `rebuild` — no force-push, rebase or amend of pushed commits.
- After any schema change, tell me the exact SQL to run in Supabase.
