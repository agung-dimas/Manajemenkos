'use server'

import { createClient } from '../lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import prisma from '@/lib/prisma'
import { verifyPassword, signTenantSession, hashPassword } from '@/src/lib/tenant-auth'
import { createKostSlug, ensureLegacyKostMigrated, getCurrentUserWithKost } from '@/src/lib/kost-context'
import { ensureKostSubscription } from '@/src/lib/subscription'
import { getIconForFacility } from '@/src/lib/facilities'
import { createConfirmedSupabaseUser } from '@/src/lib/supabase-admin-auth'
import { parseCurrency } from '@/lib/utils'

export async function login(formData: FormData) {
    const email = (formData.get('email') as string)?.trim()
    const password = (formData.get('password') as string)?.trim()
    const redirectTo = ((formData.get('redirectTo') as string) || '').trim()

    if (!email || !password) {
        return { error: 'Email dan password wajib diisi.' }
    }

    // 1. Cek apakah ini akun Penghuni (Tenant) aktif
    try {
        const tenant = await prisma.tenant.findFirst({
            where: {
                email: { equals: email, mode: 'insensitive' },
                status: 'AKTIF'
            }
        })

        if (tenant && tenant.password) {
            const isPasswordValid = verifyPassword(password, tenant.password)
            if (isPasswordValid) {
                const cookieValue = signTenantSession(tenant.id)
                const cookieStore = await cookies()
                cookieStore.set({
                    name: 'tenant_session',
                    value: cookieValue,
                    httpOnly: true,
                    secure: process.env.NODE_ENV === 'production',
                    sameSite: 'lax',
                    path: '/',
                    maxAge: 60 * 60 * 24 * 30 // 30 hari
                })

                const safeRedirect =
                    redirectTo && redirectTo.startsWith('/') ? redirectTo : '/tenant/dashboard'
                revalidatePath('/')
                revalidatePath('/iklan', 'layout')
                revalidatePath('/kost', 'layout')
                revalidatePath(safeRedirect)
                redirect(safeRedirect)
            }
        }
    } catch (err: any) {
        if (err?.message?.includes('NEXT_REDIRECT') || err?.digest?.includes('NEXT_REDIRECT')) {
            throw err
        }
        console.error('Error saat verifikasi tenant login:', err)
    }

    // 2. Login via Supabase Auth (Pengelola / Pemilik Kost)
    const supabase = await createClient()
    const { data: authData, error } = await supabase.auth.signInWithPassword({
        email,
        password,
    })

    if (error) {
        return { error: 'Email atau password yang Anda masukkan salah.' }
    }

    if (authData.user) {
        const cookieStore = await cookies()
        cookieStore.delete('tenant_session')

        const platformUser = await prisma.user.findUnique({
            where: { id: authData.user.id },
            select: { role: true },
        })

        if (platformUser?.role === "SUPER_ADMIN") {
            revalidatePath("/")
            revalidatePath("/iklan", "layout")
            revalidatePath("/kost", "layout")
            revalidatePath("/super-admin")
            redirect("/super-admin")
        }

        await getCurrentUserWithKost()
    }

    revalidatePath('/')
    revalidatePath('/iklan', 'layout')
    revalidatePath('/kost', 'layout')
    revalidatePath('/dashboard')
    redirect('/dashboard')
}

