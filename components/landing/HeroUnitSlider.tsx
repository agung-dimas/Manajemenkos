"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import {
  ChevronLeft,
  ChevronRight,
  BedDouble,
  Home,
  Utensils,
  Bath,
  Sparkles,
  Layers,
  Pause,
  Play
} from "lucide-react"

interface SlideData {
  id: string
  title: string
  subtitle: string
  badge: string
  desc: string
  image: string
  icon: any
  specs: string[]
}

const UNIT_SLIDES: SlideData[] = [
  {
    id: "kamar",
    title: "2 Kamar Tidur di Tiap Pintu",
    subtitle: "Privasi Maksimal & Nyaman",
    badge: "2 Kamar Tidur",
    desc: "Satu pintu unit menaungi 2 kamar tidur terpisah yang bersih, terang, dan memiliki sirkulasi udara baik.",
    image: "/fasilitas/Kamar.png",
    icon: BedDouble,
    specs: ["2 Kamar Terpisah", "Lantai Keramik Bersih", "Privasi Mandiri"]
  },
  {
    id: "ruang-tengah",
    title: "Ruang Tengah Santai Leluasa",
    subtitle: "Area Kumpul Privat Dalam Unit",
    badge: "Ruang Tengah",
    desc: "Ruang tengah luas di dalam pintu yang menghubungkan kedua kamar tidur, cocok untuk belajar dan santai.",
    image: "/fasilitas/ruang-tengah.png",
    icon: Home,
    specs: ["Free WiFi Router", "Area Kumpul Privat", "Koridor Lapang"]
  },
  {
    id: "dapur",
    title: "Dapur Pribadi Dalam Pintu",
    subtitle: "Bebas Masak Kapan Saja",
    badge: "Dapur Dalam",
    desc: "Meja dapur keramik dan area masak pribadi di dalam pintu sendiri, higienis tanpa harus antre.",
    image: "/fasilitas/dapur-dalam.png",
    icon: Utensils,
    specs: ["Meja Dapur Keramik", "Bebas Antre", "Higienis & Privat"]
  },
  {
    id: "kamar-mandi",
    title: "Kamar Mandi Dalam Privat",
    subtitle: "Bersih, Nyaman & Terawat",
    badge: "Kamar Mandi Dalam",
    desc: "Fasilitas sanitasi lengkap dengan bak mandi keramik dan kloset di dalam setiap unit pintu.",
    image: "/fasilitas/kamar-mandi-dalam.png",
    icon: Bath,
    specs: ["Bak Mandi Keramik", "Sanitasi Terawat", "Akses Pribadi"]
  }
]

const SLIDE_DURATION = 4500 // 4.5 detik per slide

