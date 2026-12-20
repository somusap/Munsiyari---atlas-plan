import type { DayPlan, RouteStop, TravelMode } from '../data/routeData';

export interface ImportedSourceMeta {
  id: string;
  name: string;
  type: 'excel' | 'docx' | 'paste';
  importedAt: string;
  summary: string;
}

export interface DayDetailEntry {
  heading?: string;
  stay?: string;
  departureTime?: string;
  bullets: string[];
  fullText: string;
  sourceName: string;
}

export interface GeneralPlanSection {
  title: string;
  lines: string[];
  sourceName: string;
}

export interface TripPlanDetails {
  sourceFiles: ImportedSourceMeta[];
  dayDetails: Record<number, DayDetailEntry>;
  generalSections: GeneralPlanSection[];
}

export interface StopPatchPreview {
  stopId: string;
  stopName: string;
  day: number;
  distanceFromPrevKm?: number;
  elevationM?: number;
  modeFromPrev?: TravelMode;
  note?: string;
}

export interface ImportPreviewResult {
  sourceName: string;
  sourceType: 'excel' | 'docx' | 'paste';
  stopUpdates: StopPatchPreview[];
  dayDetails: Record<number, DayDetailEntry>;
  generalSections: GeneralPlanSection[];
  unmatchedRows: string[];
  warnings: string[];
  summary: string;
}

export const EMPTY_TRIP_DETAILS: TripPlanDetails = {
  sourceFiles: [],
  dayDetails: {},
  generalSections: [],
};

function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function parseNumberValue(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw === 'string') {
    const cleaned = raw.replace(/,/g, '').match(/-?\d+(\.\d+)?/);
    if (cleaned) {
      const n = parseFloat(cleaned[0]);
      if (Number.isFinite(n)) return n;
    }
  }
  return undefined;
}

function parseDayNumber(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= 30) {
    return raw;
  }
  if (typeof raw === 'string') {
    const m = raw.match(/(?:day|d)\s*0*(\d{1,2})\b/i) ?? raw.trim().match(/^(\d{1,2})$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n >= 1 && n <= 30) return n;
    }
  }
  return undefined;
}

function parseMode(raw: unknown): TravelMode | undefined {
  if (typeof raw !== 'string') return undefined;
  const s = raw.toLowerCase();
  if (s.includes('trek') || s.includes('walk') || s.includes('hike') || s.includes('foot')) return 'trek';
  if (s.includes('rest') || s.includes('market') || s.includes('local stay')) return 'rest';
  if (s.includes('bike') || s.includes('ride') || s.includes('motor')) return 'bike';
  return undefined;
}

function findMatchingStop(
  nameCandidate: string,
  stops: RouteStop[],
  preferredDay?: number
): RouteStop | undefined {
  const norm = normalizeKey(nameCandidate);
  if (!norm || norm.length < 2) return undefined;

  const matches = stops.filter((s) => {
    const sn = normalizeKey(s.name);
    const ss = s.shortLabel ? normalizeKey(s.shortLabel) : '';
    return sn === norm || ss === norm || (norm.length >= 4 && (sn.includes(norm) || norm.includes(sn)));
  });

  if (matches.length === 0) return undefined;
  if (preferredDay !== undefined) {
    const exactDay = matches.find((m) => m.day === preferredDay);
    if (exactDay) return exactDay;
  }
  return matches[0];
}

function detectColumnIndex(headers: string[], aliases: string[]): number {
  const normalized = headers.map((h) => normalizeKey(String(h ?? '')));
  for (const alias of aliases) {
    const idx = normalized.findIndex((h) => h === alias);
    if (idx !== -1) return idx;
  }
  for (const alias of aliases) {
    const idx = normalized.findIndex((h) => h.includes(alias));
    if (idx !== -1) return idx;
  }
  return -1;
}

/**
 * Parses spreadsheet rows (from .xlsx, .xls, .csv, or pasted Excel TSV).
 * Supports both:
 *  - Per-stop rows (Day | Stop/Place | Distance km | Elevation m | Mode | Notes)
 *  - Per-day arrow-separated route rows (e.g., "Home → Hapur → Gajraula ...")
 */
