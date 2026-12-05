# Bake Hugs

Next.js + React Three Fiber + GSAP + Supabase. Orders are sent on WhatsApp (no payment gateway).

## Run
    npm install
    npm run dev        # http://localhost:3000

The site works without Supabase. Orders are then saved only in the browser. To turn on Google login, cross-device tracking and the kitchen dashboard:

1. Create a Supabase project and run `supabase/schema.sql` in its SQL editor.
2. Authentication → Providers → Google: enable it and paste your Google OAuth client id and secret.
   Add redirect URLs `http://localhost:3000/auth/callback` and your live domain's `/auth/callback`.
3. `cp .env.example .env.local` and fill in the URL and anon key.
4. Sign in once with Rashi's Google account, then run the `update profiles set role='admin'` line at the bottom of the schema. `/admin` becomes the kitchen dashboard.

## Where things live
- `src/lib/menu.ts`: every product, size and price. Edit the menu here.
- `src/lib/delivery.ts`: PIN code → distance from Jaipur → lead days. Tune the `RULES` (tiers, fridge/brownie radius).
- `src/three/shapes.ts`: procedural 3D models built in code (no Blender needed).
- `src/three/MorphScene.tsx`: particle morph shader driven by scroll.
- `src/three/stages.ts`: order of the scroll story.
