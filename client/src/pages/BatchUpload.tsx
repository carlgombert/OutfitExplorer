import { useState, useRef, useCallback, useEffect } from 'react'
import Cropper from 'react-easy-crop'
import type { Area } from 'react-easy-crop'
import { createItemsBatch } from '../api/items'
import { loadModel, classifyImage } from '../util/classifier'
import pictureIcon from '../assets/picture.svg'
import cameraIcon from '../assets/camera.svg'

const ITEM_CATEGORIES = ['Tops', 'Bottoms', 'Shoes', 'Accessories']
const BATCH_LIMIT = 20

// utilities
function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function autoCropToSquare(imageSrc: string, size = 512): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image()
    image.src = imageSrc
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')!
      const srcAspect = image.width / image.height
      let sx = 0, sy = 0, sw = image.width, sh = image.height
      if (srcAspect > 1) { sw = image.height; sx = (image.width - sw) / 2 }
      else if (srcAspect < 1) { sh = image.width; sy = (image.height - sh) / 2 }
      ctx.drawImage(image, sx, sy, sw, sh, 0, 0, size, size)
      resolve(canvas.toDataURL('image/jpeg', 0.88))
    }
  })
}

function createThumbnail(imageSrc: string, size = 256): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image()
    image.src = imageSrc
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')!
      const srcAspect = image.width / image.height
      let sx = 0, sy = 0, sw = image.width, sh = image.height
      if (srcAspect > 1) { sw = image.height; sx = (image.width - sw) / 2 }
      else if (srcAspect < 1) { sh = image.width; sy = (image.height - sh) / 2 }
      ctx.drawImage(image, sx, sy, sw, sh, 0, 0, size, size)
      resolve(canvas.toDataURL('image/jpeg', 0.72))
    }
  })
}

function getCroppedImg(imageSrc: string, crop: Area): Promise<string> {
  return new Promise((resolve) => {
    const image = new Image()
    image.src = imageSrc
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = crop.width
      canvas.height = crop.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height)
      resolve(canvas.toDataURL('image/jpeg', 0.88))
    }
  })
}

// types

interface PendingItem {
  id: string
  rawSrc: string
  imageSrc: string
  name: string
  category: string
  classifying: boolean
}

// edit modal

interface EditModalProps {
  item: PendingItem
  onSave: (updated: Pick<PendingItem, 'name' | 'category' | 'imageSrc'>) => void
  onClose: () => void
}

