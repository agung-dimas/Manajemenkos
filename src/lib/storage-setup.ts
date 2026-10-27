import prisma from "@/lib/prisma"

/**
 * Memastikan bucket storage ('rooms', 'tenants', 'payments') dan policy RLS
 * sudah terkonfigurasi di Supabase Storage PostgreSQL.
 */
export async function ensureStorageBuckets() {
  try {
    // 1. Buat bucket 'payments', 'rooms', 'tenants' jika belum ada dan pastikan statusnya public
    await prisma.$executeRawUnsafe(`
      INSERT INTO storage.buckets (id, name, public) 
      VALUES 
        ('payments', 'payments', true),
        ('rooms', 'rooms', true),
        ('tenants', 'tenants', true)
      ON CONFLICT (id) DO UPDATE SET public = true;
    `)

    // 2. Beri izin akses penuh (Insert, Select, Update, Delete) ke objek pada masing-masing bucket
    await prisma.$executeRawUnsafe(`
      DO $$
      BEGIN
          IF NOT EXISTS (
              SELECT 1 FROM pg_policies 
              WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public Access for Payments'
          ) THEN
              CREATE POLICY "Public Access for Payments" 
              ON storage.objects FOR ALL 
              USING (bucket_id = 'payments') 
              WITH CHECK (bucket_id = 'payments');
          END IF;

          IF NOT EXISTS (
              SELECT 1 FROM pg_policies 
              WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public Access for Rooms'
          ) THEN
              CREATE POLICY "Public Access for Rooms" 
              ON storage.objects FOR ALL 
              USING (bucket_id = 'rooms') 
              WITH CHECK (bucket_id = 'rooms');
          END IF;

          IF NOT EXISTS (
              SELECT 1 FROM pg_policies 
              WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public Access for Tenants'
          ) THEN
              CREATE POLICY "Public Access for Tenants" 
              ON storage.objects FOR ALL 
              USING (bucket_id = 'tenants') 
              WITH CHECK (bucket_id = 'tenants');
          END IF;
      END
      $$;
    `)

    return { success: true }
  } catch (err: any) {
    console.error("[ensureStorageBuckets] Error configuring Supabase storage buckets:", err)
    return { success: false, error: err.message }
  }
}
