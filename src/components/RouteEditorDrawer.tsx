import React, { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import type { RouteStop } from '../data/routeData';

interface RouteEditorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  stops: RouteStop[];
  homeName: string;
  onRenameHome: (name: string) => void;
  onUpdateStop: (stopId: string, patch: { distanceFromPrevKm?: number; elevationM?: number }) => void;
  onResetAll: () => void;
  initialFocusStopId?: string | null;
}

export const RouteEditorDrawer: React.FC<RouteEditorDrawerProps> = ({
  isOpen,
  onClose,
  stops,
  homeName,
  onRenameHome,
  onUpdateStop,
  onResetAll,
  initialFocusStopId,
}) => {
  const [draftHome, setDraftHome] = useState(homeName);

  useEffect(() => {
    setDraftHome(homeName);
  }, [homeName, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Customize route distances and elevations"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#D6CEBE] bg-[#FBF9F5] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#D6CEBE] px-6 py-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#78716C]">
              Live Map Editor
            </p>
            <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
              Customize Stops &amp; Distances
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="rounded-md p-2 text-[#57534E] transition-colors hover:bg-[#EFEAE0] hover:text-[#1C1917]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-[#E5DEC9] bg-[#F5F1E6] px-6 py-4">
          <label
            htmlFor="home-city-input"
            className="block font-mono text-[11px] font-medium uppercase tracking-wider text-[#57534E]"
          >
            Starting / Return Location Label
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="home-city-input"
              type="text"
              value={draftHome}
              onChange={(e) => setDraftHome(e.target.value)}
              placeholder="e.g., Delhi, Noida, Ghaziabad"
              className="flex-1 rounded-md border border-[#C7BEAE] bg-[#FBF9F5] px-3 py-2 text-sm text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onRenameHome(draftHome)}
              className="rounded-md bg-[#1C1917] px-4 py-2 text-xs font-medium text-[#FBF9F5] transition-colors hover:bg-[#292524] whitespace-nowrap shrink-0"
            >
              Apply
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          <p className="mb-3 text-xs text-[#57534E]">
            Changes update the map labels, elevation profile, route sheet, and PNG export instantly.
          </p>
          <div className="divide-y divide-[#E5DEC9]">
            {stops.map((stop) => {
              const highlighted = stop.id === initialFocusStopId;
              return (
                <div
                  key={stop.id}
                  className={`grid grid-cols-[1fr_92px_92px] items-center gap-3 py-3 ${
                    highlighted ? '-mx-3 rounded-md bg-[#F5EDE8] px-3' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[#1C1917]">{stop.name}</div>
                    <div className="font-mono text-[11px] text-[#78716C]">
                      Day {stop.day} · {stop.modeFromPrev}
                    </div>
                  </div>
                  <div>
                    <label className="block font-mono text-[9.5px] uppercase text-[#78716C]">
                      Leg (km)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      aria-label={`${stop.name} distance in km`}
                      value={stop.distanceFromPrevKm}
                      onChange={(e) =>
                        onUpdateStop(stop.id, {
                          distanceFromPrevKm: parseFloat(e.target.value),
                        })
                      }
                      className="mt-0.5 w-full rounded border border-[#C7BEAE] bg-[#FBF9F5] px-2 py-1 font-mono text-xs text-[#1C1917] tabular-nums focus:border-[#9A3412] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[9.5px] uppercase text-[#78716C]">
                      Elev (m)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={10}
                      aria-label={`${stop.name} elevation in meters`}
                      value={stop.elevationM}
                      onChange={(e) =>
                        onUpdateStop(stop.id, {
                          elevationM: parseFloat(e.target.value),
                        })
                      }
                      className="mt-0.5 w-full rounded border border-[#C7BEAE] bg-[#FBF9F5] px-2 py-1 font-mono text-xs text-[#1C1917] tabular-nums focus:border-[#9A3412] focus:outline-none"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#D6CEBE] bg-[#F6F2E9] px-6 py-4">
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7C2D12] hover:underline whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-[#9A3412] px-5 py-2 text-xs font-medium text-[#FBF9F5] transition-colors hover:bg-[#7C2D12] whitespace-nowrap shrink-0"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
