"use client"

import { useState, useRef, ChangeEvent } from "react"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { UploadCloud, Image as ImageIcon, X, CheckCircle2, Sparkles, RefreshCw } from "lucide-react"

interface RoomPhotoInputProps {
  initialPhoto?: string | null
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B"
  const k = 1024
  const sizes = ["B", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i]
}

/**
 * Kompresi gambar di sisi klien menggunakan HTML5 Canvas.
 * Mengurangi ukuran foto kamera HP (misal 5-12MB) menjadi ~200-400KB tanpa penurunan visual berarti.
 */
async function compressImage(file: File, maxDimension = 1600, quality = 0.8): Promise<File> {
  // Hanya kompres jika tipe file adalah image
  if (!file.type.startsWith("image/")) return file

  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.readAsDataURL(file)
    reader.onload = (event) => {
      const img = new Image()
      img.src = event.target?.result as string
      img.onload = () => {
        let width = img.width
        let height = img.height

        // Hitung rasio aspek jika gambar lebih besar dari maxDimension
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width)
            width = maxDimension
          } else {
            width = Math.round((width * maxDimension) / height)
            height = maxDimension
          }
        }

        const canvas = document.createElement("canvas")
        canvas.width = width
        canvas.height = height

        const ctx = canvas.getContext("2d")
        if (!ctx) {
          resolve(file)
          return
        }

        ctx.drawImage(img, 0, 0, width, height)

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(file)
              return
            }
            // Buat File baru dengan ekstensi .jpg terkompresi
            const cleanName = file.name.replace(/\.[^/.]+$/, "") + ".jpg"
            const compressedFile = new File([blob], cleanName, {
              type: "image/jpeg",
              lastModified: Date.now(),
            })
            resolve(compressedFile)
          },
          "image/jpeg",
          quality
        )
      }
      img.onerror = () => resolve(file)
    }
    reader.onerror = () => resolve(file)
  })
}

export function RoomPhotoInput({ initialPhoto }: RoomPhotoInputProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [originalSize, setOriginalSize] = useState<number | null>(null)
  const [compressedSize, setCompressedSize] = useState<number | null>(null)
  const [isProcessing, setIsProcessing] = useState<boolean>(false)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) {
      return
    }

    const file = files[0]
    setOriginalSize(file.size)
    setIsProcessing(true)

    try {
      // Kompres gambar secara otomatis di browser
      const optimizedFile = await compressImage(file)
      setCompressedSize(optimizedFile.size)

      // Masukkan file terkompresi kembali ke input form menggunakan DataTransfer
      if (fileInputRef.current) {
        try {
          const dt = new DataTransfer()
          dt.items.add(optimizedFile)
          fileInputRef.current.files = dt.files
        } catch (dtError) {
          console.warn("DataTransfer tidak didukung browser:", dtError)
        }
      }

      // Buat URL preview
      const objectUrl = URL.createObjectURL(optimizedFile)
      setPreviewUrl(objectUrl)
    } catch (err) {
      console.error("Gagal memproses gambar:", err)
      const objectUrl = URL.createObjectURL(file)
      setPreviewUrl(objectUrl)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleClearSelected = () => {
    setPreviewUrl(null)
    setOriginalSize(null)
    setCompressedSize(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  return (
    <div className="space-y-3">
      <input type="hidden" name="existingPhoto" value={initialPhoto || ""} />

      <div className="flex items-center justify-between">
        <Label htmlFor="room-photo" className="text-sm font-semibold">
          Foto Kamar
        </Label>
        {previewUrl && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClearSelected}
            className="h-7 text-xs text-muted-foreground hover:text-destructive"
          >
            <X className="h-3.5 w-3.5 mr-1" />
            Batal Ubah Foto
          </Button>
        )}
      </div>

      {/* Input File Tersembunyi tapi terikat FormData */}
      <input
        ref={fileInputRef}
        id="room-photo"
        name="photo"
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Kolom 1: Area Upload / Pilih File */}
        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed rounded-lg p-5 flex flex-col items-center justify-center text-center cursor-pointer hover:border-primary/60 hover:bg-muted/40 transition-all min-h-[160px]"
        >
          {isProcessing ? (
            <div className="flex flex-col items-center gap-2">
              <RefreshCw className="h-8 w-8 text-primary animate-spin" />
              <p className="text-xs text-muted-foreground">Mengoptimasi ukuran foto...</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="p-3 bg-primary/10 text-primary rounded-full">
                <UploadCloud className="h-6 w-6" />
              </div>
              <p className="text-sm font-medium">
                {previewUrl ? "Klik untuk ganti foto lain" : "Pilih atau ganti foto kamar"}
              </p>
              <p className="text-xs text-muted-foreground">
                PNG, JPG, JPEG atau WebP (Auto-kompresi)
              </p>
            </div>
          )}
        </div>

        {/* Kolom 2: Area Preview (Foto Baru atau Foto Saat Ini) */}
        <div className="border rounded-lg p-3 bg-muted/20 flex flex-col items-center justify-center min-h-[160px] relative overflow-hidden">
          {previewUrl ? (
            <div className="w-full flex flex-col items-center gap-2">
              <div className="relative w-full h-32 rounded-md overflow-hidden border bg-background">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Preview Foto Baru"
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-1.5 left-1.5 bg-emerald-600 text-white text-[10px] font-semibold px-2 py-0.5 rounded shadow">
                  Foto Baru Siap Simpan
                </span>
              </div>
              {originalSize && compressedSize && (
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 px-2 py-1 rounded w-full justify-center border border-emerald-200 dark:border-emerald-800">
                  <Sparkles className="h-3 w-3" />
                  <span>
                    {formatBytes(originalSize)} &rarr; {formatBytes(compressedSize)} (Siap Unggah)
                  </span>
                </div>
              )}
            </div>
          ) : initialPhoto ? (
            <div className="w-full flex flex-col items-center gap-2">
              <div className="relative w-full h-32 rounded-md overflow-hidden border bg-background">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={initialPhoto}
                  alt="Foto Saat Ini"
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-1.5 left-1.5 bg-secondary text-secondary-foreground text-[10px] font-semibold px-2 py-0.5 rounded border shadow-sm">
                  Foto Saat Ini
                </span>
              </div>
              <a
                href={initialPhoto}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-blue-600 hover:underline"
              >
                Lihat Ukuran Penuh
              </a>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-muted-foreground gap-1 py-6">
              <ImageIcon className="h-8 w-8 stroke-[1.5]" />
              <p className="text-xs">Belum ada foto kamar</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
