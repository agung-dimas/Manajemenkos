import { Badge } from "@/components/ui/badge"
import {
  Wifi,
  ShieldCheck,
  Utensils,
  Bath,
  Smartphone,
  BedDouble,
  Home,
  DoorClosed,
  Car
} from "lucide-react"

export function FacilityHighlights() {
  const features = [
    {
      title: "2 Kamar Tidur per Pintu",
      desc: "Tiap pintu menaungi 2 kamar tidur terpisah yang tenang dan nyaman, ideal dihuni 2 orang atau rekan kerja.",
      icon: BedDouble,
    },
    {
      title: "Ruang Tengah Santai Privat",
      desc: "Area tengah leluasa di dalam unit untuk ruang santai, belajar bersama, atau kumpul tanpa terganggu luar.",
      icon: Home,
    },
    {
      title: "Dapur Pribadi Dalam Unit",
      desc: "Meja dapur keramik dan area masak higienis di dalam pintu sendiri, bebas memasak kapan saja tanpa antre.",
      icon: Utensils,
    },
    {
      title: "Kamar Mandi Dalam Privat",
      desc: "Sanitasi pribadi terawat dengan bak mandi keramik dan kloset bersih di dalam setiap pintu unit.",
      icon: Bath,
    },
    {
      title: "Internet WiFi Cepat Gratis",
      desc: "Jaringan internet stabil di setiap area unit untuk menunjang aktivitas bekerja, streaming, dan belajar.",
      icon: Wifi,
    },
    {
      title: "Keamanan CCTV & Akses Bebas",
      desc: "Pantauan kamera keamanan di area bersama dan akses gerbang dengan kunci mandiri 24 jam.",
      icon: ShieldCheck,
    },
  ]

  return (
    <section id="fasilitas" className="py-16 sm:py-20 lg:py-24 border-t border-border bg-muted/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <Badge
            variant="outline"
            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40"
          >
            Sistem Hunian 1 Pintu
          </Badge>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
            Denah Layout Seragam & Lengkap di Tiap Pintu
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
            Dihitung per pintu unit mandiri. Nikmati kepraktisan 2 kamar tidur, ruang tengah, dapur dalam, dan kamar mandi dalam seperti rumah sendiri.
          </p>
        </div>

        {/* Feature Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((item, idx) => {
            const Icon = item.icon
            return (
              <div
                key={idx}
                className="p-6 rounded-2xl border border-border bg-card shadow-xs hover:shadow-md transition-all space-y-3"
              >
                <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-base text-foreground">
                  {item.title}
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {item.desc}
                </p>
              </div>
            )
          })}
        </div>

      </div>
    </section>
  )
}
