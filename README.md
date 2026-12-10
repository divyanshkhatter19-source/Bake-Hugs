# Bake Hugs

Next.js + React Three Fiber + GSAP + Supabase. Orders are sent on WhatsApp (no payment gateway).

## Run
    npm install
    npm run dev        # http://localhost:3000

The site works without Supabase. Orders are then saved only in the browser.

Supabase project: **bake-hugs** (Mumbai). The schema in `supabase/schema.sql` is already applied to it.
Customers create an account at `/login` with their email and a password, then save their mobile number and address once (stored in `profiles`, used to fill checkout). "Forgot password?" emails a link that signs them in and opens `/reset-password`; the link works for 30 minutes.

1. The project URL and publishable key are built in (`src/lib/supabase/config.ts`); `NEXT_PUBLIC_SUPABASE_*` env vars override them.
2. **Email delivery (required for real customers).** Supabase's built-in mailer only sends to your own team's addresses and a few emails an hour. Add an SMTP provider (e.g. Resend, Brevo, Postmark): Supabase → Authentication → Emails → SMTP Settings.
3. **30-minute links.** Supabase → Authentication → Sign In / Providers → Email → *Email OTP Expiration* = `1800`. The site also refuses reset links older than 30 minutes on its own (`src/lib/authLinks.ts`).
4. Supabase → Authentication → URL Configuration: Site URL = the live domain; Redirect URLs = `https://<live-domain>/**` and `http://localhost:3000/**`.
5. Optional, so email links also work on another device: in Authentication → Emails → Templates, change the link in *Reset password* to
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery` and in *Confirm signup* to
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup`. With the default templates, links must be opened in the browser that asked for them.
6. Admin: **bakehugsrashi@gmail.com** is in `admin_emails`. Create an account at `/login` with that email and confirm it; it then lands on `/admin`, the kitchen. To add another admin, run `insert into public.admin_emails (email) values ('someone@example.com');` (lower case) in the SQL editor. The same address is shown as the bakery's contact email (`brand.email` in `src/lib/menu.ts`).

## Where things live
- `src/lib/menu.ts`: every product, size and price. Edit the menu here, then run `npm run menu:sql` and paste the printed SQL into the Supabase SQL editor. The database prices every order from `menu_items`, so a price edited in the browser is ignored.
- `src/lib/supabase/`: `client.ts` (browser), `server.ts` (route handlers), `config.ts` (URL and key).
- `src/lib/auth.tsx`: one `AuthProvider` for the session and profile; components read it with `useUser()`.
- `src/lib/orders.ts`: `placeOrder` (calls the `place_order` RPC), tracking, and the WhatsApp message.
- `src/lib/validate.ts`: phone, PIN and email checks shared by checkout and the account form.
- `src/store/cart.ts`: the cart (zustand, saved in the browser).
- `src/lib/delivery.ts`: PIN code → distance from Jaipur → lead days. Tune the `RULES` (tiers, fridge/brownie radius).
- `src/three/shapes.ts`: procedural 3D models built in code (no Blender needed).
- `src/three/MorphScene.tsx`: particle morph shader driven by scroll.
- `src/three/stages.ts`: order of the scroll story.

## License
Code: [MIT](LICENSE). Product photos, menu and the Bake Hugs name belong to Bake Hugs and are not covered by the license.
