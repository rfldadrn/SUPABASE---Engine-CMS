// =============================================
// Ready-to-use React Components untuk Storage
// =============================================

'use client'

import { useState, useRef } from 'react'
import {
  uploadCompanyLogo,
  uploadCompanyBanner,
  uploadOfferingImage,
  deleteFile,
  updateCompanyBranding,
  updateOfferingImage,
  validateImageFile,
  formatFileSize,
  getFilePathFromUrl,
  FILE_SIZE_LIMITS,
  ALLOWED_TYPES
} from '@/lib/storage-helpers'

// =============================================
// 1. Logo Uploader Component
// =============================================

interface LogoUploaderProps {
  companyCode: string
  currentLogoUrl?: string
  onUploadSuccess?: (url: string) => void
}

export function LogoUploader({ 
  companyCode, 
  currentLogoUrl,
  onUploadSuccess 
}: LogoUploaderProps) {
  const [uploading, setUploading] = useState(false)
  const [logoUrl, setLogoUrl] = useState(currentLogoUrl || '')
  const [error, setError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploading(true)
      setError('')

      const file = e.target.files?.[0]
      if (!file) return

      // Validasi
      const validation = validateImageFile(file, {
        maxSize: FILE_SIZE_LIMITS.LOGO,
        allowedTypes: ALLOWED_TYPES.LOGO
      })

      if (!validation.valid) {
        setError(validation.error || 'File tidak valid')
        return
      }

      // Delete old logo if exists
      if (logoUrl) {
        const oldPath = getFilePathFromUrl(logoUrl)
        if (oldPath) {
          await deleteFile(oldPath).catch(console.error)
        }
      }

      // Upload
      const newLogoUrl = await uploadCompanyLogo(companyCode, file)
      
      // Update database
      await updateCompanyBranding(companyCode, { logo_url: newLogoUrl })

      setLogoUrl(newLogoUrl)
      onUploadSuccess?.(newLogoUrl)

    } catch (err: any) {
      console.error('Upload error:', err)
      setError(err.message || 'Gagal upload logo')
    } finally {
      setUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-6">
        {/* Logo Preview */}
        <div className="w-32 h-32 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center bg-gray-50">
          {logoUrl ? (
            <img 
              src={logoUrl} 
              alt="Company Logo" 
              className="max-w-full max-h-full object-contain p-2"
            />
          ) : (
            <div className="text-center text-gray-400 p-4">
              <svg className="w-12 h-12 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <p className="text-xs">No logo</p>
            </div>
          )}
        </div>

        {/* Upload Button */}
        <div className="flex-1">
          <label className={`
            inline-flex items-center px-4 py-2 border border-transparent 
            rounded-md shadow-sm text-sm font-medium text-white 
            ${uploading ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 cursor-pointer'}
            focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-blue-500
          `}>
            {uploading ? (
              <>
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Uploading...
              </>
            ) : (
              <>
                <svg className="-ml-1 mr-2 h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
                {logoUrl ? 'Ganti Logo' : 'Upload Logo'}
              </>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/svg+xml"
              onChange={handleUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
          
          <p className="mt-2 text-xs text-gray-500">
            PNG atau SVG. Maksimal {formatFileSize(FILE_SIZE_LIMITS.LOGO)}.
          </p>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="rounded-md bg-red-50 border border-red-200 p-3">
          <div className="flex">
            <svg className="h-5 w-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <p className="ml-3 text-sm text-red-700">{error}</p>
          </div>
        </div>
      )}
    </div>
  )
}

// =============================================
// 2. Banner Uploader Component
// =============================================

interface BannerUploaderProps {
  companyCode: string
  currentBannerUrl?: string
  onUploadSuccess?: (url: string) => void
}

export function BannerUploader({ 
  companyCode, 
  currentBannerUrl,
  onUploadSuccess 
}: BannerUploaderProps) {
  const [uploading, setUploading] = useState(false)
  const [bannerUrl, setBannerUrl] = useState(currentBannerUrl || '')
  const [error, setError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploading(true)
      setError('')

      const file = e.target.files?.[0]
      if (!file) return

      const validation = validateImageFile(file, {
        maxSize: FILE_SIZE_LIMITS.BANNER,
        allowedTypes: ALLOWED_TYPES.BANNER
      })

      if (!validation.valid) {
        setError(validation.error || 'File tidak valid')
        return
      }

      // Delete old banner
      if (bannerUrl) {
        const oldPath = getFilePathFromUrl(bannerUrl)
        if (oldPath) {
          await deleteFile(oldPath).catch(console.error)
        }
      }

      // Upload
      const newBannerUrl = await uploadCompanyBanner(companyCode, file)
      
      // Update database
      await updateCompanyBranding(companyCode, { banner_url: newBannerUrl })

      setBannerUrl(newBannerUrl)
      onUploadSuccess?.(newBannerUrl)

    } catch (err: any) {
      console.error('Upload error:', err)
      setError(err.message || 'Gagal upload banner')
    } finally {
      setUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  return (
    <div className="space-y-4">
      {/* Banner Preview */}
      <div className="relative w-full h-48 border-2 border-dashed border-gray-300 rounded-lg overflow-hidden bg-gray-50">
        {bannerUrl ? (
          <img 
            src={bannerUrl} 
            alt="Company Banner" 
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-gray-400">
            <div className="text-center">
              <svg className="w-16 h-16 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <p className="text-sm">No banner</p>
            </div>
          </div>
        )}
      </div>

      {/* Upload Button */}
      <label className={`
        inline-flex items-center px-4 py-2 border border-transparent 
        rounded-md shadow-sm text-sm font-medium text-white 
        ${uploading ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 cursor-pointer'}
      `}>
        {uploading ? 'Uploading...' : bannerUrl ? 'Ganti Banner' : 'Upload Banner'}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/jpg,image/png,image/webp"
          onChange={handleUpload}
          disabled={uploading}
          className="hidden"
        />
      </label>

      <p className="text-xs text-gray-500">
        JPG, PNG, atau WebP. Rekomendasi: 1920x600px. Maksimal {formatFileSize(FILE_SIZE_LIMITS.BANNER)}.
      </p>

      {error && (
        <div className="rounded-md bg-red-50 border border-red-200 p-3">
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}
    </div>
  )
}

// =============================================
// 3. Product Image Uploader Component
// =============================================

interface ProductImageUploaderProps {
  companyCode: string
  offeringId?: string
  currentImageUrl?: string
  onUploadSuccess?: (url: string) => void
  className?: string
}

export function ProductImageUploader({ 
  companyCode, 
  offeringId,
  currentImageUrl,
  onUploadSuccess,
  className = ''
}: ProductImageUploaderProps) {
  const [uploading, setUploading] = useState(false)
  const [imageUrl, setImageUrl] = useState(currentImageUrl || '')
  const [error, setError] = useState('')
  const [progress, setProgress] = useState(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploading(true)
      setError('')
      setProgress(0)

      const file = e.target.files?.[0]
      if (!file) return

      const validation = validateImageFile(file, {
        maxSize: FILE_SIZE_LIMITS.PRODUCT,
        allowedTypes: ALLOWED_TYPES.PRODUCT
      })

      if (!validation.valid) {
        setError(validation.error || 'File tidak valid')
        return
      }

      // Simulate progress (Supabase doesn't provide upload progress yet)
      const progressInterval = setInterval(() => {
        setProgress(prev => Math.min(prev + 10, 90))
      }, 100)

      // Upload
      const newImageUrl = await uploadOfferingImage(companyCode, file, offeringId)
      
      clearInterval(progressInterval)
      setProgress(100)

      // Update database jika offeringId ada
      if (offeringId) {
        await updateOfferingImage(offeringId, newImageUrl)
      }

      setImageUrl(newImageUrl)
      onUploadSuccess?.(newImageUrl)

    } catch (err: any) {
      console.error('Upload error:', err)
      setError(err.message || 'Gagal upload gambar')
    } finally {
      setUploading(false)
      setProgress(0)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  return (
    <div className={`space-y-3 ${className}`}>
      {/* Image Preview */}
      <div className="relative w-full aspect-square border-2 border-dashed border-gray-300 rounded-lg overflow-hidden bg-gray-50">
        {imageUrl ? (
          <img 
            src={imageUrl} 
            alt="Product" 
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-gray-400">
            <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
        )}
        
        {/* Upload Overlay */}
        {!uploading && (
          <label className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-0 hover:bg-opacity-50 cursor-pointer transition-all group">
            <div className="opacity-0 group-hover:opacity-100 text-white text-center">
              <svg className="w-8 h-8 mx-auto mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              <span className="text-sm font-medium">Upload</span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              onChange={handleUpload}
              className="hidden"
            />
          </label>
        )}
      </div>

      {/* Progress Bar */}
      {uploading && (
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {error && (
        <p className="text-xs text-red-600">{error}</p>
      )}
    </div>
  )
}

// =============================================
// 4. Multiple Images Uploader (Gallery)
// =============================================

interface MultipleImagesUploaderProps {
  companyCode: string
  images: string[]
  onImagesChange: (urls: string[]) => void
  maxImages?: number
}

export function MultipleImagesUploader({
  companyCode,
  images,
  onImagesChange,
  maxImages = 10
}: MultipleImagesUploaderProps) {
  const [uploading, setUploading] = useState(false)

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploading(true)
      const files = Array.from(e.target.files || [])
      
      if (images.length + files.length > maxImages) {
        alert(`Maksimal ${maxImages} gambar`)
        return
      }

      const uploadPromises = files.map(file => 
        uploadOfferingImage(companyCode, file)
      )

      const newUrls = await Promise.all(uploadPromises)
      onImagesChange([...images, ...newUrls])

    } catch (err: any) {
      console.error(err)
      alert(err.message)
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (url: string) => {
    try {
      const path = getFilePathFromUrl(url)
      if (path) {
        await deleteFile(path)
      }
      onImagesChange(images.filter(img => img !== url))
    } catch (err) {
      console.error(err)
    }
  }

  return (
    <div className="space-y-4">
      {/* Images Grid */}
      <div className="grid grid-cols-3 gap-4">
        {images.map((url, index) => (
          <div key={index} className="relative aspect-square">
            <img src={url} alt={`Product ${index + 1}`} className="w-full h-full object-cover rounded-lg" />
            <button
              onClick={() => handleDelete(url)}
              className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        ))}

        {/* Upload Button */}
        {images.length < maxImages && (
          <label className="aspect-square border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center cursor-pointer hover:border-blue-500 hover:bg-blue-50">
            {uploading ? (
              <span className="text-gray-400">Uploading...</span>
            ) : (
              <div className="text-center text-gray-400">
                <svg className="w-8 h-8 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                <span className="text-xs">Add Image</span>
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
        )}
      </div>

      <p className="text-xs text-gray-500">
        {images.length} / {maxImages} gambar
      </p>
    </div>
  )
}
