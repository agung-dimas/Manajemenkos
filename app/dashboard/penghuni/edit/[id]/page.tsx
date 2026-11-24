import Link from "next/link"
import { notFound } from "next/navigation"
import { getRoomsForTenantEdit, getTenantById } from "@/src/repositories/penghuni.repo"
import { updateTenant } from "@/src/actions/penghuni.action"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { SubmitButton } from "@/components/ui/submit-button"
import { ChevronLeft } from "lucide-react"

interface EditPenghuniPageProps {
  params: Promise<{ id: string }>
}

const dateValue = (value: Date | null | undefined) =>
  value ? new Date(value).toISOString().split("T")[0] : ""

export default async function EditPenghuniPage({ params }: EditPenghuniPageProps) {
  const { id } = await params
  const tenant = await getTenantById(id)

  if (!tenant) {
    notFound()
  }

  const rooms = await getRoomsForTenantEdit(tenant.roomId || "")
  const updateTenantWithId = updateTenant.bind(null, tenant.id)

  return (
    <div className="max-w-3xl space-y-6 pb-10">
      <div className="flex items-center gap-4">
        <Link href={`/dashboard/penghuni/${tenant.id}`}>
          <Button variant="outline" size="icon" aria-label="Kembali ke detail penghuni"><ChevronLeft className="h-4 w-4" /></Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Edit Data Penghuni</h1>
          <p className="text-sm text-muted-foreground">Perbarui data yang salah tanpa menghapus riwayat pembayaran.</p>
        </div>
      </div>

      <form action={updateTenantWithId} className="space-y-6 rounded-xl border bg-card p-6 shadow-sm sm:p-8">
        <section className="space-y-4">
          <h2 className="border-b pb-2 text-base font-semibold">Data Pribadi</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama Lengkap" id="name" name="name" defaultValue={tenant.name} required />
            <Field label="NIK" id="nik" name="nik" defaultValue={tenant.nik} required />
            <Field label="No. HP / WhatsApp" id="phone" name="phone" defaultValue={tenant.phone} required />
            <Field label="Email" id="email" name="email" type="email" defaultValue={tenant.email || ""} />
            <div className="space-y-2">
              <Label htmlFor="gender">Jenis Kelamin</Label>
              <select id="gender" name="gender" defaultValue={tenant.gender} className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <option value="Pria">Pria</option>
                <option value="Wanita">Wanita</option>
              </select>
            </div>
            <Field label="Password Baru (Opsional)" id="password" name="password" type="password" placeholder="Kosongkan jika tidak diubah" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="address">Alamat Asal Sesuai KTP</Label>
            <Textarea id="address" name="address" defaultValue={tenant.address} required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="ktpPhoto">Ganti Foto KTP</Label><Input id="ktpPhoto" name="ktpPhoto" type="file" accept="image/*" /></div>
            <div className="space-y-2"><Label htmlFor="photo">Ganti Foto Profil</Label><Input id="photo" name="photo" type="file" accept="image/*" /></div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="border-b pb-2 text-base font-semibold">Kamar dan Status Sewa</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="roomId">Kamar</Label>
              <select id="roomId" name="roomId" defaultValue={tenant.roomId || ""} required className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {rooms.map((room) => <option key={room.id} value={room.id}>Kamar {room.number} - Rp {room.price.toLocaleString("id-ID")}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="status">Status Penghuni</Label>
              <select id="status" name="status" defaultValue={tenant.status} className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <option value="AKTIF">Aktif</option>
                <option value="TIDAK_AKTIF">Tidak Aktif</option>
              </select>
            </div>
            <Field label="Tanggal Masuk" id="joinDate" name="joinDate" type="date" defaultValue={dateValue(tenant.joinDate)} required />
            <Field label="Tanggal Keluar" id="leaveDate" name="leaveDate" type="date" defaultValue={dateValue(tenant.leaveDate)} />
          </div>
        </section>

        <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
          <Link href={`/dashboard/penghuni/${tenant.id}`}><Button type="button" variant="outline" className="w-full sm:w-auto">Batal</Button></Link>
          <SubmitButton pendingText="Menyimpan Perubahan..." className="w-full sm:w-auto">Simpan Perubahan</SubmitButton>
        </div>
      </form>
    </div>
  )
}

function Field({ label, id, name, type = "text", defaultValue, placeholder, required }: { label: string; id: string; name: string; type?: string; defaultValue?: string; placeholder?: string; required?: boolean }) {
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label><Input id={id} name={name} type={type} defaultValue={defaultValue} placeholder={placeholder} required={required} /></div>
}
