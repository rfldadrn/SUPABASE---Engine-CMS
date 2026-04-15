// =============================================
// Storage Helper Functions
// Utility functions untuk upload dan manage files
// =============================================

import { supabase } from '@/lib/supabase'

/**
 * Upload logo perusahaan
 * @param {string} companyCode - Kode perusahaan (contoh: 'toko-jahit-abc')
 * @param {File} file - File object dari input
 * @returns {Promise<string>} Public URL dari file yang diupload
 */
export async function uploadCompanyLogo(companyCode, file) {
  // Validasi file type
  const allowedTypes = ['image/png', 'image/svg+xml']
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Format file harus PNG atau SVG')
  }

  // Validasi file size (max 2MB)
  const maxSize = 2 * 1024 * 1024
  if (file.size > maxSize) {
    throw new Error('Ukuran file maksimal 2MB')
  }

  // Generate file path
  const fileExt = file.name.split('.').pop()
  const filePath = `branding/${companyCode}/logo.${fileExt}`

  // Upload ke Supabase Storage
  const { error: uploadError } = await supabase.storage
    .from('company-assets')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true // Replace jika sudah ada
    })

  if (uploadError) throw uploadError

  // Get public URL
  const { data } = supabase.storage
    .from('company-assets')
    .getPublicUrl(filePath)

  return data.publicUrl
}

/**
 * Upload banner perusahaan
 * @param {string} companyCode - Kode perusahaan
 * @param {File} file - File object
 * @returns {Promise<string>} Public URL
 */
export async function uploadCompanyBanner(companyCode, file) {
  // Validasi
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Format file harus JPG, PNG, atau WebP')
  }

  const maxSize = 3 * 1024 * 1024 // 3MB
  if (file.size > maxSize) {
    throw new Error('Ukuran file maksimal 3MB')
  }

  const fileExt = file.name.split('.').pop()
  const filePath = `branding/${companyCode}/banner.${fileExt}`

  const { error } = await supabase.storage
    .from('company-assets')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true
    })

  if (error) throw error

  const { data } = supabase.storage
    .from('company-assets')
    .getPublicUrl(filePath)

  return data.publicUrl
}

/**
 * Upload foto produk/offering
 * @param {string} companyCode - Kode perusahaan
 * @param {File} file - File object
 * @param {string} productId - ID produk (optional, untuk nama file unique)
 * @returns {Promise<string>} Public URL
 */
export async function uploadOfferingImage(companyCode, file, productId = null) {
  // Validasi
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Format file harus JPG, PNG, atau WebP')
  }

  const maxSize = 5 * 1024 * 1024 // 5MB
  if (file.size > maxSize) {
    throw new Error('Ukuran file maksimal 5MB')
  }

  // Generate unique filename
  const timestamp = Date.now()
  const fileExt = file.name.split('.').pop()
  const fileName = productId 
    ? `product-${productId}-${timestamp}.${fileExt}`
    : `product-${timestamp}.${fileExt}`
  
  const filePath = `offerings/${companyCode}/${fileName}`

  const { error } = await supabase.storage
    .from('company-assets')
    .upload(filePath, file, {
      cacheControl: '3600'
    })

  if (error) throw error

  const { data } = supabase.storage
    .from('company-assets')
    .getPublicUrl(filePath)

  return data.publicUrl
}

/**
 * Delete file dari storage
 * @param {string} filePath - Path lengkap file (contoh: 'branding/toko-jahit-abc/logo.png')
 * @returns {Promise<boolean>}
 */
export async function deleteFile(filePath) {
  const { error } = await supabase.storage
    .from('company-assets')
    .remove([filePath])

  if (error) throw error
  return true
}

/**
 * Get list semua file di folder perusahaan
 * @param {string} companyCode - Kode perusahaan
 * @param {string} folderType - 'branding' atau 'offerings'
 * @returns {Promise<Array>} Array of file objects
 */
export async function listCompanyFiles(companyCode, folderType = 'branding') {
  const folderPath = `${folderType}/${companyCode}`
  
  const { data, error } = await supabase.storage
    .from('company-assets')
    .list(folderPath, {
      limit: 100,
      sortBy: { column: 'created_at', order: 'desc' }
    })

  if (error) throw error

  return data.map(file => {
    const fullPath = `${folderPath}/${file.name}`
    const { data: urlData } = supabase.storage
      .from('company-assets')
      .getPublicUrl(fullPath)

    return {
      name: file.name,
      path: fullPath,
      url: urlData.publicUrl,
      size: file.metadata?.size,
      createdAt: file.created_at,
      updatedAt: file.updated_at
    }
  })
}

/**
 * Update branding di database setelah upload logo/banner
 * @param {string} companyCode - Kode perusahaan
 * @param {object} branding - Object branding { logo_url?, banner_url?, primary_color? }
 * @returns {Promise<void>}
 */
