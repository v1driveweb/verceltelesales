# TeleSales Pro — Setup Guide

## Phase 1 Complete ✅

---

## Prerequisites

- Node.js 18+
- A Supabase account (free tier works)
- VS Code

---

## Step 1 — Supabase Setup

1. Go to [supabase.com](https://supabase.com) → New Project
2. Choose a name, password, and region
3. Once ready, go to **SQL Editor** → **New Query**
4. Paste the entire contents of `supabase/schema.sql` → **Run**
5. Go to **Settings → API** → copy your **Project URL** and **anon public** key

---

## Step 2 — Environment Variables

```bash
# In the project root, create .env.local
cp .env.example .env.local
```

Edit `.env.local`:
```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

---

## Step 3 — Install & Run

```bash
npm install
npm run dev
```

Visit: `http://localhost:5173`

---

## Step 4 — Create First Admin User

1. In Supabase → **Authentication → Users** → **Invite user** (or Add user)
2. Enter email + password
3. Then in **SQL Editor**, run:

```sql
-- Make this user a super_admin
UPDATE profiles
SET role = 'super_admin', full_name = 'Your Name', employee_code = 'ADMIN001'
WHERE email = 'your@email.com';
```

4. Now log in at `http://localhost:5173/login`

---

## Step 5 — Create Staff Users

As super_admin, you can create staff users via:
- Supabase Dashboard → Authentication → Add User
- Then update their `profiles` table with correct role and name

> **Phase 2** will have a full in-app Staff management UI

---

## Project Structure

```
src/
├── components/
│   ├── layout/     ← Sidebar, TopBar, AppLayout, Guards
│   └── common/     ← Reusable UI pieces
├── pages/
│   ├── auth/       ← Login
│   ├── dashboard/  ← KPI cards, charts, leaderboard
│   ├── calls/      ← Real-time call logging ← CORE FEATURE
│   ├── tracker/    ← Admin tracker (Phase 2)
│   ├── masters/    ← CRUD management (Phase 2)
│   ├── sales/      ← Excel upload (Phase 3)
│   └── reports/    ← Exports (Phase 3)
├── hooks/          ← Custom React Query hooks
├── store/          ← Zustand (auth state)
└── lib/            ← supabase.js, utils.js
```

---

## Roles & Permissions

| Feature | Staff | Team Leader | Admin | Super Admin |
|---|---|---|---|---|
| My Calls (log) | ✅ | ✅ | ✅ | ✅ |
| Dashboard | ✅ own | ✅ team | ✅ all | ✅ all |
| Tracker | ❌ | ✅ team | ✅ all | ✅ all |
| Sales Upload | ❌ | ❌ | ✅ | ✅ |
| Masters CRUD | ❌ | ❌ | ✅ | ✅ |
| Reports | ❌ | ✅ | ✅ | ✅ |

---

## What's Built (Phase 1)

- ✅ Complete Supabase schema with RLS
- ✅ Auth system (login/logout, session persistence)
- ✅ Role-based routing (4 roles)
- ✅ Dark UI with sidebar + topbar
- ✅ Dashboard with live KPI cards + leaderboard
- ✅ Call logging page (real-time upsert to Supabase)
- ✅ Progress tracker per staff
- ✅ All call statuses + remarks

## Next Build (Phase 2)

- Party Master CRUD with Excel bulk upload
- Staff Master with team assignment
- Full Call Tracker (admin drill-down by date/staff)
- Follow-up scheduler
- Realtime Supabase subscriptions (live push)
