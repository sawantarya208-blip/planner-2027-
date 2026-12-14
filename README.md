# Project 2027 — mandatory login edition
All 15 dashboard sections are included. The app shows a login screen until a real Supabase user is authenticated and their private record is loaded. Data is stored in Supabase, not anonymous local storage.

## Setup (free tier where available)
1. Create a Supabase project at https://supabase.com/dashboard.
2. In SQL Editor, open New query, paste setup.sql, and Run.
3. Open your project Connect/API Keys settings and copy the Project URL and publishable key (or legacy anon public key) into config.js. Never use the service_role or secret key.
4. In Authentication settings enable the email provider and email confirmation. Configure Site URL and Redirect URLs to your Live Server URL (e.g. http://127.0.0.1:5500/index.html) and later your actual Vercel URL. Use the exact URL you open in your browser.
5. Open this folder in VS Code. Run index.html using Live Server, not file://. An internet connection is required for the SDK and Supabase.
6. Create an account, confirm the email, sign in. Test your first goal, log out, and log in again to verify data persists. Create a second test account to verify isolated data.
7. Test Forgot password and its email redirect. For real deployment, configure a suitable email sender if the default Supabase email service is restricted.
8. For Vercel, upload the project folder to GitHub, import it in Vercel as a static/Other project (no build command), and add your deployment URL to Supabase Auth redirect settings.
9. A previous Project 2027 JSON backup can be imported through Settings after signing in; anonymous old data is never automatically uploaded.

## Notes
The client-side login is a UI gate; the actual access-control boundary is the Supabase database's owner-only RLS policy. The browser gets only the public key and an authenticated user token. Keep email confirmation enabled and choose a strong password. The SDK is loaded from jsDelivr (@supabase/supabase-js v2). Data is saved after each entry change; failed saves are reported and can be retried. Export regular backups. The app uses one snapshot per account; don't edit from multiple devices at the same time. No background notifications. Cloud integration requires your real project configuration and end-to-end testing.
