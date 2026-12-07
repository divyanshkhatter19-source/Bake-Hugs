# Bake Hugs

Next.js + React Three Fiber + GSAP + Supabase. Orders are sent on WhatsApp (no payment gateway).

## Run
    npm install
    npm run dev        # http://localhost:3000

The site works without Supabase. Orders are then saved only in the browser.

Supabase project: **bake-hugs** (Mumbai). The schema in `supabase/schema.sql` is already applied to it.
Customers sign in at `/login` with Google, then save their mobile number and address once (stored in `profiles`, used to fill checkout).

1. The project URL and publishable key are built in (`src/lib/supabase/config.ts`); `NEXT_PUBLIC_SUPABASE_*` env vars override them.
2. Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID (Web application).
   Authorised redirect URI: `https://kezgwheefzohefjipfhl.supabase.co/auth/v1/callback`.
3. Supabase → Authentication → Sign In / Providers → **Google**: enable, paste the client ID and secret, save.
4. Supabase → Authentication → URL Configuration: Site URL = the live domain; Redirect URLs = `https://<live-domain>/**` and `http://localhost:3000/**`.
5. Admins: run `insert into public.admin_emails (email) values ('rashi@gmail.com');` (lower case) in the SQL editor. That Google account lands on `/admin`, the kitchen, and is promoted even if it already signed in.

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
