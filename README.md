# Bake Hugs

Next.js + React Three Fiber + GSAP + Supabase. Orders are sent on WhatsApp (no payment gateway).

## Run
    npm install
    npm run dev        # http://localhost:3000

The site works without Supabase. Orders are then saved only in the browser.

Supabase project: **bake-hugs** (Mumbai). The schema in `supabase/schema.sql` is already applied to it.
Customers sign in at `/login` with their mobile number and a 6-digit SMS code, then save their name, email and address (stored in `profiles`, used to fill checkout).

1. `.env.local` holds the project URL and publishable key. Add the same two `NEXT_PUBLIC_SUPABASE_*` variables in Vercel → Project → Settings → Environment Variables, then redeploy.
2. Supabase Dashboard → Authentication → Sign In / Providers → **Phone**: enable it and connect an SMS provider (Twilio, Twilio Verify, MessageBird, Vonage or Textlocal) with that provider's keys. Until this is done the login page says phone sign-in isn't switched on.
   For testing without SMS costs, add a test number there, e.g. `919999999999=123456`, and remove it before launch.
3. Authentication → URL Configuration: set Site URL to the live domain.
4. Sign in once with Rashi's phone, then run the `update public.profiles set role = 'admin' ...` line at the bottom of the schema. `/admin` becomes the kitchen dashboard.

## Where things live
- `src/lib/menu.ts`: every product, size and price. Edit the menu here.
- `src/lib/delivery.ts`: PIN code → distance from Jaipur → lead days. Tune the `RULES` (tiers, fridge/brownie radius).
- `src/three/shapes.ts`: procedural 3D models built in code (no Blender needed).
- `src/three/MorphScene.tsx`: particle morph shader driven by scroll.
- `src/three/stages.ts`: order of the scroll story.
