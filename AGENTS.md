<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application rules
- Keep outlet permissions in the protected user_roles table; profile edits must never grant access.
- Apply schema changes through Lovable migrations; use explicit grants and authenticated outlet-scoped policies to protect private rows.
- Count checked-in parties until staff marks them left; arrival intervals reserve future seats but cannot prove a diner has departed.
- Implement booking and coupon changes as database transactions when their screens are built, so simultaneous counter actions cannot violate capacity or balance.
- Shared staff workspace fetches authenticated data from components, not public loaders, to keep prerender session-independent.
- Owner bootstrap may use only a deployment-configured verified email, never customer-editable metadata, to prevent self-granted access.
- Khata (members, dues, cashbook) reads/writes via the browser Supabase client under RLS scoped by has_outlet_role; reminders use free wa.me links, no paid third-party services.
