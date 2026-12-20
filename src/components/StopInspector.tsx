import React from 'react';
import { ArrowRight, Footprints, Mountain, Bike, PauseCircle } from 'lucide-react';
import { CATEGORY_STYLE, type ElevationUnit } from '../data/routeData';
import { formatDistance, formatElevation, type EnrichedStop } from '../utils/routeMath';

interface StopInspectorProps {
  stop: EnrichedStop;
  prevStop: EnrichedStop | null;
  unit: ElevationUnit;
  onEditClick: () => void;
}

export const StopInspector: React.FC<StopInspectorProps> = ({
  stop,
  prevStop,
  unit,
  onEditClick,
}) => {
  const catStyle = CATEGORY_STYLE[stop.category];
  const deltaText =
    stop.elevationDeltaM === 0
      ? 'level'
      : `${stop.elevationDeltaM > 0 ? '+' : '−'}${formatElevation(Math.abs(stop.elevationDeltaM), unit)}`;

  return (
    <div className="border-t border-[#E5DEC9] bg-[#F6F2E9] px-5 py-4 sm:px-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
            <span className="font-mono font-medium uppercase tracking-wider text-[#1C1917]">
              Day {stop.day}
            </span>
            <span aria-hidden="true">·</span>
            <span>{catStyle.label}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              {stop.modeFromPrev === 'trek' ? (
                <Footprints className="h-3.5 w-3.5 text-[#0F766E]" />
              ) : stop.modeFromPrev === 'rest' ? (
                <PauseCircle className="h-3.5 w-3.5 text-[#57534E]" />
              ) : (
                <Bike className="h-3.5 w-3.5 text-[#9A3412]" />
              )}
              {stop.modeFromPrev === 'trek'
                ? 'Foot trek'
                : stop.modeFromPrev === 'rest'
                  ? 'Rest day'
                  : 'Bike ride'}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="font-serif text-xl font-semibold text-[#1C1917]">{stop.name}</h3>
            {prevStop && stop.distanceFromPrevKm > 0 && (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#57534E]">
                {prevStop.shortLabel ?? prevStop.name}
                <ArrowRight className="h-3 w-3" />
                {formatDistance(stop.distanceFromPrevKm)}
              </span>
            )}
          </div>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#44403C]">{stop.note}</p>
        </div>

        <div className="flex flex-wrap items-center gap-6 shrink-0 border-t border-[#E5DEC9] pt-3 md:border-t-0 md:pt-0">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#78716C]">
              Elevation
            </div>
            <div className="mt-0.5 flex items-center gap-1 font-mono text-base font-semibold text-[#1C1917] tabular-nums">
              <Mountain className="h-3.5 w-3.5 text-[#9A3412]" />
              {formatElevation(stop.elevationM, unit)}
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#78716C]">
              Change
            </div>
            <div className="mt-0.5 font-mono text-base font-semibold text-[#1C1917] tabular-nums">
              {deltaText}
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#78716C]">
              Cumulative
            </div>
            <div className="mt-0.5 font-mono text-base font-semibold text-[#1C1917] tabular-nums">
              {formatDistance(stop.cumulativeKm)}
            </div>
          </div>
          <button
            type="button"
            onClick={onEditClick}
            className="rounded-md border border-[#C7BEAE] bg-[#FBF9F5] px-3.5 py-2 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#EFEAE0] whitespace-nowrap shrink-0"
          >
            Edit Stop
          </button>
        </div>
      </div>
    </div>
  );
};
