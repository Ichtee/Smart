'use client';
import ProgressBar from '@/components/ui/ProgressBar';
import { macroTargets, sumMacros, type BodyProfile } from '@/utils/nutritionCalc';
import type { MealItem } from './types';

interface Props {
  meals: Record<string, MealItem[]>;
  targetCalories: number;
  profile?: BodyProfile | null;
}

const MACROS = [
  { key: 'protein', label: 'Protein', dot: 'bg-protein' },
  { key: 'carbs', label: 'Carb', dot: 'bg-carb' },
  { key: 'fat', label: 'Chất béo', dot: 'bg-fat' },
] as const;

/**
 * Protein / carb / fat eaten today against the targets for the profile (protein by g/kg and goal,
 * fat 25 %, carbs the rest; see macroTargets). Bars, so the three can be compared at a glance.
 */
export default function MacroSummary({ meals, targetCalories, profile }: Props) {
  const eaten = sumMacros(Object.values(meals).flat());
  const target = macroTargets(targetCalories, profile);
  return (
    <section aria-label="Dinh dưỡng đa lượng" className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5 xl:col-span-5">
      <h2 className="text-lg font-bold">Protein · Carb · Chất béo</h2>
      <div className="flex flex-1 flex-col justify-center gap-5">
        {MACROS.map(m => (
          <div key={m.key}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 font-medium text-muted-foreground">
                <span className={`size-2.5 rounded-full ${m.dot}`} aria-hidden="true" />{m.label}
              </span>
              <span>
                <span className="font-display text-xl font-bold text-foreground">{Math.round(eaten[m.key])}</span>
                <span className="text-muted-foreground"> / {target[m.key]} g</span>
              </span>
            </div>
            <ProgressBar value={eaten[m.key]} max={target[m.key]} label={`${m.label} hôm nay`} colorClass={m.dot} className="mt-1.5" />
          </div>
        ))}
      </div>
      {eaten.estimatedCalories > 0 && (
        <p className="text-xs text-muted-foreground" data-testid="macro-estimate-note">
          ≈ Gồm {eaten.estimatedCalories} kcal từ món chưa có thông tin macro (ước tính theo tỷ lệ 30/50/20).
        </p>
      )}
    </section>
  );
}
