# 🚀 Setup Frontend - Quick Guide

Panduan lengkap setup file helpers ke project frontend Anda.

## 📋 Prerequisites

- ✅ Node.js installed
- ✅ Next.js atau React project
- ✅ Supabase project sudah dibuat
- ✅ Schema SQL sudah dijalankan di Supabase

## 🔧 Step-by-Step Setup

### Step 1: Install Dependencies

```bash
cd your-frontend-project
npm install @supabase/supabase-js
npm install browser-image-compression  # Optional, untuk compress image
```

### Step 2: Setup Environment Variables

Buat file `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### Step 3: Create Supabase Client

Buat file `src/lib/supabase.ts`:

```typescript
import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)
```

### Step 4: Copy Storage Helpers

**Option A: Manual Copy**

1. Copy file `storage-helpers.ts` dari folder Engine
2. Paste ke `src/lib/storage-helpers.ts` di project Anda

**Option B: Via Command Line**

```bash
# Dari root project Anda
cp "../Engine/storage-helpers.ts" "./src/lib/"
cp "../Engine/StorageComponents.tsx" "./src/components/"
```

### Step 5: Verifikasi Import Path

Pastikan import di `storage-helpers.ts` sesuai:

```typescript
// Line 1 di storage-helpers.ts
import { supabase } from '@/lib/supabase'  // ← Sesuaikan path ini
```

Jika project Anda pakai alias berbeda, sesuaikan. Contoh:
- `'@/lib/supabase'` untuk Next.js dengan `@` alias
- `'./supabase'` jika di folder yang sama
- `'~/lib/supabase'` jika pakai `~` alias

### Step 6: Copy Components (Optional)

Copy `StorageComponents.tsx`:

```bash
cp "../Engine/StorageComponents.tsx" "./src/components/"
```

Update import di `StorageComponents.tsx`:

```typescript
// Line 6-7
import {
  uploadCompanyLogo,
  uploadCompanyBanner,
  // ... dll
} from '@/lib/storage-helpers'  // ← Sesuaikan path
```

## 📁 Struktur Folder Final

```
your-frontend-project/
├── .env.local                    # Supabase credentials
├── src/
│   ├── app/                      # Next.js 13+ App Router
│   │   ├── admin/
│   │   │   └── [companyCode]/
│   │   │       └── profile/
│   │   │           └── page.tsx  # Halaman edit profile
│   │   │
│   │   └── [companyCode]/        # Public company page
│   │       └── page.tsx
│   │
│   ├── components/
│   │   └── StorageComponents.tsx # ← React components
│   │
│   └── lib/
│       ├── supabase.ts           # ← Supabase client
│       └── storage-helpers.ts    # ← Helper functions
│
└── package.json
```

## 🧪 Test Helper Functions

Buat file test `src/app/test-upload/page.tsx`:

```tsx
'use client'

import { useState } from 'react'
import { uploadCompanyLogo } from '@/lib/storage-helpers'

export default function TestUploadPage() {
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState('')

  const handleTest = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      setUploading(true)
      const url = await uploadCompanyLogo('test-company', file)
      setResult(`Success: ${url}`)
    } catch (error: any) {
      setResult(`Error: ${error.message}`)
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl mb-4">Test Upload</h1>
      <input
        type="file"
        accept="image/png,image/svg+xml"
        onChange={handleTest}
        disabled={uploading}
        className="border p-2"
      />
      {uploading && <p>Uploading...</p>}
      {result && <pre className="mt-4 p-4 bg-gray-100 rounded">{result}</pre>}
    </div>
  )
}
```

Akses: `http://localhost:3000/test-upload`

## ✅ Verification Checklist

- [ ] Supabase client terhubung (`supabase.ts`)
- [ ] Environment variables ter-load (cek di Network tab)
- [ ] `storage-helpers.ts` imported tanpa error
- [ ] Test upload berhasil
- [ ] RLS policies sudah aktif di Supabase
- [ ] User sudah terdaftar di `user_companies` table

## 🔍 Troubleshooting

### Error: "Module not found: Can't resolve '@/lib/supabase'"

**Solusi:** Tambahkan `paths` di `tsconfig.json`:

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}
```

### Error: "new row violates row-level security policy"

**Solusi:** 
1. Pastikan user sudah login
2. Tambahkan user ke `user_companies`:

```sql
-- Di Supabase SQL Editor
INSERT INTO user_companies (user_id, company_id)
VALUES (
  'uuid-user-dari-auth', 
  (SELECT id FROM companies WHERE company_code = 'test-company')
);
```

### Error: "Failed to fetch"

**Solusi:** Cek:
1. Supabase URL & Anon Key benar
2. RLS policies sudah enable
3. Bucket `company-assets` sudah dibuat

## 📚 Next Steps

1. **Buat Halaman Admin** untuk manage company profile
2. **Buat Public Page** untuk display company profile
3. **Implement Authentication** dengan Supabase Auth
4. **Add Validation** untuk form input
5. **Add Loading States** untuk UX yang lebih baik

## 📖 References

- **Storage Guide**: [storage-guide.md](./storage-guide.md)
- **Schema SQL**: [schema.sql](./schema.sql)
- **Components**: [StorageComponents.tsx](./StorageComponents.tsx)
- **Helpers JS**: [storage-helpers.js](./storage-helpers.js)
- **Helpers TS**: [storage-helpers.ts](./storage-helpers.ts)

---

**Need Help?** Check troubleshooting section atau lihat example code di `storage-guide.md`
