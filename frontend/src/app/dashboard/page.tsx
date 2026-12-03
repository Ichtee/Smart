'use client';
import { useEffect, useState, useMemo, useCallback } from 'react';
import useSWR from 'swr';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { apiFetch } from '@/utils/api';
import { fetcher, useProfile, useStreak, isUnauthorizedError } from '@/hooks/useApi';
import { monthAndWeekRange, monthRange, monthKey } from '@/utils/dateUtils';
import { waterGoalMl } from '@/utils/waterGoal';
import { calcTargetCalories, macroTargets, sumMacros } from '@/utils/nutritionCalc';
import MetabolismCard from './MetabolismCard';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, ShieldCheck, Flame, Droplets, Calendar, Dumbbell, ChevronDown, ChevronUp, Trash2, CheckCircle2, Play, ClipboardList, Utensils, Target, RotateCw, Check, Camera, Sunrise, Sun, Moon, Apple, type LucideIcon } from 'lucide-react';
import Card from '@/components/ui/Card';
import ProgressRing from '@/components/ui/ProgressRing';
import ProgressBar from '@/components/ui/ProgressBar';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { useConfirm, useToast } from '@/components/ui/feedback';
import type { MealItem } from '@/app/nutrition/types';

const MUSCLE_NAMES_VI: Record<string, string> = {
  chest: 'Ngực (Chest)', 'upper-back': 'Lưng trên', 'lower-back': 'Lưng dưới', lats: 'Cơ xô (Lats)',
  trapezius: 'Cầu vai (Traps)', 'front-deltoids': 'Vai trước (Delts)', 'back-deltoids': 'Vai sau',
  biceps: 'Tay trước (Biceps)', triceps: 'Tay sau (Triceps)', forearm: 'Cẳng tay',
  quadriceps: 'Đùi trước (Quads)', hamstring: 'Đùi sau', adductor: 'Cơ khép', adductors: 'Cơ khép',
  calves: 'Bắp chân', gluteal: 'Mông (Glutes)', abs: 'Bụng (Abs)', obliques: 'Cơ liên sườn', neck: 'Cổ'
};

interface ProfileData {
  name?: string;
  role?: string;
  height?: number;
  weight?: number;
  age?: number;
  gender?: string;
  activityLevel?: string;
  goal?: string;
  goalPace?: string;
  targetWeight?: number | null;
  bodyFat?: number | null;
  calorieAdjustment?: number;
  lastActiveRoutineName?: string;
  lastActiveRoutineId?: string;
}

// What the log endpoints return for one day
interface LoggedExercise {
  name: string;
  muscle?: string;
  sets?: number;
  reps?: string | number;
  completed?: boolean;
}
interface WorkoutLogEntry {
  routineName?: string;
  dayName?: string;
  exercises?: LoggedExercise[];
}
interface NutritionDay {
  meals?: Record<string, MealItem[]>;
  waterGlasses?: number;
  dayCalories?: number;
  photoCount?: number;
}

const EMPTY_MEALS: Record<string, MealItem[]> = { 'Bữa Sáng': [], 'Bữa Trưa': [], 'Bữa Tối': [], 'Ăn Vặt': [] };
const MEAL_ICONS: { name: string; icon: LucideIcon }[] = [
  { name: 'Bữa Sáng', icon: Sunrise }, { name: 'Bữa Trưa', icon: Sun }, { name: 'Bữa Tối', icon: Moon }, { name: 'Ăn Vặt', icon: Apple },
];

/** One line of "today": label and value / target on top, a bar under it. */
function Metric({ label, value, max, unit, barLabel, colorClass, segments }: { label: string; value: number; max: number; unit: string; barLabel: string; colorClass: string; segments?: number }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium text-muted-foreground">{label}</span>
        <span className="shrink-0">
          <span className="font-display text-xl font-bold text-foreground">{value}</span>
          <span className="text-muted-foreground"> / {max} {unit}</span>
        </span>
      </div>
      <ProgressBar value={value} max={max} label={barLabel} colorClass={colorClass} segments={segments} className="mt-1.5" />
    </div>
  );
}

