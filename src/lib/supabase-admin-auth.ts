// src/lib/supabase-admin-auth.ts
import { randomUUID } from "crypto"
import { createClient as createSupabaseJsClient } from "@supabase/supabase-js"
import prisma from "@/lib/prisma"

export interface CreateConfirmedSupabaseUserParams {
  email: string
  password: string
  name: string
  userMetadata?: Record<string, unknown>
}

export type CreateConfirmedSupabaseUserResult =
  | { userId: string; error?: undefined }
  | { userId?: undefined; error: string }

function createServiceRoleClientIfAvailable() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceKey) return null

  return createSupabaseJsClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

/**
 * Membuat akun pengguna terkonfirmasi di Supabase Auth tanpa memicu pengiriman email konfirmasi SMTP
 * (sehingga bebas dari error `email rate limit exceeded` pada proyek Supabase tanpa custom SMTP).
 */
export async function createConfirmedSupabaseUser(
  params: CreateConfirmedSupabaseUserParams
): Promise<CreateConfirmedSupabaseUserResult> {
  const email = params.email.trim().toLowerCase()
  const password = params.password
  const name = params.name.trim()

  const serviceClient = createServiceRoleClientIfAvailable()
  if (serviceClient) {
    const { data, error } = await serviceClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        name,
        ...(params.userMetadata || {}),
      },
    })

    if (!error && data.user) {
      return { userId: data.user.id }
    }

    // Jika error bukan karena konfigurasi key, tetap cek apakah email sudah ada di public.User
    if (error && !error.message?.toLowerCase().includes("rate limit")) {
      const existingPublicUser = await prisma.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { id: true },
      })
      if (existingPublicUser) {
        return {
          error:
            "Email ini sudah terdaftar sebagai pengelola kost. Silakan masuk melalui halaman Login.",
        }
      }
    }
  }

  try {
    const existingAuthRows = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
      `SELECT id::text AS id FROM auth.users WHERE LOWER(email) = $1 AND deleted_at IS NULL LIMIT 1`,
      email
    )

    if (existingAuthRows.length > 0) {
      const existingAuthId = existingAuthRows[0].id

      const existingPublicUser = await prisma.user.findFirst({
        where: {
          OR: [
            { id: existingAuthId },
            { email: { equals: email, mode: "insensitive" } },
          ],
        },
        select: { id: true },
      })

      if (existingPublicUser) {
        return {
          error:
            "Email ini sudah terdaftar sebagai pengelola kost. Silakan masuk melalui halaman Login.",
        }
      }

      // Akun auth.users yatim (orphan) dari percobaan registrasi sebelumnya yang belum selesai:
      // perbarui password, konfirmasi email, dan pastikan baris auth.identities tersedia.
      const metaPayload = JSON.stringify({
        sub: existingAuthId,
        email,
        name,
        email_verified: true,
        phone_verified: false,
        ...(params.userMetadata || {}),
      })
      const identityPayload = JSON.stringify({
        sub: existingAuthId,
        email,
        name,
        email_verified: true,
        phone_verified: false,
      })

      await prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(
          `UPDATE auth.users
           SET encrypted_password = extensions.crypt($2, extensions.gen_salt('bf')),
               email_confirmed_at = COALESCE(email_confirmed_at, NOW()),
               confirmation_token = COALESCE(confirmation_token, ''),
               recovery_token = COALESCE(recovery_token, ''),
               email_change_token_new = COALESCE(email_change_token_new, ''),
               email_change = COALESCE(email_change, ''),
               phone_change = COALESCE(phone_change, ''),
               phone_change_token = COALESCE(phone_change_token, ''),
               email_change_token_current = COALESCE(email_change_token_current, ''),
               reauthentication_token = COALESCE(reauthentication_token, ''),
               raw_app_meta_data = '{"provider":"email","providers":["email"]}'::jsonb,
               raw_user_meta_data = $3::jsonb,
               updated_at = NOW()
           WHERE id = $1::uuid`,
          existingAuthId,
          password,
          metaPayload
        )

        const existingIdentity = await tx.$queryRawUnsafe<Array<{ id: string }>>(
          `SELECT id::text AS id FROM auth.identities WHERE user_id = $1::uuid AND provider = 'email' LIMIT 1`,
          existingAuthId
        )

        if (existingIdentity.length === 0) {
          await tx.$executeRawUnsafe(
            `INSERT INTO auth.identities (
               id,
               user_id,
               provider_id,
               provider,
               identity_data,
               last_sign_in_at,
               created_at,
               updated_at
             ) VALUES (
               gen_random_uuid(),
               $1::uuid,
               $1::text,
               'email',
               $2::jsonb,
               NOW(),
               NOW(),
               NOW()
             )`,
            existingAuthId,
            identityPayload
          )
        } else {
          await tx.$executeRawUnsafe(
            `UPDATE auth.identities
             SET identity_data = $2::jsonb,
                 updated_at = NOW()
             WHERE user_id = $1::uuid AND provider = 'email'`,
            existingAuthId,
            identityPayload
          )
        }
      })

      return { userId: existingAuthId }
    }

    const userId = randomUUID()
    const metaPayload = JSON.stringify({
      sub: userId,
      email,
      name,
      email_verified: true,
      phone_verified: false,
      ...(params.userMetadata || {}),
    })
    const identityPayload = JSON.stringify({
      sub: userId,
      email,
      name,
      email_verified: true,
      phone_verified: false,
    })

    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        `INSERT INTO auth.users (
           instance_id,
           id,
           aud,
           role,
           email,
           encrypted_password,
           email_confirmed_at,
           confirmation_token,
           recovery_token,
           email_change_token_new,
           email_change,
           phone_change,
           phone_change_token,
           email_change_token_current,
           email_change_confirm_status,
           reauthentication_token,
           raw_app_meta_data,
           raw_user_meta_data,
           is_sso_user,
           is_anonymous,
           created_at,
           updated_at
         ) VALUES (
           '00000000-0000-0000-0000-000000000000'::uuid,
           $1::uuid,
           'authenticated',
           'authenticated',
           $2,
           extensions.crypt($3, extensions.gen_salt('bf')),
           NOW(),
           '',
           '',
           '',
           '',
           '',
           '',
           '',
           0,
           '',
           '{"provider":"email","providers":["email"]}'::jsonb,
           $4::jsonb,
           false,
           false,
           NOW(),
           NOW()
         )`,
        userId,
        email,
        password,
        metaPayload
      )

      await tx.$executeRawUnsafe(
        `INSERT INTO auth.identities (
           id,
           user_id,
           provider_id,
           provider,
           identity_data,
           last_sign_in_at,
           created_at,
           updated_at
         ) VALUES (
           gen_random_uuid(),
           $1::uuid,
           $1::text,
           'email',
           $2::jsonb,
           NOW(),
           NOW(),
           NOW()
         )`,
        userId,
        identityPayload
      )
    })

    return { userId }
  } catch (err: any) {
    console.error("[createConfirmedSupabaseUser] Error:", err)
    return {
      error:
        err?.message ||
        "Gagal mendaftarkan akun pengelola kost ke sistem autentikasi.",
    }
  }
}
