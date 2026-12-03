'use client';
import { useState } from 'react';
import { describeError } from '@/utils/api';
import { postAi } from '@/utils/ai';
import { Loader2, Paperclip, Sparkles, X } from 'lucide-react';
import type { RoutineSource } from './routineDraft';

interface Props {
  /** Receives the generated routine (not saved yet) */
  onGenerated: (routine: RoutineSource) => void;
  onCancel: () => void;
}

const DAY_OPTIONS = [1, 2, 3, 4, 5, 6];
const MAX_SOURCE_TEXT = 20000;
const MAX_FILE_BYTES = 4 * 1024 * 1024;
const BINARY_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

const readDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});

const EQUIPMENT = [
  { value: 'gym', label: 'Phòng gym' },
  { value: 'dumbbells', label: 'Tạ đơn tại nhà' },
  { value: 'bodyweight', label: 'Không dụng cụ' },
];

export default function AiRoutineForm({ onGenerated, onCancel }: Props) {
  const [daysPerWeek, setDaysPerWeek] = useState(3);
  const [equipment, setEquipment] = useState('gym');
  const [notes, setNotes] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [sourceFile, setSourceFile] = useState<{ name: string; dataUrl: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const generate = async () => {
    if (pending) return;
    setPending(true);
    setError('');
    try {
      const { routine } = await postAi<{ routine: RoutineSource }>('/api/ai/routine', {
        daysPerWeek, equipment, notes: notes.trim(),
        ...(sourceText.trim() && { sourceText: sourceText.trim() }),
        ...(sourceFile && { sourceFile: sourceFile.dataUrl }),
      });
      onGenerated(routine);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setPending(false);
    }
  };

  // PDF/photos go to the AI as-is; text files are read into the text box so the user can see and edit them
  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    if (file.size > MAX_FILE_BYTES) return setError('File tối đa 4 MB.');
    try {
      if (BINARY_TYPES.includes(file.type)) {
        setSourceFile({ name: file.name, dataUrl: await readDataUrl(file) });
      } else if (file.type.startsWith('text/') || /\.(txt|md|csv)$/i.test(file.name)) {
        setSourceText((await file.text()).slice(0, MAX_SOURCE_TEXT));
      } else {
        setError('Chỉ hỗ trợ PDF, ảnh (jpg/png/webp) hoặc file văn bản (txt/md/csv).');
      }
    } catch {
      setError('Không đọc được file.');
    }
  };

  const hasSource = Boolean(sourceFile) || sourceText.trim() !== '';

  return (
    <section aria-label="Tạo lịch tập bằng AI" className="bg-card border border-border rounded-2xl p-5 sm:p-6 space-y-4">
      <h2 className="text-lg font-bold flex items-center gap-2">
        <Sparkles className="size-5 text-primary" /> Tạo lịch tập bằng AI
      </h2>

      <div className="space-y-2">
        <label htmlFor="ai-routine-source" className="eyebrow block">Lịch tập có sẵn (tùy chọn)</label>
        <textarea
          id="ai-routine-source"
          aria-label="Lịch tập có sẵn"
          value={sourceText}
          maxLength={MAX_SOURCE_TEXT}
          rows={4}
          onChange={e => setSourceText(e.target.value)}
          placeholder={'Dán lịch tập của bạn, VD:\nThứ 2 - Ngực: Bench press 4x8, Incline DB press 3x10...\nAI sẽ dùng bài tương ứng trong thư viện, bài không có sẽ được thay bằng bài tương tự kèm ghi chú.'}
          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
        />
        <div className="flex flex-wrap items-center gap-2">
          <label className="px-3 py-1.5 rounded-full border border-border text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:border-primary">
            <Paperclip className="size-3.5" aria-hidden="true" /> Tải file lên
            <input
              type="file"
              aria-label="Tải file lịch tập"
              accept=".pdf,.txt,.md,.csv,image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={e => { void pickFile(e.target.files?.[0]); e.target.value = ''; }}
            />
          </label>
          {sourceFile && (
            <span className="text-xs flex items-center gap-1 bg-secondary rounded-full pl-3 pr-1 py-1">
              {sourceFile.name}
              <button type="button" aria-label={`Bỏ file ${sourceFile.name}`} onClick={() => setSourceFile(null)} className="p-0.5 cursor-pointer">
                <X className="size-3.5" />
              </button>
            </span>
          )}
          <span className="text-xs text-muted-foreground">PDF, ảnh hoặc txt, tối đa 4 MB</span>
        </div>
      </div>

      <div className="space-y-2">
        <p className="eyebrow">Số buổi tập mỗi tuần{hasSource && ' (nếu lịch có sẵn không ghi rõ)'}</p>
        <div className="flex flex-wrap gap-2">
          {DAY_OPTIONS.map(n => (
            <button
              key={n}
              type="button"
              aria-label={`${n} ngày`}
              aria-pressed={daysPerWeek === n}
              onClick={() => setDaysPerWeek(n)}
              className={`size-10 rounded-xl border text-sm font-bold cursor-pointer ${daysPerWeek === n ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:border-primary'}`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <label className="block space-y-2">
        <span className="eyebrow">Dụng cụ</span>
        <select
          aria-label="Dụng cụ"
          value={equipment}
          onChange={e => setEquipment(e.target.value)}
          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
        >
          {EQUIPMENT.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>

      <label className="block space-y-2">
        <span className="eyebrow">Ghi chú (tùy chọn)</span>
        <textarea
          aria-label="Ghi chú"
          value={notes}
          maxLength={300}
          rows={2}
          onChange={e => setNotes(e.target.value)}
          placeholder="VD: đau vai trái, muốn tập thân dưới nhiều hơn"
          className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm"
        />
      </label>

      {error && <p role="alert" className="text-xs font-semibold text-destructive">{error}</p>}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={generate}
          disabled={pending}
          className="px-5 py-2.5 rounded-full bg-primary text-primary-foreground font-semibold text-sm flex items-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          {pending ? <><Loader2 className="size-4 animate-spin" /> Đang tạo…</> : 'Tạo lịch'}
        </button>
        <button type="button" onClick={onCancel} className="px-5 py-2.5 rounded-full border border-border text-sm font-semibold cursor-pointer">
          Hủy
        </button>
      </div>
    </section>
  );
}
