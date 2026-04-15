# 📦 Supabase Storage Configuration

Konfigurasi lengkap untuk Storage Bucket multi-tenant CMS Engine.

## 📁 File Structure

```
c:\My\Project\Internal\Engine\
├── schema.sql                 # Database schema + Storage setup
├── storage-guide.md          # Panduan lengkap Storage
├── storage-helpers.js        # Helper functions (JavaScript)
├── storage-helpers.ts        # Helper functions (TypeScript)
├── StorageComponents.tsx     # Ready-to-use React Components
└── README-STORAGE.md         # File ini
```

## 🚀 Quick Start

### 1. Setup Database & Storage

1. Buka **Supabase Dashboard** → **SQL Editor**
2. Copy paste isi file `schema.sql`
3. Run query
4. Storage bucket `company-assets` akan otomatis dibuat dengan RLS policies

### 2. Install Dependencies (Frontend)

```bash
npm install @supabase/supabase-js
# Optional: untuk image compression
npm install browser-image-compression
```

### 3. Setup Supabase Client

```typescript
// lib/supabase.ts
import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)
```

### 4. Usage di Frontend

```tsx
import { LogoUploader, BannerUploader, ProductImageUploader } from '@/components/StorageComponents'

function CompanyProfileEditor({ companyCode }: { companyCode: string }) {
  return (
    <div className="space-y-8">
      <div>
        <h3>Logo Perusahaan</h3>
        <LogoUploader 
          companyCode={companyCode}
          onUploadSuccess={(url) => console.log('Logo uploaded:', url)}
        />
      </div>

      <div>
        <h3>Banner Header</h3>
        <BannerUploader 
          companyCode={companyCode}
          onUploadSuccess={(url) => console.log('Banner uploaded:', url)}
        />
      </div>
    </div>
  )
}
```

## 📂 Folder Structure di Storage

```
company-assets/
├── branding/
│   ├── toko-jahit-abc/
│   │   ├── logo.png          (2MB max)
│   │   ├── banner.jpg        (3MB max)
│   │   └── favicon.ico       (100KB max)
│   │
│   └── toko-komputer-xyz/
│       ├── logo.png
│       └── banner.jpg
│
└── offerings/
    ├── toko-jahit-abc/
    │   ├── product-1.jpg     (5MB max)
    │   ├── product-2.jpg
    │   └── ...
    │
    └── toko-komputer-xyz/
        ├── laptop-gaming.jpg
        └── service-laptop.jpg
```

## 🔒 Security (RLS Policies)

### Public Access
✅ **Semua orang** bisa **READ** (download/view) file di bucket `company-assets`

### Admin Access
✅ **Admin yang terdaftar** di `user_companies` bisa:
- Upload file ke folder **perusahaan mereka sendiri**
- Update file di folder mereka
- Delete file di folder mereka

❌ **Admin** tidak bisa:
- Upload/edit/delete file di folder perusahaan lain
- Akses folder di luar branding/ dan offerings/

## 📋 File Specifications

| Asset | Dimensi Rekomendasi | Max Size | Format |
|-------|---------------------|----------|--------|
| **Logo** | 512x512px (square) | 2MB | PNG, SVG |
| **Banner** | 1920x600px | 3MB | JPG, PNG, WebP |
| **Favicon** | 32x32px atau 64x64px | 100KB | ICO, PNG |
| **Product** | 800x800px (min) | 5MB | JPG, PNG, WebP |

## 🛠️ Available Helper Functions

### Upload Functions
```typescript
uploadCompanyLogo(companyCode, file)      // Upload logo
uploadCompanyBanner(companyCode, file)    // Upload banner
uploadCompanyFavicon(companyCode, file)   // Upload favicon
uploadOfferingImage(companyCode, file)    // Upload product image
```

### Database Functions
```typescript
updateCompanyBranding(companyCode, brandingData)  // Update branding JSONB
updateOfferingImage(offeringId, imageUrl)         // Update offering image_path
```

### Utility Functions
```typescript
deleteFile(filePath)                      // Delete file
listCompanyFiles(companyCode, 'branding') // List all files
validateImageFile(file, options)          // Validate file
formatFileSize(bytes)                     // Format size (1024 → "1 KB")
compressImage(file, options)              // Compress sebelum upload
```

## 📱 React Components

### 1. LogoUploader
```tsx
<LogoUploader 
  companyCode="toko-jahit-abc"
  currentLogoUrl="https://..."
  onUploadSuccess={(url) => console.log(url)}
/>
```

### 2. BannerUploader
```tsx
<BannerUploader 
  companyCode="toko-jahit-abc"
  currentBannerUrl="https://..."
  onUploadSuccess={(url) => console.log(url)}
/>
```