export function parseSpreadsheetRows(
  rawRows: Array<Array<unknown>>,
  currentStops: RouteStop[],
  _dayPlans: DayPlan[],
  sourceName: string,
  sourceType: 'excel' | 'paste' = 'excel'
): ImportPreviewResult {
  const rows = rawRows.filter((row) =>
    Array.isArray(row) && row.some((cell) => String(cell ?? '').trim().length > 0)
  );

  const stopUpdatesMap = new Map<string, StopPatchPreview>();
  const dayDetails: Record<number, DayDetailEntry> = {};
  const unmatchedRows: string[] = [];
  const warnings: string[] = [];

  if (rows.length === 0) {
    return {
      sourceName,
      sourceType,
      stopUpdates: [],
      dayDetails: {},
      generalSections: [],
      unmatchedRows: [],
      warnings: ['No readable rows were found in this file.'],
      summary: 'No data found',
    };
  }

  // Detect whether first row looks like a header row
  const firstRowStrings = rows[0].map((c) => String(c ?? '').trim());
  const headerJoined = firstRowStrings.map(normalizeKey).join(' ');
  const looksLikeHeader =
    /(^|\s)(day|stop|place|location|route|city|km|distance|elev|altitude|alt|note|stay|plan|mode)(\s|$)/.test(
      headerJoined
    );

  const startIndex = looksLikeHeader ? 1 : 0;
  const colDay = looksLikeHeader
    ? detectColumnIndex(firstRowStrings, ['day', 'day no', 'day number', 'd'])
    : -1;
  const colStop = looksLikeHeader
    ? detectColumnIndex(firstRowStrings, ['stop', 'place', 'location', 'city', 'name', 'route', 'itinerary', 'stops'])
    : -1;
  const colKm = looksLikeHeader
    ? detectColumnIndex(firstRowStrings, ['distance km', 'leg km', 'km', 'distance', 'dist'])
    : -1;
  const colElev = looksLikeHeader
    ? detectColumnIndex(firstRowStrings, ['elevation m', 'altitude m', 'elevation', 'elev', 'altitude', 'alt', 'height'])
    : -1;
  const colMode = looksLikeHeader
    ? detectColumnIndex(firstRowStrings, ['mode', 'travel', 'type', 'activity'])
    : -1;
  const colNote = looksLikeHeader
    ? detectColumnIndex(firstRowStrings, ['notes', 'note', 'details', 'description', 'remarks', 'plan', 'comment'])
    : -1;
  const colStay = looksLikeHeader
    ? detectColumnIndex(firstRowStrings, ['stay', 'hotel', 'homestay', 'accommodation'])
    : -1;

  for (let i = startIndex; i < rows.length; i++) {
    const row = rows[i];
    const rowCells = row.map((c) => String(c ?? '').trim());
    const joinedLine = rowCells.filter(Boolean).join(' · ');

    const dayVal =
      colDay !== -1
        ? parseDayNumber(row[colDay])
        : parseDayNumber(rowCells[0]) ?? (i - startIndex + 1 <= 10 ? i - startIndex + 1 : undefined);

    // Check if any cell in the row contains an arrow-separated route chain (like the user's screenshot)
    const routeCell = rowCells.find((cell) => /→|->|=>/.test(cell));
    if (routeCell) {
      const targetDay = dayVal ?? (i - startIndex + 1 <= 10 ? i - startIndex + 1 : 1);
      const parts = routeCell
        .split(/→|->|=>/)
        .map((p) => p.trim())
        .filter(Boolean);

      if (targetDay >= 1 && targetDay <= 10) {
        const extraNote = colNote !== -1 ? rowCells[colNote] : '';
        const stayText = colStay !== -1 ? rowCells[colStay] : '';
        const fullText = [routeCell, extraNote].filter(Boolean).join('\n');
        dayDetails[targetDay] = {
          heading: `Day ${targetDay} Route`,
          stay: stayText || dayDetails[targetDay]?.stay,
          bullets: parts,
          fullText,
          sourceName,
        };
      }

      // Attempt to parse inline km/elev notes inside each arrow part
      for (const part of parts) {
        const kmMatch = part.match(/~?(\d+(?:\.\d+)?)\s*km/i);
        const elevMatch = part.match(/(\d{3,4}(?:,\d{3})?)\s*m\b/i);
        const cleanName = part
          .replace(/\(.*?\)/g, '')
          .replace(/~?\d+(?:\.\d+)?\s*km/gi, '')
          .replace(/\d{3,4}(?:,\d{3})?\s*m\b/gi, '')
          .replace(/ride to|trek to|descend to/gi, '')
          .trim();
        const match = findMatchingStop(cleanName, currentStops, targetDay);
        if (match && (kmMatch || elevMatch)) {
          const existing = stopUpdatesMap.get(match.id) ?? {
            stopId: match.id,
            stopName: match.name,
            day: match.day,
          };
          if (kmMatch) existing.distanceFromPrevKm = parseFloat(kmMatch[1]);
          if (elevMatch) existing.elevationM = parseFloat(elevMatch[1].replace(/,/g, ''));
          stopUpdatesMap.set(match.id, existing);
        }
      }
      continue;
    }

    // Standard per-stop tabular row
    if (looksLikeHeader && colStop !== -1) {
      const stopRaw = rowCells[colStop] ?? '';
      const kmVal = colKm !== -1 ? parseNumberValue(row[colKm]) : undefined;
      const elevVal = colElev !== -1 ? parseNumberValue(row[colElev]) : undefined;
      const modeVal = colMode !== -1 ? parseMode(row[colMode]) : undefined;
      const noteVal = colNote !== -1 ? rowCells[colNote] : '';
      const stayVal = colStay !== -1 ? rowCells[colStay] : '';

      if (dayVal && (stayVal || (noteVal && !stopRaw))) {
        const prev = dayDetails[dayVal];
        dayDetails[dayVal] = {
          heading: prev?.heading ?? `Day ${dayVal}`,
          stay: stayVal || prev?.stay,
          bullets: noteVal ? [...(prev?.bullets ?? []), noteVal] : (prev?.bullets ?? []),
          fullText: [prev?.fullText, noteVal].filter(Boolean).join('\n'),
          sourceName,
        };
      }

      if (!stopRaw) continue;
      const matched = findMatchingStop(stopRaw, currentStops, dayVal);
      if (matched) {
        const patch: StopPatchPreview = {
          stopId: matched.id,
          stopName: matched.name,
          day: matched.day,
        };
        if (kmVal !== undefined && kmVal >= 0) patch.distanceFromPrevKm = Math.round(kmVal * 10) / 10;
        if (elevVal !== undefined && elevVal >= 0) patch.elevationM = Math.round(elevVal);
        if (modeVal) patch.modeFromPrev = modeVal;
        if (noteVal) patch.note = noteVal;
        if (
          patch.distanceFromPrevKm !== undefined ||
          patch.elevationM !== undefined ||
          patch.modeFromPrev !== undefined ||
          patch.note !== undefined
        ) {
          stopUpdatesMap.set(matched.id, patch);
        }
      } else {
        unmatchedRows.push(joinedLine);
        if (dayVal && dayVal >= 1 && dayVal <= 10) {
          const prev = dayDetails[dayVal];
          dayDetails[dayVal] = {
            heading: prev?.heading ?? `Day ${dayVal}`,
            stay: stayVal || prev?.stay,
            bullets: [...(prev?.bullets ?? []), joinedLine],
            fullText: [prev?.fullText, joinedLine].filter(Boolean).join('\n'),
            sourceName,
          };
        }
      }
      continue;
    }

    // Headerless generic row: attach to matching day notes if day is mentioned
    const inlineDay = parseDayNumber(rowCells[0]) ?? (i - startIndex + 1 <= 10 ? i - startIndex + 1 : undefined);
    if (inlineDay && joinedLine) {
      const prev = dayDetails[inlineDay];
      dayDetails[inlineDay] = {
        heading: prev?.heading ?? `Day ${inlineDay}`,
        bullets: [...(prev?.bullets ?? []), joinedLine],
        fullText: [prev?.fullText, joinedLine].filter(Boolean).join('\n'),
        sourceName,
      };
    } else if (joinedLine) {
      unmatchedRows.push(joinedLine);
    }
  }

  const stopUpdates = Array.from(stopUpdatesMap.values());
  const dayCount = Object.keys(dayDetails).length;
  if (stopUpdates.length === 0 && dayCount === 0) {
    warnings.push(
      'No existing stop names matched directly. Check column headers (Day, Stop, km, Elevation, Notes) or review the unmatched rows.'
    );
  }

  const summaryParts: string[] = [];
  if (stopUpdates.length > 0) summaryParts.push(`${stopUpdates.length} stop update${stopUpdates.length === 1 ? '' : 's'}`);
  if (dayCount > 0) summaryParts.push(`${dayCount} day note${dayCount === 1 ? '' : 's'}`);
  if (unmatchedRows.length > 0) summaryParts.push(`${unmatchedRows.length} unmatched row${unmatchedRows.length === 1 ? '' : 's'}`);

  return {
    sourceName,
    sourceType,
    stopUpdates,
    dayDetails,
    generalSections: [],
    unmatchedRows,
    warnings,
    summary: summaryParts.join(' · ') || 'Parsed spreadsheet',
  };
}

