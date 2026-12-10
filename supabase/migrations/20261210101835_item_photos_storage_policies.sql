/*
# Storage policies for item-photos bucket

1. Scope
- Bucket `item-photos` (public read) created in the previous migration.
2. Security
- Anyone can view photos (public bucket, board is shared).
- Authenticated users may upload/delete only inside their own folder: ` photos/<auth.uid()>/...`
*/

DROP POLICY IF EXISTS "public read item photos" ON storage.objects;
CREATE POLICY "public read item photos" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'item-photos');

DROP POLICY IF EXISTS "upload own item photos" ON storage.objects;
CREATE POLICY "upload own item photos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'item-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "delete own item photos" ON storage.objects;
CREATE POLICY "delete own item photos" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'item-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
