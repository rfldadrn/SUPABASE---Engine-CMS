// =============================================
// Storage Helper Functions - TypeScript Version
// =============================================

import { supabase } from '@/lib/supabase'

// Types
export interface UploadResult {
  url: string
  path: string
}

export interface FileInfo {
  name: string
  path: string
  url: string
  size?: number
  createdAt: string
  updatedAt: string
}

export interface ValidationResult {
  valid: boolean
  error?: string
}

export interface BrandingData {
  logo_url?: string
  banner_url?: string
  primary_color?: string
  favicon_url?: string
}

// Constants
export const FILE_SIZE_LIMITS = {
  LOGO: 2 * 1024 * 1024, // 2MB
  BANNER: 3 * 1024 * 1024, // 3MB
  FAVICON: 100 * 1024, // 100KB
  PRODUCT: 5 * 1024 * 1024 // 5MB
} as const

export const ALLOWED_TYPES = {
  LOGO: ['image/png', 'image/svg+xml'],
  BANNER: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  FAVICON: ['image/x-icon', 'image/png'],
  PRODUCT: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
} as const

/**
 * Upload logo perusahaan
 */
export async function uploadCompanyLogo(
  companyCode: string,
  file: File
): Promise<string> {
  const validation = validateImageFile(file, {
    maxSize: FILE_SIZE_LIMITS.LOGO,
    allowedTypes: ALLOWED_TYPES.LOGO
  })

  if (!validation.valid) {
    throw new Error(validation.error)
  }

  const fileExt = getFileExtension(file.name)
  const filePath = `branding/${companyCode}/logo.${fileExt}`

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
 * Upload banner perusahaan
 */
export async function uploadCompanyBanner(
  companyCode: string,
  file: File
): Promise<string> {
  const validation = validateImageFile(file, {
    maxSize: FILE_SIZE_LIMITS.BANNER,
    allowedTypes: ALLOWED_TYPES.BANNER
  })

  if (!validation.valid) {
    throw new Error(validation.error)
  }

  const fileExt = getFileExtension(file.name)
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
 * Upload favicon
 */
export async function uploadCompanyFavicon(
  companyCode: string,
  file: File
): Promise<string> {
  const validation = validateImageFile(file, {
    maxSize: FILE_SIZE_LIMITS.FAVICON,
    allowedTypes: ALLOWED_TYPES.FAVICON
  })

  if (!validation.valid) {
    throw new Error(validation.error)
  }

  const fileExt = getFileExtension(file.name)
  const filePath = `branding/${companyCode}/favicon.${fileExt}`

  const { error } = await supabase.storage
    .from('company-assets')
    .upload(filePath, file, {
      cacheControl: '86400', // Cache 24 hours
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
 */
export async function uploadOfferingImage(
  companyCode: string,
  file: File,
  productId?: string
): Promise<string> {
  const validation = validateImageFile(file, {
    maxSize: FILE_SIZE_LIMITS.PRODUCT,
    allowedTypes: ALLOWED_TYPES.PRODUCT
  })

  if (!validation.valid) {
    throw new Error(validation.error)
  }

  const timestamp = Date.now()
  const fileExt = getFileExtension(file.name)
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
 */
export async function deleteFile(filePath: string): Promise<boolean> {
  const { error } = await supabase.storage
    .from('company-assets')
    .remove([filePath])

  if (error) throw error
  return true
}

/**
 * List semua file di folder perusahaan
 */
export async function listCompanyFiles(
  companyCode: string,
  folderType: 'branding' | 'offerings' = 'branding'
): Promise<FileInfo[]> {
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
 * Update branding di database
 */
export async function updateCompanyBranding(
  companyCode: string,
  branding: BrandingData
): Promise<void> {
  // Get company_id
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

  // Merge branding
  const updatedBranding = {
    ...(profile.branding as BrandingData),
    ...branding
  }

  // Update
  const { error: updateError } = await supabase
    .from('company_profiles')
    .update({ branding: updatedBranding })
    .eq('company_id', company.id)

  if (updateError) throw updateError
}

/**
 * Update image_path di offerings
 */
export async function updateOfferingImage(
  offeringId: string,
  imageUrl: string
): Promise<void> {
  const { error } = await supabase
    .from('offerings')
    .update({ image_path: imageUrl })
    .eq('id', offeringId)

  if (error) throw error
}

/**
 * Get file path dari URL
 */
export function getFilePathFromUrl(url: string): string {
  // Extract path from Supabase storage URL
  // Example: https://xxx.supabase.co/storage/v1/object/public/company-assets/branding/toko/logo.png
  // Returns: branding/toko/logo.png
  const match = url.match(/\/company-assets\/(.+)$/)
  return match ? match[1] : ''
}

/**
 * Get file extension
 */
export function getFileExtension(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() || ''
}

/**
 * Format file size
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes'

  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))

  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i]
}

/**
 * Validate image file
 */
export function validateImageFile(
  file: File,
  options: {
    maxSize?: number
    allowedTypes?: string[]
  } = {}
): ValidationResult {
  const {
    maxSize = FILE_SIZE_LIMITS.PRODUCT,
    allowedTypes = ALLOWED_TYPES.PRODUCT
  } = options

  if (!file) {
    return { valid: false, error: 'File tidak ditemukan' }
  }

  if (!allowedTypes.includes(file.type)) {
    const allowed = allowedTypes
      .map(t => t.split('/')[1].toUpperCase())
      .join(', ')
    return { valid: false, error: `Format file harus ${allowed}` }
  }

  if (file.size > maxSize) {
    return {
      valid: false,
      error: `Ukuran file maksimal ${formatFileSize(maxSize)}`
    }
  }

  return { valid: true }
}

/**
 * Compress image (requires browser-image-compression)
 */
export async function compressImage(
  file: File,
  options: {
    maxSizeMB?: number
    maxWidthOrHeight?: number
    useWebWorker?: boolean
    fileType?: string
  } = {}
): Promise<File> {
  const imageCompression = (await import('browser-image-compression')).default

  const defaultOptions = {
    maxSizeMB: 1,
    maxWidthOrHeight: 1920,
    useWebWorker: true,
    fileType: 'image/webp'
  }

  const compressedFile = await imageCompression(file, {
    ...defaultOptions,
    ...options
  })

  return compressedFile
}

/**
 * Get image dimensions
 */
export function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve({
        width: img.width,
        height: img.height
      })
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Failed to load image'))
    }

    img.src = url
  })
}

/**
 * Validate image dimensions
 */
export async function validateImageDimensions(
  file: File,
  options: {
    minWidth?: number
    minHeight?: number
    maxWidth?: number
    maxHeight?: number
    aspectRatio?: number // width/height (e.g., 16/9 = 1.78)
  } = {}
): Promise<ValidationResult> {
  try {
    const { width, height } = await getImageDimensions(file)

    if (options.minWidth && width < options.minWidth) {
      return { valid: false, error: `Lebar minimal ${options.minWidth}px` }
    }

    if (options.minHeight && height < options.minHeight) {
      return { valid: false, error: `Tinggi minimal ${options.minHeight}px` }
    }

    if (options.maxWidth && width > options.maxWidth) {
      return { valid: false, error: `Lebar maksimal ${options.maxWidth}px` }
    }

    if (options.maxHeight && height > options.maxHeight) {
      return { valid: false, error: `Tinggi maksimal ${options.maxHeight}px` }
    }

    if (options.aspectRatio) {
      const fileRatio = width / height
      const tolerance = 0.1
      if (Math.abs(fileRatio - options.aspectRatio) > tolerance) {
        return {
          valid: false,
          error: `Rasio aspek harus ${options.aspectRatio.toFixed(2)} (${width}x${height} tidak sesuai)`
        }
      }
    }

    return { valid: true }
  } catch (error) {
    return { valid: false, error: 'Gagal membaca dimensi gambar' }
  }
}
