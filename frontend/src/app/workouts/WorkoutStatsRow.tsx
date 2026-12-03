'use client';
import { Flame } from 'lucide-react';
import ProgressBar from '@/components/ui/ProgressBar';
import type { Routine } from '@/types/domain';

interface WorkoutStatsRowProps {
  activeRoutine: Routine | undefined;
  isWorkoutSaved: boolean;
  progressPercent: number;
  streakDays: number;
}

const tile = 'flex min-w-0 flex-col justify-center gap-1 rounded-2xl border border-border bg-card p-3 sm:p-4';

/** Today's progress, the routine in use and the streak. */
export default function WorkoutStatsRow({
  activeRoutine,
  isWorkoutSaved,
  progressPercent,
  streakDays,
}: WorkoutStatsRowProps) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3 xl:col-span-5">
      <div className={tile}>
        <span className="eyebrow truncate">Tiến độ</span>
        <span className="truncate font-display text-xl font-bold sm:text-2xl">{isWorkoutSaved ? `${progressPercent}%` : 'Chọn bài...'}</span>
        <ProgressBar value={progressPercent} max={100} label="Tiến độ buổi tập" />
      </div>

      <div className={tile}>
        <span className="eyebrow truncate">Lịch tập</span>
        <span className="truncate text-sm font-semibold sm:text-base">{activeRoutine?.name || 'Push-Pull-Leg'}</span>
      </div>

      <div className={tile}>
        <span className="eyebrow truncate">Chuỗi ngày tập</span>
        <span className="flex items-center gap-1.5 font-display text-xl font-bold sm:text-2xl">
          <Flame className="size-5 shrink-0 text-pr" aria-hidden />
          <span className="truncate">{streakDays} ngày</span>
        </span>
      </div>
    </div>
  );
}
