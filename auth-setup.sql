-- =============================================
-- AUTH SETUP & USER MANAGEMENT
-- Panduan untuk mapping user ke company
-- =============================================

-- =============================================
-- 1. REGISTER USER PERTAMA KALI
-- =============================================

-- User register via Supabase Auth (bisa lewat UI atau SDK)
-- Setelah register, user_id akan otomatis tersimpan di auth.users
-- Contoh user_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'

-- =============================================
-- 2. ASSIGN USER KE COMPANY
-- =============================================

-- Cara 1: Manual insert (untuk testing atau initial setup)
-- Ganti 'USER_ID_DARI_AUTH' dengan actual UUID dari auth.users

-- CONTOH INSERT (Uncomment dan ganti USER_ID dengan UUID real):
/*
INSERT INTO user_companies (user_id, company_id, role)
VALUES (
  'USER_ID_DARI_AUTH',  -- UUID dari auth.users.id
  (SELECT id FROM companies WHERE company_code = 'toko-jahit-abc'),
  'admin'
);
*/

-- CONTOH: Assign user ke multiple companies (Uncomment untuk use):
/*
INSERT INTO user_companies (user_id, company_id, role)
VALUES 
  -- User bisa manage toko jahit
  ('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 
   (SELECT id FROM companies WHERE company_code = 'toko-jahit-abc'), 
   'admin'),
  
  -- User yang sama juga bisa manage toko komputer
  ('a1b2c3d4-e5f6-7890-abcd-ef1234567890', 
   (SELECT id FROM companies WHERE company_code = 'toko-komputer-xyz'), 
   'admin');
*/

-- =============================================
-- 3. AUTOMATIC USER ASSIGNMENT (Database Trigger)
-- =============================================

-- Trigger untuk auto-create company profile setelah company dibuat
CREATE OR REPLACE FUNCTION auto_create_company_profile()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO company_profiles (company_id, display_name)
  VALUES (NEW.id, 'Company Profile');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_auto_create_company_profile
  AFTER INSERT ON companies
  FOR EACH ROW
  EXECUTE FUNCTION auto_create_company_profile();

-- =============================================
-- 4. HELPER FUNCTION: Get User's Companies
-- =============================================

-- Function untuk mendapatkan semua companies yang bisa diakses user
CREATE OR REPLACE FUNCTION get_user_companies(p_user_id UUID)
RETURNS TABLE (
  company_id UUID,
  company_code TEXT,
  industry_type TEXT,
  role TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    c.id,
    c.company_code,
    c.industry_type,
    uc.role
  FROM user_companies uc
  JOIN companies c ON c.id = uc.company_id
  WHERE uc.user_id = p_user_id;
END;
$$ LANGUAGE plpgsql;

-- Usage:
-- SELECT * FROM get_user_companies('user-uuid-here');

-- =============================================
-- 5. HELPER FUNCTION: Check User Access
-- =============================================

-- Function untuk cek apakah user bisa akses company tertentu
CREATE OR REPLACE FUNCTION user_can_access_company(
  p_user_id UUID, 
  p_company_code TEXT
)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 
    FROM user_companies uc
    JOIN companies c ON c.id = uc.company_id
    WHERE uc.user_id = p_user_id 
      AND c.company_code = p_company_code
  );
END;
$$ LANGUAGE plpgsql;

-- Usage:
-- SELECT user_can_access_company('user-uuid', 'toko-jahit-abc');

-- =============================================
-- 6. INVITE SYSTEM (Optional)
-- =============================================

-- Tabel untuk invite user ke company
CREATE TABLE IF NOT EXISTS company_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT DEFAULT 'admin',
  invited_by UUID REFERENCES auth.users(id),
  accepted BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '7 days')
);

CREATE INDEX idx_company_invites_email ON company_invites(email);
CREATE INDEX idx_company_invites_company_id ON company_invites(company_id);

