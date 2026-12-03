'use client';
import { useState } from 'react';
import Link from 'next/link';
import { BarChart3, ChevronDown, Dumbbell, Flame, Scale, TrendingUp } from 'lucide-react';
import { calcEnergyPlan, calcLeanMass, goalTargets, usableBodyFat, type BodyProfile } from '@/utils/nutritionCalc';

const signed = (n: number) => `${n > 0 ? '+' : ''}${n}`;

const FORMULA_LABEL = { mifflin: 'Mifflin-St Jeor', katch: 'Katch-McArdle (theo % mỡ)' } as const;

/** BMR / TDEE, the calorie plan of the goal and pace, and body composition when a body fat is known. */
export default function MetabolismCard({ profile }: { profile: BodyProfile }) {
  const plan = calcEnergyPlan(profile);
  const byGoal = goalTargets(profile);
  const bodyFat = usableBodyFat(profile.bodyFat);
  const lean = calcLeanMass(profile.weight, bodyFat);
  // folded on a phone (a long card of numbers), open from md up; this card only mounts on the client, so reading the screen here is safe
  const [open, setOpen] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(min-width: 768px)').matches);

  return (
    <details open={open} onToggle={e => setOpen(e.currentTarget.open)} aria-labelledby="metabolism-title" className="bg-card border border-border rounded-2xl p-4 md:p-5 space-y-3">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 pb-1 [&::-webkit-details-marker]:hidden">
        <h3 id="metabolism-title" className="text-lg font-bold text-foreground flex items-center gap-2"><BarChart3 className="size-5 text-muted-foreground" aria-hidden="true" /> Chỉ Số Chuyển Hóa</h3>
        <span className="flex items-center gap-2">
          <Link href="/profile" className="inline-block py-2 -my-2 text-sm text-muted-foreground hover:text-foreground hover:underline">Cập nhật Hồ sơ ↗</Link>
          <ChevronDown className={`size-4 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </span>
      </summary>

      {!plan || !byGoal ? (
        <p className="text-sm text-muted-foreground">Cần đủ tuổi, chiều cao và cân nặng trong hồ sơ để tính BMR, TDEE và mục tiêu calo.</p>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-inset p-3.5 rounded-xl">
              <span className="text-xs text-muted-foreground block">Chiều cao / Cân nặng</span>
              <strong className="text-foreground text-base font-semibold mt-0.5 block">{profile.height} cm / {profile.weight} kg</strong>
            </div>
            <div className="bg-inset p-3.5 rounded-xl">
              <span className="text-xs text-muted-foreground block">Mục tiêu</span>
              <strong className="text-foreground text-base font-semibold mt-0.5 block">{plan.goal || 'Giữ dáng'}{plan.pace ? ` · ${plan.pace}` : ''}</strong>
            </div>
          </div>

          <div data-testid="energy-plan" className="bg-inset p-3.5 rounded-xl space-y-1.5 text-sm">
            <h4 className="eyebrow flex items-center gap-2 pb-1"><TrendingUp className="size-4 text-primary" aria-hidden="true" /> Kế hoạch của bạn</h4>
            <div className="flex justify-between"><span className="text-muted-foreground">Calo mục tiêu</span><strong>{plan.target} kcal/ngày</strong></div>
            <div className="flex justify-between"><span className="text-muted-foreground">So với TDEE</span><strong>{signed(plan.delta)} kcal</strong></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Thay đổi dự kiến</span><strong>{signed(plan.weeklyChangeKg)} kg/tuần</strong></div>
            {plan.weeksToGoal !== null && (
              <div className="flex justify-between"><span className="text-muted-foreground">Đến {profile.targetWeight} kg</span><strong>khoảng {plan.weeksToGoal} tuần</strong></div>
            )}
            <p className="text-xs text-muted-foreground pt-1">Ước tính theo 7700 kcal/kg; trang Cơ thể sẽ hiệu chỉnh theo xu hướng cân thực tế.</p>
          </div>

          <div className="bg-inset p-3.5 rounded-xl space-y-1.5">
            <h4 className="eyebrow pb-1">Calo theo từng mục tiêu{plan.pace ? ` (tốc độ ${plan.pace.toLowerCase()})` : ''}</h4>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="flex items-center gap-2 text-muted-foreground"><Dumbbell className="size-4 text-success" aria-hidden="true" /> Tăng cơ</span><strong>{byGoal['Tăng cơ']} kcal</strong></div>
              <div className="flex justify-between"><span className="flex items-center gap-2 text-muted-foreground"><Flame className="size-4 text-pr" aria-hidden="true" /> Giảm mỡ</span><strong>{byGoal['Giảm mỡ']} kcal</strong></div>
              <div className="flex justify-between"><span className="flex items-center gap-2 text-muted-foreground"><Scale className="size-4 text-warning" aria-hidden="true" /> Giữ dáng</span><strong>{byGoal['Giữ dáng']} kcal</strong></div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-inset p-3.5 rounded-xl text-center">
              <span className="text-xs text-muted-foreground block">BMR</span>
              <strong className="text-foreground font-display text-2xl font-bold">{plan.bmr.toLocaleString()}</strong>
              <span className="text-xs text-muted-foreground block">kcal/ngày</span>
            </div>
            <div className="bg-inset p-3.5 rounded-xl text-center">
              <span className="text-xs text-muted-foreground block">TDEE</span>
              <strong className="text-foreground font-display text-2xl font-bold">{plan.tdee.toLocaleString()}</strong>
              <span className="text-xs text-muted-foreground block">kcal/ngày</span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground" data-testid="bmr-formula">BMR theo công thức {FORMULA_LABEL[plan.formula]}.</p>

          {lean !== null && bodyFat !== null && (
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-inset p-3.5 rounded-xl text-center">
                <span className="text-xs text-muted-foreground block">Khối nạc</span>
                <strong className="text-foreground font-display text-2xl font-bold">{lean} kg</strong>
              </div>
              <div className="bg-inset p-3.5 rounded-xl text-center">
                <span className="text-xs text-muted-foreground block">Khối mỡ ({bodyFat}%)</span>
                <strong className="text-foreground font-display text-2xl font-bold">{Math.round((Number(profile.weight) - lean) * 10) / 10} kg</strong>
              </div>
            </div>
          )}
        </div>
      )}
    </details>
  );
}
