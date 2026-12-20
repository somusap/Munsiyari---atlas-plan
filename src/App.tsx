import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Printer, SlidersHorizontal, FileCode2, Mountain, Upload } from 'lucide-react';
import heroBannerImg from './assets/images/munsiyari_panchachuli_banner_1797762200553.jpg';
import {
  DAY_PLANS,
  INITIAL_HOME_NAME,
  INITIAL_STOPS,
  type DayCategory,
  type ElevationUnit,
  type MapFocus,
  type RouteStop,
} from './data/routeData';
import {
  buildDaySummaries,
  calculateRouteStats,
  enrichStops,
  filterDaysByCategory,
  formatDistance,
  formatElevation,
  renameHomeAnchor,
  updateStopMetrics,
} from './utils/routeMath';
import {
  EMPTY_TRIP_DETAILS,
  mergeImportIntoAtlas,
  type ImportPreviewResult,
  type TripPlanDetails,
} from './utils/importParsers';
import { exportMapPng, exportMapSvg } from './utils/exportMapPng';
import { TourMapCanvas } from './components/TourMapCanvas';
import { ElevationProfile } from './components/ElevationProfile';
import { StopInspector } from './components/StopInspector';
import { ItineraryTable } from './components/ItineraryTable';
import { RouteEditorDrawer } from './components/RouteEditorDrawer';
import { ImportModal } from './components/ImportModal';
import { DetailedTripPlanSection } from './components/DetailedTripPlanSection';

const STORAGE_KEY = 'munsiyari_bike_atlas_v2';

const FOCUS_TABS: Array<{ key: MapFocus; label: string }> = [
  { key: 'full', label: 'Full Tour Map' },
  { key: 'outbound', label: 'Outbound (D1–2)' },
  { key: 'local', label: 'Munsiyari Local (D3–8)' },
  { key: 'return', label: 'Return (D9–10)' },
];

