import test from 'node:test';
import assert from 'node:assert/strict';
import { DAY_PLANS, INITIAL_STOPS } from '../data/routeData';
import {
  EMPTY_TRIP_DETAILS,
  mergeImportIntoAtlas,
  parseDocxText,
  parsePastedText,
  parseSpreadsheetRows,
} from './importParsers';

test('parseSpreadsheetRows parses structured per-stop Excel columns accurately', () => {
  const rows = [
    ['Day', 'Stop', 'Distance km', 'Elevation m', 'Mode', 'Notes'],
    ['2', 'Tanakpur', '26', '260', 'Bike', 'Fuel stop near bridge'],
    ['4', 'Khaliya Top', '7', '3520', 'Trek', 'Pack windcheater'],
    ['2', 'Unknown Village', '12', '800', 'Bike', 'Optional chai stop'],
  ];

  const preview = parseSpreadsheetRows(rows, INITIAL_STOPS, DAY_PLANS, 'route.xlsx', 'excel');
  assert.equal(preview.stopUpdates.length, 2);

  const tanakpur = preview.stopUpdates.find((u) => u.stopId === 'd2-tanakpur');
  assert.ok(tanakpur);
  assert.equal(tanakpur.distanceFromPrevKm, 26);
  assert.equal(tanakpur.elevationM, 260);
  assert.equal(tanakpur.note, 'Fuel stop near bridge');

  const khaliya = preview.stopUpdates.find((u) => u.stopId === 'd4-khaliya');
  assert.ok(khaliya);
  assert.equal(khaliya.modeFromPrev, 'trek');
  assert.equal(khaliya.elevationM, 3520);

  assert.equal(preview.unmatchedRows.length, 1);
  assert.match(preview.unmatchedRows[0], /Unknown Village/);
});

test('parseSpreadsheetRows supports arrow-separated route plan rows', () => {
  const rows = [
    ['Home → Hapur → Gajraula → Moradabad → Rampur → Kichha'],
    ['Kichha → Sitarganj → Khatima → Tanakpur → Champawat'],
  ];
  const preview = parseSpreadsheetRows(rows, INITIAL_STOPS, DAY_PLANS, 'plan.csv', 'excel');
  assert.equal(Object.keys(preview.dayDetails).length, 2);
  assert.deepEqual(preview.dayDetails[1].bullets, [
    'Home',
    'Hapur',
    'Gajraula',
    'Moradabad',
    'Rampur',
    'Kichha',
  ]);
});

test('parseDocxText extracts Day plans, stay/time metadata, stop updates, and general sections', () => {
  const docText = `
Munsiyari Motorcycle Expedition
Overview of 10-day ride from NCR to Kumaon Himalayas.

Day 1: Plains Highway Sprint
Start: 5:00 AM
Stay: Kichha Guest House
Hapur: 60 km, 215 m quick breakfast stop.

Day 2: Eastern Kumaon Ascent
Stay: Kalamuni Homestay
Refuel cleanly at Tanakpur and Pithoragarh.

Packing Checklist
Thermal layers and rain liner
Tubeless puncture repair kit
Power bank
`;

  const preview = parseDocxText(docText, INITIAL_STOPS, 'trip-details.docx');
  assert.equal(Object.keys(preview.dayDetails).length, 2);
  assert.equal(preview.dayDetails[1].departureTime, '5:00 AM');
  assert.equal(preview.dayDetails[1].stay, 'Kichha Guest House');
  assert.equal(preview.dayDetails[2].stay, 'Kalamuni Homestay');

  const hapur = preview.stopUpdates.find((u) => u.stopId === 'd1-hapur');
  assert.ok(hapur);
  assert.equal(hapur.distanceFromPrevKm, 60);

  const packing = preview.generalSections.find((s) => /Packing Checklist/i.test(s.title));
  assert.ok(packing);
  assert.equal(packing.lines.length, 3);
});

test('parsePastedText handles Excel tab-separated paste cleanly', () => {
  const tsv = 'Day\tStop\tkm\tElevation\n1\tHapur\t62\t218\n2\tChampawat\t76\t1620';
  const preview = parsePastedText(tsv, INITIAL_STOPS, DAY_PLANS);
  assert.equal(preview.stopUpdates.length, 2);
  assert.equal(preview.stopUpdates[0].distanceFromPrevKm, 62);
  assert.equal(preview.stopUpdates[1].elevationM, 1620);
});

test('mergeImportIntoAtlas updates stops and stores source metadata without wiping untouched stops', () => {
  const preview = parseSpreadsheetRows(
    [
      ['Day', 'Stop', 'km', 'Elevation', 'Notes'],
      ['1', 'Hapur', '65', '220', 'Bypass detour'],
    ],
    INITIAL_STOPS,
    DAY_PLANS,
    'updates.xlsx',
    'excel'
  );
  const merged = mergeImportIntoAtlas(INITIAL_STOPS, EMPTY_TRIP_DETAILS, preview);
  assert.equal(merged.stops.length, INITIAL_STOPS.length);
  assert.equal(merged.stops.find((s) => s.id === 'd1-hapur')?.distanceFromPrevKm, 65);
  assert.equal(merged.stops.find((s) => s.id === 'd1-gajraula')?.distanceFromPrevKm, 52);
  assert.equal(merged.details.sourceFiles.length, 1);
  assert.equal(merged.details.sourceFiles[0].name, 'updates.xlsx');
});
