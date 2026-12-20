import React from 'react';
import { CATEGORY_STYLE, type DayCategory, type ElevationUnit } from '../data/routeData';
import { formatDistance, formatElevation, type DaySummary } from '../utils/routeMath';

import type { DayDetailEntry } from '../utils/importParsers';

interface ItineraryTableProps {
  summaries: DaySummary[];
  unit: ElevationUnit;
  selectedStopId: string | null;
  categoryFilter: DayCategory | 'all';
  onCategoryFilterChange: (cat: DayCategory | 'all') => void;
  onSelectStop: (stopId: string) => void;
  dayDetails?: Record<number, DayDetailEntry>;
}

const FILTER_TABS: Array<{ key: DayCategory | 'all'; label: string }> = [
  { key: 'all', label: 'All Days' },
  { key: 'highway', label: 'Highway' },
  { key: 'mountain', label: 'Mountain' },
  { key: 'local', label: 'Local & Treks' },
  { key: 'rest', label: 'Rest' },
];

export const ItineraryTable: React.FC<ItineraryTableProps> = ({
  summaries,
  unit,
  selectedStopId,
  categoryFilter,
  onCategoryFilterChange,
  onSelectStop,
  dayDetails,
}) => {
  return (
    <section id="itinerary" className="scroll-mt-20">
      <div className="flex flex-col gap-4 border-b border-[#D6CEBE] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#78716C]">
            Route Sheet · 10 Days
          </p>
          <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-3xl">
            Day-by-Day Distance &amp; Elevation
          </h2>
        </div>

        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#EFEAE0] p-1"
          role="tablist"
          aria-label="Filter route sheet by terrain"
        >
          {FILTER_TABS.map((tab) => {
            const active = categoryFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onCategoryFilterChange(tab.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#FBF9F5] text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 overflow-x-auto rounded-lg border border-[#D6CEBE] bg-[#FBF9F5]">
        <table className="w-full min-w-[780px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#D6CEBE] bg-[#F3EEE4] font-mono text-[11px] uppercase tracking-wider text-[#57534E]">
              <th className="py-3 pl-4 pr-3 font-medium">Day</th>
              <th className="py-3 px-3 font-medium">Route Legs (with between-stop km &amp; elevation)</th>
              <th className="py-3 px-3 text-right font-medium">Elevation Range</th>
              <th className="py-3 pl-3 pr-4 text-right font-medium">Day Total</th>
            </tr>
          </thead>
          <tbody>
            {summaries.map((summary) => {
              const { dayPlan, stops } = summary;
              const style = CATEGORY_STYLE[dayPlan.category];
              return (
                <tr
                  key={dayPlan.day}
                  style={{ backgroundColor: style.tintBg }}
                  className="border-b border-[#E2DAC9] last:border-b-0 transition-colors"
                >
                  <td className="py-4 pl-4 pr-3 align-top whitespace-nowrap">
                    <div className="font-mono text-xs font-semibold text-[#1C1917] tabular-nums">
                      Day {String(dayPlan.day).padStart(2, '0')}
                    </div>
                    <div className="mt-0.5 text-xs text-[#57534E]">{dayPlan.title}</div>
                  </td>

                  <td className="py-4 px-3 align-top">
                    {dayPlan.category === 'rest' ? (
                      <div className="text-sm font-medium text-[#44403C]">
                        {dayPlan.note ?? dayPlan.routeSummary}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 text-sm">
                        {stops.map((stop, idx) => {
                          const isSelected = selectedStopId === stop.id;
                          return (
                            <React.Fragment key={stop.id}>
                              {idx > 0 || stop.distanceFromPrevKm > 0 ? (
                                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#78716C] tabular-nums">
                                  {idx > 0 && <span aria-hidden="true">→</span>}
                                  <span>
                                    {stop.distanceFromPrevKm} km
                                    {stop.modeFromPrev === 'trek' ? ' trek' : ''}
                                  </span>
                                  <span aria-hidden="true">→</span>
                                </span>
                              ) : null}
                              <button
                                type="button"
                                onClick={() => onSelectStop(stop.id)}
                                className={`rounded px-1.5 py-0.5 text-left transition-colors ${
                                  isSelected
                                    ? 'bg-[#1C1917] text-[#FBF9F5]'
                                    : 'text-[#1C1917] hover:bg-[#1C1917]/8'
                                }`}
                              >
                                <span className="font-medium">{stop.name}</span>
                                <span
                                  className={`ml-1.5 font-mono text-[11px] tabular-nums ${
                                    isSelected ? 'text-[#E7E1D5]' : 'text-[#57534E]'
                                  }`}
                                >
                                  {formatElevation(stop.elevationM, unit)}
                                </span>
                              </button>
                            </React.Fragment>
                          );
                        })}
                      </div>
                    )}
                    {dayDetails?.[dayPlan.day] &&
                      (dayDetails[dayPlan.day].stay || dayDetails[dayPlan.day].departureTime) && (
                        <div className="mt-2 text-xs text-[#57534E]">
                          {[
                            dayDetails[dayPlan.day].departureTime
                              ? `Start: ${dayDetails[dayPlan.day].departureTime}`
                              : '',
                            dayDetails[dayPlan.day].stay
                              ? `Stay: ${dayDetails[dayPlan.day].stay}`
                              : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      )}
                  </td>

                  <td className="py-4 px-3 text-right align-top font-mono text-xs text-[#44403C] tabular-nums whitespace-nowrap">
                    {dayPlan.category === 'rest'
                      ? formatElevation(summary.maxElevationM, unit)
                      : `${formatElevation(summary.minElevationM, unit)} – ${formatElevation(summary.maxElevationM, unit)}`}
                  </td>

                  <td className="py-4 pl-3 pr-4 text-right align-top whitespace-nowrap">
                    <div className="font-mono text-sm font-semibold text-[#1C1917] tabular-nums">
                      {summary.totalKm === 0 ? 'Local' : formatDistance(summary.totalKm)}
                    </div>
                    {summary.trekKm > 0 && (
                      <div className="mt-0.5 font-mono text-[11px] text-[#0F766E] tabular-nums">
                        incl. {formatDistance(summary.trekKm)} trek
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