export async function updateCompanyBranding(companyCode, branding) {
  // Get company_id dari company_code
  const { data: company, error: companyError } = await supabase
    .from('companies')
    .select('id')
    .eq('company_code', companyCode)
    .single()

  if (companyError) throw companyError

  // Get existing branding
  const { data: profile, error: profileError } = await supabase
    .from('company_profiles')
    .select('branding')
    .eq('company_id', company.id)
    .single()

  if (profileError) throw profileError

  // Merge dengan branding yang sudah ada
  const updatedBranding = {
    ...profile.branding,
    ...branding
  }

  // Update database
  const { error: updateError } = await supabase
    .from('company_profiles')
    .update({ branding: updatedBranding })
    .eq('company_id', company.id)

  if (updateError) throw updateError
}

/**
 * Update image_path di offerings setelah upload
 * @param {string} offeringId - UUID offering
 * @param {string} imageUrl - Public URL gambar
 * @returns {Promise<void>}
 */
export async function updateOfferingImage(offeringId, imageUrl) {
  const { error } = await supabase
    .from('offerings')
    .update({ image_path: imageUrl })
    .eq('id', offeringId)

  if (error) throw error
}

/**
 * Helper: Get file extension dari URL atau filename
 * @param {string} filename - Nama file atau URL
 * @returns {string} Extension (contoh: 'png', 'jpg')
 */
export function getFileExtension(filename) {
  return filename.split('.').pop().toLowerCase()
}

/**
 * Helper: Format file size ke human readable
 * @param {number} bytes - Size dalam bytes
 * @returns {string} Formatted size (contoh: '2.5 MB')
 */
export function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes'
  
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
}

/**
 * Helper: Validate image file
 * @param {File} file - File object
 * @param {object} options - { maxSize, allowedTypes }
 * @returns {object} { valid: boolean, error?: string }
 */
export function validateImageFile(file, options = {}) {
  const {
    maxSize = 5 * 1024 * 1024, // 5MB default
    allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  } = options

  // Check if file exists
  if (!file) {
    return { valid: false, error: 'File tidak ditemukan' }
  }

  // Check file type
  if (!allowedTypes.includes(file.type)) {
    const allowed = allowedTypes.map(t => t.split('/')[1].toUpperCase()).join(', ')
    return { valid: false, error: `Format file harus ${allowed}` }
  }

  // Check file size
  if (file.size > maxSize) {
    return { 
      valid: false, 
      error: `Ukuran file maksimal ${formatFileSize(maxSize)}` 
    }
  }

  return { valid: true }
}

/**
 * Compress image before upload (optional)
 * Requires: browser-image-compression library
 * Install: npm install browser-image-compression
 */
export async function compressImage(file, options = {}) {
  const imageCompression = (await import('browser-image-compression')).default
  
  const defaultOptions = {
    maxSizeMB: 1,
    maxWidthOrHeight: 1920,
    useWebWorker: true,
    fileType: 'image/webp' // Convert to WebP for better compression
  }

  const compressedFile = await imageCompression(file, {
    ...defaultOptions,
    ...options
  })

  return compressedFile
}

// =============================================
// Example Usage
// =============================================

/*
// 1. Upload logo dengan validation
const handleLogoUpload = async (e) => {
  const file = e.target.files[0]
  
  // Validate
  const validation = validateImageFile(file, {
    maxSize: 2 * 1024 * 1024,
    allowedTypes: ['image/png', 'image/svg+xml']
  })
  
  if (!validation.valid) {
    alert(validation.error)
    return
  }
  
  try {
    // Upload
    const logoUrl = await uploadCompanyLogo('toko-jahit-abc', file)
    
    // Update database
    await updateCompanyBranding('toko-jahit-abc', { logo_url: logoUrl })
    
    alert('Logo berhasil diupload!')
  } catch (error) {
    console.error(error)
    alert(error.message)
  }
}

// 2. Upload offering image dengan compression
const handleOfferingImageUpload = async (offeringId, file) => {
  try {
    // Compress image first
    const compressedFile = await compressImage(file, {
      maxSizeMB: 1,
      maxWidthOrHeight: 1200
    })
    
    // Upload
    const imageUrl = await uploadOfferingImage('toko-jahit-abc', compressedFile, offeringId)
    
    // Update database
    await updateOfferingImage(offeringId, imageUrl)
    
    return imageUrl
  } catch (error) {
    console.error(error)
    throw error
  }
}

// 3. List all images
const files = await listCompanyFiles('toko-jahit-abc', 'offerings')
console.log(files)
// Output: [{ name: 'product-123.jpg', url: '...', size: 102400, ... }]

// 4. Delete old image
await deleteFile('offerings/toko-jahit-abc/old-product.jpg')
*/
