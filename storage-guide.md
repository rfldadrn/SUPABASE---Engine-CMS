# 📦 Storage Bucket - Panduan Penggunaan

## Struktur Folder

```
company-assets/
├── branding/
│   ├── toko-jahit-abc/
│   │   ├── logo.png
│   │   ├── banner.jpg
│   │   └── favicon.ico
│   └── toko-komputer-xyz/
│       ├── logo.png
│       ├── banner.jpg
│       └── favicon.ico
└── offerings/
    ├── toko-jahit-abc/
    │   ├── produk-1.jpg
    │   ├── produk-2.jpg
    │   └── produk-3.jpg
    └── toko-komputer-xyz/
        ├── laptop-gaming.jpg
        └── service-laptop.jpg
```

## Aturan Keamanan (RLS Policies)

✅ **Public** - Bisa melihat/download semua file  
✅ **Admin** - Bisa upload/edit/delete file di folder **company mereka sendiri**  
❌ **Admin** - Tidak bisa akses folder company lain

## Spesifikasi File

| Jenis File | Dimensi Rekomendasi | Max Size | Format |
|------------|---------------------|----------|---------|
| Logo | 512x512px (square) | 2MB | PNG, SVG |
| Banner | 1920x600px | 3MB | JPG, WebP |
| Favicon | 32x32px atau 64x64px | 100KB | ICO, PNG |
| Product Photo | 800x800px (min) | 5MB | JPG, PNG, WebP |

## Cara Upload dari Frontend

### 1. Upload Logo

```javascript
import { supabase } from '@/lib/supabase'

async function uploadLogo(companyCode, file) {
  // Validasi file
  if (!file.type.match(/image\/(png|svg\+xml)/)) {
    throw new Error('Format file harus PNG atau SVG')
  }
  
  if (file.size > 2 * 1024 * 1024) { // 2MB
    throw new Error('Ukuran file maksimal 2MB')
  }

  // Generate unique filename
  const fileExt = file.name.split('.').pop()
  const fileName = `branding/${companyCode}/logo.${fileExt}`

  // Upload ke Supabase Storage
  const { data, error } = await supabase.storage
    .from('company-assets')
    .upload(fileName, file, {
      cacheControl: '3600',
      upsert: true // Replace jika sudah ada
    })

  if (error) throw error

  // Get public URL
  const { data: { publicUrl } } = supabase.storage
    .from('company-assets')
    .getPublicUrl(fileName)

  // Update database
  await supabase
    .from('company_profiles')
    .update({
      branding: {
        logo_url: publicUrl
      }
    })
    .eq('company_id', (await getCompanyId(companyCode)))

  return publicUrl
}
```

### 2. Upload Product/Offering Image

```javascript
async function uploadOfferingImage(companyCode, file, offeringId) {
  // Validasi
  if (!file.type.match(/image\/(jpeg|jpg|png|webp)/)) {
    throw new Error('Format file harus JPG, PNG, atau WebP')
  }
  
  if (file.size > 5 * 1024 * 1024) { // 5MB
    throw new Error('Ukuran file maksimal 5MB')
  }

  // Generate filename dengan timestamp untuk uniqueness
  const timestamp = Date.now()
  const fileExt = file.name.split('.').pop()
  const fileName = `offerings/${companyCode}/product-${timestamp}.${fileExt}`

  // Upload
  const { data, error } = await supabase.storage
    .from('company-assets')
    .upload(fileName, file, {
      cacheControl: '3600'
    })

  if (error) throw error

  // Get public URL
  const { data: { publicUrl } } = supabase.storage
    .from('company-assets')
    .getPublicUrl(fileName)

  // Update database offerings
  await supabase
    .from('offerings')
    .update({ image_path: publicUrl })
    .eq('id', offeringId)

  return publicUrl
}
```

### 3. Delete File

```javascript
async function deleteImage(filePath) {
  // filePath contoh: "branding/toko-jahit-abc/logo.png"
  
  const { error } = await supabase.storage
    .from('company-assets')
    .remove([filePath])

  if (error) throw error
  
  return true
}
```

### 4. List Files di Folder

```javascript
async function listCompanyFiles(companyCode, type = 'branding') {
  // type: 'branding' atau 'offerings'
  
  const { data, error } = await supabase.storage
    .from('company-assets')
    .list(`${type}/${companyCode}`, {
      limit: 100,
      offset: 0,
      sortBy: { column: 'name', order: 'asc' }
    })

  if (error) throw error

  return data.map(file => ({
    name: file.name,
    url: supabase.storage
      .from('company-assets')
      .getPublicUrl(`${type}/${companyCode}/${file.name}`)
      .data.publicUrl,
    size: file.metadata?.size,
    createdAt: file.created_at
  }))
}
```

