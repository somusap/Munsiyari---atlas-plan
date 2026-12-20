import {
  DAY_PLANS,
  type DayCategory,
  type DayPlan,
  type ElevationUnit,
  type RouteStop,
} from '../data/routeData';

export interface RouteSummaryStats {
  totalKm: number;
  bikeKm: number;
  trekKm: number;
  maxElevationM: number;
  maxElevationStopName: string;
  minElevationM: number;
  totalClimbM: number;
  totalDescentM: number;
  daysCount: number;
}

export interface DaySummary {
  dayPlan: DayPlan;
  stops: RouteStop[];
  totalKm: number;
  bikeKm: number;
  trekKm: number;
  minElevationM: number;
  maxElevationM: number;
  elevationGainM: number;
  elevationLossM: number;
}

export interface EnrichedStop extends RouteStop {
  cumulativeKm: number;
  elevationDeltaM: number;
}

export function formatElevation(meters: number, unit: ElevationUnit): string {
  if (unit === 'ft') {
    const feet = Math.round(meters * 3.28084);
    return `${feet.toLocaleString('en-US')} ft`;
  }
  return `${Math.round(meters).toLocaleString('en-US')} m`;
}

export function formatElevationCompact(meters: number, unit: ElevationUnit): string {
  if (unit === 'ft') {
    const feet = Math.round(meters * 3.28084);
    return `${feet.toLocaleString('en-US')}ft`;
  }
  return `${Math.round(meters).toLocaleString('en-US')}m`;
}

export function formatDistance(km: number): string {
  const rounded = Math.round(km * 10) / 10;
  const formatted = rounded.toLocaleString('en-US', {
    minimumFractionDigits: rounded % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  });
  return `${formatted} km`;
}

export function enrichStops(stops: RouteStop[]): EnrichedStop[] {
  let cumulative = 0;
  return stops.map((stop, idx) => {
    cumulative = Math.round((cumulative + stop.distanceFromPrevKm) * 10) / 10;
    const prev = idx > 0 ? stops[idx - 1] : stop;
    return {
      ...stop,
      cumulativeKm: cumulative,
      elevationDeltaM: stop.elevationM - prev.elevationM,
    };
  });
}

export function calculateRouteStats(stops: RouteStop[]): RouteSummaryStats {
  let bikeKm = 0;
  let trekKm = 0;
  let maxElevationM = -Infinity;
  let maxElevationStopName = '';
  let minElevationM = Infinity;
  let totalClimbM = 0;
  let totalDescentM = 0;

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    if (stop.modeFromPrev === 'trek') {
      trekKm += stop.distanceFromPrevKm;
    } else if (stop.modeFromPrev === 'bike') {
      bikeKm += stop.distanceFromPrevKm;
    }

    if (stop.elevationM > maxElevationM) {
      maxElevationM = stop.elevationM;
      maxElevationStopName = stop.name;
    }
    if (stop.elevationM < minElevationM) {
      minElevationM = stop.elevationM;
    }

    if (i > 0) {
      const diff = stop.elevationM - stops[i - 1].elevationM;
      if (diff > 0) totalClimbM += diff;
      if (diff < 0) totalDescentM += Math.abs(diff);
    }
  }

  bikeKm = Math.round(bikeKm * 10) / 10;
  trekKm = Math.round(trekKm * 10) / 10;
  const totalKm = Math.round((bikeKm + trekKm) * 10) / 10;

  const uniqueDays = new Set(stops.map((s) => s.day));

  return {
    totalKm,
    bikeKm,
    trekKm,
    maxElevationM: Number.isFinite(maxElevationM) ? maxElevationM : 0,
    maxElevationStopName,
    minElevationM: Number.isFinite(minElevationM) ? minElevationM : 0,
    totalClimbM: Math.round(totalClimbM),
    totalDescentM: Math.round(totalDescentM),
    daysCount: uniqueDays.size,
  };
}

export function buildDaySummaries(
  stops: RouteStop[],
  dayPlans: DayPlan[] = DAY_PLANS,
  homeName?: string
): DaySummary[] {
  const stopMap = new Map(stops.map((s) => [s.id, s]));

  return dayPlans.map((plan) => {
    const dayStops = plan.stopIds
      .map((id) => stopMap.get(id))
      .filter((s): s is RouteStop => Boolean(s));

    let bikeKm = 0;
    let trekKm = 0;
    let minElevationM = Infinity;
    let maxElevationM = -Infinity;
    let elevationGainM = 0;
    let elevationLossM = 0;

    for (const stop of dayStops) {
      if (stop.modeFromPrev === 'trek') trekKm += stop.distanceFromPrevKm;
      if (stop.modeFromPrev === 'bike') bikeKm += stop.distanceFromPrevKm;
      if (stop.elevationM < minElevationM) minElevationM = stop.elevationM;
      if (stop.elevationM > maxElevationM) maxElevationM = stop.elevationM;

      const globalIdx = stops.findIndex((s) => s.id === stop.id);
      if (globalIdx > 0) {
        const diff = stop.elevationM - stops[globalIdx - 1].elevationM;
        if (diff > 0) elevationGainM += diff;
        if (diff < 0) elevationLossM += Math.abs(diff);
      }
    }

    const updatedSummary =
      homeName && homeName !== 'Home'
        ? plan.routeSummary.replace(/\bHome\b/g, homeName)
        : plan.routeSummary;

    return {
      dayPlan: {
        ...plan,
        routeSummary: updatedSummary,
      },
      stops: dayStops,
      totalKm: Math.round((bikeKm + trekKm) * 10) / 10,
      bikeKm: Math.round(bikeKm * 10) / 10,
      trekKm: Math.round(trekKm * 10) / 10,
      minElevationM: Number.isFinite(minElevationM) ? minElevationM : 2200,
      maxElevationM: Number.isFinite(maxElevationM) ? maxElevationM : 2200,
      elevationGainM: Math.round(elevationGainM),
      elevationLossM: Math.round(elevationLossM),
    };
  });
}

export function renameHomeAnchor(stops: RouteStop[], newHomeName: string): RouteStop[] {
  const cleanName = newHomeName.trim() || 'Home';
  return stops.map((stop) =>
    stop.isHomeAnchor
      ? {
          ...stop,
          name: cleanName,
          shortLabel: cleanName.length > 14 ? `${cleanName.slice(0, 12)}…` : cleanName,
        }
      : stop
  );
}

export function updateStopMetrics(
  stops: RouteStop[],
  stopId: string,
  patch: { distanceFromPrevKm?: number; elevationM?: number }
): RouteStop[] {
  return stops.map((stop) => {
    if (stop.id !== stopId) return stop;
    const nextDist =
      patch.distanceFromPrevKm !== undefined && Number.isFinite(patch.distanceFromPrevKm)
        ? Math.max(0, Math.round(patch.distanceFromPrevKm * 10) / 10)
        : stop.distanceFromPrevKm;
    const nextElev =
      patch.elevationM !== undefined && Number.isFinite(patch.elevationM)
        ? Math.max(0, Math.round(patch.elevationM))
        : stop.elevationM;
    return {
      ...stop,
      distanceFromPrevKm: nextDist,
      elevationM: nextElev,
    };
  });
}

export function filterDaysByCategory(
  summaries: DaySummary[],
  category: DayCategory | 'all'
): DaySummary[] {
  if (category === 'all') return summaries;
  return summaries.filter((summary) => summary.dayPlan.category === category);
}
