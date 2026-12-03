'use client';
import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { useRouter } from 'next/navigation';
import { Camera, ImageIcon, Images, Loader2, Sparkles, Trash2, X } from 'lucide-react';
import AppShell from '@/components/AppShell';
import EmptyState from '@/components/ui/EmptyState';
import { useConfirm } from '@/components/ui/feedback';
import { fetcher, isUnauthorizedError } from '@/hooks/useApi';
import { apiFetch, describeError } from '@/utils/api';
import { postAi, resizeImage } from '@/utils/ai';
import { uploadToImgbb } from '@/utils/imgbb';
import { todayStr } from '@/utils/dateUtils';
import { formatDateVi } from '@/utils/bodyMetrics';

interface Photo { id: string; date: string; note: string; thumb: string; review: string }

const MAX_NOTE = 1000;
const pickButton = 'flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-inset px-3 text-sm font-semibold text-foreground transition-colors hover:border-primary';
const labelClass = 'block text-sm font-medium text-muted-foreground mb-1.5';
const inputClass = 'w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none';

/** Progress photos: a diary of body photos, each with a note and an optional AI review. */
export default function BodyPhotosPage() {
  const router = useRouter();
  const confirm = useConfirm();
  const today = todayStr();
  const { data, error, mutate } = useSWR<Photo[]>('/api/body-photos', fetcher, { revalidateOnFocus: false, shouldRetryOnError: false });
  const photos = data ?? [];

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = photos.find(p => p.id === selectedId) ?? photos[0];
  const { data: full } = useSWR<Photo & { image: string }>(selected ? `/api/body-photos/${selected.id}` : null, fetcher, { revalidateOnFocus: false });

  // the new photo being prepared
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [draft, setDraft] = useState<string | null>(null); // resized JPEG data URL, uploaded on save
  const [saving, setSaving] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (isUnauthorizedError(error)) {
      localStorage.removeItem('token');
      router.push('/login');
    }
  }, [error, router]);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setMessage('');
    try {
      setDraft(await resizeImage(file, 1024));
    } catch {
      setMessage('Không đọc được ảnh này, hãy thử ảnh khác.');
    }
  };

  const save = async () => {
    if (!draft || saving) return;
    setSaving(true);
    setMessage('');
    try {
      const { url, thumb } = await uploadToImgbb(draft);
      const res = await apiFetch('/api/body-photos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, note, image: url, thumb }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.message ?? `HTTP ${res.status}`);
      setDraft(null);
      setNote('');
      setSelectedId(body.id);
      await mutate();
    } catch (err) {
      setMessage(describeError(err));
    } finally {
      setSaving(false);
    }
  };

  const review = async (photo: Photo) => {
    if (reviewing) return;
    setReviewing(true);
    setMessage('');
    try {
      const { review: text } = await postAi<{ review: string }>(`/api/ai/body-photo/${photo.id}`, {});
      await mutate(list => list?.map(p => (p.id === photo.id ? { ...p, review: text } : p)), { revalidate: false });
    } catch (err) {
      setMessage(describeError(err));
    } finally {
      setReviewing(false);
    }
  };

  const remove = async (photo: Photo) => {
    if (!(await confirm({ message: `Xóa ảnh ngày ${formatDateVi(photo.date)}?`, tone: 'danger' }))) return;
    setMessage('');
    try {
      const res = await apiFetch(`/api/body-photos/${photo.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSelectedId(null);
      await mutate();
    } catch {
      setMessage('Không xóa được ảnh. Vui lòng thử lại.');
    }
  };

  return (
    <AppShell
      title="Cơ thể"
      section="body"
      icon={<Images className="size-5 text-muted-foreground" aria-hidden />}
      subtitle="Chụp ảnh định kỳ, ghi lại cảm nhận và nhờ AI nhận xét thay đổi so với lần trước."
    >
      {message && <p role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-xs font-semibold text-destructive">{message}</p>}
      {error && !isUnauthorizedError(error) && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-xs font-semibold text-destructive">
          <span>Không tải được ảnh tiến độ.</span>
          <button type="button" onClick={() => mutate()} className="cursor-pointer underline">Thử lại</button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* new photo */}
        <section className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-5 xl:col-span-5">
          <h2 className="text-lg font-bold">Thêm ảnh mới</h2>
          {draft ? (
            <div className="relative w-fit">
              <img src={draft} alt="Ảnh vừa chọn" className="max-h-56 rounded-xl object-contain" />
              <button type="button" aria-label="Bỏ ảnh" onClick={() => setDraft(null)} className="absolute -right-2 -top-2 flex size-8 cursor-pointer items-center justify-center rounded-full border border-border bg-card">
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <label className={pickButton}>
                <Camera className="size-4 text-muted-foreground" aria-hidden /> Chụp ảnh
                <input type="file" accept="image/*" capture="user" className="sr-only" onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
              <label className={pickButton}>
                <ImageIcon className="size-4 text-muted-foreground" aria-hidden /> Chọn từ thiết bị
                <input type="file" accept="image/*" className="sr-only" onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[10rem_1fr]">
            <div>
              <label htmlFor="photo-date" className={labelClass}>Ngày</label>
              <input id="photo-date" type="date" value={date} max={today} onChange={e => setDate(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="photo-note" className={labelClass}>Nhật ký — tùy chọn</label>
              <textarea id="photo-note" rows={2} maxLength={MAX_NOTE} value={note} onChange={e => setNote(e.target.value)} placeholder="Hôm nay thấy thế nào, ăn tập ra sao..." className={`${inputClass} resize-none`} />
            </div>
          </div>
          <button type="button" onClick={save} disabled={!draft || saving} className="min-h-11 w-full cursor-pointer rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">
            {saving ? 'Đang tải ảnh lên...' : 'Lưu ảnh'}
          </button>
          <p className="text-xs text-muted-foreground">Ảnh được lưu trên ImgBB như ảnh món ăn. Chụp cùng góc, cùng ánh sáng mỗi lần để so sánh chính xác hơn.</p>
        </section>

        {/* the selected photo */}
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 xl:col-span-7 xl:row-span-2">
          {selected ? (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex items-start justify-center rounded-xl bg-inset">
                <img src={full?.id === selected.id ? full.image : selected.thumb} alt={`Ảnh tiến độ ngày ${formatDateVi(selected.date)}`} className="max-h-[32rem] w-full rounded-xl object-contain" />
              </div>
              <div className="flex min-w-0 flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold">{formatDateVi(selected.date)}</h2>
                  <button type="button" onClick={() => remove(selected)} aria-label={`Xóa ảnh ngày ${selected.date}`} className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                    <Trash2 className="size-4" />
                  </button>
                </div>
                {selected.note && <p className="whitespace-pre-line text-sm">{selected.note}</p>}
                <div className="space-y-2 rounded-xl bg-inset p-3">
                  <p className="eyebrow flex items-center gap-1.5"><Sparkles className="size-4" aria-hidden /> Nhận xét của AI</p>
                  {selected.review
                    ? <p className="whitespace-pre-line text-sm leading-relaxed">{selected.review}</p>
                    : <p className="text-sm text-muted-foreground">Chưa có nhận xét. AI sẽ so sánh với ảnh trước đó và số đo của bạn.</p>}
                  <button type="button" onClick={() => review(selected)} disabled={reviewing} className="flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary/15 px-3 text-sm font-semibold text-foreground hover:bg-primary/25 disabled:cursor-not-allowed disabled:opacity-60">
                    {reviewing ? <><Loader2 className="size-4 animate-spin" aria-hidden /> AI đang xem ảnh…</> : selected.review ? 'Nhận xét lại' : 'AI nhận xét'}
                  </button>
                  <p className="text-xs text-muted-foreground">Khi bấm, ảnh này và ảnh trước đó được gửi đến Gemini (Google) để phân tích.</p>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState icon={<Images className="size-6" aria-hidden />} title="Chưa có ảnh nào" hint="Ảnh đầu tiên sẽ là mốc để so sánh về sau." />
          )}
        </section>

        {/* the diary */}
        {photos.length > 0 && (
          <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 xl:col-span-5">
            <h2 className="mb-3 text-lg font-bold">Nhật ký ảnh ({photos.length})</h2>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {photos.map(p => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    aria-pressed={p.id === selected?.id}
                    aria-label={`Ảnh ngày ${formatDateVi(p.date)}${p.review ? ', có nhận xét AI' : ''}`}
                    className={`relative block w-full cursor-pointer overflow-hidden rounded-xl border-2 ${p.id === selected?.id ? 'border-primary' : 'border-transparent'}`}
                  >
                    <img src={p.thumb} alt="" className="aspect-[3/4] w-full object-cover" />
                    <span aria-hidden className="absolute inset-x-0 bottom-0 bg-black/60 px-1 py-0.5 text-center text-xs font-semibold text-white">{formatDateVi(p.date)}</span>
                    {p.review && <Sparkles className="absolute right-1 top-1 size-4 text-white drop-shadow" aria-hidden />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </AppShell>
  );
}