/**
 * Parses extracted Word (.docx) plain text into structured Day 1–10 plans,
 * stay/time metadata, stop notes, and general sections (packing, permits, contacts, budget).
 */
export function parseDocxText(
  rawText: string,
  currentStops: RouteStop[],
  sourceName: string
): ImportPreviewResult {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/^[•*\-–]\s*/, '').trim())
    .filter((line) => line.length > 0);

  const dayDetails: Record<number, DayDetailEntry> = {};
  const generalSections: GeneralPlanSection[] = [];
  const stopUpdatesMap = new Map<string, StopPatchPreview>();
  const warnings: string[] = [];

  if (lines.length === 0) {
    return {
      sourceName,
      sourceType: 'docx',
      stopUpdates: [],
      dayDetails: {},
      generalSections: [],
      unmatchedRows: [],
      warnings: ['This Word document appears to be empty.'],
      summary: 'No text found',
    };
  }

  let currentDay: number | null = null;
  let currentGeneral: GeneralPlanSection | null = null;

  const generalHeadingRegex =
    /^(packing|gear|checklist|budget|cost|expense|expenses|hotel|hotels|stay|stays|accommodation|emergency|contacts|permits?|tips|notes|bike\s+prep|maintenance|important|things\s+to\s+carry|overview|summary)\b/i;

  for (const line of lines) {
    // Match "Day 1", "DAY 02: Title", "Day 3 - Munsiyari", etc.
    const dayMatch = line.match(/^day\s*0*(\d{1,2})\b\s*[:\-–—.]?\s*(.*)$/i);
    if (dayMatch) {
      const dayNum = parseInt(dayMatch[1], 10);
      if (dayNum >= 1 && dayNum <= 30) {
        currentDay = dayNum;
        currentGeneral = null;
        const heading = dayMatch[2]?.trim() || `Day ${dayNum}`;
        if (!dayDetails[dayNum]) {
          dayDetails[dayNum] = {
            heading,
            bullets: [],
            fullText: '',
            sourceName,
          };
        } else if (dayMatch[2]?.trim()) {
          dayDetails[dayNum].heading = heading;
        }
        continue;
      }
    }

    // Match top-level general section headings (short standalone lines with known topic words, not key: value metadata)
    const isKeyValueLine = /^[a-z][a-z\s]{1,28}[:\-–]\s+\S/i.test(line);
    if (!isKeyValueLine && line.length <= 48 && generalHeadingRegex.test(line)) {
      currentDay = null;
      currentGeneral = {
        title: line.replace(/[:\-–—]+$/, '').trim(),
        lines: [],
        sourceName,
      };
      generalSections.push(currentGeneral);
      continue;
    }

    if (currentDay !== null) {
      const entry = dayDetails[currentDay];
      entry.bullets.push(line);
      entry.fullText = entry.fullText ? `${entry.fullText}\n${line}` : line;

      // Extract stay/homestay mentions
      const stayMatch = line.match(/^(?:stay|hotel|homestay|accommodation|night\s*stay)\s*[:\-–]\s*(.+)$/i);
      if (stayMatch) {
        entry.stay = stayMatch[1].trim();
      }
      // Extract departure/start time mentions
      const timeMatch = line.match(/^(?:start|departure|depart|leave|timing|time)\s*[:\-–]\s*(.+)$/i);
      if (timeMatch) {
        entry.departureTime = timeMatch[1].trim();
      }

      // Opportunistically capture stop-specific km or elevation lines like "Kalamuni: 20 km, 2,740 m"
      const inlineKm = line.match(/(\d+(?:\.\d+)?)\s*km\b/i);
      const inlineElev = line.match(/(\d{3,4}(?:,\d{3})?)\s*m\b/i);
      if (inlineKm || inlineElev) {
        const leadingName = line.split(/[:\-–—(]/)[0]?.trim();
        if (leadingName && leadingName.length >= 3 && leadingName.length <= 36) {
          const matched = findMatchingStop(leadingName, currentStops, currentDay);
          if (matched) {
            const patch: StopPatchPreview = stopUpdatesMap.get(matched.id) ?? {
              stopId: matched.id,
              stopName: matched.name,
              day: matched.day,
            };
            if (inlineKm && !patch.distanceFromPrevKm) patch.distanceFromPrevKm = parseFloat(inlineKm[1]);
            if (inlineElev && !patch.elevationM) patch.elevationM = parseFloat(inlineElev[1].replace(/,/g, ''));
            patch.note = line;
            stopUpdatesMap.set(matched.id, patch);
          }
        }
      }
      continue;
    }

    if (currentGeneral) {
      currentGeneral.lines.push(line);
      continue;
    }

    // Intro lines before the first Day/General heading
    let overview = generalSections.find((s) => s.title === 'Trip Overview');
    if (!overview) {
      overview = { title: 'Trip Overview', lines: [], sourceName };
      generalSections.push(overview);
    }
    overview.lines.push(line);
  }

  // Drop empty general sections
  const filteredGeneral = generalSections.filter((sec) => sec.lines.length > 0);
  const stopUpdates = Array.from(stopUpdatesMap.values());
  const dayCount = Object.keys(dayDetails).length;

  if (dayCount === 0 && filteredGeneral.length === 0) {
    warnings.push('No Day headers were detected; content was placed under Trip Overview.');
  }

  const summaryParts: string[] = [];
  if (dayCount > 0) summaryParts.push(`${dayCount} detailed day plan${dayCount === 1 ? '' : 's'}`);
  if (filteredGeneral.length > 0) summaryParts.push(`${filteredGeneral.length} section${filteredGeneral.length === 1 ? '' : 's'}`);
  if (stopUpdates.length > 0) summaryParts.push(`${stopUpdates.length} stop note${stopUpdates.length === 1 ? '' : 's'}`);

  return {
    sourceName,
    sourceType: 'docx',
    stopUpdates,
    dayDetails,
    generalSections: filteredGeneral,
    unmatchedRows: [],
    warnings,
    summary: summaryParts.join(' · ') || 'Parsed Word document',
  };
}

