'use client';
import type { Dispatch, SetStateAction } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface NutritionDateBarProps {
  changeDateByDays: (days: number) => void;
  selectedDate: string;
  setSelectedDate: Dispatch<SetStateAction<string>>;
  todayStr: string;
}

const stepButton = 'inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer';

/** Day picker in the header: previous / date / next, and a way back to today when another day is open. */
export default function NutritionDateBar({
  changeDateByDays,
  selectedDate,
  setSelectedDate,
  todayStr,
}: NutritionDateBarProps) {
  const isToday = selectedDate === todayStr;
  return (
    <div className="flex items-center gap-1 self-start rounded-xl border border-border bg-inset p-1">
      <button onClick={() => changeDateByDays(-1)} aria-label="Xem ngày trước" title="Xem ngày trước" className={stepButton}>
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <input
        type="date"
        value={selectedDate}
        aria-label="Chọn ngày"
        onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
        className="min-h-10 rounded-lg bg-transparent px-2 text-sm font-semibold text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
      />
      {isToday && <span className="whitespace-nowrap px-1 text-xs font-medium text-muted-foreground">Hôm nay</span>}
      <button onClick={() => changeDateByDays(1)} aria-label="Xem ngày sau" title="Xem ngày sau" className={stepButton}>
        <ChevronRight className="size-5" aria-hidden />
      </button>
      {!isToday && (
        <button
          onClick={() => setSelectedDate(todayStr)}
          className="min-h-10 whitespace-nowrap rounded-lg bg-secondary px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted cursor-pointer"
        >
          Về hôm nay
        </button>
      )}
    </div>
  );
}
