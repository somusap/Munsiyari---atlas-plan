import React from 'react';
import { CATEGORY_STYLE, type ElevationUnit } from '../data/routeData';
import { formatDistance, formatElevationCompact, type EnrichedStop } from '../utils/routeMath';

interface ElevationProfileProps {
  stops: EnrichedStop[];
  unit: ElevationUnit;
  selectedStopId: string | null;
  onSelectStop: (stopId: string) => void;
}

const CHART_W = 1280;
const CHART_H = 260;
const PAD = { top: 34, right: 34, bottom: 52, left: 66 };

export const ElevationProfile: React.FC<ElevationProfileProps> = ({
  stops,
  unit,
  selectedStopId,
  onSelectStop,
}) => {
  const maxKm = Math.max(...stops.map((s) => s.cumulativeKm), 1);
  const maxElev = 4000;
  const plotW = CHART_W - PAD.left - PAD.right;
  const plotH = CHART_H - PAD.top - PAD.bottom;

  const toX = (km: number) => PAD.left + (km / maxKm) * plotW;
  const toY = (m: number) => PAD.top + plotH - (Math.max(0, m) / maxElev) * plotH;

  const linePoints = stops.map((s) => `${toX(s.cumulativeKm).toFixed(1)},${toY(s.elevationM).toFixed(1)}`).join(' ');
  const areaPath = [
    `M ${PAD.left} ${PAD.top + plotH}`,
    ...stops.map((s) => `L ${toX(s.cumulativeKm).toFixed(1)} ${toY(s.elevationM).toFixed(1)}`),
    `L ${toX(maxKm).toFixed(1)} ${PAD.top + plotH}`,
    'Z',
  ].join(' ');

  const yTicks = [0, 1000, 2000, 3000, 4000];
  const milestoneIds = new Set([
    'd1-home',
    'd1-kichha',
    'd2-tanakpur',
    'd2-pithoragarh',
    'd2-kalamuni',
    'd5-zero-point',
    'd6-madkot',
    'd9-betulidhar',
    'd9-pithoragarh',
    'd9-champawat',
    'd10-home',
  ]);

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${CHART_W} ${CHART_H}`}
        className="block w-full min-w-[720px] h-auto"
        role="img"
        aria-label="Route elevation profile from Home to Zero Point and back"
      >
        <defs>
          <linearGradient id="elevFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9A3412" stopOpacity="0.24" />
            <stop offset="55%" stopColor="#1E3A8A" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#FBF9F5" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines & Y ticks */}
        {yTicks.map((t) => {
          const y = toY(t);
          return (
            <g key={t}>
              <line
                x1={PAD.left}
                y1={y}
                x2={CHART_W - PAD.right}
                y2={y}
                stroke="#E7E1D5"
                strokeWidth={1}
                strokeDasharray={t === 0 ? undefined : '3 4'}
              />
              <text
                x={PAD.left - 10}
                y={y + 4}
                textAnchor="end"
                fill="#78716C"
                fontSize={10.5}
                fontFamily="IBM Plex Mono, monospace"
              >
                {formatElevationCompact(t, unit)}
              </text>
            </g>
          );
        })}

        {/* Area & Line */}
        <path d={areaPath} fill="url(#elevFill)" />
        <polyline
          points={linePoints}
          fill="none"
          stroke="#1C1917"
          strokeWidth={2.2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Colored segment overlays */}
        {stops.slice(1).map((stop, idx) => {
          const prev = stops[idx];
          const color = stop.modeFromPrev === 'trek' ? '#0F766E' : CATEGORY_STYLE[stop.category].stroke;
          return (
            <line
              key={`eseg-${stop.id}`}
              x1={toX(prev.cumulativeKm)}
              y1={toY(prev.elevationM)}
              x2={toX(stop.cumulativeKm)}
              y2={toY(stop.elevationM)}
              stroke={color}
              strokeWidth={stop.modeFromPrev === 'trek' ? 3 : 2.5}
              strokeDasharray={stop.modeFromPrev === 'trek' ? '4 3' : undefined}
            />
          );
        })}

        {/* Data nodes & key landmark labels */}
        {stops.map((stop) => {
          const x = toX(stop.cumulativeKm);
          const y = toY(stop.elevationM);
          const isSelected = selectedStopId === stop.id;
          const isMilestone = milestoneIds.has(stop.id);
          const color = stop.modeFromPrev === 'trek' ? '#0F766E' : CATEGORY_STYLE[stop.category].stroke;

          return (
            <g
              key={`enode-${stop.id}`}
              onClick={() => onSelectStop(stop.id)}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`${stop.name} at ${formatDistance(stop.cumulativeKm)}, ${formatElevationCompact(stop.elevationM, unit)}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectStop(stop.id);
                }
              }}
            >
              {isSelected && <circle cx={x} cy={y} r={9} fill={color} fillOpacity={0.2} stroke={color} strokeWidth={1.2} />}
              <circle
                cx={x}
                cy={y}
                r={isMilestone || isSelected ? 4.2 : 2.6}
                fill="#FBF9F5"
                stroke={color}
                strokeWidth={2}
              />

              {isMilestone && (
                <g pointerEvents="none">
                  <text
                    x={x}
                    y={stop.id === 'd6-madkot' ? y + 18 : stop.id === 'd5-zero-point' ? y - 16 : y - 12}
                    textAnchor={stop.id === 'd1-home' ? 'start' : stop.id === 'd10-home' ? 'end' : 'middle'}
                    fill="#1C1917"
                    fontSize={10}
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    fontWeight={600}
                    paintOrder="stroke"
                    stroke="#FBF9F5"
                    strokeWidth={3}
                  >
                    {stop.shortLabel ?? stop.name}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* X Axis baseline & ticks */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const km = Math.round(maxKm * ratio);
          const x = toX(km);
          return (
            <text
              key={ratio}
              x={x}
              y={CHART_H - 18}
              textAnchor={ratio === 0 ? 'start' : ratio === 1 ? 'end' : 'middle'}
              fill="#78716C"
              fontSize={10.5}
              fontFamily="IBM Plex Mono, monospace"
            >
              {formatDistance(km)}
            </text>
          );
        })}
      </svg>
    </div>
  );
};
