/* ===========================================================
   config.example.js — copy to config.js and fill in.
   -----------------------------------------------------------
   The ANON key is SAFE to expose in the browser: it is designed
   to be public and is useless without a logged-in session because
   Row-Level Security (RLS) gates every row by auth.uid().
   NEVER put the service_role key here — that key bypasses RLS.
   =========================================================== */
window.CG_CONFIG = {
  SUPABASE_URL: 'https://YOUR-PROJECT-REF.supabase.co',
  SUPABASE_ANON_KEY: 'YOUR-PUBLIC-ANON-KEY'
};
