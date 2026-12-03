'use client';
import { ChevronDown } from 'lucide-react';
import type { Routine } from '@/types/domain';

interface WorkoutTopBarProps {
  activeRoutineId: string;
  handleRoutineChange: (newId: string) => void;
  routinesMap: Record<string, Routine>;
}

/** The routine picker in the page header. */
export default function WorkoutTopBar({
  activeRoutineId,
  handleRoutineChange,
  routinesMap,
}: WorkoutTopBarProps) {
  return (
    <label className="relative flex w-full items-center sm:w-auto">
      <span className="sr-only">Lịch tập đang chọn</span>
      <select
        value={activeRoutineId}
        onChange={(e) => handleRoutineChange(e.target.value)}
        aria-label="Lịch tập đang chọn"
        className="min-h-10 w-full appearance-none rounded-xl border border-border bg-inset py-2 pl-3 pr-9 text-sm font-semibold text-foreground focus:border-primary focus:outline-none cursor-pointer sm:w-64"
      >
        {Object.values(routinesMap).map(r => (
          <option key={r.id} value={r.id}>{r.name}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted-foreground" aria-hidden />
    </label>
  );
}