/**
 * Parses pasted tab-separated Excel text into spreadsheet rows.
 */
export function parsePastedText(
  text: string,
  currentStops: RouteStop[],
  dayPlans: DayPlan[]
): ImportPreviewResult {
  const rawLines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  const hasTabsOrCsv = rawLines.some((l) => l.includes('\t') || l.split(',').length >= 3);
  if (hasTabsOrCsv || rawLines.some((l) => /→|->|=>/.test(l))) {
    const rows = rawLines.map((line) =>
      line.includes('\t') ? line.split('\t') : line.includes('→') || line.includes('->') ? [line] : line.split(',')
    );
    return parseSpreadsheetRows(rows, currentStops, dayPlans, 'Pasted Table Data', 'paste');
  }

  const docResult = parseDocxText(text, currentStops, 'Pasted Trip Plan');
  return { ...docResult, sourceType: 'paste' };
}

/**
 * Applies an ImportPreviewResult cleanly to the current stops and TripPlanDetails.
 */
export function mergeImportIntoAtlas(
  currentStops: RouteStop[],
  currentDetails: TripPlanDetails,
  preview: ImportPreviewResult
): { stops: RouteStop[]; details: TripPlanDetails } {
  const patchMap = new Map(preview.stopUpdates.map((u) => [u.stopId, u]));
  const nextStops = currentStops.map((stop) => {
    const patch = patchMap.get(stop.id);
    if (!patch) return stop;
    return {
      ...stop,
      distanceFromPrevKm:
        patch.distanceFromPrevKm !== undefined ? patch.distanceFromPrevKm : stop.distanceFromPrevKm,
      elevationM: patch.elevationM !== undefined ? patch.elevationM : stop.elevationM,
      modeFromPrev: patch.modeFromPrev !== undefined ? patch.modeFromPrev : stop.modeFromPrev,
      note: patch.note !== undefined ? patch.note : stop.note,
    };
  });

  const nextDayDetails: Record<number, DayDetailEntry> = { ...currentDetails.dayDetails };
  for (const [dayKey, entry] of Object.entries(preview.dayDetails)) {
    const dayNum = Number(dayKey);
    const prev = nextDayDetails[dayNum];
    if (!prev || preview.sourceType === 'docx') {
      nextDayDetails[dayNum] = entry;
    } else {
      nextDayDetails[dayNum] = {
        ...prev,
        stay: entry.stay ?? prev.stay,
        departureTime: entry.departureTime ?? prev.departureTime,
        bullets: Array.from(new Set([...prev.bullets, ...entry.bullets])),
        fullText: `${prev.fullText}\n${entry.fullText}`.trim(),
      };
    }
  }

  const nextGeneral = [
    ...currentDetails.generalSections.filter((s) => s.sourceName !== preview.sourceName),
    ...preview.generalSections,
  ];

  const sourceMeta: ImportedSourceMeta = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: preview.sourceName,
    type: preview.sourceType,
    importedAt: new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    summary: preview.summary,
  };

  return {
    stops: nextStops,
    details: {
      sourceFiles: [
        sourceMeta,
        ...currentDetails.sourceFiles.filter((f) => f.name !== preview.sourceName),
      ],
      dayDetails: nextDayDetails,
      generalSections: nextGeneral,
    },
  };
}

