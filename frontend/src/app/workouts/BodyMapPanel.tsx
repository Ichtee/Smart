'use client';
import type { Dispatch, SetStateAction } from 'react';
import Model from 'react-body-highlighter';
import { PersonStanding } from 'lucide-react';
import type { IExerciseData, IMuscleStats } from 'react-body-highlighter';

interface BodyMapPanelProps {
  handleClickBodyMuscle: (muscle: IMuscleStats) => void;
  highlighterData: IExerciseData[];
  modelColors: string[];
  modelType: "anterior" | "posterior";
  setModelType: Dispatch<SetStateAction<"anterior" | "posterior">>;
  setShowMobileBodyModel: Dispatch<SetStateAction<boolean>>;
  showMobileBodyModel: boolean;
}

export default function BodyMapPanel({
  handleClickBodyMuscle,
  highlighterData,
  modelColors,
  modelType,
  setModelType,
  setShowMobileBodyModel,
  showMobileBodyModel,
}: BodyMapPanelProps) {
  return (
    <>
      <div className="xl:col-span-3 xl:min-h-0 xl:overflow-y-auto bg-card border border-border rounded-2xl p-4 sm:p-5 space-y-3 z-20">
        <div className="flex justify-between items-center gap-2 w-full">
          <h2 className="text-lg font-bold flex items-center gap-2 whitespace-nowrap">
            <PersonStanding className="size-5 text-muted-foreground" aria-hidden /> Sơ đồ cơ
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setModelType(prev => prev === 'anterior' ? 'posterior' : 'anterior')}
              className="min-h-10 px-3 rounded-lg bg-secondary text-sm font-medium text-foreground hover:bg-muted transition-colors cursor-pointer whitespace-nowrap"
            >
              {modelType === 'anterior' ? 'Mặt sau' : 'Mặt trước'}
            </button>
            <button
              onClick={() => setShowMobileBodyModel(prev => !prev)}
              className="lg:hidden min-h-10 px-3 rounded-lg text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors cursor-pointer"
            >
              {showMobileBodyModel ? 'Thu gọn' : 'Hiện sơ đồ'}
            </button>
          </div>
        </div>

        <div className={`${showMobileBodyModel ? 'block' : 'hidden'} lg:block space-y-3`}>
          <div className="w-full max-w-[240px] sm:max-w-xs xl:max-w-[210px] mx-auto py-2">
            <Model
              type={modelType}
              data={highlighterData}
              style={{ width: '100%' }}
              onClick={handleClickBodyMuscle}
              highlightedColors={modelColors}
            />
          </div>

        </div>
      </div>
    </>
  );
}