## React Component Example

```jsx
'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function LogoUploader({ companyCode }) {
  const [uploading, setUploading] = useState(false)
  const [logoUrl, setLogoUrl] = useState('')

  const handleUpload = async (e) => {
    try {
      setUploading(true)
      
      const file = e.target.files[0]
      if (!file) return

      // Validasi
      if (!file.type.match(/image\/(png|svg\+xml)/)) {
        alert('Format harus PNG atau SVG')
        return
      }

      // Upload
      const fileName = `branding/${companyCode}/logo.${file.name.split('.').pop()}`
      
      const { error: uploadError } = await supabase.storage
        .from('company-assets')
        .upload(fileName, file, { upsert: true })

      if (uploadError) throw uploadError

      // Get URL
      const { data } = supabase.storage
        .from('company-assets')
        .getPublicUrl(fileName)

      setLogoUrl(data.publicUrl)
      
      // Update database
      const { data: company } = await supabase
        .from('companies')
        .select('id')
        .eq('company_code', companyCode)
        .single()

      await supabase
        .from('company_profiles')
        .update({
          branding: { logo_url: data.publicUrl }
        })
        .eq('company_id', company.id)

      alert('Logo berhasil diupload!')
      
    } catch (error) {
      console.error('Error:', error)
      alert(error.message)
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        {logoUrl && (
          <img 
            src={logoUrl} 
            alt="Logo" 
            className="w-24 h-24 object-contain border rounded"
          />
        )}
        
        <label className="cursor-pointer px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
          {uploading ? 'Uploading...' : 'Upload Logo'}
          <input
            type="file"
            accept="image/png,image/svg+xml"
            onChange={handleUpload}
            disabled={uploading}
            className="hidden"
          />
        </label>
      </div>
      
      {logoUrl && (
        <p className="text-sm text-gray-600">
          URL: <code className="bg-gray-100 px-2 py-1 rounded">{logoUrl}</code>
        </p>
      )}
    </div>
  )
}
```

## Next.js Image Optimization

```jsx
import Image from 'next/image'

export default function CompanyLogo({ logoUrl }) {
  return (
    <Image
      src={logoUrl}
      alt="Company Logo"
      width={200}
      height={200}
      className="object-contain"
      priority
    />
  )
}
```

## Optimasi Performa

### 1. Image Transformation (Supabase Transform)

```javascript
// Resize image on-the-fly
const resizedUrl = supabase.storage
  .from('company-assets')
  .getPublicUrl('branding/toko-jahit-abc/logo.png', {
    transform: {
      width: 200,
      height: 200,
      quality: 80
    }
  })
```

### 2. Lazy Loading

```jsx
<img 
  src={imagePath} 
  loading="lazy" 
  alt="Product"
/>
```

### 3. WebP Format

Gunakan WebP untuk file size lebih kecil:

```javascript
// Convert saat upload
const convertToWebP = async (file) => {
  // Menggunakan library seperti 'browser-image-resizer'
  const resizedImage = await readAndCompressImage(file, {
    quality: 0.8,
    maxWidth: 1920,
    maxHeight: 1080,
    mimeType: 'image/webp'
  })
  return resizedImage
}
```

## Testing

### Supabase CLI (untuk testing lokal)

```bash
# List files
supabase storage ls company-assets/branding

# Download file
supabase storage download company-assets branding/toko-jahit-abc/logo.png

# Remove file
supabase storage rm company-assets branding/toko-jahit-abc/logo.png
```

## Troubleshooting

### Error: "new row violates row-level security policy"
- Pastikan user sudah terdaftar di `user_companies`
- Pastikan nama folder sesuai dengan `company_code` yang dimiliki user

### Error: "File size too large"
- Max size default Supabase: 50MB
- Compress image sebelum upload
- Atur max size di Supabase Dashboard Settings

### Error: "Invalid file type"
- Cek `accept` attribute di input file
- Validasi MIME type di client dan server

### Image tidak muncul
- Cek apakah bucket sudah di-set `public: true`
- Cek RLS policy untuk SELECT di storage.objects
- Cek CORS settings di Supabase Dashboard

## Best Practices

✅ Selalu validasi file size dan type di client  
✅ Gunakan `upsert: true` untuk replace file yang sama  
✅ Compress image sebelum upload untuk hemat bandwidth  
✅ Gunakan WebP format untuk performa lebih baik  
✅ Set cache-control untuk CDN optimization  
✅ Gunakan unique filename (timestamp) untuk offerings  
✅ Hapus file lama saat upload baru untuk hemat storage  

❌ Jangan simpan sensitive data di public bucket  
❌ Jangan upload file tanpa validasi  
❌ Jangan hardcode file paths, gunakan variable