export async function registerOwner(formData: FormData) {
    const name = (formData.get('name') as string)?.trim()
    const email = (formData.get('email') as string)?.trim().toLowerCase()
    const password = (formData.get('password') as string)?.trim()
    const kostName = (formData.get('kostName') as string)?.trim()
    const kostTypeRaw = (formData.get('kostType') as string)?.trim().toUpperCase()
    const kostCity = 'Palembang'
    const kostDistrict = (formData.get('kostDistrict') as string)?.trim() || ''
    const kostPhone = (formData.get('kostPhone') as string)?.trim()
    const rawKostAddress = (formData.get('kostAddress') as string)?.trim()
    const kostAddress =
        rawKostAddress && kostDistrict && !rawKostAddress.toLowerCase().includes(kostDistrict.toLowerCase())
            ? `${rawKostAddress}, Kec. ${kostDistrict}, Kota Palembang`
            : rawKostAddress
    const kostDescription = (formData.get('kostDescription') as string)?.trim()
    const surveyHours = (formData.get('surveyHours') as string)?.trim() || 'Senin – Minggu: 08:00 – 20:00 WIB (Mohon konfirmasi sebelum datang)'
    const nearbyAccess = (formData.get('nearbyAccess') as string)?.trim() || ''
    const bankName = (formData.get('bankName') as string)?.trim() || 'Bank Central Asia (BCA)'
    const accountNumber = (formData.get('accountNumber') as string)?.trim() || ''
    const accountHolder = (formData.get('accountHolder') as string)?.trim() || name?.toUpperCase() || ''

    // Data Kamar & Harga Awal (Langkah 3 Wizard Pendaftaran)
    const rawRoomCount = parseInt((formData.get('initialRoomCount') as string) || '1', 10)
    const initialRoomCount = Math.min(5, Math.max(1, isNaN(rawRoomCount) ? 1 : rawRoomCount))
    const initialRoomPrice = parseCurrency(formData.get('initialRoomPrice')) || 800000
    const initialRoomSize = ((formData.get('initialRoomSize') as string) || '3x4').trim()
    const facilitiesRaw = (formData.get('initialRoomFacilities') as string) || '[]'
    let facilityNames: string[] = []
    try {
        facilityNames = JSON.parse(facilitiesRaw)
    } catch {
        facilityNames = ['Kasur', 'Lemari Pakaian', 'Kamar Mandi Dalam']
    }

    if (!name || !email || !password || !kostName || !kostPhone || !kostAddress) {
        return { error: 'Mohon lengkapi semua data wajib (Nama, Email, Password, Nama Kost, No. WhatsApp, dan Alamat Kost).' }
    }

    if (password.length < 6) {
        return { error: 'Password minimal harus terdiri dari 6 karakter.' }
    }

    // Cek apakah email sudah dipakai di tabel User atau akun Penyewa aktif
    const [existingUser, existingActiveTenant] = await Promise.all([
        prisma.user.findFirst({
            where: { email: { equals: email, mode: 'insensitive' } },
            select: { id: true },
        }),
        prisma.tenant.findFirst({
            where: {
                email: { equals: email, mode: 'insensitive' },
                status: 'AKTIF',
            },
            select: { id: true },
        }),
    ])

    if (existingUser) {
        return { error: 'Email ini sudah terdaftar sebagai pengelola kost. Silakan masuk melalui halaman Login.' }
    }

    if (existingActiveTenant) {
        return { error: 'Email ini sedang dipakai sebagai akun penyewa aktif. Gunakan email lain agar proses login tidak bentrok.' }
    }

    const kostType = ['PUTRI', 'PUTRA', 'CAMPUR'].includes(kostTypeRaw)
        ? (kostTypeRaw as 'PUTRI' | 'PUTRA' | 'CAMPUR')
        : 'CAMPUR'

    const supabase = await createClient()

    // Pastikan data lama Bu Wati sudah dimigrasikan terlebih dahulu
    await ensureLegacyKostMigrated()

    // 1. Daftarkan akun terkonfirmasi ke Supabase Auth tanpa memicu batas pengiriman email SMTP
    const authCreated = await createConfirmedSupabaseUser({
        email,
        password,
        name,
        userMetadata: {
            kost_name: kostName,
            kost_type: kostType,
            kost_city: kostCity,
            kost_phone: kostPhone,
            kost_address: kostAddress,
            kost_description: kostDescription,
            bank_name: bankName,
            bank_account_number: accountNumber,
            bank_account_holder: accountHolder,
        },
    })

    if (authCreated.error || !authCreated.userId) {
        return { error: authCreated.error || 'Gagal mendaftarkan akun pengelola kost.' }
    }

    const userId = authCreated.userId

    // 3. Simpan User dan Kost di database melalui transaksi
    const baseSlug = createKostSlug(kostName)
    const existingSlug = await prisma.kost.findUnique({ where: { slug: baseSlug } })
    const slug = existingSlug
        ? createKostSlug(kostName, Math.random().toString(36).substring(2, 6))
        : baseSlug

    let savedKostId = ''

    try {
        await prisma.$transaction(async (tx) => {
            await tx.user.upsert({
                where: { id: userId },
                update: {
                    name,
                    email,
                    role: 'ADMIN',
                },
                create: {
                    id: userId,
                    email,
                    name,
                    role: 'ADMIN',
                }
            })

            const existingKost = await tx.kost.findFirst({ where: { ownerId: userId } })
            const kostData = {
                    name: kostName,
                    slug,
                    type: kostType,
                    city: kostCity,
                    phone: kostPhone,
                    address: kostAddress,
                    description: kostDescription || `Hunian kost nyaman dan strategis di ${kostCity}, dikelola langsung oleh ${name}.`,
                    rules: '1. Jam malam maksimal pukul 23:00 WIB\n2. Tamu menginap wajib melapor pengelola\n3. Menjaga kebersihan dan ketertiban lingkungan kost',
                    surveyHours,
                    ...(nearbyAccess ? { nearbyAccess } : {}),
                    bankName,
                    accountNumber,
                    accountHolder,
                }

            let kostRecord
            if (existingKost) {
                kostRecord = await tx.kost.update({ where: { id: existingKost.id }, data: kostData })
            } else {
                kostRecord = await tx.kost.create({ data: { ...kostData, ownerId: userId } })
            }
            savedKostId = kostRecord.id

            // Buat kamar awal sesuai jumlah yang dipilih pada Langkah 3 (jika belum ada kamar)
            const existingRooms = await tx.room.count({ where: { kostId: kostRecord.id } })
            if (existingRooms === 0 && initialRoomCount > 0) {
                for (let i = 1; i <= initialRoomCount; i++) {
                    const roomNum = String(i).padStart(2, '0')
                    await tx.room.create({
                        data: {
                            kostId: kostRecord.id,
                            number: roomNum,
                            floor: 1,
                            price: initialRoomPrice,
                            size: initialRoomSize,
                            status: 'KOSONG',
                            description: `Kamar ${roomNum} di ${kostName} (${initialRoomSize} m)`,
                            facilities:
                                facilityNames.length > 0
                                    ? {
                                          connectOrCreate: facilityNames.map((fName) => ({
                                              where: { name: fName },
                                              create: {
                                                  name: fName,
                                                  icon: getIconForFacility(fName),
                                              },
                                          })),
                                      }
                                    : undefined,
                        },
                    })
                }
            }
        })

        if (savedKostId) {
            await ensureKostSubscription(savedKostId)
        }
    } catch (dbErr: any) {
        console.error('[registerOwner] Database error:', dbErr)
        return { error: 'Gagal menyimpan data kost ke database: ' + (dbErr.message || '') }
    }

    // 4. Bersihkan sesi penyewa lama (bila ada) dan aktifkan sesi login pengelola kost
    const cookieStore = await cookies()
    cookieStore.delete('tenant_session')

    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
    if (signInError) {
        console.error('[registerOwner] Auto sign-in error:', signInError)
        return {
            error:
                'Akun kost berhasil dibuat, namun gagal masuk otomatis: ' +
                signInError.message +
                '. Silakan masuk melalui halaman Login.',
        }
    }

    revalidatePath('/')
    revalidatePath('/iklan', 'layout')
    revalidatePath('/kost', 'layout')
    revalidatePath('/dashboard')
    redirect('/dashboard')
}