export function HeroUnitSlider() {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [progress, setProgress] = useState(0)
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null)

  const goToSlide = useCallback((index: number) => {
    setCurrentIndex(index)
    setProgress(0)
  }, [])

  const nextSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % UNIT_SLIDES.length)
    setProgress(0)
  }, [])

  const prevSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + UNIT_SLIDES.length) % UNIT_SLIDES.length)
    setProgress(0)
  }, [])

  // Efek interval auto-slide dan progress bar
  useEffect(() => {
    if (isPaused) {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current)
      if (timerRef.current) clearTimeout(timerRef.current)
      return
    }

    const stepMs = 50
    const increment = (stepMs / SLIDE_DURATION) * 100

    progressIntervalRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          return 0
        }
        return prev + increment
      })
    }, stepMs)

    timerRef.current = setTimeout(() => {
      nextSlide()
    }, SLIDE_DURATION)

    return () => {
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current)
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [currentIndex, isPaused, nextSlide])

  const current = UNIT_SLIDES[currentIndex]
  const CurrentIcon = current.icon

  return (
    <div
      className="relative rounded-2xl overflow-hidden border border-border shadow-2xl bg-card transition-all duration-300"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Aspect Container Gambar */}
      <div className="relative aspect-4/3 sm:aspect-16/10 lg:aspect-4/3 w-full overflow-hidden bg-muted">
        {/* Render semua slide dengan opacity transition agar transisi instan tanpa flicker */}
        {UNIT_SLIDES.map((slide, idx) => {
          const isActive = idx === currentIndex
          return (
            <div
              key={slide.id}
              className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                isActive ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={slide.image}
                alt={slide.title}
                className={`w-full h-full object-cover transition-transform duration-1000 ease-out ${
                  isActive ? "scale-100" : "scale-105"
                }`}
                loading={idx === 0 ? "eager" : "lazy"}
              />
              {/* Gradient Overlay untuk teks agar selalu terbaca kontras tinggi */}
              <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/25 to-black/35" />
            </div>
          )
        })}

        {/* Top Badges Header */}
        <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2">
          {/* Badge Konsep 1 Pintu */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-background/90 backdrop-blur-md border border-border/80 text-foreground text-xs font-semibold shadow-sm">
            <Layers className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Sistem 1 Pintu = 2 Kamar + R. Tengah + Dapur + KM</span>
          </div>

          {/* Indikator Slide Aktif & Pause Button */}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white text-[11px] font-medium shadow-sm">
            <span>
              {currentIndex + 1} / {UNIT_SLIDES.length}
            </span>
            <button
              type="button"
              onClick={() => setIsPaused(!isPaused)}
              className="text-white/80 hover:text-white transition-colors"
              title={isPaused ? "Lanjutkan Slide" : "Jeda Slide"}
            >
              {isPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            </button>
          </div>
        </div>

        {/* Tombol Navigasi Panah Kiri/Kanan */}
        <button
          type="button"
          onClick={prevSlide}
          className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full bg-black/50 hover:bg-black/75 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition-transform active:scale-90"
          aria-label="Slide sebelumnya"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={nextSlide}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 h-9 w-9 rounded-full bg-black/50 hover:bg-black/75 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition-transform active:scale-90"
          aria-label="Slide berikutnya"
        >
          <ChevronRight className="h-5 w-5" />
        </button>

        {/* Bottom Slide Info Overlay (Text on Image) */}
        <div className="absolute bottom-3 left-3 right-3 z-20 text-white space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600/90 text-white text-[10px] font-bold uppercase tracking-wider">
              <CurrentIcon className="h-3 w-3" />
              {current.badge}
            </span>
            <span className="text-[11px] text-white/80 font-medium">
              Layout Seragam di Seluruh Pintu
            </span>
          </div>

          <h3 className="text-lg sm:text-xl font-bold text-white leading-snug drop-shadow-sm">
            {current.title}
          </h3>

          <p className="text-xs text-white/90 line-clamp-2 leading-relaxed drop-shadow-xs max-w-xl">
            {current.desc}
          </p>

          {/* Quick Specs Tags */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {current.specs.map((spec, sIdx) => (
              <span
                key={sIdx}
                className="text-[10px] px-2 py-0.5 rounded bg-white/20 backdrop-blur-sm text-white font-medium border border-white/10"
              >
                ✓ {spec}
              </span>
            ))}
          </div>
        </div>

        {/* Progress Bar Otomatis di Bawah Gambar */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20 z-20 overflow-hidden">
          <div
            className="h-full bg-emerald-500 transition-all duration-75 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Interactive Tabs / Thumbnail Pills Bar di Bawah */}
      <div className="p-2.5 sm:p-3 bg-card border-t border-border grid grid-cols-4 gap-1.5 sm:gap-2">
        {UNIT_SLIDES.map((slide, idx) => {
          const isActive = idx === currentIndex
          const Icon = slide.icon
          return (
            <button
              key={slide.id}
              type="button"
              onClick={() => goToSlide(idx)}
              className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-1.5 sm:py-2 px-1 rounded-xl text-[11px] sm:text-xs font-semibold transition-all ${
                isActive
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/50"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{slide.badge}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
