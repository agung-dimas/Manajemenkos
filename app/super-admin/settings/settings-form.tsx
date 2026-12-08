"use client"

import { useState, useTransition } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Building2, CheckCircle2, Loader2, Palette } from "lucide-react"
import { updatePlatformSettings } from "@/src/actions/platform-settings.action"

export function PlatformSettingsForm({
  settings,
}: {
  settings: {
    platformName: string
    logoUrl: string | null
    accentColor: string
    supportEmail: string | null
  } | null
}) {
  const [pending, startTransition] = useTransition()
  const [status, setStatus] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [accentColor, setAccentColor] = useState(settings?.accentColor || "#059669")

  return (
    <Card className="shadow-xs">
      <CardHeader className="border-b border-border/60">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Palette className="h-5 w-5 text-emerald-600" />
          Pengaturan Branding & Identitas
        </CardTitle>
        <CardDescription>
          Perubahan ini akan langsung diterapkan pada seluruh tampilan Control Center Super Admin.
        </CardDescription>
      </CardHeader>

      <form
        action={(formData) =>
          startTransition(async () => {
            setStatus(null)
            const result = await updatePlatformSettings(formData)
            if (result.error) {
              setStatus({ type: "error", text: result.error })
            } else {
              setStatus({
                type: "success",
                text: "Pengaturan identitas platform berhasil disimpan.",
              })
            }
          })
        }
      >
        <CardContent className="space-y-6 pt-6">
          {status && (
            <div
              className={`flex items-center gap-2 rounded-xl border p-3.5 text-sm ${
                status.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
                  : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300"
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{status.text}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="platformName">Nama Platform SaaS *</Label>
              <Input
                id="platformName"
                name="platformName"
                defaultValue={settings?.platformName || "NgekostHub"}
                placeholder="Contoh: NgekostHub"
                required
              />
              <p className="text-xs text-muted-foreground">
                Nama utama yang tampil di header dan sidebar platform.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="supportEmail">Email Bantuan (Support)</Label>
              <Input
                id="supportEmail"
                name="supportEmail"
                type="email"
                defaultValue={settings?.supportEmail || ""}
                placeholder="support@ngekosthub.id"
              />
              <p className="text-xs text-muted-foreground">
                Alamat email resmi untuk bantuan pengelola kost dan penghuni.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="logoUrl">URL Logo Platform (Opsional)</Label>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-white dark:bg-white/95 p-1 flex items-center justify-center ring-1 ring-border/60 shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={settings?.logoUrl || "/logo-ngekosthub-mark.png"}
                    alt="Logo Aktif"
                    className="h-full w-full object-contain"
                  />
                </div>
                <Input
                  id="logoUrl"
                  name="logoUrl"
                  type="url"
                  defaultValue={settings?.logoUrl || ""}
                  placeholder="Kosongkan untuk memakai logo resmi bawaan NgekostHub"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Secara bawaan menggunakan logo resmi NgekostHub Palembang (<code>/logo-ngekosthub-mark.png</code>).
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="accentColor">Warna Aksen Utama (HEX)</Label>
              <div className="flex items-center gap-3">
                <Input
                  id="accentColor"
                  name="accentColor"
                  type="text"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="font-mono"
                />
                <input
                  aria-label="Pilih warna aksen"
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : "#059669"}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-10 w-14 shrink-0 cursor-pointer rounded-md border bg-background p-1"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Default: <code className="font-mono">#059669</code> (Emerald).
              </p>
            </div>
          </div>

          {/* Preview Singkat */}
          <div className="rounded-xl border bg-muted/30 p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-white dark:bg-white/95 p-1 flex items-center justify-center shadow-xs ring-1 ring-border/60">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={settings?.logoUrl || "/logo-ngekosthub-mark.png"}
                  alt="Logo Pratinjau"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-sm font-bold">{settings?.platformName || "NgekostHub Palembang"}</p>
                <p className="text-xs text-muted-foreground">Pratinjau logo &amp; warna aksen identitas</p>
              </div>
            </div>
            <span
              className="text-xs font-mono px-2.5 py-1 rounded-md text-white font-semibold"
              style={{
                backgroundColor: /^#[0-9a-fA-F]{6}$/.test(accentColor)
                  ? accentColor
                  : "#059669",
              }}
            >
              {accentColor}
            </span>
          </div>
        </CardContent>

        <CardFooter className="border-t border-border/60 pt-4 flex justify-end">
          <Button
            type="submit"
            disabled={pending}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {pending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Menyimpan...
              </>
            ) : (
              "Simpan Perubahan"
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}