export default function App() {
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [stops, setStops] = useState<RouteStop[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { stops?: RouteStop[] };
        if (Array.isArray(parsed.stops) && parsed.stops.length === INITIAL_STOPS.length) {
          return parsed.stops;
        }
      }
    } catch {
      // Fallback to default seeded route
    }
    return INITIAL_STOPS;
  });

  const [homeName, setHomeName] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { homeName?: string };
        if (typeof parsed.homeName === 'string' && parsed.homeName.trim()) {
          return parsed.homeName;
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_HOME_NAME;
  });

  const [tripDetails, setTripDetails] = useState<TripPlanDetails>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { tripDetails?: TripPlanDetails };
        if (parsed.tripDetails && Array.isArray(parsed.tripDetails.sourceFiles)) {
          return parsed.tripDetails;
        }
      }
    } catch {
      // Fallback to empty details
    }
    return EMPTY_TRIP_DETAILS;
  });

  const [unit, setUnit] = useState<ElevationUnit>('m');
  const [focus, setFocus] = useState<MapFocus>('full');
  const [categoryFilter, setCategoryFilter] = useState<DayCategory | 'all'>('all');
  const [selectedStopId, setSelectedStopId] = useState<string>('d2-kalamuni');
  const [editorOpen, setEditorOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exportState, setExportState] = useState<'idle' | 'working' | 'done' | 'error'>('idle');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ stops, homeName, tripDetails }));
    } catch {
      // Storage unavailable
    }
  }, [stops, homeName, tripDetails]);

  const enrichedStops = useMemo(() => enrichStops(stops), [stops]);
  const stats = useMemo(() => calculateRouteStats(stops), [stops]);
  const allDaySummaries = useMemo(
    () => buildDaySummaries(stops, undefined, homeName),
    [stops, homeName]
  );
  const filteredDaySummaries = useMemo(
    () => filterDaysByCategory(allDaySummaries, categoryFilter),
    [allDaySummaries, categoryFilter]
  );

  const selectedIndex = useMemo(
    () => Math.max(0, enrichedStops.findIndex((s) => s.id === selectedStopId)),
    [enrichedStops, selectedStopId]
  );
  const selectedStop = enrichedStops[selectedIndex];
  const prevStop = selectedIndex > 0 ? enrichedStops[selectedIndex - 1] : null;

  const handleRenameHome = (nextName: string) => {
    const clean = nextName.trim() || 'Home';
    setHomeName(clean);
    setStops((prev) => renameHomeAnchor(prev, clean));
  };

  const handleUpdateStop = (
    stopId: string,
    patch: { distanceFromPrevKm?: number; elevationM?: number }
  ) => {
    setStops((prev) => updateStopMetrics(prev, stopId, patch));
  };

  const handleApplyImport = (preview: ImportPreviewResult) => {
    const merged = mergeImportIntoAtlas(stops, tripDetails, preview);
    setStops(merged.stops);
    setTripDetails(merged.details);
    const notesEl = document.getElementById('notes');
    if (notesEl && (Object.keys(preview.dayDetails).length > 0 || preview.generalSections.length > 0)) {
      notesEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleClearTripDetails = () => {
    setTripDetails(EMPTY_TRIP_DETAILS);
  };

  const handleResetAll = () => {
    setHomeName(INITIAL_HOME_NAME);
    setStops(INITIAL_STOPS);
    setTripDetails(EMPTY_TRIP_DETAILS);
    setSelectedStopId('d2-kalamuni');
    setFocus('full');
    setCategoryFilter('all');
  };

  const handleExportPng = async () => {
    if (!svgRef.current || exportState === 'working') return;
    setExportState('working');
    try {
      const slug = focus === 'full' ? 'full-tour' : focus;
      await exportMapPng(svgRef.current, `munsiyari-bike-tour-${slug}.png`);
      setExportState('done');
      setTimeout(() => setExportState('idle'), 2600);
    } catch {
      setExportState('error');
      setTimeout(() => setExportState('idle'), 3000);
    }
  };

  const handleExportSvg = () => {
    if (!svgRef.current) return;
    const slug = focus === 'full' ? 'full-tour' : focus;
    exportMapSvg(svgRef.current, `munsiyari-bike-tour-${slug}.svg`);
  };

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-[#1C1917]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-[#E2DAC9] bg-[#FBF9F5]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          <a
            href="#top"
            className="font-serif text-lg font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0"
          >
            Munsiyari Route Atlas
          </a>

          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57534E]"
            aria-label="Primary navigation"
          >
            <a
              href="#map-poster"
              className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
            >
              Map Poster
            </a>
            <a
              href="#elevation"
              className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
            >
              Elevation
            </a>
            <a
              href="#itinerary"
              className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
            >
              Route Sheet
            </a>
            <a
              href="#notes"
              className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
            >
              Ride Notes
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleExportPng}
              disabled={exportState === 'working'}
              className="inline-flex items-center gap-2 rounded-md bg-[#9A3412] px-4 py-2 text-xs font-medium text-[#FBF9F5] transition-colors hover:bg-[#7C2D12] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              {exportState === 'working'
                ? 'Rendering...'
                : exportState === 'done'
                  ? 'PNG Saved'
                  : exportState === 'error'
                    ? 'Export Failed'
                    : 'Download PNG'}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 lg:px-8 lg:pt-12">
        {/* Editorial Hero Split */}
        <section className="no-print grid gap-8 lg:grid-cols-12 lg:items-stretch">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#78716C]">
              10-Day Motorcycle Expedition · Uttarakhand
            </p>
            <h1 className="mt-3 font-serif text-[clamp(2.25rem,4vw,3.4rem)] font-semibold leading-[1.08] tracking-tight text-[#1C1917] [text-wrap:balance]">
              {homeName} to Munsiyari Tour Map &amp; Elevation Sheet
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#44403C]">
              A print-ready cartographic route map plotting every stop, leg-by-leg distance in
              kilometers, and elevation from the plains through Kalamuni Pass up to Khaliya Zero
              Point. Inspect any stage, customize your starting city, and export a crisp high-resolution
              PNG poster.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#map-poster"
                className="inline-flex items-center justify-center rounded-md bg-[#1C1917] px-5 py-2.5 text-sm font-medium text-[#FBF9F5] transition-colors hover:bg-[#292524] whitespace-nowrap shrink-0"
              >
                Inspect Tour Map
              </a>
              <button
                type="button"
                onClick={() => setEditorOpen(true)}
                className="inline-flex items-center gap-2 rounded-md border border-[#C7BEAE] bg-[#FBF9F5] px-4 py-2.5 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#EFEAE0] whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="h-4 w-4 text-[#78716C]" />
                Customize Distances
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[240px] overflow-hidden rounded-lg border border-[#D6CEBE] bg-[#E8E2D5]">
              {heroImgFailed ? (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#EFEAE0] to-[#DFD7C3] p-8 text-center">
                  <Mountain className="h-10 w-10 text-[#9A3412]" />
                  <p className="mt-3 font-serif text-lg text-[#1C1917]">
                    Panchachuli Range · Munsiyari
                  </p>
                </div>
              ) : (
                <img
                  src={heroBannerImg}
                  alt="Winding mountain motorcycle road facing the snow-capped Panchachuli peaks above Munsiyari at sunrise"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="h-full w-full object-cover lg:h-full"
                />
              )}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1C1917]/75 via-[#1C1917]/30 to-transparent px-5 py-4">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#FBF9F5]/90">
                  Panchachuli Ridge · Kumaon Himalayas · 2,200 m – 3,700 m
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Full-Width 4-Column Expedition KPI Strip */}
        <section
          aria-label="Tour summary statistics"
          className="no-print mt-8 grid grid-cols-2 divide-y divide-[#E2DAC9] border-y border-[#D6CEBE] sm:grid-cols-4 sm:divide-x sm:divide-y-0"
        >
          <div className="py-4 pr-4 sm:px-5 sm:first:pl-0">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#78716C]">
              Total Bike Ride
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
              {formatDistance(stats.bikeKm)}
            </div>
            <div className="mt-0.5 text-xs text-[#57534E]">Approx. round-trip road km</div>
          </div>
          <div className="py-4 pl-4 sm:px-5">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#78716C]">
              Khaliya Foot Trek
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#0F766E] tabular-nums">
              {formatDistance(stats.trekKm)}
            </div>
            <div className="mt-0.5 text-xs text-[#57534E]">Balati Bend ↔ Zero Point</div>
          </div>
          <div className="py-4 pr-4 sm:px-5">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#78716C]">
              Maximum Elevation
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#9A3412] tabular-nums">
              {formatElevation(stats.maxElevationM, unit)}
            </div>
            <div className="mt-0.5 text-xs text-[#57534E]">{stats.maxElevationStopName}</div>
          </div>
          <div className="py-4 pl-4 sm:px-5 sm:last:pr-0">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#78716C]">
              Cumulative Climb
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
              +{formatElevation(stats.totalClimbM, unit)}
            </div>
            <div className="mt-0.5 text-xs text-[#57534E]">Across {stats.daysCount} days</div>
          </div>
        </section>

        {/* Primary Focal Anchor: Interactive Cartographic Tour Map Poster */}
        <section id="map-poster" className="mt-12 scroll-mt-20">
          <div className="no-print mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* View Switcher */}
            <div
              className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#EFEAE0] p-1"
              role="tablist"
              aria-label="Map zoom focus"
            >
              {FOCUS_TABS.map((tab) => {
                const active = focus === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFocus(tab.key)}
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

            {/* Utility Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex items-center rounded-md border border-[#D6CEBE] bg-[#FBF9F5] p-0.5"
                role="group"
                aria-label="Elevation units"
              >
                <button
                  type="button"
                  onClick={() => setUnit('m')}
                  aria-pressed={unit === 'm'}
                  className={`rounded px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                    unit === 'm' ? 'bg-[#1C1917] text-[#FBF9F5]' : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  m
                </button>
                <button
                  type="button"
                  onClick={() => setUnit('ft')}
                  aria-pressed={unit === 'ft'}
                  className={`rounded px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                    unit === 'ft' ? 'bg-[#1C1917] text-[#FBF9F5]' : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  ft
                </button>
              </div>

              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#9A3412]/40 bg-[#F9ECE6] px-3 py-1.5 text-xs font-medium text-[#7C2D12] transition-colors hover:bg-[#F3DDD2] whitespace-nowrap shrink-0"
              >
                <Upload className="h-3.5 w-3.5" />
                Import Excel / DOCX
              </button>

              <button
                type="button"
                onClick={handleExportSvg}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#EFEAE0] whitespace-nowrap shrink-0"
              >
                <FileCode2 className="h-3.5 w-3.5 text-[#78716C]" />
                Export SVG
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-1.5 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#EFEAE0] whitespace-nowrap shrink-0"
              >
                <Printer className="h-3.5 w-3.5 text-[#78716C]" />
                Print
              </button>
            </div>
          </div>

          <div className="print-sheet overflow-hidden rounded-lg border border-[#C7BEAE] bg-[#F9F6F0]">
            <div className="overflow-x-auto">
              <div className="min-w-[820px] lg:min-w-0">
                <TourMapCanvas
                  stops={stops}
                  stats={stats}
                  unit={unit}
                  focus={focus}
                  selectedStopId={selectedStopId}
                  onSelectStop={setSelectedStopId}
                  svgRef={svgRef}
                  homeName={homeName}
                />
              </div>
            </div>
            {selectedStop && (
              <div className="no-print">
                <StopInspector
                  stop={selectedStop}
                  prevStop={prevStop}
                  unit={unit}
                  onEditClick={() => setEditorOpen(true)}
                />
              </div>
            )}
          </div>
          <p className="mt-2.5 font-serif text-xs italic text-[#78716C]">
            Fig. 1 — Complete schematic motorcycle route poster from {homeName} to Munsiyari and
            return. Click any stop pin or switch tabs above to zoom into the Munsiyari local loop.
          </p>
        </section>

        {/* Elevation Profile Cross-Section */}
        <section id="elevation" className="mt-14 scroll-mt-20">
          <div className="border-b border-[#D6CEBE] pb-4">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#78716C]">
              Altitude Cross-Section
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1C1917] sm:text-3xl">
              Elevation Profile Across All {formatDistance(stats.totalKm)}
            </h2>
          </div>
          <div className="mt-6 rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] p-4 sm:p-6">
            <ElevationProfile
              stops={enrichedStops}
              unit={unit}
              selectedStopId={selectedStopId}
              onSelectStop={setSelectedStopId}
            />
          </div>
        </section>

        {/* Day-by-Day Route Sheet Table */}
        <div className="mt-14">
          <ItineraryTable
            summaries={filteredDaySummaries}
            unit={unit}
            selectedStopId={selectedStopId}
            categoryFilter={categoryFilter}
            onCategoryFilterChange={setCategoryFilter}
            onSelectStop={setSelectedStopId}
            dayDetails={tripDetails.dayDetails}
          />
        </div>

        {/* Practical Ride Notes + Imported DOCX/Excel Dossier */}
        <DetailedTripPlanSection
          details={tripDetails}
          onOpenImport={() => setImportOpen(true)}
          onClearDetails={handleClearTripDetails}
        />
      </main>

      <footer className="no-print border-t border-[#E2DAC9] bg-[#F6F2E9] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 text-xs text-[#57534E] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <p>
            Munsiyari Bike Tour Atlas · Distances and elevations are approximate reference figures
            and editable per rider odometer.
          </p>
          <button
            type="button"
            onClick={handleResetAll}
            className="font-medium text-[#7C2D12] hover:underline whitespace-nowrap shrink-0"
          >
            Reset Route Defaults
          </button>
        </div>
      </footer>

      <RouteEditorDrawer
        isOpen={editorOpen}
        onClose={() => setEditorOpen(false)}
        stops={stops}
        homeName={homeName}
        onRenameHome={handleRenameHome}
        onUpdateStop={handleUpdateStop}
        onResetAll={handleResetAll}
        initialFocusStopId={selectedStopId}
      />

      <ImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        stops={stops}
        dayPlans={DAY_PLANS}
        onApplyImport={handleApplyImport}
      />
    </div>
  );
}
