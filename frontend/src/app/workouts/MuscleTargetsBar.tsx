'use client';
import type { Dispatch, SetStateAction } from 'react';
import { AlertTriangle, Check } from 'lucide-react';
import { normalizeMuscleId, MUSCLE_NAMES_VI } from './utils';
import type { RoutineDay } from '@/types/domain';
import type { ActiveExercise } from './types';

interface MuscleTargetsBarProps {
  activeRoutineId: string;
  activeSelectedExercises: ActiveExercise[];
  effectiveTargets: { id: string; label: string; count: number; }[];
  safeDayIndex: number;
  selectedMuscle: string | null;
  setSelectedMuscle: Dispatch<SetStateAction<string | null>>;
  sortedSchedule: RoutineDay[];
}

export default function MuscleTargetsBar({
  activeRoutineId,
  activeSelectedExercises,
  effectiveTargets,
  safeDayIndex,
  selectedMuscle,
  setSelectedMuscle,
  sortedSchedule,
}: MuscleTargetsBarProps) {
  return (
    <>
      <div>
        <p className="eyebrow mb-2">Nhóm cơ hôm nay · chọn để lọc thư viện</p>
        {effectiveTargets.length > 0 && activeRoutineId !== 'none' ? (
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 md:flex-wrap md:overflow-visible">
            {effectiveTargets.map((target, index) => {
              const normTargetId = normalizeMuscleId(target.id);
              const targetCount = target.count || 2;
              const currentCount = activeSelectedExercises.filter(ex => ex.normMuscle === normTargetId).length;
              const isExceeded = currentCount > targetCount;
              const isMatched = currentCount === targetCount;

              return (
                <button
                  key={`${target.id}-${index}`}
                  onClick={() => setSelectedMuscle(selectedMuscle === normTargetId ? null : normTargetId)}
                  aria-pressed={selectedMuscle === normTargetId}
                  className={`relative flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors cursor-pointer ${selectedMuscle === normTargetId
                      ? 'bg-primary/15 text-foreground ring-1 ring-primary/50'
                      : 'bg-secondary text-foreground hover:bg-muted'
                    }`}
                >
                  <span>{MUSCLE_NAMES_VI[normTargetId] || MUSCLE_NAMES_VI[target.id] || target.id}</span>

                  <span className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${isExceeded ? 'text-destructive' : isMatched ? 'text-success' : 'text-muted-foreground'}`}>
                    {currentCount}/{targetCount} bài
                    {isExceeded ? <AlertTriangle className="size-3.5" aria-label="Vượt mục tiêu" /> : isMatched ? <><Check className="size-3.5" strokeWidth={3} aria-hidden /><span className="sr-only">đủ</span></> : null}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          sortedSchedule[safeDayIndex]?.name === 'Nghỉ ngơi' ? (
            <p className="text-sm text-muted-foreground">Hôm nay là ngày nghỉ, hãy để cơ thể phục hồi nhé!</p>
          ) : (
            <p className="text-sm text-muted-foreground">Hôm nay không có nhóm cơ nào được lên lịch.</p>
          )
        )}
      </div>
    </>
  );
}
