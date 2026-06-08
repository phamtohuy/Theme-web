<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run And Deploy

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/f7191e88-c312-4976-a7ab-a46408952ba5

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the Supabase environment variables in `.env.local` if you do not want to use the checked-in compatibility defaults.
3. Run the app:
   `npm run dev`

## Server Environment

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` on Vercel. The app no longer has checked-in Supabase compatibility defaults, so these values are required for both frontend and Vercel API routes.

Set `SUPABASE_SERVICE_ROLE_KEY` on Vercel for staff-only server actions such as resetting student passwords. Do not expose this value with a `VITE_` prefix.

Set `GAS_SIGNING_SECRET` on Vercel with the same value configured in Google Apps Script `Script Properties`. This signs short-lived Google Drive upload/delete tickets. Do not expose this value with a `VITE_` prefix.