export default function Dashboard() {
  const confirm = useConfirm();
  const toast = useToast();
  const router = useRouter();


  // Calendar Month State
  const [calendarDate, setCalendarDate] = useState(new Date());

  // ── Diary (from progress page) ──────────────────────────────────────────
  const [selectedDiaryDate, setSelectedDiaryDate] = useState<string | null>(null);
  const [isExerciseListCollapsed, setIsExerciseListCollapsed] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const todayStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const getWeekDaysMonToSun = useCallback((refDate: Date = new Date()) => {
    const d = new Date(refDate);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.setDate(diff));

    return Array.from({ length: 7 }, (_, i) => {
      const dayDate = new Date(monday);
      dayDate.setDate(monday.getDate() + i);
      const y = dayDate.getFullYear();
      const m = String(dayDate.getMonth() + 1).padStart(2, '0');
      const dayNum = String(dayDate.getDate()).padStart(2, '0');
      return `${y}-${m}-${dayNum}`;
    });
  }, []);

  // ── Data layer: shared SWR cache, the server is the only source of truth ─────────────
  const { profile: profileData, error: profileError, isLoading: profileLoading, mutate: mutateProfile } = useProfile();
  const profile: ProfileData = useMemo(() => profileData ?? {}, [profileData]);
  const userName = profile.name || '';
  const userRole = profile.role || '';
  const isLoading = profileLoading && !profileData;

  useEffect(() => {
    if (isUnauthorizedError(profileError)) {
      localStorage.removeItem('token');
      router.push('/login');
    }
  }, [profileError, router]);

  const { streak, mutate: mutateStreak } = useStreak();
  const streakDates: string[] = useMemo(() => streak?.streakDates ?? [], [streak]);
  // The "streak" is the run of CONSECUTIVE days (what the Workouts page shows), not the number of days ever trained
  const streakCount: number = streak?.current ?? 0;

  // Logs are date-ranged: the current month + week are always loaded (today and the streak),
  // other months load on demand when the calendar navigates there. SWR caches each range.
  const currentRange = monthAndWeekRange();
  const viewedRange = monthRange(calendarDate);
  const viewingCurrentMonth = monthKey(calendarDate) === monthKey(new Date());
  const logsOpts = { revalidateOnFocus: false, shouldRetryOnError: false };
  const currentQs = `?from=${currentRange.from}&to=${currentRange.to}`;
  const viewedQs = `?from=${viewedRange.from}&to=${viewedRange.to}`;

  const { data: wCurrent, mutate: mutateWCurrent } = useSWR<Record<string, WorkoutLogEntry>>(`/api/workouts/logs${currentQs}`, fetcher, logsOpts);
  const { data: nCurrent } = useSWR<Record<string, NutritionDay>>(`/api/nutrition/logs${currentQs}`, fetcher, logsOpts);
  const { data: wViewed, mutate: mutateWViewed } = useSWR<Record<string, WorkoutLogEntry>>(viewingCurrentMonth ? null : `/api/workouts/logs${viewedQs}`, fetcher, logsOpts);
  const { data: nViewed } = useSWR<Record<string, NutritionDay>>(viewingCurrentMonth ? null : `/api/nutrition/logs${viewedQs}`, fetcher, logsOpts);

  const workoutLogs: Record<string, WorkoutLogEntry> = useMemo(() => ({ ...(wViewed || {}), ...(wCurrent || {}) }), [wViewed, wCurrent]);
  const nutritionLogs: Record<string, NutritionDay> = useMemo(() => ({ ...(nViewed || {}), ...(nCurrent || {}) }), [nViewed, nCurrent]);

  const { data: todayNutrition } = useSWR<NutritionDay>(`/api/nutrition?date=${todayStr}`, fetcher, logsOpts);
  const todayMeals: MealItem[] = useMemo(() => Object.values(todayNutrition?.meals || {}).flat(), [todayNutrition]);
  const todayWaterGlasses: number = todayNutrition?.waterGlasses || 0;
  const waterGoal = waterGoalMl(profile.weight, profile.age);

  const { data: diaryNutrition } = useSWR<NutritionDay>(
    selectedDiaryDate ? `/api/nutrition?date=${selectedDiaryDate}` : null,
    fetcher,
    logsOpts
  );
  const selectedDateMeals: Record<string, MealItem[]> = diaryNutrition?.meals || EMPTY_MEALS;
  const selectedDateWater: number = diaryNutrition?.waterGlasses || 0;

  const handleDeleteWorkoutLog = useCallback(async (targetDate: string) => {
    if (!(await confirm({ message: `Xóa nhật ký tập ngày ${targetDate}?`, tone: 'danger' }))) return;
    try {
      const res = await apiFetch(`/api/workouts?date=${targetDate}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await Promise.all([mutateWCurrent(), mutateWViewed(), mutateStreak()]);
    } catch {
      toast.error('Không xóa được nhật ký tập. Vui lòng thử lại.');
    }
  }, [confirm, toast, mutateWCurrent, mutateWViewed, mutateStreak]);

  const targetCalories = useMemo(() => calcTargetCalories(profile), [profile]);

  const consumed = useMemo(() => sumMacros(todayMeals), [todayMeals]);
  const consumedCalories = consumed.calories;

  const { protein: targetProteinGrams } = macroTargets(targetCalories, profile);
  const consumedProteinGrams = consumed.protein;

  const calendarDays = useMemo(() => {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    let startDayIdx = firstDay.getDay() - 1;
    if (startDayIdx === -1) startDayIdx = 6;
    const days: Array<{ day: number | null; dateStr: string; isActive: boolean; isToday: boolean }> = [];
    for (let i = 0; i < startDayIdx; i++) {
      days.push({ day: null, dateStr: '', isActive: false, isToday: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isActive = streakDates.includes(dStr);
      const isToday = dStr === todayStr;
      days.push({ day: d, dateStr: dStr, isActive, isToday });
    }
    return days;
  }, [calendarDate, streakDates, todayStr]);

  const monthYearLabel = calendarDate.toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' });
  const prevMonth = () => { setCalendarDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)); };
  const nextMonth = () => { setCalendarDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)); };

  const completedThisWeek = useMemo(() => {
    const weekDates = getWeekDaysMonToSun(new Date());
    let count = 0;
    for (const dStr of weekDates) {
      if (streakDates.includes(dStr)) count++;
    }
    return count;
  }, [streakDates, getWeekDaysMonToSun]);

  const trainedToday = streakDates.includes(todayStr);
  const todayLabel = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <main className="mx-auto max-w-5xl p-4 md:p-8"><PageSkeleton rows={3} /></main>
      </div>
    );
  }

  return (
    <AppShell title="Tổng quan" subtitle={`Xin chào, ${userName}!`} actions={userRole === 'admin' && (
              <button onClick={() => router.push('/dashboard/admin')} className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/30 text-primary font-bold text-xs hover:bg-primary/20 transition cursor-pointer">
                <ShieldCheck className="size-5" /> Admin Panel
              </button>
            )}>
        {!!profileError && !isUnauthorizedError(profileError) && (
          <div className="bg-destructive/10 border border-destructive/40 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-destructive">
            <p className="font-bold text-white">Không tải được hồ sơ. Một số chỉ số đang hiển thị giá trị mặc định.</p>
            <button onClick={() => { mutateProfile(); }} className="px-4 py-2 bg-primary text-primary-foreground font-bold rounded-xl text-xs shrink-0 cursor-pointer"><RotateCw className="mr-1.5 inline size-3.5 align-[-2px]" aria-hidden />Thử lại</button>
          </div>
        )}

        {/* three columns on a wide screen, each one scrolls on its own if it has to; stacked below that */}

        {/* Today: what to do now, and how the day is going */}
        <div className="flex flex-col gap-4 2xl:min-h-0 2xl:flex-1">
        <section aria-label="Hôm nay" className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <Card tone="highlight" className="flex flex-col gap-6 xl:col-span-5 2xl:col-span-4">
            <div className="min-w-0">
              <p className="eyebrow first-letter:uppercase">{todayLabel}</p>
              <h2 className="mt-1 text-2xl font-bold">Buổi tập hôm nay</h2>
              <p className="mt-1.5 flex items-center gap-2 text-base text-muted-foreground">
                <Dumbbell className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{profile.lastActiveRoutineName || 'Lịch tập tự do'}</span>
              </p>
            </div>
            <div className="mt-auto flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Chuỗi ngày tập</p>
                <p className="mt-1 flex items-baseline gap-1.5 font-display text-5xl font-bold leading-none">
                  <Flame className="size-7 shrink-0 self-center text-pr" aria-hidden="true" />
                  <span>{streakCount}</span>
                  <span className="text-lg font-semibold text-muted-foreground"> ngày</span>
                </p>
              </div>
              {trainedToday ? (
                <span className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-success/10 px-4 text-sm font-semibold text-success">
                  <CheckCircle2 className="size-5" aria-hidden="true" /> Đã tập hôm nay
                </span>
              ) : (
                <Link href="/workouts" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-6 text-base font-bold text-primary-foreground transition hover:brightness-110 active:scale-[0.98]">
                  <Play className="size-5 fill-current" aria-hidden="true" /> Bắt đầu
                </Link>
              )}
            </div>
          </Card>

          <Card className="xl:col-span-7 2xl:col-span-8">
            <h2 className="text-lg font-bold">Hôm nay bạn đã đạt</h2>
            <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
              <div className="flex shrink-0 items-center gap-4">
                <ProgressRing value={consumedCalories} max={targetCalories} label="Calo hôm nay" colorClass="text-primary" size={104} stroke={9}>
                  <span className="font-display text-2xl font-bold leading-none">{consumedCalories}</span>
                  <span className="text-xs text-muted-foreground">/ {targetCalories}</span>
                </ProgressRing>
                <div>
                  <p className="eyebrow">Calo</p>
                  <p className="mt-0.5 font-display text-4xl font-bold leading-none">
                    {Math.abs(targetCalories - consumedCalories)}<span className="ml-1 text-base font-semibold text-muted-foreground">kcal</span>
                  </p>
                  <p className={`mt-1 text-sm ${consumedCalories > targetCalories ? 'text-warning' : 'text-muted-foreground'}`}>
                    {consumedCalories > targetCalories ? 'vượt mục tiêu' : 'còn lại hôm nay'}
                  </p>
                </div>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-4 border-t border-border pt-5 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
                <Metric label="Protein" value={Math.round(consumedProteinGrams)} max={targetProteinGrams} unit="g" barLabel="Protein hôm nay" colorClass="bg-protein" />
                <Metric label="Uống nước" value={todayWaterGlasses * 250} max={waterGoal} unit="ml" barLabel="Nước uống hôm nay" colorClass="bg-fat" />
                <Metric label="Buổi tập tuần này" value={completedThisWeek} max={7} unit="buổi" barLabel="Buổi tập tuần này" colorClass="bg-success" segments={7} />
              </div>
            </div>
          </Card>
        </section>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:min-h-0 2xl:flex-1 2xl:grid-cols-3">
          {/* CARD 1: UNIFIED INTERACTIVE WORKOUT & NUTRITION CALENDAR */}
            <div className="bg-card border border-border p-4 md:p-5 rounded-2xl space-y-3 2xl:min-h-0 2xl:overflow-y-auto">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <Calendar className="size-5 text-muted-foreground" aria-hidden="true" /> Lịch tập & ăn uống
                </h2>
                <div className="flex items-center gap-1 text-sm font-semibold text-muted-foreground">
                  <button onClick={prevMonth} aria-label="Tháng trước" className="inline-flex size-9 items-center justify-center hover:text-foreground cursor-pointer rounded-lg hover:bg-secondary transition"><ChevronLeft className="size-5" /></button>
                  <span className="min-w-32 text-center text-foreground first-letter:uppercase">{monthYearLabel}</span>
                  <button onClick={nextMonth} aria-label="Tháng sau" className="inline-flex size-9 items-center justify-center hover:text-foreground cursor-pointer rounded-lg hover:bg-secondary transition"><ChevronRight className="size-5" /></button>
                </div>
              </div>

              {/* Days Header */}
              <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-muted-foreground">
                <span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span>CN</span>
              </div>

              {/* Interactive Date Grid */}
              <div className="grid grid-cols-7 gap-1.5">
                {calendarDays.map((item, idx) => {
                  if (item.day === null) {
                    return <div key={`empty-${idx}`} aria-hidden="true" />;
                  }

                  const isSelected = selectedDiaryDate === item.dateStr;
                  const nutLog = nutritionLogs[item.dateStr];
                  const dayCal = nutLog ? (nutLog.dayCalories || 0) : 0;
                  const hasPhoto = nutLog ? (nutLog.photoCount || 0) > 0 : false;

                  return (
                    <button
                      key={item.dateStr}
                      onClick={() => { setSelectedDiaryDate(item.dateStr); setIsExerciseListCollapsed(false); }}
                      aria-current={item.isToday ? 'date' : undefined}
                      className={`relative p-1.5 rounded-lg flex flex-col items-center justify-between transition-colors border cursor-pointer min-h-12 ${
                        isSelected ? 'ring-2 ring-primary ring-offset-2 ring-offset-card' : ''
                      } ${
                        item.isToday
                          ? 'border-primary bg-primary/10 text-foreground'
                          : item.isActive
                            ? 'border-transparent bg-primary/10 text-foreground'
                            : 'border-transparent bg-secondary/50 text-muted-foreground hover:bg-secondary hover:text-foreground'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between text-xs md:text-sm">
                        <span className="font-semibold">{item.day}</span>
                        <div className="flex items-center gap-0.5">
                          {hasPhoto && <><Camera className="size-3 text-muted-foreground" aria-hidden="true" /><span className="sr-only">có ảnh</span></>}
                          {item.isActive && <><Check className="size-3.5 text-primary" strokeWidth={3} aria-hidden="true" /><span className="sr-only">đã tập</span></>}
                        </div>
                      </div>

                      {dayCal > 0 && (
                        <>
                          <span data-testid="day-dot" aria-hidden className="mt-1 size-1.5 rounded-full bg-primary sm:hidden" />
                          <span className="mt-1 hidden text-xs font-semibold text-muted-foreground sm:block">{dayCal} kcal</span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-border text-xs text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" strokeWidth={3} aria-hidden="true" />
                  <span>Đã tập</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="size-3 rounded border border-primary bg-primary/10" aria-hidden="true" />
                  <span>Hôm nay</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Camera className="size-3.5" aria-hidden="true" />
                  <span>Có ảnh bữa ăn</span>
                </div>
              </div>
            </div>

          <div className="2xl:order-last 2xl:min-h-0 2xl:overflow-y-auto">
            <MetabolismCard profile={profile} />
          </div>
            {selectedDiaryDate ? (
              <div className="bg-card border border-border rounded-2xl p-4 md:p-5 space-y-4 xl:col-span-2 2xl:col-span-1 2xl:min-h-0 2xl:overflow-y-auto">
                <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border pb-4">
                  <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                    <ClipboardList className="size-5 text-muted-foreground" aria-hidden="true" /> Chi tiết nhật ký ngày <span className="font-display text-xl">{selectedDiaryDate}</span>
                  </h3>
                  <div className="flex items-center gap-2">
                    {streakDates.includes(selectedDiaryDate) && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-success/10 px-2.5 py-1 text-xs font-semibold text-success"><Check className="size-3.5" strokeWidth={3} aria-hidden="true" />Đã hoàn thành buổi tập</span>
                    )}
                    {workoutLogs[selectedDiaryDate] && (
                      <button
                        onClick={() => handleDeleteWorkoutLog(selectedDiaryDate)}
                        className="min-h-9 px-3 bg-destructive/10 hover:bg-destructive/20 text-destructive text-xs font-semibold rounded-lg transition cursor-pointer flex items-center gap-1"
                      >
                        <Trash2 className="size-3.5" /> Xóa nhật ký
                      </button>
                    )}
                  </div>
                </div>

                {/* Workout Details */}
                {(() => {
                  const log = workoutLogs[selectedDiaryDate];
                  if (!log) return (
                    <div className="p-5 text-center bg-inset rounded-xl text-muted-foreground text-sm">
                      {streakDates.includes(selectedDiaryDate)
                        ? <p>Ngày này bạn đã hoàn thành buổi tập!</p>
                        : <p>Không có buổi tập nào được ghi nhận cho ngày này.</p>}
                    </div>
                  );
                  const completedEx = (log.exercises || []).filter(ex => ex.completed !== false);
                  return (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="bg-inset p-3.5 rounded-xl">
                          <span className="eyebrow block">Lịch tập</span>
                          <strong className="text-foreground font-semibold text-sm md:text-base mt-0.5 flex items-center gap-1.5"><Dumbbell className="size-4 text-primary" aria-hidden="true" /> {log.routineName || 'Tự do'}</strong>
                        </div>
                        <div className="bg-inset p-3.5 rounded-xl">
                          <span className="eyebrow block">Buổi tập</span>
                          <strong className="text-foreground font-semibold text-sm md:text-base mt-0.5 flex items-center gap-1.5"><Target className="size-4 text-success" aria-hidden="true" /> {log.dayName || '-'}</strong>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="eyebrow">Bài tập đã thực hiện ({completedEx.length})</span>
                          <button
                            onClick={() => setIsExerciseListCollapsed(p => !p)}
                            className="min-h-9 px-3 hover:bg-secondary rounded-lg text-xs font-semibold text-muted-foreground hover:text-foreground transition flex items-center gap-1 cursor-pointer"
                          >
                            {isExerciseListCollapsed ? <><ChevronDown className="size-3.5" />Mở rộng</> : <><ChevronUp className="size-3.5" />Thu gọn</>}
                          </button>
                        </div>
                        {!isExerciseListCollapsed && (
                          completedEx.length > 0 ? (
                            <div className="space-y-2">
                              {completedEx.map((ex, idx) => (
                                <div key={idx} className="p-3 bg-inset rounded-xl flex items-center justify-between gap-3 text-sm">
                                  <div className="space-y-0.5 min-w-0">
                                    <span className="font-semibold text-foreground block truncate">{idx+1}. {ex.name}</span>
                                    {ex.muscle && <span className="text-muted-foreground text-xs flex items-center gap-1"><Target className="size-3.5" aria-hidden="true" /> {MUSCLE_NAMES_VI[ex.muscle.toLowerCase()] || ex.muscle}</span>}
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0 text-xs">
                                    <span className="text-muted-foreground"><strong className="font-display text-base text-foreground">{ex.sets}</strong> hiệp</span>
                                    <span className="text-muted-foreground" aria-hidden="true">×</span>
                                    <span className="text-muted-foreground"><strong className="font-display text-base text-foreground">{String(ex.reps || '10').match(/\d+/)?.[0] || '10'}</strong> lần</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : <p className="text-sm text-muted-foreground italic">Chưa hoàn thành bài tập nào.</p>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Nutrition Details for Selected Day */}
                <div className="pt-4 border-t border-border space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-foreground flex items-center gap-2"><Utensils className="size-4 text-muted-foreground" aria-hidden="true" /> Nhật ký ăn uống ngày <span>{selectedDiaryDate}</span></h4>
                    <span className="font-display text-lg font-bold text-foreground">
                      {Object.values(selectedDateMeals).flat().reduce((s, i) => s + (i.calories || 0), 0)} kcal
                    </span>
                  </div>
                  {selectedDateWater > 0 && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground font-semibold">
                      <Droplets className="size-4 text-fat" aria-hidden="true" /> Nước uống: <strong className="text-foreground">{selectedDateWater * 250} ml</strong> ({selectedDateWater} ly)
                    </div>
                  )}
                  {Object.values(selectedDateMeals).flat().length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {MEAL_ICONS.map(cat => {
                        const list = selectedDateMeals[cat.name] || [];
                        if (list.length === 0) return null;
                        const catCal = list.reduce((s, i) => s + (i.calories || 0), 0);
                        return (
                          <div key={cat.name} className="bg-inset p-3.5 rounded-xl space-y-2">
                            <div className="flex items-center justify-between text-sm font-semibold">
                              <span className="flex items-center gap-2"><cat.icon className="size-4 text-muted-foreground" aria-hidden="true" />{cat.name}</span>
                              <span className="text-muted-foreground">{catCal} kcal</span>
                            </div>
                            <div className="space-y-1.5">
                              {list.map(item => (
                                <div key={item.id} className="flex items-center justify-between gap-2 py-1 text-sm">
                                  <div className="flex items-center gap-2">
                                    {item.image && (
                                      <img src={item.image} alt={item.name} onClick={() => setPreviewImage(item.image ?? null)} className="w-8 h-8 rounded-lg object-cover cursor-pointer border border-border hover:border-primary transition" />
                                    )}
                                    <span className="text-foreground font-medium">{item.name}</span>
                                  </div>
                                  <span className="shrink-0 text-muted-foreground">{item.calories} kcal</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-4 text-center bg-inset rounded-xl text-muted-foreground text-sm">
                      Chưa ghi nhận khẩu phần ăn nào cho ngày này.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="hidden rounded-2xl border border-dashed border-border 2xl:flex items-center justify-center p-6 text-center text-sm text-muted-foreground">Chọn một ngày trên lịch để xem buổi tập và bữa ăn.</div>
            )}
          </div>
        </div>


      {/* Image preview modal */}
      {previewImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/80 backdrop-blur-md" onClick={() => setPreviewImage(null)} />
          <div className="relative bg-card border border-border rounded-2xl p-4 max-w-xl w-full z-10">
            <button onClick={() => setPreviewImage(null)} className="absolute top-3 right-3 text-muted-foreground hover:text-foreground text-xl font-bold bg-secondary rounded-full w-8 h-8 flex items-center justify-center border border-border">&times;</button>
            <img src={previewImage} alt="Ảnh món ăn" className="w-full h-auto max-h-[75vh] object-contain rounded-2xl" />
          </div>
        </div>
      )}
    </AppShell>
  );
}
