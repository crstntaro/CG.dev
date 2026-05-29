/* ===========================================================
   supabase.js — initialise the Supabase client (window.sb)
   Loads after the @supabase/supabase-js CDN bundle + config.js.
   =========================================================== */
(function () {
  const cfg = window.CG_CONFIG || {};
  const ok = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY
    && !cfg.SUPABASE_URL.includes('YOUR-PROJECT')
    && !cfg.SUPABASE_ANON_KEY.includes('YOUR-PUBLIC');

  if (!window.supabase || !window.supabase.createClient) {
    console.error('Supabase library failed to load.');
    window.SB_READY = false;
    return;
  }
  if (!ok) {
    console.warn('Supabase not configured — edit assets/js/config.js with your project URL + anon key.');
    window.SB_READY = false;
    return;
  }

  window.sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true }
  });
  window.SB_READY = true;
})();
