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
- [x] Public bot: photo greeting, section buttons, cart, contacts; hero-costume section hidden at the owner's request
- [x] Admin panel inside Telegram for the linked owner (key button, /admin), with a sales report tab; verified in a browser with a test key, not yet in the real Telegram app
- [x] Orders in the bot: new order goes to the owner chat with status buttons, /buyurtmalar, /hisobot; buyer links the order to their chat, gets status messages and confirms receipt (bot or /order page). Rules and pages verified with test chats; real Telegram messages not seen

## Moved into this project (2026-12-17)

- [x] Code, database structure, catalogue and product photos copied here from GitHub and the live Railway site; storefront checked in the browser
- [ ] Admin sign-in, AI product texts not checked here: waits on the owner signing in (first sign-in becomes admin)
- [ ] Telegram bot (@UzGullarbot) connected here and pointed at this project on 2026-12-17; owner chat must be linked again and a real chat run is not seen
- [x] Railway: live site serves this project's database (Railway variables switched 2026-12-17, checked on the live catalogue)
- [ ] Hidden hero-costume section has no photos here (not reachable on the live site)
- [ ] Railway token pasted in chat on 2026-12-17: owner should revoke it and create a new one
- [ ] AI on Railway: GEMINI_API_KEY set on Railway; text writing checked with the real key in the sandbox, not from the live admin panel
- [ ] Admins by Telegram ID: /id, /addadmin, /deladmin, /adminlar in the bot and an add-by-ID list in Sozlamalar; permanent IDs come from TELEGRAM_ADMIN_IDS (owner's ID set here and on Railway 2026-12-17, and added to the admin list); a real chat run by the owner is not seen; bot rules checked through the webhook with test chats, panel list not checked signed in
- [x] Phone layout (2026-12-17): compact home, 4 products per row, drifting colour backdrop, motion on load, scroll and tap; flower descriptions rewritten from their photos through the AI Gateway. Checked in a phone-sized browser, not inside Telegram
- [x] Look (2026-12-17): owner chose the dark luxurious palette (black-green with gold) over cream and white; checked in a phone-sized browser, not inside Telegram
- [x] Do'kon joylashuvi: admin paneldan yoki botga lokatsiya yuborib kiritiladi; botda "📍 Manzil" va saytning Aloqa sahifasida hammaga ko'rinadi.
- [ ] Egasi haqiqiy joylashuvni kiritishi kerak (botga lokatsiya yuborish).
- [x] Botda referal havola ("👥 Do'stlarni taklif qilish", /referal) va admin paneldagi referal ro'yxati.
- [x] Majburiy obuna: kanallar admin paneldagi Sozlamalar'da yoziladi; adminlar tekshirilmaydi.
- [ ] Egasi botni kanaliga admin qilib qo'shishi va kanal nomini Sozlamalar'ga yozishi kerak; referal mukofoti hali tanlanmagan.