### 3. ProductImageUploader
```tsx
<ProductImageUploader 
  companyCode="toko-jahit-abc"
  offeringId="uuid-here"
  currentImageUrl="https://..."
  onUploadSuccess={(url) => console.log(url)}
/>
```

### 4. MultipleImagesUploader
```tsx
<MultipleImagesUploader 
  companyCode="toko-jahit-abc"
  images={imageUrls}
  onImagesChange={setImageUrls}
  maxImages={10}
/>
```

## 🎨 Styling

Components menggunakan **Tailwind CSS**. Jika tidak pakai Tailwind, sesuaikan className dengan CSS framework Anda.

## 🧪 Testing

### Test Upload via Browser Console
```javascript
const file = document.querySelector('input[type="file"]').files[0]
const { uploadCompanyLogo } = await import('./lib/storage-helpers')

try {
  const url = await uploadCompanyLogo('toko-jahit-abc', file)
  console.log('Uploaded:', url)
} catch (error) {
  console.error('Error:', error)
}
```

### Test via Supabase CLI
```bash
# List files
supabase storage ls company-assets/branding/toko-jahit-abc

# Download file
supabase storage download company-assets branding/toko-jahit-abc/logo.png

# Remove file
supabase storage rm company-assets branding/toko-jahit-abc/logo.png
```

## 📊 Database Integration

Setelah upload, URL file akan tersimpan di database:

```sql
-- Logo URL tersimpan di company_profiles.branding
{
  "logo_url": "https://xxx.supabase.co/storage/v1/object/public/company-assets/branding/toko-jahit-abc/logo.png",
  "banner_url": "...",
  "primary_color": "#4F46E5"
}

-- Product image URL tersimpan di offerings.image_path
"https://xxx.supabase.co/storage/v1/object/public/company-assets/offerings/toko-jahit-abc/product-123.jpg"
```

## 🔧 Troubleshooting

### "new row violates row-level security policy"
- Pastikan user sudah login (`auth.uid()` tidak null)
- Pastikan user terdaftar di tabel `user_companies` untuk company tersebut
- Pastikan path file sesuai format: `branding/{company_code}/...`

### "File size too large"
- Default max: 50MB di Supabase
- Sesuaikan di: Dashboard → Storage → Settings
- Atau compress file sebelum upload dengan `compressImage()`

### Image tidak muncul
- Cek bucket sudah di-set `public: true`
- Cek RLS policy SELECT di `storage.objects`
- Cek CORS di Supabase Dashboard → API Settings

### Performance lambat
- Enable CDN di Supabase Dashboard
- Gunakan image transform untuk resize on-the-fly
- Convert ke WebP format untuk file size lebih kecil

## ⚡ Performance Tips

### 1. Image Transformation
```typescript
// Resize on-the-fly
const { data } = supabase.storage
  .from('company-assets')
  .getPublicUrl('branding/toko/logo.png', {
    transform: {
      width: 200,
      height: 200,
      quality: 80
    }
  })
```

### 2. Lazy Loading
```tsx
<img 
  src={imageUrl} 
  loading="lazy" 
  alt="Product"
/>
```

### 3. Next.js Image Component
```tsx
import Image from 'next/image'

<Image
  src={logoUrl}
  alt="Logo"
  width={200}
  height={200}
  className="object-contain"
  priority
/>
```

## 📝 Best Practices

✅ **DO:**
- Selalu validasi file size & type di client
- Compress image sebelum upload
- Gunakan unique filename (timestamp) untuk produk
- Set `cache-control` header untuk CDN
- Gunakan WebP format untuk performa
- Delete file lama saat upload baru

❌ **DON'T:**
- Upload tanpa validasi
- Simpan sensitive data di public bucket
- Hardcode file paths
- Upload file > 5MB tanpa compression

## 🔗 Related Files

- **Database Schema**: [schema.sql](./schema.sql)
- **Detailed Guide**: [storage-guide.md](./storage-guide.md)
- **JS Helpers**: [storage-helpers.js](./storage-helpers.js)
- **TS Helpers**: [storage-helpers.ts](./storage-helpers.ts)
- **React Components**: [StorageComponents.tsx](./StorageComponents.tsx)

## 📚 Documentation

- [Supabase Storage Docs](https://supabase.com/docs/guides/storage)
- [RLS Policies](https://supabase.com/docs/guides/auth/row-level-security)
- [Image Transform](https://supabase.com/docs/guides/storage/image-transformations)

---

**Dibuat oleh**: CMS Engine Team  
**Tanggal**: April 15, 2026  
**Versi**: 1.0.0