export async function logout() {
    const supabase = await createClient()
    await supabase.auth.signOut()
    revalidatePath('/')
    revalidatePath('/iklan', 'layout')
    revalidatePath('/kost', 'layout')
    redirect('/login')
}

export async function logoutPlatformFromPublic() {
    const supabase = await createClient()
    await supabase.auth.signOut()
    revalidatePath('/')
    revalidatePath('/iklan', 'layout')
    revalidatePath('/kost', 'layout')
    redirect('/')
}

export async function getCurrentUser() {
    return await getCurrentUserWithKost()
}

export async function updateUserProfile(name: string) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
        return { error: 'Sesi login tidak ditemukan. Harap masuk kembali.' }
    }

    try {
        const updatedUser = await prisma.user.update({
            where: { id: user.id },
            data: { name }
        })

        await supabase.auth.updateUser({
            data: { name }
        })

        revalidatePath('/dashboard/pengaturan')
        revalidatePath('/dashboard')
        return { success: true, user: updatedUser }
    } catch (err: any) {
        console.error('Error updating user profile:', err)
        return { error: err.message || 'Gagal menyimpan perubahan profil.' }
    }
}

export async function registerTenantAccount(formData: FormData) {
    const name = (formData.get('name') as string)?.trim()
    const email = (formData.get('email') as string)?.trim().toLowerCase()
    const password = (formData.get('password') as string)?.trim()
    const phone = (formData.get('phone') as string)?.trim()
    const nik = (formData.get('nik') as string)?.trim()
    const gender = ((formData.get('gender') as string) || 'Pria').trim()
    const address = (formData.get('address') as string)?.trim()
    const redirectTo = ((formData.get('redirectTo') as string) || '').trim()

    if (!name || !email || !password || !phone || !nik || !address) {
        return { error: 'Mohon lengkapi semua data wajib (Nama, Email, Password, No. WhatsApp, NIK KTP, dan Alamat Asal).' }
    }

    if (password.length < 6) {
        return { error: 'Password minimal harus terdiri dari 6 karakter.' }
    }

    try {
        const existingTenant = await prisma.tenant.findFirst({
            where: {
                email: { equals: email, mode: 'insensitive' },
                status: 'AKTIF',
            },
        })

        if (existingTenant) {
            return { error: 'Email ini sudah terdaftar sebagai penyewa. Silakan masuk di halaman Login.' }
        }

        const newTenant = await prisma.tenant.create({
            data: {
                roomId: null,
                name,
                email,
                password: hashPassword(password),
                phone,
                nik,
                gender,
                address,
                joinDate: new Date(),
                status: 'AKTIF',
            },
        })

        const cookieValue = signTenantSession(newTenant.id)
        const cookieStore = await cookies()
        cookieStore.set({
            name: 'tenant_session',
            value: cookieValue,
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/',
            maxAge: 60 * 60 * 24 * 30,
        })
    } catch (err: any) {
        console.error('[registerTenantAccount] Error:', err)
        return { error: 'Gagal membuat akun penyewa: ' + (err.message || '') }
    }

    const safeRedirect =
        redirectTo && redirectTo.startsWith('/') ? redirectTo : '/tenant/dashboard'
    revalidatePath('/')
    revalidatePath('/iklan', 'layout')
    revalidatePath('/kost', 'layout')
    revalidatePath(safeRedirect)
    redirect(safeRedirect)
}
