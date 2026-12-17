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

- The storefront reads everything through one query (`shopQuery` in `src/lib/shop-query.ts`); admin writes invalidate the `["shop"]` key. Why: the catalogue is small and every public page shares it.
- Images and videos live in the private `product-images` bucket and are shown through signed links from `signImagePaths` (`src/lib/images.ts`). Why: the workspace blocks public buckets.
- Guests place orders only through the `place_order` database function; never insert into `orders` from app code. Why: prices and names must come from the products table.
- Admin screens under `src/routes/_authenticated/admin*` use the browser client under RLS; the admin role is checked with `has_role` and granted to the first signed-in user by `claim_admin`.
- AI product texts are written in `src/lib/ai.server.ts` through the Lovable AI Gateway; the price is never generated. On a host with no `LOVABLE_API_KEY` (Railway) the same file falls back to the owner's `GEMINI_API_KEY`. Why: the Lovable key cannot be copied to another host.
- Railway hosting builds with `NITRO_PRESET=node-server` and starts from `railway.json`; never set a `nitro` preset in `vite.config.ts`. Why: Lovable publishing needs the default build.
- Files the pages need on every host (such as the home photo) are real files in `public/`, not Lovable asset pointers. Why: asset pointer links only resolve on Lovable hosting.
- The Telegram bot lives in `src/lib/telegram.server.ts` behind `/api/public/telegram/webhook`, which runs on Lovable hosting with the service-role client; the webhook is registered on the `project--<id>-dev` host and must be re-registered when the app is published. Why: Railway has no service-role key, bot token or AI key.
- A Telegram chat is linked by a one-time code; a code or linked chat with no `user_id` is the owner's, issued from the chat outside the admin panel, and skips the admin-role check. Why: the owner adds products from Telegram without a web account.
- Bot admins are rows of `telegram_admins` keyed by Telegram ID: added by ID from the admin panel (RLS, admin role), by `/addadmin` in an admin chat, or auto-added on first message when the ID is in the `TELEGRAM_ADMIN_IDS` setting. Why: the owner manages admins by ID without codes or web accounts.
- Railway redeploys from `.github/workflows/railway-deploy.yml`: a push to `main` of the GitHub copy asks Railway to build that commit with the repo secret `RAILWAY_TOKEN` (a Railway project token). Why: Railway's own GitHub autodeploy needs the owner's GitHub login, which is not connected.
- The Telegram bot answers every private chat with the shop menu (photo, section buttons, cart, contacts) before the linked-chat check; only product adding sits behind it. Why: the bot is the public storefront entry, not an admin-only tool.
- Bot endpoints under `/api/public/telegram/*` answer with CORS headers and are called by absolute address from `src/lib/bot-api.ts`. Why: the storefront also runs on Railway, and Lovable's preview host only lets `/api/public/*` through without a Lovable login.
- The admin panel opens from Telegram at `/tg-admin?k=<key>`: `admin-session` swaps the key (stored hashed, sent only into a linked owner chat) for a one-time sign-in ticket of a panel account created for that chat, which gets the admin role. Why: Google sign-in does not work inside Telegram and the panel needs a real session for RLS.
- Buyers reach their order only through its secret `public_token` (`order_status`, `confirm_order_received`, `/order/$token`, `/start o_<token>` in the bot); these never return the name, phone or address. Orders are placed with `place_order_v2`.
- Owner messages about an order are claimed first (`notified_at`, `received_notified_at`) and sent once, whoever calls `order-event`.
