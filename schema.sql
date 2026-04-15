-- =============================================
-- CMS Engine Multi-Tenant Database Schema
-- Created: April 15, 2026
-- Description: Backend engine untuk multi-company profile management
-- =============================================

-- =============================================
-- TABLE: companies
-- Master table untuk data perusahaan
-- =============================================
CREATE TABLE companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_code TEXT UNIQUE NOT NULL,
  industry_type TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index untuk performa query berdasarkan company_code
CREATE INDEX idx_companies_company_code ON companies(company_code);
CREATE INDEX idx_companies_industry_type ON companies(industry_type);

-- =============================================
-- TABLE: company_profiles
-- Detail profil perusahaan (one-to-one dengan companies)
-- =============================================
CREATE TABLE company_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID UNIQUE NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  address TEXT,
  contact_info JSONB DEFAULT '{}',
  branding JSONB DEFAULT '{}',
  about_us TEXT,
  vision_mission JSONB DEFAULT '{}',
  additional_info JSONB DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index untuk performa
CREATE INDEX idx_company_profiles_company_id ON company_profiles(company_id);

-- Trigger untuk auto-update updated_at saat ada perubahan
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_company_profiles_updated_at
  BEFORE UPDATE ON company_profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- =============================================
-- TABLE: offerings
-- Produk dan layanan yang ditawarkan perusahaan
-- =============================================
CREATE TABLE offerings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  price_label TEXT,
  image_path TEXT,
  display_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index untuk performa query offerings per company
CREATE INDEX idx_offerings_company_id ON offerings(company_id);
CREATE INDEX idx_offerings_is_active ON offerings(is_active);
CREATE INDEX idx_offerings_display_order ON offerings(company_id, display_order);

-- =============================================
-- TABLE: additional_sections
-- Konten tambahan yang fleksibel untuk tiap perusahaan
-- =============================================
CREATE TABLE additional_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  section_key TEXT NOT NULL,
  section_title TEXT,
  content JSONB DEFAULT '{}',
  display_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index untuk performa
CREATE INDEX idx_additional_sections_company_id ON additional_sections(company_id);
CREATE INDEX idx_additional_sections_section_key ON additional_sections(company_id, section_key);
CREATE INDEX idx_additional_sections_display_order ON additional_sections(company_id, display_order);

-- =============================================
-- TABLE: user_companies (Junction table)
-- Mapping user ke perusahaan yang bisa mereka manage
-- Ini penting untuk multi-tenant authorization
-- =============================================
CREATE TABLE user_companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'admin',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, company_id)
);

CREATE INDEX idx_user_companies_user_id ON user_companies(user_id);
CREATE INDEX idx_user_companies_company_id ON user_companies(company_id);

-- =============================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- Untuk multi-tenancy isolation yang aman
-- =============================================

-- Enable RLS di semua tabel
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE offerings ENABLE ROW LEVEL SECURITY;
ALTER TABLE additional_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_companies ENABLE ROW LEVEL SECURITY;

-- =============================================
-- RLS POLICIES: companies
-- =============================================

-- Public bisa read company (untuk tampil di website publik)
CREATE POLICY "Public read companies"
ON companies FOR SELECT
USING (TRUE);

-- Admin bisa manage company mereka sendiri
CREATE POLICY "Admin can manage their companies"
ON companies FOR ALL
USING (
  auth.uid() IN (
    SELECT user_id FROM user_companies 
    WHERE company_id = companies.id
  )
);

-- =============================================
-- RLS POLICIES: company_profiles
-- =============================================

-- Public bisa read company profile berdasarkan company_code
CREATE POLICY "Public read company profile"
ON company_profiles FOR SELECT
USING (TRUE);

-- Admin bisa manage profile perusahaan mereka
CREATE POLICY "Admin can manage their company profiles"
ON company_profiles FOR ALL
USING (
  auth.uid() IN (
    SELECT user_id FROM user_companies 
    WHERE company_id = company_profiles.company_id
  )
);

-- =============================================
-- RLS POLICIES: offerings
-- =============================================

-- Public hanya bisa lihat offerings yang aktif
CREATE POLICY "Public read active offerings"
ON offerings FOR SELECT
USING (
  is_active = TRUE 
  OR auth.uid() IN (
    SELECT user_id FROM user_companies 
    WHERE company_id = offerings.company_id
  )
);

-- Admin bisa manage offerings perusahaan mereka
CREATE POLICY "Admin can manage their offerings"
ON offerings FOR ALL
USING (
  auth.uid() IN (
    SELECT user_id FROM user_companies 
    WHERE company_id = offerings.company_id
  )
);

-- =============================================
-- RLS POLICIES: additional_sections
-- =============================================

-- Public bisa read sections
CREATE POLICY "Public read sections"
ON additional_sections FOR SELECT
USING (TRUE);

