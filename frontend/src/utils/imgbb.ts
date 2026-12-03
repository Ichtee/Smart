/** Upload a JPEG data URL to ImgBB (the same free host as the food photos). Links are public but unlisted. */
export async function uploadToImgbb(dataUrl: string): Promise<{ url: string; thumb: string }> {
  const apiKey = process.env.NEXT_PUBLIC_IMGBB_API_KEY;
  if (!apiKey) throw new Error('Chưa cấu hình NEXT_PUBLIC_IMGBB_API_KEY trong .env.local hoặc Vercel!');
  const form = new FormData();
  form.append('image', dataUrl.slice(dataUrl.indexOf(',') + 1));
  const res = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, { method: 'POST', body: form });
  const data = await res.json().catch(() => null);
  if (!data?.success || !data.data?.url) throw new Error(data?.error?.message || 'Upload ảnh thất bại');
  return { url: data.data.url, thumb: data.data.thumb?.url || data.data.url };
}