/**
 * Browser-side file reader dispatching to SheetJS (.xlsx/.xls/.csv) or Mammoth (.docx).
 */
export async function parseUploadedFile(
  file: File,
  currentStops: RouteStop[],
  dayPlans: DayPlan[]
): Promise<ImportPreviewResult> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls') || lowerName.endsWith('.csv')) {
    const XLSX = await import('xlsx');
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('The Excel file does not contain any readable sheets.');
    }
    const allRows: Array<Array<unknown>> = [];
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const sheetRows = XLSX.utils.sheet_to_json<Array<unknown>>(sheet, {
        header: 1,
        defval: '',
      });
      allRows.push(...sheetRows);
      // Only read extra sheets if first sheet had very little data
      if (allRows.length > 0 && workbook.SheetNames.length > 1 && sheetName === firstSheetName) {
        break;
      }
    }
    return parseSpreadsheetRows(allRows, currentStops, dayPlans, file.name, 'excel');
  }

  if (lowerName.endsWith('.docx')) {
    const mammothModule = await import('mammoth');
    const mammoth = mammothModule.default ?? mammothModule;
    const buffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    return parseDocxText(result.value, currentStops, file.name);
  }

  if (lowerName.endsWith('.txt') || lowerName.endsWith('.md')) {
    const text = await file.text();
    return parsePastedText(text, currentStops, dayPlans);
  }

  throw new Error('Unsupported file format. Please upload an .xlsx, .xls, .csv, or .docx file.');
}
