import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { ImagePlus, LoaderCircle, Music2, Upload, X } from 'lucide-react'
import { getAssetUrl, uploadProfileImage } from '../lib/api'

const maxImageSizeBytes = 5 * 1024 * 1024
const supportedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])

type Props = {
  imageUrl: string | null
  name: string
  onUploaded?: (imageUrl: string) => void
  deferUpload?: boolean
  disabled?: boolean
  onFileSelected?: (file: File | null) => void
}

export default function ProfileImageUpload({
  imageUrl,
  name,
  onUploaded,
  deferUpload = false,
  disabled = false,
  onFileSelected,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const currentImageUrl = getAssetUrl(imageUrl)
  const displayedImageUrl = previewUrl ?? currentImageUrl

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    setError('')
    setSuccess('')
    if (!file) return

    if (!supportedMimeTypes.has(file.type)) {
      setSelectedFile(null)
      setPreviewUrl(null)
      onFileSelected?.(null)
      setError('Choose a JPG, PNG, or WebP image.')
      return
    }
    if (file.size > maxImageSizeBytes) {
      setSelectedFile(null)
      setPreviewUrl(null)
      onFileSelected?.(null)
      setError('The image must be 5 MB or smaller.')
      return
    }

    setSelectedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    onFileSelected?.(file)
  }

  async function uploadSelectedFile() {
    if (!selectedFile) return
    setError('')
    setSuccess('')
    setUploading(true)
    try {
      const result = await uploadProfileImage(selectedFile)
      onUploaded?.(result.profileImageUrl)
      onFileSelected?.(null)
      setSelectedFile(null)
      setPreviewUrl(null)
      setSuccess('Your profile picture has been updated.')
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Could not upload your image.')
    } finally {
      setUploading(false)
    }
  }

  function cancelSelection() {
    setSelectedFile(null)
    setPreviewUrl(null)
    onFileSelected?.(null)
    setError('')
    setSuccess('')
  }

  return (
    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled || uploading}
        aria-label="Choose a profile picture"
        className="group relative grid h-28 w-28 shrink-0 place-items-center overflow-hidden rounded-full border border-[#303642] bg-[#111827] text-blue-300 transition hover:border-blue-400 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {displayedImageUrl
          ? <img src={displayedImageUrl} alt={`${name}'s profile`} className="h-full w-full object-cover" />
          : <Music2 size={36} className="text-blue-400/70" />}
        <span className="absolute inset-0 grid place-items-center bg-black/55 text-white opacity-0 transition group-hover:opacity-100">
          <ImagePlus size={23} />
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        onChange={chooseFile}
        disabled={disabled || uploading}
        className="sr-only"
        aria-label="Select profile picture file"
      />
      <div>
        <p className="text-sm font-semibold text-slate-200">Profile picture</p>
        <p className="mt-1 text-xs text-slate-400">JPG, PNG, or WebP. Maximum file size: 5 MB.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={disabled || uploading}
            className="rounded-lg border border-[#303642] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-blue-400 hover:text-blue-200 disabled:opacity-60"
          >
            Change picture
          </button>
          {selectedFile && (
            <>
              {deferUpload
                ? <p className="self-center text-xs text-blue-200">This picture will upload when you save your profile.</p>
                : <button
                    type="button"
                    onClick={() => void uploadSelectedFile()}
                    disabled={disabled || uploading}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-blue-500 disabled:cursor-wait disabled:opacity-60"
                  >
                    {uploading ? <LoaderCircle size={14} className="animate-spin" /> : <Upload size={14} />}
                    {uploading ? 'Uploading…' : 'Upload picture'}
                  </button>}
              <button
                type="button"
                onClick={cancelSelection}
                disabled={disabled || uploading}
                aria-label="Cancel selected image"
                className="grid h-8 w-8 place-items-center rounded-lg border border-[#303642] text-slate-300 transition hover:bg-white/5 disabled:opacity-60"
              >
                <X size={14} />
              </button>
            </>
          )}
        </div>
        {selectedFile && <p className="mt-2 max-w-xs truncate text-xs text-slate-400">{selectedFile.name}</p>}
        {error && <p role="alert" className="mt-2 text-xs text-rose-300">{error}</p>}
        {success && <p role="status" className="mt-2 text-xs text-emerald-300">{success}</p>}
      </div>
    </div>
  )
}
