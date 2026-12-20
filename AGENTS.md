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
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->
## Project rules

- Signed-in pages live under `src/routes/_authenticated/` and read/write through the browser Supabase client; RLS is the access control. Why: no privileged work is needed, so no server functions.
- Query definitions live in `src/lib/queries.ts`; routes load them with `ensureQueryData` + `useSuspenseQuery`. Why: one place for keys to invalidate.
- Loan rules (who may approve, cancel, return; lendable/lent checks) are enforced by triggers on `public.loans`; `src/lib/loan-rules.ts` mirrors them only to decide which buttons to show. Why: the UI must never be the authority.
- The `loans_before_update` trigger discards every client-sent column except a status change or a first `received_at` (receipt confirmation); it sets all dates itself, and `decide_loan_extension` changes the deadline through the `app.loan_extension` setting. Why: the table grant lets either party update the row, so the trigger is the only guard on dates.
- An approved loan has two stages derived from `received_at` (`loanStage` in `loan-rules.ts`), not extra status values. Why: `status` values are shared with history, notifications and statistics.
- WhatsApp contact is a plain `wa.me` link built by `src/lib/whatsapp.ts` from `profiles.whatsapp`; no messaging connector. Why: the person sends the message themselves.
- Reading status and the yearly goal live in `reader_library` (`status`, `finished_at`) and `reading_goals`; counting rules are in `src/lib/reading-goal.ts`.
- `books.is_lent` is written only by the loan triggers (no client grant). Why: availability must follow approved loans.
- Groups are created and joined only through the `create_group` / `join_group` database functions. Why: non-members cannot read a group to join it.
- User-facing database errors are raised with code `P0001` and a Portuguese message; `friendlyError` shows those and hides everything else.
- Barcode lookup (`src/lib/book-lookup.ts`) runs in the browser against BrasilAPI and Open Library. Why: Google Books' keyless quota is exhausted on shared server addresses.
- Camera scanning (`@zxing/browser`) is imported dynamically inside an effect. Why: it is browser-only and routes are evaluated during SSR.
- Storage buckets are private (workspace blocks public buckets); profile/group pictures are saved as long-lived signed URLs. Why: getPublicUrl does not work on private buckets.

- Profile onboarding is gated in the authenticated layout using profiles.onboarded_at; profiles_before_update validates required phone changes and completion. Why: the first-login screen must not be skippable and phone validation cannot rely only on the form.

- Public shelves use the narrow `public_shelf` RPC and opt-in `public_shelves`; `group_activity` checks current membership and exposes only shared events. Why: public sharing must not expose profiles, personal reading notes or private books.

- Home-screen installation is manifest-only; retire the legacy app-shell worker at /sw.js and never register it again. Why: stale scripts must not delay navigation or keep returning readers on an old app.
