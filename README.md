# CG.dev — Document System

Retro 8-bit generator for **quotations, invoices & proposals**. Static front-end
(HTML/CSS/JS) backed by **Supabase** for authentication, storage, and per-user
**Row-Level Security (RLS)** — so documents are only ever visible to their owner.

---

## Features

- Create / **edit** / duplicate / delete quotations, invoices, proposals
- Real email + password login (Supabase Auth) — no more hard-coded passwords
- **Activity log** — every create, edit, delete, duplicate, import & export is recorded
- Per-user **RLS**: the database refuses to return another user's rows
- PDF export, JSON backup import/export, brand profile settings

---

## One-time setup

### 1. Create a Supabase project
<https://supabase.com> → New project. Note your **Project URL** and **anon public key**
(Project Settings → API).

### 2. Create the database + security policies
Supabase dashboard → **SQL Editor** → paste and run [`supabase/schema.sql`](supabase/schema.sql).
This creates the `documents`, `settings`, and `activity_log` tables and enables RLS
with owner-only policies.

### 3. Create your login
Dashboard → **Authentication → Users → Add user** (set email + password and mark it
confirmed). To keep yourself the only user, go to **Authentication → Providers → Email**
and turn **"Allow new users to sign up"** OFF.

### 4. Add your keys locally
Copy the example config and fill in your values:

```bash
cp assets/js/config.example.js assets/js/config.js
```

Edit `assets/js/config.js`:

```js
window.CG_CONFIG = {
  SUPABASE_URL: 'https://YOUR-PROJECT-REF.supabase.co',
  SUPABASE_ANON_KEY: 'YOUR-PUBLIC-ANON-KEY'
};
```

`config.js` is **git-ignored**. The anon key is safe to expose in a browser — it does
nothing without a logged-in session, and RLS gates every row. **Never** put the
`service_role` key anywhere in this project; it bypasses RLS.

### 5. Run it
Any static server works, e.g.:

```bash
python -m http.server 8080
```

Then open <http://localhost:8080>.

---

## Hosting on GitHub Pages
Push to the repo, then Settings → Pages → deploy from branch. Because `config.js` is
git-ignored, add your keys to the host (commit a `config.js` to the deploy branch only,
or inline the two values). The anon key being public is by design — your data stays
protected by RLS and your password.

---

## Security model (read this)

- **Your data is protected by RLS, not by the front-end.** Even though the anon key is
  public, the database only returns rows where `user_id = auth.uid()`. No session → no rows.
- **Use a strong, unique password** for your Supabase user. That password is now the only
  thing standing between someone and your documents.
- The old client-side password (`Pogiakotaro2!`) has been **removed from the code**.
  If it was ever pushed anywhere, consider it burned — change it everywhere you used it.
- Keep the repo **private** and never commit `config.js`, `.env`, or the `service_role` key.
