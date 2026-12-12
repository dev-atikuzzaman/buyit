import { supabase } from './supabase';
export const photoBucket = (table) => (table === 'visits' ? 'visit-photos' : table === 'shops' ? 'shop-photos' : 'product-images');
export async function toJpeg(file) {
  const img = await createImageBitmap(file), sc = Math.min(1, 800 / img.width), c = document.createElement('canvas');
  c.width = img.width * sc; c.height = img.height * sc; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8));
}
export async function uploadBlob(blob, bucket) {
  try {
    const path = `${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg' });
    return error ? null : supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  } catch { return null; }
}
export async function up(file, bucket = 'product-images') {
  try { const blob = await toJpeg(file); return await uploadBlob(blob, bucket); } catch { return null; }
}