function EditModal({ item, onSave, onClose }: EditModalProps) {
  const [name, setName] = useState(item.name)
  const [category, setCategory] = useState(item.category)
  const [imageSrc, setImageSrc] = useState(item.imageSrc)

  const [cropMode, setCropMode] = useState(false)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedArea, setCroppedArea] = useState<Area | null>(null)

  const onCropComplete = useCallback((_: Area, pixels: Area) => {
    setCroppedArea(pixels)
  }, [])

  async function applyCrop() {
    if (!croppedArea) return
    const result = await getCroppedImg(item.rawSrc, croppedArea)
    setImageSrc(result)
    setCropMode(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="xp-window w-[90vw] max-w-md flex flex-col">
        <div className="xp-titlebar">
          <img src={pictureIcon} alt="" className="w-4 h-4 brightness-0 invert" />
          <span>Edit Item</span>
        </div>

        <div className="xp-body flex flex-col gap-3">
          {/* Image / crop */}
          {cropMode ? (
            <>
              <div className="relative w-full" style={{ height: 300 }}>
                <Cropper
                  image={item.rawSrc}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={onCropComplete}
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold shrink-0">Zoom</label>
                <input
                  type="range" min={1} max={3} step={0.05} value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="flex-1"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button className="btn-xp" onClick={() => setCropMode(false)}>Cancel</button>
                <button className="btn-xp-green" onClick={applyCrop}>Save Crop</button>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col items-center gap-2">
                <img
                  src={imageSrc}
                  alt="Preview"
                  className="w-40 h-40 rounded border-2 border-[#aca899] object-cover"
                />
                <button
                  className="btn-xp text-xs"
                  onClick={() => { setCrop({ x: 0, y: 0 }); setZoom(1); setCropMode(true) }}
                >
                  Re-crop
                </button>
              </div>

              {/* Name */}
              <div className="xp-card p-3 flex flex-col gap-2">
                <label className="text-xs font-bold">Item Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded border border-[#7f9db9] bg-white px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-xp-blue"
                />
              </div>

              {/* Category */}
              <div className="xp-card p-3 flex flex-col gap-2">
                <label className="text-xs font-bold">Category</label>
                <div className="flex gap-1.5 flex-wrap">
                  {ITEM_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setCategory(cat)}
                      className={category === cat ? 'xp-tab xp-tab-active' : 'xp-tab'}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 justify-end">
                <button className="btn-xp" onClick={onClose}>Cancel</button>
                <button
                  className="btn-xp-green"
                  onClick={() => onSave({ name: name.trim() || item.name, category, imageSrc })}
                >
                  Save
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// component

interface Props {
  onDone: () => void
  existingCount: number
}

export default function BatchUpload({ onDone, existingCount }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [items, setItems] = useState<PendingItem[]>([])
  const [processingFiles, setProcessingFiles] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadTotal, setUploadTotal] = useState(0)
  const [uploadErrors, setUploadErrors] = useState<string[]>([])
  const [uploadDone, setUploadDone] = useState(false)
  const [globalError, setGlobalError] = useState('')

  useEffect(() => { loadModel() }, [])

  async function processFiles(files: File[]) {
    const remaining = BATCH_LIMIT - items.length
    const toProcess = files.slice(0, remaining)
    if (!toProcess.length) return
    setProcessingFiles(true)

    for (const file of toProcess) {
      const rawSrc = await readFileAsDataUrl(file)
      const imageSrc = await autoCropToSquare(rawSrc)
      const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '')

      const pending: PendingItem = {
        id: crypto.randomUUID(),
        rawSrc,
        imageSrc,
        name: nameWithoutExt,
        category: ITEM_CATEGORIES[0],
        classifying: true,
      }

      setItems((prev) => [...prev, pending])

      // Classify images
      ;(async () => {
        try {
          const suggested = await classifyImage(imageSrc)
          setItems((prev) =>
            prev.map((it: PendingItem) =>
              it.id === pending.id
                ? { ...it, category: suggested && ITEM_CATEGORIES.includes(suggested) ? suggested : it.category, classifying: false }
                : it
            )
          )
        } catch {
          setItems((prev) =>
            prev.map((it: PendingItem) => (it.id === pending.id ? { ...it, classifying: false } : it))
          )
        }
      })()
    }

    setProcessingFiles(false)
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || [])
    if (files.length) processFiles(files)
    e.target.value = ''
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((it: PendingItem) => it.id !== id))
  }

  function handleEditSave(id: string, updated: Pick<PendingItem, 'name' | 'category' | 'imageSrc'>) {
    setItems((prev) => prev.map((it: PendingItem) => (it.id === id ? { ...it, ...updated } : it)))
    setEditingId(null)
  }

  async function handleUploadAll() {
    if (!items.length) return
    setUploading(true)
    setUploadTotal(items.length)
    setUploadProgress(0)
    setGlobalError('')

    // Prepare all payloads in parallel to avoid sequential canvas processing overhead
    const payloadPromises = items.map(async (item, index) => {
      // Create thumbnail for speed only (the heavy lifting is on the server now)
      const thumbnail = await createThumbnail(item.imageSrc)
      
      const p = {
        name: item.name.trim() || `Item ${existingCount + index + 1}`,
        category: item.category,
        image: item.imageSrc,
        thumbnail,
        // Send null/placeholder color; the server-side processItemColorInBackground 
        // will calculate the real color shortly after upload.
        color: { h: 0, s: 0, l: 0, hex: "#000000" } 
      }
      setUploadProgress((prev) => prev + 1)
      return p
    })

    const payload = await Promise.all(payloadPromises)

    try {
      const result = await createItemsBatch(payload)
      setUploadErrors(result.errors)
      setUploadDone(true)
    } catch (err: any) {
      setGlobalError(err.message || 'Upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  const editingItem = editingId ? items.find((it) => it.id === editingId) ?? null : null
  const stillClassifying = items.some((it) => it.classifying)

  // done
  if (uploadDone) {
    const successCount = items.length - uploadErrors.length
    return (
      <div className="space-y-4 max-w-md mx-auto">
        <h1 className="text-lg font-bold">Batch Upload</h1>
        <div className="xp-card p-4 flex flex-col gap-3">
          <p className="text-sm font-bold">
            {successCount} item{successCount !== 1 ? 's' : ''} added to your closet.
          </p>
          {uploadErrors.length > 0 && (
            <div className="flex flex-col gap-1">
              <p className="text-xs font-bold text-red-600">Some items failed:</p>
              {uploadErrors.map((e: string, i: number) => (
                <p key={i} className="text-xs text-red-600">— {e}</p>
              ))}
            </div>
          )}
          <div>
            <button className="btn-xp-green" onClick={onDone}>
              Back to Closet
            </button>
          </div>
        </div>
      </div>
    )
  }

  //upload progress
  if (uploading) {
    const pct = uploadTotal > 0 ? Math.round((uploadProgress / uploadTotal) * 100) : 0
    return (
      <div className="space-y-4 max-w-md mx-auto">
        <h1 className="text-lg font-bold">Batch Upload</h1>
        <div className="xp-card p-4 flex flex-col gap-3">
          <p className="text-xs font-semibold">
            Preparing and uploading… {uploadProgress} / {uploadTotal}
          </p>
          <div className="w-full h-5 rounded border border-[#7f9db9] dark:border-[#3a3a5c] bg-white dark:bg-[#1a1a2e] overflow-hidden relative">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${pct}%`,
                background: 'linear-gradient(180deg, #3a8ef7 0%, #0054e3 50%, #003cc5 100%)',
              }}
            />
            <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-white mix-blend-difference select-none">
              {pct}%
            </span>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-lg font-bold">Batch Upload</h1>
        <button className="btn-xp text-xs" onClick={onDone}>
          Cancel
        </button>
      </div>

      {/* Empty state / file picker */}
      {items.length === 0 && !processingFiles && (
        <div className="xp-card p-4 flex flex-col items-center gap-3">
          <div className="w-20 h-20 rounded border-2 border-dashed border-[#aca899] bg-xp-silver flex items-center justify-center">
            <img src={cameraIcon} alt="" className="w-8 h-8 opacity-40" />
          </div>
          <p className="text-xs text-xp-muted text-center">
            Select multiple images to add to your closet at once.
          </p>
          <button className="btn-xp-green" onClick={() => fileRef.current?.click()}>
            Choose Images
          </button>
          <p className="text-[11px] text-xp-muted">Up to {BATCH_LIMIT} images</p>
        </div>
      )}

      {/* Processing notice */}
      {processingFiles && (
        <p className="text-xs text-xp-blue font-bold animate-pulse">Processing images…</p>
      )}

      {/* Review grid */}
      {items.length > 0 && (
        <>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-xs text-xp-muted font-semibold">
              {items.length} item{items.length !== 1 ? 's' : ''} ready
              {items.length >= BATCH_LIMIT && ' (limit reached)'}
            </p>
            <p className="text-[11px] text-xp-muted">Click a card to edit</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {items.map((item: PendingItem) => (
              <div
                key={item.id}
                className="xp-card p-3 flex flex-col items-center gap-1.5 relative group cursor-pointer hover:bg-[#ece9d8]/50 dark:hover:bg-[#3a3a5c]/50 transition-colors"
                onClick={() => setEditingId(item.id)}
              >
                {/* Remove */}
                <button
                  onClick={(e) => { e.stopPropagation(); removeItem(item.id) }}
                  className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-red-500 text-white text-[10px] leading-none flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 z-10"
                  title="Remove"
                >
                  ✕
                </button>

                {/* Edit hint */}
                <div className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-xp-blue text-white text-[10px] leading-none flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10" title="Edit">
                  ✎
                </div>

                {/* Image */}
                <div className="w-full aspect-square rounded bg-xp-silver border border-[#aca899] overflow-hidden">
                  <img src={item.imageSrc} alt={item.name} className="w-full h-full object-cover" />
                </div>

                {/* Name */}
                <span className="font-semibold text-xs text-center w-full truncate">
                  {item.name}
                </span>

                {/* Category */}
                {item.classifying ? (
                  <span className="text-[10px] text-xp-blue font-bold animate-pulse">ML suggesting…</span>
                ) : (
                  <span className="text-[11px] text-xp-muted">{item.category}</span>
                )}
              </div>
            ))}
          </div>

          {/* Actions */}
          {globalError && (
            <p className="text-xs text-red-600 font-semibold">{globalError}</p>
          )}
          <div className="flex gap-2 flex-wrap">
            <button
              className="btn-xp-green disabled:opacity-50"
              onClick={handleUploadAll}
              disabled={stillClassifying}
            >
              {stillClassifying ? 'Classifying…' : `Upload All (${items.length})`}
            </button>
            {items.length < BATCH_LIMIT && (
              <button
                className="btn-xp text-xs"
                onClick={() => fileRef.current?.click()}
                disabled={processingFiles}
              >
                + Add More
              </button>
            )}
            <button className="btn-xp text-xs" onClick={onDone}>
              Cancel
            </button>
          </div>
        </>
      )}

      {/* Hidden file input */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Per-item Edit Modal */}
      {editingItem && (
        <EditModal
          item={editingItem}
          onSave={(updated) => handleEditSave(editingItem.id, updated)}
          onClose={() => setEditingId(null)}
        />
      )}
    </div>
  )
}
