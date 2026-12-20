import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_STOPS } from '../data/routeData';
import {
  buildDaySummaries,
  calculateRouteStats,
  enrichStops,
  filterDaysByCategory,
  formatDistance,
  formatElevation,
  renameHomeAnchor,
  updateStopMetrics,
} from './routeMath';

test('calculateRouteStats sums bike and trek distances accurately', () => {
  const stats = calculateRouteStats(INITIAL_STOPS);
  assert.equal(stats.daysCount, 10);
  assert.equal(stats.maxElevationM, 3700);
  assert.equal(stats.maxElevationStopName, 'Zero Point');
  assert.equal(stats.trekKm, 15);
  assert.ok(stats.bikeKm > 1200, `Expected >1200 bike km, got ${stats.bikeKm}`);
  assert.equal(stats.totalKm, Math.round((stats.bikeKm + stats.trekKm) * 10) / 10);
  assert.ok(stats.totalClimbM > 5000);
  assert.ok(stats.totalDescentM > 5000);
});

test('enrichStops computes running cumulative distance and elevation deltas', () => {
  const enriched = enrichStops(INITIAL_STOPS);
  assert.equal(enriched[0].cumulativeKm, 0);
  assert.equal(enriched[1].name, 'Hapur');
  assert.equal(enriched[1].cumulativeKm, 58);
  assert.equal(enriched[1].elevationDeltaM, -2);
  const kalamuni = enriched.find((s) => s.id === 'd2-kalamuni');
  assert.ok(kalamuni);
  assert.equal(kalamuni.elevationDeltaM, 1060);
});

test('formatElevation converts meters to feet cleanly', () => {
  assert.equal(formatElevation(3700, 'm'), '3,700 m');
  assert.equal(formatElevation(3700, 'ft'), '12,139 ft');
  assert.equal(formatDistance(6.5), '6.5 km');
  assert.equal(formatDistance(58), '58 km');
});

test('renameHomeAnchor updates both Day 1 start and Day 10 return', () => {
  const updated = renameHomeAnchor(INITIAL_STOPS, 'Delhi');
  assert.equal(updated.find((s) => s.id === 'd1-home')?.name, 'Delhi');
  assert.equal(updated.find((s) => s.id === 'd10-home')?.name, 'Delhi');
  const summaries = buildDaySummaries(updated, undefined, 'Delhi');
  assert.match(summaries[0].dayPlan.routeSummary, /^Delhi → Hapur/);
  assert.match(summaries[9].dayPlan.routeSummary, /→ Delhi$/);
});

test('updateStopMetrics recalculates leg distance and clamps negatives', () => {
  const updated = updateStopMetrics(INITIAL_STOPS, 'd1-hapur', {
    distanceFromPrevKm: 70,
    elevationM: 225,
  });
  const baseStats = calculateRouteStats(INITIAL_STOPS);
  const nextStats = calculateRouteStats(updated);
  assert.equal(nextStats.totalKm, baseStats.totalKm + 12);
  assert.equal(updated.find((s) => s.id === 'd1-hapur')?.elevationM, 225);

  const clamped = updateStopMetrics(INITIAL_STOPS, 'd1-hapur', {
    distanceFromPrevKm: -5,
    elevationM: -10,
  });
  assert.equal(clamped.find((s) => s.id === 'd1-hapur')?.distanceFromPrevKm, 0);
  assert.equal(clamped.find((s) => s.id === 'd1-hapur')?.elevationM, 0);
});

test('filterDaysByCategory isolates highway, mountain, local, and rest days', () => {
  const summaries = buildDaySummaries(INITIAL_STOPS);
  assert.equal(filterDaysByCategory(summaries, 'all').length, 10);
  assert.equal(filterDaysByCategory(summaries, 'highway').length, 2);
  assert.equal(filterDaysByCategory(summaries, 'mountain').length, 2);
  assert.equal(filterDaysByCategory(summaries, 'local').length, 5);
  assert.equal(filterDaysByCategory(summaries, 'rest').length, 1);
});

test('updated route includes Eastern Kumaon Champawat–Pithoragarh corridor', () => {
  const summaries = buildDaySummaries(INITIAL_STOPS);
  assert.equal(summaries[1].totalKm, 354);
  assert.match(summaries[1].dayPlan.routeSummary, /Sitarganj → Khatima → Tanakpur → Champawat → Lohaghat → Pithoragarh/);
  assert.equal(summaries[8].totalKm, 369);
  assert.match(summaries[8].dayPlan.routeSummary, /Pithoragarh → Lohaghat → Champawat → Sitarganj → Kichha/);
  assert.match(summaries[9].dayPlan.routeSummary, /^Kichha → Rudrapur/);
});
