# Roadmap

- [x] Storefront mini app: categories (flowers, chocolate, wearable bear / hero costumes), product pages, cart, order form
- [x] Lovable Cloud: products, categories, orders, shop settings, admin role
- [x] Admin panel: products (photo upload), orders, shop settings (phone, Telegram username, address)
- [x] AI: auto-write product name/description from the admin's photo
- [x] Professional generated photos for sections and sample products, no emojis
- [x] GitHub: full code lives in umid43212-hub/Guldokon (public), uploaded through the GitHub connection from this chat; upload again after later changes
- [x] Railway deploy: live at guldokon-web-production.up.railway.app (uploaded directly; redeploy after changes)
- [ ] Railway: AI texts and Google admin sign-in not verified on the Railway address
- [x] Up to 10 photos and videos per product, with a swipe gallery on the product page
- [x] AI product texts: full description written with emojis (UI itself stays emoji-free); admin sets the price
- [x] Telegram bot intake (@UzGullarbot): admin links the chat with a code from Settings, sends photos/videos, picks a section, types the price; AI writes the texts and the product goes live
- [ ] Telegram bot: webhook registered and answering; the owner got a one-time link (valid 24 hours from 2026-12-17 04:10 UTC) that links their chat without signing in; a real chat run still waits on the owner opening it
- [ ] Shop settings still hold sample phone, address and Telegram name: waits on the owner's real details
- [ ] Old orders stay in the previous project's database: waits on an export from there
- [x] Railway auto-deploy: a GitHub workflow redeploys Railway on every push to main of umid43212-hub/Guldokon (verified end to end 2026-12-17); code still reaches GitHub only when uploaded from this chat
- [x] Telegram mini app: the bot's menu button "Do'kon" and the /start greeting open the storefront inside Telegram (button set through the bot; not yet seen in a real chat)
