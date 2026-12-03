'use client';
import { useEffect } from 'react';
import { normalizeMuscleId, MUSCLE_NAMES_VI } from './utils';
import { Info, Library, Lock, Plus, Search, X } from 'lucide-react';
import type { DetailExercise, WorkoutExercise } from './types';

interface ExerciseLibraryProps {
  currentSelectedIds: string[];
  filteredLibraryExercises: WorkoutExercise[];
  handleAddExerciseFromLibrary: (exId: string) => void;
  isWorkoutSaved: boolean;
  librarySearchTerm: string;
  selectedMuscle: string | null;
  setLibrarySearchTerm: (value: string) => void;
  setSelectedDetailExercise: (value: DetailExercise | null) => void;
  /** `panel` is the column on a wide screen; `sheet` is the bottom sheet opened from "Thêm bài tập" on a phone */
  variant?: 'panel' | 'sheet';
  onClose?: () => void;
}

export default function ExerciseLibrary({
  currentSelectedIds,
  filteredLibraryExercises,
  handleAddExerciseFromLibrary,
  isWorkoutSaved,
  librarySearchTerm,
  selectedMuscle,
  setLibrarySearchTerm,
  setSelectedDetailExercise,
  variant = 'panel',
  onClose,
}: ExerciseLibraryProps) {
  const isSheet = variant === 'sheet';

  useEffect(() => {
    if (!isSheet) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isSheet, onClose]);

  const content = (
    <>
      <div className="flex flex-col gap-3">
        <h3 className="text-lg font-bold flex items-center gap-2">
          <Library className="size-5 shrink-0 text-muted-foreground" aria-hidden /> {selectedMuscle ? `Thư viện bài tập: ${MUSCLE_NAMES_VI[normalizeMuscleId(selectedMuscle)] || selectedMuscle}` : 'Thư viện bài tập (Tất cả)'}
        </h3>

        {/* Real-time Exercise Search Input */}
        <div className="relative w-full">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="text"
            inputMode="search"
            placeholder="Tìm tên bài tập, dụng cụ..."
            value={librarySearchTerm}
            onChange={(e) => setLibrarySearchTerm(e.target.value)}
            aria-label="Tìm bài tập"
            className="min-h-10 w-full pl-9 pr-3 bg-inset border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
          />
        </div>
      </div>

      <div className={`space-y-2 overflow-y-auto pr-2 custom-scrollbar ${isSheet ? 'max-h-[55dvh]' : 'max-h-[380px] xl:max-h-none xl:min-h-0 xl:flex-1'}`}>
        {filteredLibraryExercises.length > 0 ? (
          filteredLibraryExercises.map(ex => {
            const isAlreadySelected = currentSelectedIds.includes(ex.id);

            return (
              <div key={ex.id} className="p-3 rounded-xl bg-inset flex items-center justify-between hover:bg-surface-elevated transition-colors group gap-3">
                <div className="space-y-1 overflow-hidden">
                  <span
                    onClick={() => setSelectedDetailExercise(ex)}
                    className="font-semibold text-sm text-foreground hover:underline cursor-pointer flex items-center gap-1.5 truncate"
                    title="Bấm để xem hướng dẫn & chi tiết bài tập"
                  >
                    <span className="truncate">{ex.name}</span>
                    <Info className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground">{MUSCLE_NAMES_VI[ex.normMuscle] || ex.muscle}</span>
                    <span className="text-muted-foreground" aria-hidden>·</span>
                    <span className="text-muted-foreground">{ex.equipment || 'Tạ / Máy'}</span>
                  </div>
                </div>

                <button
                  onClick={() => handleAddExerciseFromLibrary(ex.id)}
                  disabled={isAlreadySelected || isWorkoutSaved}
                  aria-label={isAlreadySelected || isWorkoutSaved ? undefined : 'Thêm bài này'}
                  className={`inline-flex min-h-10 items-center gap-1 px-3 rounded-lg text-sm font-semibold transition-colors shrink-0 ${isAlreadySelected || isWorkoutSaved
                      ? 'text-muted-foreground cursor-not-allowed'
                      : 'bg-primary/15 text-primary hover:bg-primary/25 cursor-pointer'
                    }`}
                >
                  {isAlreadySelected ? 'Đã thêm' : isWorkoutSaved ? <><Lock className="size-3.5" aria-hidden /> Đã chốt</> : <><Plus className="size-4" aria-hidden />Thêm</>}
                </button>
              </div>
            );
          })
        ) : (
          <div className="p-6 text-center border border-dashed border-border rounded-xl text-muted-foreground text-sm">
            {librarySearchTerm
              ? `Không tìm thấy bài tập nào khớp từ khóa "${librarySearchTerm}"`
              : selectedMuscle
                ? `Chưa có bài tập nào thuộc nhóm cơ ${MUSCLE_NAMES_VI[normalizeMuscleId(selectedMuscle)] || selectedMuscle}.`
                : 'Không có bài tập nào.'}
          </div>
        )}
      </div>
    </>
  );

  if (isSheet) {
    return (
      <div className="fixed inset-0 z-[60] xl:hidden">
        <button type="button" aria-label="Đóng" className="absolute inset-0 bg-black/60" onClick={onClose} />
        <div role="dialog" aria-modal="true" aria-label="Thư viện bài tập" className="absolute inset-x-0 bottom-0 max-h-[88dvh] space-y-3 overflow-y-auto rounded-t-3xl border-t border-border bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl">
          <div className="flex justify-end">
            <button type="button" aria-label="Đóng thư viện" onClick={onClose} className="inline-flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-surface-elevated cursor-pointer">
              <X className="size-5" aria-hidden />
            </button>
          </div>
          {content}
        </div>
      </div>
    );
  }

  return (
    <div className="hidden bg-card border border-border rounded-2xl p-4 sm:p-5 space-y-3 xl:col-span-4 xl:flex xl:min-h-0 xl:flex-col">
      {content}
    </div>
  );
}
