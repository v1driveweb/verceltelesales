-- ============================================================
-- TELE SALES SYSTEM — SUPABASE SCHEMA
-- Run this entire file in Supabase SQL Editor
-- ============================================================

-- ── EXTENSIONS ──────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── ENUMS ───────────────────────────────────────────────────
CREATE TYPE user_role AS ENUM ('super_admin', 'admin', 'team_leader', 'staff');
CREATE TYPE call_status AS ENUM ('interested', 'not_interested', 'callback', 'no_response', 'order_placed', 'busy', 'not_called');
CREATE TYPE party_category AS ENUM ('A', 'B', 'C', 'D');
CREATE TYPE assignment_type AS ENUM ('fixed', 'dynamic');

-- ── TABLE: profiles ─────────────────────────────────────────
-- Extends Supabase auth.users
CREATE TABLE profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name     TEXT NOT NULL,
  email         TEXT NOT NULL,
  role          user_role NOT NULL DEFAULT 'staff',
  phone         TEXT,
  employee_code TEXT UNIQUE,
  team_leader_id UUID REFERENCES profiles(id),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  avatar_url    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── TABLE: cities ────────────────────────────────────────────
CREATE TABLE cities (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name       TEXT NOT NULL,
  state      TEXT NOT NULL,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(name, state)
);

