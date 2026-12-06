# Bake Hugs

Next.js + React Three Fiber + GSAP + Supabase. Orders are sent on WhatsApp (no payment gateway).

## Run
    npm install
    npm run dev        # http://localhost:3000

The site works without Supabase. Orders are then saved only in the browser.

Supabase project: **bake-hugs** (Mumbai). The schema in `supabase/schema.sql` is already applied to it.
Customers sign in at `/login` with their mobile number and a 6-digit SMS code, then save their name, email and address (stored in `profiles`, used to fill checkout).

1. The project URL and publishable key are built in (`src/lib/supabase.ts`); `NEXT_PUBLIC_SUPABASE_*` env vars override them.
2. Supabase Dashboard → Authentication → Sign In / Providers → **Phone**: enable it and connect an SMS provider (Twilio, Twilio Verify, MessageBird, Vonage or Textlocal) with that provider's keys. Until this is done the login page says phone sign-in isn't switched on.
   For testing without SMS costs, add a test number there, e.g. `919999999999=123456`, and remove it before launch.
3. Authentication → URL Configuration: set Site URL to the live domain.
4. Admins: numbers in the `admin_phones` table (Rashi's +91 94609 74055 is already there) become admins when they sign in and land on `/admin`, the kitchen: pending and past orders, status, paid, customer contact. Add another with `insert into public.admin_phones (phone) values ('+91XXXXXXXXXX');`.

## Where things live
- `src/lib/menu.ts`: every product, size and price. Edit the menu here.
- `src/lib/delivery.ts`: PIN code → distance from Jaipur → lead days. Tune the `RULES` (tiers, fridge/brownie radius).
- `src/three/shapes.ts`: procedural 3D models built in code (no Blender needed).
- `src/three/MorphScene.tsx`: particle morph shader driven by scroll.
- `src/three/stages.ts`: order of the scroll story.
