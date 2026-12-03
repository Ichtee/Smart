'use client';
import type { Dispatch, SetStateAction } from 'react';
import { Droplets, Minus, Plus, Search } from 'lucide-react';
import ProgressRing from '@/components/ui/ProgressRing';
import ProgressBar from '@/components/ui/ProgressBar';

interface NutritionSummaryCardsProps {
  calorieDeficit: number;
  caloriesConsumed: number;
  caloriesRemaining: number;
  mlPerGlass: number;
  setMlPerGlass: Dispatch<SetStateAction<number>>;
  setShowDetailModal: Dispatch<SetStateAction<boolean>>;
  targetCalories: number;
  targetWaterGlasses: number;
  waterGoalMl: number;
  tdee: number;
  updateWater: (delta: number) => void;
  waterGlasses: number;
}

const iconButton = 'inline-flex size-11 shrink-0 items-center justify-center rounded-xl transition-colors active:scale-95 cursor-pointer';

/** Today's calories (eaten vs target, what is left, the plan against TDEE) and the water tracker. */
export default function NutritionSummaryCards({
  calorieDeficit,
  caloriesConsumed,
  caloriesRemaining,
  mlPerGlass,
  setMlPerGlass,
  setShowDetailModal,
  targetCalories,
  waterGoalMl,
  tdee,
  updateWater,
  waterGlasses,
}: NutritionSummaryCardsProps) {
  const over = caloriesRemaining < 0;
  const waterMl = waterGlasses * mlPerGlass;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:contents">

      <section aria-label="Calo hôm nay" className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5 xl:col-span-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Calo hôm nay</h2>
          <button
            onClick={() => setShowDetailModal(true)}
            aria-label="Xem chi tiết"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
          >
            <Search className="size-4" aria-hidden /> <span className="hidden sm:inline">Chi tiết</span>
          </button>
        </div>

        <div className="flex items-center gap-4">
          <ProgressRing value={caloriesConsumed} max={targetCalories} label="Calo đã nạp" size={112} stroke={9} colorClass={over ? 'text-warning' : 'text-primary'}>
            <span className="font-display text-2xl font-bold leading-none">{caloriesConsumed}</span>
            <span className="text-xs text-muted-foreground">đã nạp</span>
          </ProgressRing>
          <div className="min-w-0">
            <p className="eyebrow">{over ? 'Vượt mục tiêu' : 'Còn lại'}</p>
            <p className={`font-display text-4xl font-bold leading-tight ${over ? 'text-warning' : ''}`}>
              {Math.abs(caloriesRemaining)}<span className="ml-1 text-base font-semibold text-muted-foreground">kcal</span>
            </p>
            <p className="text-sm text-muted-foreground">Mục tiêu {targetCalories} kcal</p>
          </div>
        </div>

        <p className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-inset px-3 py-2.5 text-sm text-muted-foreground">
          <span>TDEE <strong className="font-semibold text-foreground">{tdee} kcal</strong></span>
          <span aria-hidden="true">·</span>
          {calorieDeficit < 0 ? (
            <span className="font-semibold text-foreground">Thâm hụt {Math.abs(calorieDeficit)} kcal</span>
          ) : calorieDeficit > 0 ? (
            <span className="font-semibold text-foreground">Tăng {calorieDeficit} kcal</span>
          ) : (
            <span className="font-semibold text-foreground">Giữ cân</span>
          )}
        </p>
      </section>

      <section aria-label="Nước uống" className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5 xl:col-span-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Droplets className="size-5 text-fat" aria-hidden="true" />Nước uống</h2>
          <span className="text-sm text-muted-foreground">{waterGlasses} cốc</span>
        </div>

        <div>
          <p className="font-display text-4xl font-bold leading-tight">
            {waterMl}<span className="ml-1 text-base font-semibold text-muted-foreground">/ {waterGoalMl} ml</span>
          </p>
          <ProgressBar value={waterMl} max={waterGoalMl} label="Tiến độ uống nước" colorClass="bg-fat" className="mt-2" />
        </div>

        <div className="mt-auto flex items-center gap-2">
          <button onClick={() => updateWater(-1)} aria-label="Giảm một cốc nước" className={`${iconButton} bg-secondary text-foreground hover:bg-muted`}>
            <Minus className="size-5" aria-hidden="true" />
          </button>
          <label className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-inset px-3 text-sm text-muted-foreground">
            <span className="sr-only">Dung tích một cốc (ml)</span>
            <input
              type="number"
              value={mlPerGlass}
              min={50}
              max={1000}
              inputMode="numeric"
              onChange={(e) => {
                const val = Number(e.target.value);
                if (val >= 0 && val <= 1000) setMlPerGlass(val || 0);
              }}
              onBlur={() => {
                if (mlPerGlass < 50) setMlPerGlass(50);
                if (mlPerGlass > 1000) setMlPerGlass(1000);
              }}
              onKeyDown={(e) => { if (['e', 'E', '-', '+'].includes(e.key)) e.preventDefault(); }}
              className="w-14 bg-transparent text-center font-semibold text-foreground focus:outline-none"
            />
            ml/cốc
          </label>
          <button onClick={() => updateWater(1)} aria-label="Thêm một cốc nước" className={`${iconButton} bg-fat/15 text-fat hover:bg-fat/25`}>
            <Plus className="size-5" aria-hidden="true" />
          </button>
        </div>
      </section>

    </div>
  );
}