-- Function untuk accept invite
CREATE OR REPLACE FUNCTION accept_company_invite(
  p_user_id UUID,
  p_invite_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
  v_invite RECORD;
BEGIN
  -- Get invite details
  SELECT * INTO v_invite
  FROM company_invites
  WHERE id = p_invite_id
    AND accepted = FALSE
    AND expires_at > NOW();
  
  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;
  
  -- Check if user email matches invite
  IF NOT EXISTS (
    SELECT 1 FROM auth.users 
    WHERE id = p_user_id 
      AND email = v_invite.email
  ) THEN
    RETURN FALSE;
  END IF;
  
  -- Add user to company
  INSERT INTO user_companies (user_id, company_id, role)
  VALUES (p_user_id, v_invite.company_id, v_invite.role)
  ON CONFLICT (user_id, company_id) DO NOTHING;
  
  -- Mark invite as accepted
  UPDATE company_invites
  SET accepted = TRUE
  WHERE id = p_invite_id;
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- 7. QUERY EXAMPLES
-- =============================================

-- CONTOH QUERIES (Uncomment dan ganti USER_UUID/company_code sesuai kebutuhan):

/*
-- Cek semua users yang punya akses ke company tertentu
SELECT 
  u.id,
  u.email,
  uc.role,
  uc.created_at
FROM user_companies uc
JOIN auth.users u ON u.id = uc.user_id
JOIN companies c ON c.id = uc.company_id
WHERE c.company_code = 'toko-jahit-abc';

-- Cek semua companies yang bisa diakses user
SELECT 
  c.company_code,
  c.industry_type,
  cp.display_name,
  uc.role
FROM user_companies uc
JOIN companies c ON c.id = uc.company_id
LEFT JOIN company_profiles cp ON cp.company_id = c.id
WHERE uc.user_id = 'USER_UUID_HERE';

-- Revoke user access dari company
DELETE FROM user_companies
WHERE user_id = 'USER_UUID_HERE'
  AND company_id = (SELECT id FROM companies WHERE company_code = 'toko-jahit-abc');

-- Update user role di company
UPDATE user_companies
SET role = 'editor'  -- atau 'viewer', 'manager', dll
WHERE user_id = 'USER_UUID_HERE'
  AND company_id = (SELECT id FROM companies WHERE company_code = 'toko-jahit-abc');
*/

-- =============================================
-- 8. SAMPLE DATA DENGAN USER
-- =============================================

/*
-- Setelah user register via Supabase Auth, user_id akan tersedia
-- Contoh: User dengan email admin@jahitabc.com sudah register
-- User ID: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'

-- Insert companies
INSERT INTO companies (company_code, industry_type) VALUES
  ('toko-jahit-abc', 'tailor'),
  ('toko-komputer-xyz', 'computer');

-- Assign user ke companies
INSERT INTO user_companies (user_id, company_id, role) VALUES
  (
    'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    (SELECT id FROM companies WHERE company_code = 'toko-jahit-abc'),
    'admin'
  );

-- Invite user lain
INSERT INTO company_invites (company_id, email, role, invited_by) VALUES
  (
    (SELECT id FROM companies WHERE company_code = 'toko-jahit-abc'),
    'staff@jahitabc.com',
    'editor',
    'a1b2c3d4-e5f6-7890-abcd-ef1234567890'
  );
*/

-- =============================================
-- 9. RLS POLICY UNTUK INVITE SYSTEM
-- =============================================

ALTER TABLE company_invites ENABLE ROW LEVEL SECURITY;

-- Admin company bisa create invite
CREATE POLICY "Company admins can create invites"
ON company_invites FOR INSERT
WITH CHECK (
  auth.uid() IN (
    SELECT user_id FROM user_companies 
    WHERE company_id = company_invites.company_id
  )
);

-- Admin bisa view invites untuk company mereka
CREATE POLICY "Company admins can view their invites"
ON company_invites FOR SELECT
USING (
  auth.uid() IN (
    SELECT user_id FROM user_companies 
    WHERE company_id = company_invites.company_id
  )
);

-- Invited user bisa view invite mereka sendiri
CREATE POLICY "Users can view their own invites"
ON company_invites FOR SELECT
USING (
  email IN (
    SELECT email FROM auth.users WHERE id = auth.uid()
  )
);
