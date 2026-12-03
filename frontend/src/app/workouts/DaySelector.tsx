'use client';
import { CalendarDays } from 'lucide-react';
import type { RoutineDay } from '@/types/domain';

interface DaySelectorProps {
  activeRoutineId: string;
  handleSelectDayTab: (index: number) => void;
  realTodayString: string;
  realTodayWorkout: RoutineDay | undefined;
  safeDayIndex: number;
  sortedSchedule: RoutineDay[];
}

/** The days of the routine; the selected one is filled, today carries a dot and the word "Hôm nay". */
export default function DaySelector({
  activeRoutineId,
  handleSelectDayTab,
  realTodayString,
  realTodayWorkout,
  safeDayIndex,
  sortedSchedule,
}: DaySelectorProps) {
  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4 xl:col-span-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <CalendarDays className="size-5 text-muted-foreground" aria-hidden /> Lịch tập theo ngày
        </h2>
        <p className="text-sm text-muted-foreground">
          Hôm nay: <span className="font-semibold text-foreground">
            {realTodayWorkout ? `${realTodayWorkout.day} - ${realTodayWorkout.name}` : realTodayString}
          </span>
        </p>
      </div>

      {sortedSchedule.length > 0 && activeRoutineId !== 'none' && (
        <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 sm:overflow-visible">
          {sortedSchedule.map((dayObj, index) => {
            const isRealToday = dayObj.day === realTodayString;
            const isActive = safeDayIndex === index;
            return (
              <button
                key={index}
                onClick={() => handleSelectDayTab(index)}
                aria-pressed={isActive}
                className={`flex min-h-14 min-w-[104px] shrink-0 snap-start flex-col items-center justify-center rounded-xl px-3 py-2 text-xs transition-colors sm:min-w-0 sm:flex-1 sm:shrink cursor-pointer ${isActive
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
              >
                {isRealToday && (
                  <span className={`mb-0.5 flex items-center gap-1 whitespace-nowrap text-xs font-semibold ${isActive ? '' : 'text-primary'}`}>
                    <span className={`size-1.5 rounded-full ${isActive ? 'bg-primary-foreground' : 'bg-primary'}`} aria-hidden />Hôm nay
                  </span>
                )}
                <span className="font-semibold">{dayObj.day}</span>
                <span className="line-clamp-1 max-w-full text-center leading-tight opacity-80">{dayObj.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
