'use client';
import { useEffect, useMemo, useState } from 'react';
import useSWR from 'swr';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { apiFetch, describeError } from '@/utils/api';
import { fetcher, refreshProfile, useProfile, isUnauthorizedError } from '@/hooks/useApi';
import { toDateStr, todayStr } from '@/utils/dateUtils';
import { formatDateVi, metricBody, summarize, validateMetricForm, type BodyMetric } from '@/utils/bodyMetrics';
import BodyChart from './BodyChart';
import CalorieAdvicePanel from './CalorieAdvicePanel';
import BodyCompositionCard from './BodyCompositionCard';
import { navyBodyFat } from '@/utils/bodyFat';
import { Scale, Trash2, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useConfirm } from '@/components/ui/feedback';

const HISTORY_DAYS = 180;

export default function BodyPage() {
  const confirm = useConfirm();
  const router = useRouter();
  const today = todayStr();
  const range = useMemo(() => {
    const from = new Date();
    from.setDate(from.getDate() - (HISTORY_DAYS - 1));
    return { from: toDateStr(from), to: today };
  }, [today]);

  const { data, error, isLoading, mutate } = useSWR<BodyMetric[]>(
    `/api/body-metrics?from=${range.from}&to=${range.to}`,
    fetcher,
    { revalidateOnFocus: false, shouldRetryOnError: false }
  );
  const metrics = useMemo(() => data ?? [], [data]);
  const summary = summarize(metrics);
  const { profile } = useProfile();

  const [date, setDate] = useState(today);
  const [form, setForm] = useState({ weight: '', bodyFat: '', waist: '', neck: '', hip: '' });
  // body fat is computed from the circumferences (US Navy) unless the user has a reading from a device
  const [fromDevice, setFromDevice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (isUnauthorizedError(error)) {
      localStorage.removeItem('token');
      router.push('/login');
    }
  }, [error, router]);

  // Start the form from the most recent weight (people change it by a kilo or two)
  const [prefilled, setPrefilled] = useState(false);
  if (!prefilled && summary) {
    setPrefilled(true);
    setForm(f => (f.weight ? f : { ...f, weight: String(summary.latest.weight) }));
  }

  const setField = (name: 'weight' | 'bodyFat' | 'waist' | 'neck' | 'hip') => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(f => ({ ...f, [name]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setMessage(null);
    if (!date || date > today) {
      setMessage({ text: 'Vui lòng chọn một ngày không nằm trong tương lai.', type: 'error' });
      return;
    }
    const entry = { ...form, bodyFat: fromDevice ? form.bodyFat : navyEstimate === null ? '' : String(navyEstimate) };
    const problem = validateMetricForm(entry);
    if (problem) {
      setMessage({ text: problem, type: 'error' });
      return;
    }

    setSaving(true);
    try {
      const res = await apiFetch('/api/body-metrics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(metricBody(date, entry)),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setMessage({ text: err.message || 'Lưu số đo thất bại. Vui lòng thử lại.', type: 'error' });
        return;
      }
      await Promise.all([mutate(), refreshProfile()]); // the profile weight (and so TDEE) follows the latest entry
      setMessage({ text: 'Đã lưu số đo!', type: 'success' });
      setForm(f => ({ ...f, bodyFat: '', waist: '', neck: '', hip: '' }));
    } catch (err) {
      setMessage({ text: describeError(err), type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (target: string) => {
    if (!(await confirm({ message: `Xóa số đo ngày ${target}?`, tone: 'danger' }))) return;
    setMessage(null);
    try {
      const res = await apiFetch(`/api/body-metrics?date=${target}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await Promise.all([mutate(), refreshProfile()]);
    } catch {
      setMessage({ text: 'Không xóa được số đo. Vui lòng thử lại.', type: 'error' });
    }
  };

  const history = useMemo(() => [...metrics].reverse(), [metrics]);
  const isWoman = profile?.gender === 'Nữ';
  // the formula needs the height and a gender of Nam / Nữ from the profile
  const navyMissing = !(Number(profile?.height) > 0) ? 'chiều cao' : profile?.gender !== 'Nam' && profile?.gender !== 'Nữ' ? 'giới tính Nam hoặc Nữ' : null;
  const navyFilled = form.waist.trim() !== '' && form.neck.trim() !== '' && (!isWoman || form.hip.trim() !== '');
  const navyEstimate = navyBodyFat({ gender: profile?.gender, height: profile?.height, waist: form.waist, neck: form.neck, hip: form.hip });

  if (isLoading && !data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center text-foreground font-sans">
        <Loader2 className="size-8 text-primary animate-spin" />
      </div>
    );
  }

  const changeText = summary?.change == null ? '—' : `${summary.change > 0 ? '+' : ''}${summary.change} kg`;
  const inputClass = 'w-full bg-background border border-input rounded-2xl px-4 py-2 text-sm text-foreground focus:outline-none focus:border-primary transition-colors';
  const labelClass = 'block text-sm font-medium text-muted-foreground mb-1.5';

  return (
    <AppShell
      title="Cơ thể"
      section="body"
      icon={<Scale className="size-5 text-muted-foreground" />}
      subtitle="Ghi cân nặng theo ngày để theo dõi tiến độ. Cân nặng mới nhất sẽ được dùng để tính lại mục tiêu calo của bạn."
    >
{error && !isUnauthorizedError(error) && (
            <div role="alert" className="p-4 rounded-2xl border bg-destructive/10 border-destructive/30 text-destructive text-xs font-semibold flex items-center justify-between gap-3">
              <span>Không tải được lịch sử số đo.</span>
              <button type="button" onClick={() => mutate()} className="underline cursor-pointer">Thử lại</button>
            </div>
          )}

          {message && (
            <div role={message.type === 'error' ? 'alert' : 'status'} className={`p-4 rounded-2xl border flex items-center gap-2 text-xs font-semibold ${message.type === 'success' ? 'bg-primary/10 border-primary/30 text-primary' : 'bg-destructive/10 border-destructive/30 text-destructive'}`}>
              {message.type === 'success' ? <CheckCircle2 className="size-4 shrink-0" /> : <AlertCircle className="size-4 shrink-0" />}
              <span>{message.text}</span>
            </div>
          )}

<div className="grid grid-cols-1 gap-4 xl:min-h-[34rem] xl:flex-1 xl:grid-cols-12">
<div className="flex flex-col gap-4 xl:col-span-4 xl:min-h-0 xl:overflow-y-auto">
<div className="grid grid-cols-3 gap-3">
            <div className="bg-card border border-border rounded-2xl p-3 sm:p-4">
              <p className="eyebrow">Hiện tại</p>
              <p className="mt-0.5 whitespace-nowrap font-display text-2xl font-bold sm:text-3xl">{summary ? `${summary.latest.weight} kg` : '—'}</p>
            </div>
            <div className="bg-card border border-border rounded-2xl p-3 sm:p-4">
              <p className="eyebrow">Thay đổi</p>
              <p className="mt-0.5 whitespace-nowrap font-display text-2xl font-bold sm:text-3xl" data-testid="weight-change">{changeText}</p>
            </div>
            <div className="bg-card border border-border rounded-2xl p-3 sm:p-4">
              <p className="eyebrow">Thấp / cao nhất</p>
              <p className="mt-0.5 whitespace-nowrap font-display text-2xl font-bold sm:text-3xl">{summary ? `${summary.min} / ${summary.max}` : '—'}</p>
            </div>
          </div>

<form onSubmit={handleSubmit} noValidate className="bg-card border border-border rounded-2xl p-4 sm:p-5 space-y-3">
            <h2 className="text-lg font-bold">Ghi số đo</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="body-date" className={labelClass}>Ngày</label>
                <input id="body-date" type="date" value={date} max={today} onChange={e => setDate(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="body-weight" className={labelClass}>Cân nặng (kg)</label>
                <input id="body-weight" type="number" inputMode="decimal" step="0.1" value={form.weight} onChange={setField('weight')} className={inputClass} />
              </div>
              <div>
                <label htmlFor="body-waist" className={labelClass}>Vòng eo (cm) — tùy chọn</label>
                <input id="body-waist" type="number" inputMode="decimal" step="0.1" value={form.waist} onChange={setField('waist')} className={inputClass} />
              </div>
              <div>
                <label htmlFor="body-neck" className={labelClass}>Vòng cổ (cm) — tùy chọn</label>
                <input id="body-neck" type="number" inputMode="decimal" step="0.1" value={form.neck} onChange={setField('neck')} className={inputClass} />
              </div>
              {isWoman && (
                <div>
                  <label htmlFor="body-hip" className={labelClass}>Vòng hông (cm) — tùy chọn</label>
                  <input id="body-hip" type="number" inputMode="decimal" step="0.1" value={form.hip} onChange={setField('hip')} className={inputClass} />
                </div>
              )}
            </div>
            <div className="space-y-3">
              {fromDevice ? (
                <div className="max-w-xs">
                  <label htmlFor="body-fat" className={labelClass}>Tỷ lệ mỡ từ máy đo (%)</label>
                  <input id="body-fat" type="number" inputMode="decimal" step="0.1" value={form.bodyFat} onChange={setField('bodyFat')} className={inputClass} />
                </div>
              ) : navyEstimate !== null ? (
                <p className="rounded-2xl border border-primary/30 bg-primary/10 p-3 text-xs" data-testid="navy-estimate">
                  Tỷ lệ mỡ (tính theo công thức US Navy): <strong>{navyEstimate}%</strong>, sai số khoảng ±3.5%. Giá trị này sẽ được lưu cùng số đo.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground" data-testid="navy-hint">
                  {navyMissing
                    ? `Tỷ lệ mỡ được tính từ số đo vòng, cần ${navyMissing} trong hồ sơ.`
                    : navyFilled
                      ? 'Không tính được tỷ lệ mỡ từ các số đo này. Vòng eo phải lớn hơn vòng cổ, hãy kiểm tra lại.'
                      : `Tỷ lệ mỡ được tính tự động khi nhập vòng eo (ngang rốn), vòng cổ${isWoman ? ' và vòng hông' : ''}.`}
                </p>
              )}
              <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer w-fit">
                <input
                  type="checkbox"
                  checked={fromDevice}
                  onChange={e => { setFromDevice(e.target.checked); setForm(f => ({ ...f, bodyFat: '' })); }}
                  className="size-4 accent-primary"
                />
                Tôi có số đo tỷ lệ mỡ từ máy (InBody, cân điện tử) và muốn nhập tay
              </label>
            </div>
            <p className="text-xs text-muted-foreground">Ghi lại cùng một ngày sẽ thay thế số đo của ngày đó.</p>
            <button type="submit" disabled={saving} className="px-6 py-3 rounded-full bg-primary text-primary-foreground font-semibold text-sm hover:brightness-110 disabled:opacity-50 transition-all cursor-pointer">
              {saving ? 'Đang lưu...' : 'Lưu số đo'}
            </button>
          </form>
</div>

<div className="flex flex-col gap-4 xl:col-span-5 xl:min-h-0 xl:overflow-y-auto">
<div className="bg-card border border-border rounded-2xl p-4 sm:p-5">
            <h2 className="text-lg font-bold mb-4">Cân nặng theo thời gian</h2>
            <BodyChart metrics={metrics} />
          </div>

{profile && <BodyCompositionCard metrics={metrics} gender={profile.gender} />}

{profile && <CalorieAdvicePanel metrics={metrics} profile={profile} />}
</div>

{history.length > 0 && (
            <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 xl:col-span-3 xl:flex xl:min-h-0 xl:flex-col">
              <h2 className="text-lg font-bold mb-4">Lịch sử</h2>
              <ul className="divide-y divide-border xl:min-h-0 xl:flex-1 xl:overflow-y-auto">
                {history.map(m => (
                  <li key={m.date} className="flex items-center justify-between py-2 text-sm" data-testid="history-row">
                    <span className="font-semibold">{formatDateVi(m.date)}</span>
                    <span className="flex items-center gap-4">
                      <span className="font-bold">{m.weight} kg</span>
                      {m.bodyFat != null && <span className="text-muted-foreground">{m.bodyFat}% mỡ</span>}
                      {m.waist != null && <span className="text-muted-foreground">eo {m.waist} cm</span>}
                      <button type="button" onClick={() => handleDelete(m.date)} aria-label={`Xóa số đo ngày ${m.date}`} className="inline-flex size-10 -my-2 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer">
                        <Trash2 className="size-4" />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
</div>
    </AppShell>
  );
}