-- ── TABLE: product_categories ────────────────────────────────
CREATE TABLE product_categories (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name       TEXT NOT NULL UNIQUE,
  code       TEXT UNIQUE,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── TABLE: parties ───────────────────────────────────────────
CREATE TABLE parties (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name             TEXT NOT NULL,
  code             TEXT UNIQUE,
  mobile           TEXT,
  mobile_alt       TEXT,
  email            TEXT,
  city_id          UUID REFERENCES cities(id),
  category         party_category DEFAULT 'C',
  product_category_id UUID REFERENCES product_categories(id),
  gst_number       TEXT,
  address          TEXT,
  notes            TEXT,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_by       UUID REFERENCES profiles(id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── TABLE: party_assignments ─────────────────────────────────
-- A party can be assigned to multiple staff (fixed or dynamic)
CREATE TABLE party_assignments (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  party_id        UUID NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  staff_id        UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  assignment_type assignment_type NOT NULL DEFAULT 'fixed',
  assigned_by     UUID REFERENCES profiles(id),
  valid_from      DATE NOT NULL DEFAULT CURRENT_DATE,
  valid_until     DATE,             -- NULL = permanent (fixed)
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(party_id, staff_id, valid_from)
);

-- ── TABLE: call_logs ─────────────────────────────────────────
CREATE TABLE call_logs (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  party_id    UUID NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  staff_id    UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  log_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  status      call_status NOT NULL DEFAULT 'not_called',
  remark      TEXT,
  duration_sec INT,                 -- optional: call duration
  called_at   TIMESTAMPTZ,          -- exact timestamp when marked
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(party_id, staff_id, log_date)  -- one log per party per staff per day
);

-- ── TABLE: follow_ups ────────────────────────────────────────
CREATE TABLE follow_ups (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  party_id        UUID NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  staff_id        UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  call_log_id     UUID REFERENCES call_logs(id),
  scheduled_date  DATE NOT NULL,
  note            TEXT,
  is_done         BOOLEAN NOT NULL DEFAULT FALSE,
  done_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── TABLE: sales_upload_batches ──────────────────────────────
CREATE TABLE sales_upload_batches (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  file_name     TEXT NOT NULL,
  sale_date     DATE NOT NULL,
  uploaded_by   UUID REFERENCES profiles(id),
  row_count     INT,
  status        TEXT DEFAULT 'processing',  -- processing | done | error
  error_log     TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── TABLE: sales_data ────────────────────────────────────────
CREATE TABLE sales_data (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  batch_id        UUID REFERENCES sales_upload_batches(id) ON DELETE CASCADE,
  party_id        UUID REFERENCES parties(id),
  party_name_raw  TEXT NOT NULL,    -- original name from excel
  sale_date       DATE NOT NULL,
  amount          NUMERIC(14,2) NOT NULL DEFAULT 0,
  quantity        NUMERIC(10,2),
  product_name    TEXT,
  product_category_id UUID REFERENCES product_categories(id),
  invoice_number  TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── TABLE: audit_logs ────────────────────────────────────────
CREATE TABLE audit_logs (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID REFERENCES profiles(id),
  action      TEXT NOT NULL,        -- e.g. 'party.update', 'staff.create'
  table_name  TEXT,
  record_id   UUID,
  old_values  JSONB,
  new_values  JSONB,
  ip_address  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── INDEXES ──────────────────────────────────────────────────
CREATE INDEX idx_call_logs_date         ON call_logs(log_date);
CREATE INDEX idx_call_logs_staff        ON call_logs(staff_id);
CREATE INDEX idx_call_logs_party        ON call_logs(party_id);
CREATE INDEX idx_call_logs_status       ON call_logs(status);
CREATE INDEX idx_party_assignments_staff ON party_assignments(staff_id) WHERE is_active = TRUE;
CREATE INDEX idx_party_assignments_party ON party_assignments(party_id) WHERE is_active = TRUE;
CREATE INDEX idx_sales_data_party       ON sales_data(party_id);
CREATE INDEX idx_sales_data_date        ON sales_data(sale_date);
CREATE INDEX idx_follow_ups_staff_date  ON follow_ups(staff_id, scheduled_date) WHERE is_done = FALSE;
CREATE INDEX idx_parties_active         ON parties(is_active) WHERE is_active = TRUE;

-- ── ROW LEVEL SECURITY ───────────────────────────────────────
ALTER TABLE profiles           ENABLE ROW LEVEL SECURITY;
ALTER TABLE parties            ENABLE ROW LEVEL SECURITY;
ALTER TABLE party_assignments  ENABLE ROW LEVEL SECURITY;
ALTER TABLE call_logs          ENABLE ROW LEVEL SECURITY;
ALTER TABLE follow_ups         ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_data         ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_upload_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs         ENABLE ROW LEVEL SECURITY;
ALTER TABLE cities             ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_categories ENABLE ROW LEVEL SECURITY;

-- Helper: get current user's role
CREATE OR REPLACE FUNCTION get_my_role()
RETURNS user_role AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Helper: is admin or above
CREATE OR REPLACE FUNCTION is_admin()
RETURNS boolean AS $$
  SELECT role IN ('super_admin', 'admin') FROM profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ── RLS POLICIES: profiles ───────────────────────────────────
CREATE POLICY "Users can view all active profiles"
  ON profiles FOR SELECT USING (TRUE);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE USING (id = auth.uid());

CREATE POLICY "Admins can insert profiles"
  ON profiles FOR INSERT WITH CHECK (is_admin());

CREATE POLICY "Admins can update any profile"
  ON profiles FOR UPDATE USING (is_admin());

-- ── RLS POLICIES: parties ────────────────────────────────────
CREATE POLICY "All authenticated users can view active parties"
  ON parties FOR SELECT USING (
    auth.uid() IS NOT NULL AND (
      is_admin()
      OR EXISTS (
        SELECT 1 FROM party_assignments pa
        WHERE pa.party_id = parties.id
          AND pa.staff_id = auth.uid()
          AND pa.is_active = TRUE
      )
    )
  );

CREATE POLICY "Admins can manage parties"
  ON parties FOR ALL USING (is_admin());

-- ── RLS POLICIES: party_assignments ─────────────────────────
CREATE POLICY "Staff can view own assignments"
  ON party_assignments FOR SELECT USING (
    staff_id = auth.uid() OR is_admin()
  );

CREATE POLICY "Admins can manage assignments"
  ON party_assignments FOR ALL USING (is_admin());

-- ── RLS POLICIES: call_logs ──────────────────────────────────
CREATE POLICY "Staff can view own call logs"
  ON call_logs FOR SELECT USING (
    staff_id = auth.uid() OR is_admin()
    OR (
      -- team leaders can view their team's logs
      get_my_role() = 'team_leader' AND
      EXISTS (
        SELECT 1 FROM profiles p
        WHERE p.id = call_logs.staff_id AND p.team_leader_id = auth.uid()
      )
    )
  );

CREATE POLICY "Staff can insert own call logs"
  ON call_logs FOR INSERT WITH CHECK (staff_id = auth.uid());

CREATE POLICY "Staff can update own call logs"
  ON call_logs FOR UPDATE USING (
    staff_id = auth.uid() OR is_admin()
  );

-- ── RLS POLICIES: follow_ups ─────────────────────────────────
CREATE POLICY "Staff can manage own follow ups"
  ON follow_ups FOR ALL USING (
    staff_id = auth.uid() OR is_admin()
  );

-- ── RLS POLICIES: sales data ─────────────────────────────────
CREATE POLICY "All auth users can view sales data"
  ON sales_data FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage sales data"
  ON sales_data FOR ALL USING (is_admin());

CREATE POLICY "Admins can manage batches"
  ON sales_upload_batches FOR ALL USING (is_admin());

-- ── RLS POLICIES: masters ────────────────────────────────────
CREATE POLICY "All auth can view cities"
  ON cities FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Admins manage cities"
  ON cities FOR ALL USING (is_admin());

CREATE POLICY "All auth can view product_categories"
  ON product_categories FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Admins manage product_categories"
  ON product_categories FOR ALL USING (is_admin());

CREATE POLICY "Admins manage audit_logs"
  ON audit_logs FOR ALL USING (is_admin());

-- ── FUNCTIONS ────────────────────────────────────────────────

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_parties_updated_at
  BEFORE UPDATE ON parties
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER trg_call_logs_updated_at
  BEFORE UPDATE ON call_logs
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    COALESCE((NEW.raw_user_meta_data->>'role')::user_role, 'staff')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ── VIEWS ────────────────────────────────────────────────────

-- Daily call summary per staff
CREATE OR REPLACE VIEW v_daily_staff_summary AS
SELECT
  cl.log_date,
  cl.staff_id,
  p.full_name AS staff_name,
  p.employee_code,
  COUNT(*) AS total_assigned,
  COUNT(*) FILTER (WHERE cl.status != 'not_called') AS total_called,
  COUNT(*) FILTER (WHERE cl.status = 'interested') AS interested,
  COUNT(*) FILTER (WHERE cl.status = 'not_interested') AS not_interested,
  COUNT(*) FILTER (WHERE cl.status = 'callback') AS callback,
  COUNT(*) FILTER (WHERE cl.status = 'no_response') AS no_response,
  COUNT(*) FILTER (WHERE cl.status = 'order_placed') AS order_placed,
  COUNT(*) FILTER (WHERE cl.status = 'busy') AS busy,
  COUNT(*) FILTER (WHERE cl.status = 'not_called') AS not_called,
  ROUND(
    100.0 * COUNT(*) FILTER (WHERE cl.status != 'not_called') / NULLIF(COUNT(*), 0),
    1
  ) AS coverage_pct
FROM call_logs cl
JOIN profiles p ON p.id = cl.staff_id
GROUP BY cl.log_date, cl.staff_id, p.full_name, p.employee_code;

-- Party with latest call info
CREATE OR REPLACE VIEW v_party_call_latest AS
SELECT
  pa.party_id,
  pa.staff_id,
  par.name AS party_name,
  par.mobile,
  par.category,
  par.is_active,
  cl.log_date,
  cl.status,
  cl.remark,
  cl.called_at
FROM party_assignments pa
JOIN parties par ON par.id = pa.party_id
LEFT JOIN call_logs cl
  ON cl.party_id = pa.party_id
  AND cl.staff_id = pa.staff_id
  AND cl.log_date = CURRENT_DATE
WHERE pa.is_active = TRUE;

-- ── SEED DATA ─────────────────────────────────────────────────
INSERT INTO cities (name, state) VALUES
  ('Mumbai', 'Maharashtra'),
  ('Delhi', 'Delhi'),
  ('Bangalore', 'Karnataka'),
  ('Chennai', 'Tamil Nadu'),
  ('Hyderabad', 'Telangana'),
  ('Pune', 'Maharashtra'),
  ('Ahmedabad', 'Gujarat'),
  ('Kolkata', 'West Bengal');

INSERT INTO product_categories (name, code) VALUES
  ('Electronics', 'ELEC'),
  ('Furniture', 'FURN'),
  ('Textiles', 'TEXT'),
  ('FMCG', 'FMCG'),
  ('Industrial', 'INDU'),
  ('Pharma', 'PHRM');

-- ============================================================
-- DONE. Run this in Supabase SQL Editor > New Query > Run
-- ============================================================
