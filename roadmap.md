# Roadmap

- [x] Storefront mini app: categories (flowers, chocolate, wearable bear / hero costumes), product pages, cart, order form
- [x] Lovable Cloud: products, categories, orders, shop settings, admin role
- [x] Admin panel: products (photo upload), orders, shop settings (phone, Telegram username, address)
- [x] AI: auto-write product name/description from the admin's photo
- [x] Professional generated photos for sections and sample products, no emojis
- [ ] GitHub: the owner says Git sync is connected (code is pushed there after each turn); not verifiable from here, and the old public Guldokon repository stays empty because sync always creates its own new repository
- [x] Railway deploy: live at guldokon-web-production.up.railway.app (uploaded directly; redeploy after changes)
- [ ] Railway: AI texts and Google admin sign-in not verified on the Railway address
- [x] Up to 10 photos and videos per product, with a swipe gallery on the product page
- [x] AI product texts: full description written with emojis (UI itself stays emoji-free); admin sets the price
- [x] Telegram bot intake (@UzGullarbot): admin links the chat with a code from Settings, sends photos/videos, picks a section, types the price; AI writes the texts and the product goes live
- [ ] Telegram bot: webhook address answers and is registered; a real chat run still waits on the owner signing in and linking the bot
- [ ] Shop settings still hold sample phone, address and Telegram name: waits on the owner's real details
- [ ] Old orders stay in the previous project's database: waits on an export from there