-- Admin bisa manage sections perusahaan mereka
CREATE POLICY "Admin can manage their sections"
ON additional_sections FOR ALL
USING (
  auth.uid() IN (
    SELECT user_id FROM user_companies 
    WHERE company_id = additional_sections.company_id
  )
);

-- =============================================
-- RLS POLICIES: user_companies
-- =============================================

-- User hanya bisa lihat mapping company mereka sendiri
CREATE POLICY "Users can view their company associations"
ON user_companies FOR SELECT
USING (auth.uid() = user_id);


-- =============================================
-- STORAGE BUCKET CONFIGURATION
-- =============================================

-- Buat bucket untuk semua aset perusahaan (skip jika sudah ada)
INSERT INTO storage.buckets (id, name, public)
VALUES ('company-assets', 'company-assets', true)
ON CONFLICT (id) DO NOTHING;

-- RLS Policy untuk Storage: Public bisa read semua file
CREATE POLICY "Public can read company assets"
ON storage.objects FOR SELECT
USING (bucket_id = 'company-assets');

-- RLS Policy untuk Storage: Admin bisa upload file ke folder perusahaan mereka
CREATE POLICY "Admin can upload to their company folder"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'company-assets' 
  AND auth.uid() IN (
    SELECT uc.user_id 
    FROM user_companies uc
    JOIN companies c ON c.id = uc.company_id
    WHERE storage.filename(name) LIKE 'branding/' || c.company_code || '/%'
       OR storage.filename(name) LIKE 'offerings/' || c.company_code || '/%'
  )
);

-- RLS Policy untuk Storage: Admin bisa update file perusahaan mereka
CREATE POLICY "Admin can update their company assets"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'company-assets'
  AND auth.uid() IN (
    SELECT uc.user_id 
    FROM user_companies uc
    JOIN companies c ON c.id = uc.company_id
    WHERE storage.filename(name) LIKE 'branding/' || c.company_code || '/%'
       OR storage.filename(name) LIKE 'offerings/' || c.company_code || '/%'
  )
);

-- RLS Policy untuk Storage: Admin bisa delete file perusahaan mereka
CREATE POLICY "Admin can delete their company assets"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'company-assets'
  AND auth.uid() IN (
    SELECT uc.user_id 
    FROM user_companies uc
    JOIN companies c ON c.id = uc.company_id
    WHERE storage.filename(name) LIKE 'branding/' || c.company_code || '/%'
       OR storage.filename(name) LIKE 'offerings/' || c.company_code || '/%'
  )
);

-- =============================================
-- STORAGE FOLDER STRUCTURE
-- =============================================

-- Struktur folder yang direkomendasikan:
-- 
-- company-assets/
--   branding/{company_code}/
--     logo.png              - Logo perusahaan (max 2MB, square recommended)
--     banner.jpg            - Banner untuk header website
--     favicon.ico           - Favicon untuk website
--   
--   offerings/{company_code}/
--     produk-1.jpg          - Foto produk/layanan
--     produk-2.jpg
--     ...
--
-- NOTES:
-- - Semua file di bucket ini PUBLIC (bisa diakses siapa saja via URL)
-- - Admin hanya bisa upload/edit/delete file di folder company_code mereka
-- - Format nama file: lowercase, alphanumeric, dash, underscore, dot
-- - Ekstensi yang diizinkan: .jpg, .jpeg, .png, .webp, .svg, .ico, .gif
-- - Max file size: 5MB (bisa diatur di Supabase Dashboard)

-- =============================================
-- HELPER FUNCTIONS
-- =============================================

-- Function untuk mendapatkan company_id dari company_code
CREATE OR REPLACE FUNCTION get_company_id_by_code(code TEXT)
RETURNS UUID AS $$
  SELECT id FROM companies WHERE company_code = code LIMIT 1;
$$ LANGUAGE SQL STABLE;

