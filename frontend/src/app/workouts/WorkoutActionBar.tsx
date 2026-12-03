'use client';
import { Lock, Pencil, Play, RotateCcw } from 'lucide-react';
import type { RoutineDay } from '@/types/domain';

interface WorkoutActionBarProps {
  currentTabWorkout: RoutineDay | null;
  handleResetToTemplate: () => void;
  handleSaveWorkout: () => void;
  handleUnlockWorkout: () => void;
  isWorkoutSaved: boolean;
}

const secondary = 'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer';

/** The day's title, and the one action that matters now: lock the plan in, or unlock it to edit. */
export default function WorkoutActionBar({
  currentTabWorkout,
  handleResetToTemplate,
  handleSaveWorkout,
  handleUnlockWorkout,
  isWorkoutSaved,
}: WorkoutActionBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="min-w-0 text-lg font-bold">
        <span className="hidden sm:inline">Bài tập · </span>
        <span>{currentTabWorkout?.day} ({currentTabWorkout?.name})</span>
      </h2>

      <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
        {!isWorkoutSaved && currentTabWorkout?.exercises && currentTabWorkout.exercises.length > 0 && (
          <button onClick={handleResetToTemplate} title="Khôi phục danh sách bài tập về lịch gốc mặc định" className={secondary}>
            <RotateCcw className="size-4" aria-hidden /> Khôi phục lịch gốc
          </button>
        )}

        {isWorkoutSaved ? (
          <>
            <span className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-success/10 px-3 text-sm font-semibold text-success">
              <Lock className="size-4" aria-hidden /> Đã chốt lịch
            </span>
            <button onClick={handleUnlockWorkout} className={secondary}>
              <Pencil className="size-4" aria-hidden /> Sửa lại
            </button>
          </>
        ) : (
          <button
            onClick={handleSaveWorkout}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:brightness-110 active:scale-[0.98] cursor-pointer sm:w-auto"
          >
            <Play className="size-4 fill-current" aria-hidden /> Lưu & bắt đầu tập
          </button>
        )}
      </div>
    </div>
  );
}