-- Function untuk validasi company_code format
-- Format: lowercase, alphanumeric + dash, 3-100 karakter
CREATE OR REPLACE FUNCTION is_valid_company_code(code TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN code ~ '^[a-z0-9-]{3,100}$';
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Constraint untuk validasi company_code
ALTER TABLE companies 
ADD CONSTRAINT valid_company_code 
CHECK (is_valid_company_code(company_code));

-- =============================================
-- CONTOH FORMAT DATA JSONB
-- =============================================

-- contact_info: 
-- {"whatsapp": "08123456789", "email": "info@toko.com", "instagram": "@tokojahit", "phone": "021-12345678"}

-- branding: 
-- {"primary_color": "#2D5BE3", "logo_url": "branding/toko-jahit/logo.png", "banner_url": "branding/toko-jahit/banner.jpg"}

-- vision_mission: 
-- {"vision": "Menjadi toko terbaik di Indonesia", "mission": ["Pelayanan cepat dan ramah", "Kualitas terjamin", "Harga terjangkau"]}

-- additional_info (untuk info jam buka, testimoni, dll):
-- {"opening_hours": "08:00 - 17:00", "founder": "Budi Santoso", "tags": ["Terpercaya", "Cepat", "Murah"]}

-- content (di additional_sections, mis. untuk FAQ atau Testimoni):
-- {"items": [{"question": "Berapa lama pengerjaan?", "answer": "3-7 hari kerja"}, {"question": "Apakah bisa custom?", "answer": "Tentu saja!"}]}

-- =============================================
-- SAMPLE DATA (Optional - Uncomment untuk testing)
-- =============================================

/*
-- Insert sample companies
INSERT INTO companies (company_code, industry_type) VALUES
  ('toko-jahit-abc', 'tailor'),
  ('toko-komputer-xyz', 'computer');

-- Insert sample company profiles
INSERT INTO company_profiles (company_id, display_name, address, contact_info, branding, about_us, vision_mission) VALUES
  (
    (SELECT id FROM companies WHERE company_code = 'toko-jahit-abc'),
    'Toko Jahit ABC',
    'Jl. Merdeka No. 123, Jakarta Pusat',
    '{"whatsapp": "08123456789", "email": "info@jahitabc.com", "instagram": "@tokojahitabc", "phone": "021-12345678"}',
    '{"primary_color": "#4F46E5", "logo_url": "branding/toko-jahit-abc/logo.png", "banner_url": "branding/toko-jahit-abc/banner.jpg"}',
    'Toko jahit terpercaya sejak 1990. Melayani jahit baju, jas, kebaya, dan pakaian adat dengan kualitas terbaik.',
    '{"vision": "Menjadi toko jahit terbaik di Jakarta", "mission": ["Pelayanan cepat dan ramah", "Kualitas jahitan terjamin", "Harga terjangkau"]}'
  ),
  (
    (SELECT id FROM companies WHERE company_code = 'toko-komputer-xyz'),
    'Toko Komputer XYZ',
    'Jl. Teknologi No. 456, Bandung',
    '{"whatsapp": "08234567890", "email": "info@komputerxyz.com", "instagram": "@komputerxyz", "phone": "022-87654321"}',
    '{"primary_color": "#DC2626", "logo_url": "branding/toko-komputer-xyz/logo.png", "banner_url": "branding/toko-komputer-xyz/banner.jpg"}',
    'Pusat komputer dan aksesori terlengkap di Bandung dengan harga bersaing.',
    '{"vision": "Menjadi destinasi utama teknologi di Jawa Barat", "mission": ["Produk original bergaransi", "Service cepat dan profesional", "Konsultasi gratis"]}'
  );

-- Insert sample offerings untuk toko jahit
INSERT INTO offerings (company_id, title, description, price_label, display_order, is_active) VALUES
  (
    (SELECT id FROM companies WHERE company_code = 'toko-jahit-abc'),
    'Jahit Baju Kantor',
    'Jahit kemeja, blazer, dan celana kantor dengan bahan pilihan',
    'Mulai dari Rp 150.000',
    1,
    TRUE
  ),
  (
    (SELECT id FROM companies WHERE company_code = 'toko-jahit-abc'),
    'Jahit Kebaya',
    'Kebaya modern dan tradisional untuk acara spesial',
    'Mulai dari Rp 500.000',
    2,
    TRUE
  );

-- Insert sample offerings untuk toko komputer
INSERT INTO offerings (company_id, title, description, price_label, display_order, is_active) VALUES
  (
    (SELECT id FROM companies WHERE company_code = 'toko-komputer-xyz'),
    'Laptop Gaming',
    'Laptop gaming dengan spesifikasi tinggi untuk gaming dan rendering',
    'Rp 8.000.000 - Rp 25.000.000',
    1,
    TRUE
  ),
  (
    (SELECT id FROM companies WHERE company_code = 'toko-komputer-xyz'),
    'Service Laptop',
    'Perbaikan laptop, upgrade RAM/SSD, cleaning',
    'Rp 50.000 - Rp 500.000',
    2,
    TRUE
  );

-- Insert sample additional sections
INSERT INTO additional_sections (company_id, section_key, section_title, content, display_order) VALUES
  (
    (SELECT id FROM companies WHERE company_code = 'toko-jahit-abc'),
    'faq',
    'Pertanyaan Umum',
    '{"items": [{"question": "Berapa lama waktu pengerjaan?", "answer": "3-7 hari kerja tergantung tingkat kesulitan"}, {"question": "Apakah bisa custom design?", "answer": "Tentu! Kami menerima custom design sesuai keinginan Anda"}]}',
    1
  ),
  (
    (SELECT id FROM companies WHERE company_code = 'toko-komputer-xyz'),
    'warranty',
    'Informasi Garansi',
    '{"items": [{"title": "Garansi Resmi", "description": "Semua produk bergaransi resmi distributor"}, {"title": "After Sales", "description": "Free konsultasi selamanya untuk customer"}]}',
    1
  );
*/

