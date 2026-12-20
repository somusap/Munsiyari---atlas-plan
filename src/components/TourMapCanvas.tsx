import React from 'react';
import topoPaperImg from '../assets/images/himalayan_topo_paper_1797762199215.jpg';
import {
  CATEGORY_STYLE,
  MAP_HEIGHT,
  MAP_RIVER_PATHS,
  MAP_WIDTH,
  type ElevationUnit,
  type MapFocus,
  type RouteStop,
} from '../data/routeData';
import { formatDistance, formatElevationCompact, type RouteSummaryStats } from '../utils/routeMath';

interface TourMapCanvasProps {
  stops: RouteStop[];
  stats: RouteSummaryStats;
  unit: ElevationUnit;
  focus: MapFocus;
  selectedStopId: string | null;
  onSelectStop: (stopId: string) => void;
  svgRef?: React.RefObject<SVGSVGElement | null>;
  homeName: string;
}

interface SegmentDef {
  from: { x: number; y: number };
  to: { x: number; y: number };
  km: number;
  mode: 'bike' | 'trek' | 'rest';
  color: string;
  label?: string;
  curveOffset?: number;
  labelOffset?: { dx: number; dy: number };
  dashed?: boolean;
  subtle?: boolean;
  fontSize?: number;
}

function buildCurvePath(
  from: { x: number; y: number },
  to: { x: number; y: number },
  curveOffset = 0
): { d: string; mid: { x: number; y: number } } {
  if (curveOffset === 0) {
    return {
      d: `M ${from.x} ${from.y} L ${to.x} ${to.y}`,
      mid: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
    };
  }
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const cx = (from.x + to.x) / 2 + nx * curveOffset;
  const cy = (from.y + to.y) / 2 + ny * curveOffset;
  // Point at t = 0.5 on quadratic bezier
  const midX = 0.25 * from.x + 0.5 * cx + 0.25 * to.x;
  const midY = 0.25 * from.y + 0.5 * cy + 0.25 * to.y;
  return {
    d: `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`,
    mid: { x: midX, y: midY },
  };
}

function DistanceBadge({
  x,
  y,
  text,
  color,
  fontSize = 11,
  isTrek = false,
}: {
  x: number;
  y: number;
  text: string;
  color: string;
  fontSize?: number;
  isTrek?: boolean;
}) {
  const paddingX = fontSize <= 10 ? 5 : 6;
  const charWidth = fontSize * 0.61;
  const w = Math.max(36, text.length * charWidth + paddingX * 2);
  const h = fontSize + 7;
  return (
    <g transform={`translate(${x}, ${y})`} pointerEvents="none">
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        rx={h / 2}
        fill="#FBF9F5"
        fillOpacity={0.96}
        stroke={color}
        strokeOpacity={isTrek ? 0.85 : 0.45}
        strokeWidth={isTrek ? 1.2 : 0.9}
        strokeDasharray={isTrek ? '3 2' : undefined}
      />
      <text
        x={0}
        y={fontSize * 0.35}
        textAnchor="middle"
        fill={color}
        fontSize={fontSize}
        fontFamily="IBM Plex Mono, monospace"
        fontWeight={600}
      >
        {text}
      </text>
    </g>
  );
}

function CompassRose({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} opacity={0.82} pointerEvents="none">
      <circle r={34} fill="#FBF9F5" fillOpacity={0.86} stroke="#C7BEAE" strokeWidth={1} />
      <circle r={27} fill="none" stroke="#D6CEBE" strokeWidth={0.8} strokeDasharray="2 3" />
      <polygon points="0,-24 5,-4 0,0 -5,-4" fill="#1C1917" />
      <polygon points="0,24 5,4 0,0 -5,4" fill="#A8A29E" />
      <polygon points="-24,0 -4,-5 0,0 -4,5" fill="#A8A29E" />
      <polygon points="24,0 4,-5 0,0 4,5" fill="#78716C" />
      <text
        x={0}
        y={-30}
        textAnchor="middle"
        fill="#1C1917"
        fontSize={10}
        fontFamily="IBM Plex Mono, monospace"
        fontWeight={600}
      >
        N
      </text>
    </g>
  );
}

function PeakMarker({ x, y, name, elev }: { x: number; y: number; name: string; elev: string }) {
  return (
    <g transform={`translate(${x}, ${y})`} pointerEvents="none">
      <polygon points="0,-10 9,6 -9,6" fill="#57534E" fillOpacity={0.78} />
      <polygon points="0,-10 3.2,-4 -3.2,-4" fill="#FFFFFF" />
      <text
        x={0}
        y={19}
        textAnchor="middle"
        fill="#44403C"
        fontSize={10.5}
        fontFamily="Fraunces, Georgia, serif"
        fontStyle="italic"
      >
        {name}
      </text>
      <text
        x={0}
        y={31}
        textAnchor="middle"
        fill="#78716C"
        fontSize={9.5}
        fontFamily="IBM Plex Mono, monospace"
      >
        {elev}
      </text>
    </g>
  );
}

function BikeLegendIcon({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <line x1={0} y1={0} x2={26} y2={0} stroke={color} strokeWidth={3} strokeLinecap="round" />
      <circle cx={13} cy={0} r={3} fill="#FBF9F5" stroke={color} strokeWidth={1.5} />
    </g>
  );
}

export const TourMapCanvas: React.FC<TourMapCanvasProps> = ({
  stops,
  stats,
  unit,
  focus,
  selectedStopId,
  onSelectStop,
  svgRef,
  homeName,
}) => {
  const byId = new Map(stops.map((s) => [s.id, s]));
  const get = (id: string) => byId.get(id)!;

  const isLocalView = focus === 'local';
  const showReturnOverlay = focus === 'full' || focus === 'return';
  const showOutboundOverlay = focus === 'full' || focus === 'outbound';

  // Main map route segments (1600x920 overview)
  const outboundHighwayIds = [
    'd1-home',
    'd1-hapur',
    'd1-gajraula',
    'd1-moradabad',
    'd1-rampur',
    'd1-kichha',
  ];
  const outboundMountainIds = [
    'd1-kichha',
    'd2-sitarganj',
    'd2-khatima',
    'd2-tanakpur',
    'd2-champawat',
    'd2-lohaghat',
    'd2-pithoragarh',
    'd2-thal',
    'd2-birthi',
    'd2-kalamuni',
    'd3-panchachuli',
  ];

  const mainSegments: SegmentDef[] = [];

  if (showOutboundOverlay) {
    for (let i = 1; i < outboundHighwayIds.length; i++) {
      const a = get(outboundHighwayIds[i - 1]);
      const b = get(outboundHighwayIds[i]);
      if (a.mainPos && b.mainPos) {
        mainSegments.push({
          from: a.mainPos,
          to: b.mainPos,
          km: b.distanceFromPrevKm,
          mode: 'bike',
          color: CATEGORY_STYLE.highway.stroke,
          curveOffset: i % 2 === 0 ? -12 : 10,
          labelOffset: { dx: 0, dy: 2 },
        });
      }
    }

    for (let i = 1; i < outboundMountainIds.length; i++) {
      const a = get(outboundMountainIds[i - 1]);
      const b = get(outboundMountainIds[i]);
      if (a.mainPos && b.mainPos) {
        mainSegments.push({
          from: a.mainPos,
          to: b.mainPos,
          km: b.distanceFromPrevKm,
          mode: 'bike',
          color: CATEGORY_STYLE.mountain.stroke,
          curveOffset:
            b.id === 'd2-tanakpur'
              ? 12
              : b.id === 'd2-champawat'
                ? -18
                : b.id === 'd2-pithoragarh'
                  ? -14
                  : b.id === 'd2-birthi'
                    ? -12
                    : 10,
          labelOffset:
            b.id === 'd2-sitarganj'
              ? { dx: 0, dy: -16 }
              : b.id === 'd2-khatima'
                ? { dx: 0, dy: -16 }
                : b.id === 'd2-tanakpur'
                  ? { dx: -4, dy: -18 }
                  : b.id === 'd2-champawat'
                    ? { dx: -24, dy: 2 }
                    : b.id === 'd2-lohaghat'
                      ? { dx: 24, dy: -2 }
                      : b.id === 'd2-pithoragarh'
                        ? { dx: -22, dy: -10 }
                        : b.id === 'd2-thal'
                          ? { dx: 24, dy: 2 }
                          : b.id === 'd2-birthi'
                            ? { dx: -16, dy: -16 }
                            : b.id === 'd2-kalamuni'
                              ? { dx: 22, dy: 6 }
                              : { dx: 0, dy: -16 },
        });
      }
    }
  }

  // Return loop variant (Day 9 Betulidhar spur + Champawat->Sitarganj return line + Day 10 Rudrapur detour)
  if (showReturnOverlay) {
    const betulidhar = get('d9-betulidhar');
    const kalamuni = get('d2-kalamuni');
    const munsiyari = get('d3-panchachuli');
    const kichha = get('d1-kichha');
    const rudrapur = get('d10-rudrapur');
    const rampur = get('d1-rampur');
    const champawat = get('d2-champawat');
    const sitarganj = get('d2-sitarganj');

    if (munsiyari.mainPos && betulidhar.mainPos && kalamuni.mainPos) {
      mainSegments.push({
        from: munsiyari.mainPos,
        to: betulidhar.mainPos,
        km: betulidhar.distanceFromPrevKm,
        mode: 'bike',
        color: '#9A3412',
        dashed: true,
        subtle: focus === 'full',
        curveOffset: -18,
        labelOffset: { dx: 20, dy: -6 },
      });
      mainSegments.push({
        from: betulidhar.mainPos,
        to: kalamuni.mainPos,
        km: get('d9-kalamuni').distanceFromPrevKm,
        mode: 'bike',
        color: '#9A3412',
        dashed: true,
        subtle: focus === 'full',
        curveOffset: -12,
        labelOffset: { dx: -20, dy: -10 },
      });
    }

    if (focus === 'full' && champawat.mainPos && sitarganj.mainPos) {
      mainSegments.push({
        from: champawat.mainPos,
        to: sitarganj.mainPos,
        km: get('d9-sitarganj').distanceFromPrevKm,
        mode: 'bike',
        color: '#9A3412',
        dashed: true,
        subtle: true,
        curveOffset: -26,
        labelOffset: { dx: -28, dy: -6 },
      });
    }

    if (kichha.mainPos && rudrapur.mainPos && rampur.mainPos) {
      mainSegments.push({
        from: kichha.mainPos,
        to: rudrapur.mainPos,
        km: rudrapur.distanceFromPrevKm,
        mode: 'bike',
        color: '#854D0E',
        dashed: true,
        subtle: focus === 'full',
        curveOffset: 18,
        labelOffset: { dx: 22, dy: 8 },
      });
      mainSegments.push({
        from: rudrapur.mainPos,
        to: rampur.mainPos,
        km: get('d10-rampur').distanceFromPrevKm,
        mode: 'bike',
        color: '#854D0E',
        dashed: true,
        subtle: focus === 'full',
        curveOffset: 24,
        labelOffset: { dx: -26, dy: 12 },
      });
    }

    // On Return focus, also draw the return mountain & highway line cleanly
    if (focus === 'return') {
      const returnChain = [
        { from: 'd2-kalamuni', to: 'd2-birthi', km: get('d9-birthi').distanceFromPrevKm, color: '#9A3412', off: 12, lx: -16, ly: -14 },
        { from: 'd2-birthi', to: 'd2-thal', km: get('d9-thal').distanceFromPrevKm, color: '#9A3412', off: -12, lx: 20, ly: 6 },
        { from: 'd2-thal', to: 'd2-pithoragarh', km: get('d9-pithoragarh').distanceFromPrevKm, color: '#9A3412', off: 12, lx: 26, ly: 0 },
        { from: 'd2-pithoragarh', to: 'd2-lohaghat', km: get('d9-lohaghat').distanceFromPrevKm, color: '#9A3412', off: -14, lx: -24, ly: -8 },
        { from: 'd2-lohaghat', to: 'd2-champawat', km: get('d9-champawat').distanceFromPrevKm, color: '#9A3412', off: 10, lx: 26, ly: 0 },
        { from: 'd2-champawat', to: 'd2-sitarganj', km: get('d9-sitarganj').distanceFromPrevKm, color: '#9A3412', off: -28, lx: -26, ly: -12 },
        { from: 'd2-sitarganj', to: 'd1-kichha', km: get('d9-kichha').distanceFromPrevKm, color: '#9A3412', off: 10, lx: 0, ly: -16 },
        { from: 'd1-rampur', to: 'd1-moradabad', km: get('d10-moradabad').distanceFromPrevKm, color: '#854D0E', off: -12, lx: 0, ly: 2 },
        { from: 'd1-moradabad', to: 'd1-gajraula', km: get('d10-gajraula').distanceFromPrevKm, color: '#854D0E', off: 12, lx: 0, ly: 2 },
        { from: 'd1-gajraula', to: 'd1-hapur', km: get('d10-hapur').distanceFromPrevKm, color: '#854D0E', off: -10, lx: 0, ly: 2 },
        { from: 'd1-hapur', to: 'd1-home', km: get('d10-home').distanceFromPrevKm, color: '#854D0E', off: 10, lx: 0, ly: 2 },
      ];
      for (const leg of returnChain) {
        const a = get(leg.from);
        const b = get(leg.to);
        if (a.mainPos && b.mainPos) {
          mainSegments.push({
            from: a.mainPos,
            to: b.mainPos,
            km: leg.km,
            mode: 'bike',
            color: leg.color,
            curveOffset: leg.off,
            labelOffset: { dx: leg.lx, dy: leg.ly },
          });
        }
      }
    }
  }

  // Local Munsiyari segments (shared logic for Inset & Full Local view)
  const localEdgeDefinitions: Array<{
    fromId: string;
    toId: string;
    kmId: string;
    mode: 'bike' | 'trek';
    color: string;
    curveOffset?: number;
    label?: string;
    dx?: number;
    dy?: number;
  }> = [
    { fromId: 'd2-kalamuni', toId: 'd3-panchachuli', kmId: 'd3-panchachuli', mode: 'bike', color: '#9A3412', curveOffset: -22, dx: -18, dy: -6 },
    { fromId: 'd3-panchachuli', toId: 'd3-sarmoli', kmId: 'd3-sarmoli', mode: 'bike', color: '#1E3A8A', curveOffset: -10, dx: 14, dy: -10 },
    { fromId: 'd3-sarmoli', toId: 'd3-museum', kmId: 'd3-museum', mode: 'bike', color: '#1E3A8A', curveOffset: -12, dx: -16, dy: -6 },
    { fromId: 'd3-museum', toId: 'd3-darkot', kmId: 'd3-darkot', mode: 'bike', color: '#1E3A8A', curveOffset: 8, dx: -14, dy: -12 },
    { fromId: 'd3-panchachuli', toId: 'd4-balati', kmId: 'd4-balati', mode: 'bike', color: '#1E3A8A', curveOffset: -14, dx: -24, dy: 0 },
    { fromId: 'd4-balati', toId: 'd4-khaliya', kmId: 'd4-khaliya', mode: 'trek', color: '#0F766E', curveOffset: -18, label: 'trek', dx: -18, dy: -10 },
    { fromId: 'd4-khaliya', toId: 'd5-zero-point', kmId: 'd5-zero-point', mode: 'trek', color: '#0F766E', curveOffset: -10, label: 'trek', dx: -4, dy: -16 },
    { fromId: 'd4-balati', toId: 'd5-naina', kmId: 'd5-naina', mode: 'bike', color: '#1E3A8A', curveOffset: 16, dx: 22, dy: -2 },
    { fromId: 'd5-naina', toId: 'd6-gori', kmId: 'd6-gori', mode: 'bike', color: '#1E3A8A', curveOffset: -14, dx: 14, dy: -12 },
    { fromId: 'd6-gori', toId: 'd6-madkot', kmId: 'd6-madkot', mode: 'bike', color: '#1E3A8A', curveOffset: 14, dx: 16, dy: -8 },
    { fromId: 'd6-madkot', toId: 'd3-panchachuli', kmId: 'd6-return', mode: 'bike', color: '#1E3A8A', curveOffset: 34, label: 'ret', dx: 0, dy: 14 },
    { fromId: 'd3-panchachuli', toId: 'd7-talla-dummar', kmId: 'd7-talla-dummar', mode: 'bike', color: '#1E3A8A', curveOffset: 12, dx: 16, dy: -6 },
    { fromId: 'd7-talla-dummar', toId: 'd7-sara', kmId: 'd7-sara', mode: 'bike', color: '#1E3A8A', curveOffset: 10, dx: 16, dy: 10 },
    { fromId: 'd7-sara', toId: 'd7-nanda-devi', kmId: 'd7-nanda-devi', mode: 'bike', color: '#1E3A8A', curveOffset: 14, dx: -14, dy: 14 },
    { fromId: 'd7-nanda-devi', toId: 'd9-betulidhar', kmId: 'd9-betulidhar', mode: 'bike', color: '#9A3412', curveOffset: 12, dx: 0, dy: -14 },
    { fromId: 'd9-betulidhar', toId: 'd2-kalamuni', kmId: 'd9-kalamuni', mode: 'bike', color: '#9A3412', curveOffset: 16, dx: -8, dy: 16 },
  ];

  // Stops visible on main overview map
  const mainNodeIds = [
    ...(showOutboundOverlay || showReturnOverlay
      ? [
          'd1-home',
          'd1-hapur',
          'd1-gajraula',
          'd1-moradabad',
          'd1-rampur',
          'd1-kichha',
          'd2-sitarganj',
          ...(focus === 'return' ? [] : ['d2-khatima', 'd2-tanakpur']),
          'd2-champawat',
          'd2-lohaghat',
          'd2-pithoragarh',
          'd2-thal',
          'd2-birthi',
          'd2-kalamuni',
          'd3-panchachuli',
        ]
      : []),
    ...(showReturnOverlay ? ['d9-betulidhar', 'd10-rudrapur'] : []),
  ];
  const uniqueMainNodes = Array.from(new Set(mainNodeIds)).map((id) => get(id));

  // Stops visible on local map / inset
  const localNodeIds = [
    'd2-kalamuni',
    'd3-panchachuli',
    'd3-sarmoli',
    'd3-museum',
    'd3-darkot',
    'd4-balati',
    'd4-khaliya',
    'd5-zero-point',
    'd5-naina',
    'd6-gori',
    'd6-madkot',
    'd7-talla-dummar',
    'd7-sara',
    'd7-nanda-devi',
    'd9-betulidhar',
  ];
  const localNodes = localNodeIds.map((id) => get(id));

  const titleByFocus: Record<MapFocus, { title: string; subtitle: string }> = {
    full: {
      title: `${homeName} to Munsiyari Bike Tour Map`,
      subtitle: '10-Day Eastern Kumaon Loop · Champawat & Pithoragarh corridor',
    },
    outbound: {
      title: 'Outbound Climb — Days 1 & 2',
      subtitle: `${homeName} → Kichha → Tanakpur → Champawat → Lohaghat → Pithoragarh → Kalamuni`,
    },
    local: {
      title: 'Munsiyari Local Loop — Days 3 to 8',
      subtitle: 'Sarmoli · Darkot · Khaliya Top & Zero Point Trek · Gori Valley · Waterfalls',
    },
    return: {
      title: 'Return Descent — Days 9 & 10',
      subtitle: `Betulidhar → Pithoragarh → Champawat → Sitarganj → Kichha → Rudrapur → ${homeName}`,
    },
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
      className="block w-full h-auto select-none bg-[#F9F6F0]"
      role="img"
      aria-label={`${homeName} to Munsiyari bike tour map showing place names, leg distances in km, and elevations`}
      data-testid="tour-map-svg"
    >
      <defs>
        <pattern id="graticule" width="160" height="160" patternUnits="userSpaceOnUse">
          <path d="M 160 0 L 0 0 0 160" fill="none" stroke="#E5DEC9" strokeWidth="0.65" strokeDasharray="3 5" />
        </pattern>
        <clipPath id="insetClip">
          <rect x={42} y={170} width={656} height={314} rx={2} />
        </clipPath>
        <filter id="paperShadow" x="-5%" y="-5%" width="110%" height="110%">
          <feDropShadow dx="0" dy="2" stdDeviation="4" floodColor="#1C1917" floodOpacity="0.06" />
        </filter>
        <marker
          id="arrow-highway"
          viewBox="0 0 10 10"
          refX="7"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#854D0E" />
        </marker>
        <marker
          id="arrow-mountain"
          viewBox="0 0 10 10"
          refX="7"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#9A3412" />
        </marker>
        <marker
          id="arrow-local"
          viewBox="0 0 10 10"
          refX="7"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#1E3A8A" />
        </marker>
      </defs>

      {/* Base Archival Paper Backdrop */}
      <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="#F9F6F0" />
      <image
        href={topoPaperImg}
        x={0}
        y={0}
        width={MAP_WIDTH}
        height={MAP_HEIGHT}
        preserveAspectRatio="xMidYMid slice"
        opacity={isLocalView ? 0.92 : 0.98}
      />

      {/* Subtle lat/long grid */}
      <rect x={24} y={24} width={MAP_WIDTH - 48} height={MAP_HEIGHT - 48} fill="url(#graticule)" opacity={0.65} />

      {/* Outer Cartographic Double Hairline Frame */}
      <rect x={16} y={16} width={MAP_WIDTH - 32} height={MAP_HEIGHT - 32} fill="none" stroke="#C7BEAE" strokeWidth={1.2} />
      <rect x={22} y={22} width={MAP_WIDTH - 44} height={MAP_HEIGHT - 44} fill="none" stroke="#DDD6C7" strokeWidth={0.8} />

      {/* Title Block (Top-left on overview, always crisp) */}
      <g transform="translate(42, 56)">
        <text
          x={0}
          y={0}
          fill="#78716C"
          fontSize={11}
          fontFamily="IBM Plex Mono, monospace"
          letterSpacing="0.16em"
        >
          {`KUMAON HIMALAYAS · UTTARAKHAND · ${stats.daysCount} DAYS`}
        </text>
        <text
          x={0}
          y={32}
          fill="#1C1917"
          fontSize={29}
          fontFamily="Fraunces, Georgia, serif"
          fontWeight={600}
        >
          {titleByFocus[focus].title}
        </text>
        <text
          x={0}
          y={54}
          fill="#57534E"
          fontSize={13.5}
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          {titleByFocus[focus].subtitle}
        </text>
      </g>

      {/* ==================== OVERVIEW / OUTBOUND / RETURN MAP ==================== */}
      {!isLocalView && (
        <g>
          {/* Lat / Long Edge Ticks */}
          <text x={32} y={760} fill="#A8A29E" fontSize={10} fontFamily="IBM Plex Mono, monospace">28°40′N</text>
          <text x={32} y={564} fill="#A8A29E" fontSize={10} fontFamily="IBM Plex Mono, monospace">29°35′N</text>
          <text x={32} y={126} fill="#A8A29E" fontSize={10} fontFamily="IBM Plex Mono, monospace">30°05′N</text>
          <text x={496} y={892} fill="#A8A29E" fontSize={10} fontFamily="IBM Plex Mono, monospace">78°30′E</text>
          <text x={786} y={892} fill="#A8A29E" fontSize={10} fontFamily="IBM Plex Mono, monospace">79°05′E</text>
          <text x={1086} y={892} fill="#A8A29E" fontSize={10} fontFamily="IBM Plex Mono, monospace">80°05′E</text>

          {/* Subtle Terrain Zone Labels */}
          <text x={240} y={806} fill="#A8A29E" fontSize={13} fontFamily="Fraunces, Georgia, serif" fontStyle="italic" letterSpacing="0.08em">
            Gangetic Plains · NH-9 Highway Corridor
          </text>
          <text x={818} y={740} fill="#A8A29E" fontSize={12} fontFamily="Fraunces, Georgia, serif" fontStyle="italic" letterSpacing="0.06em">
            Terai Plains · Nepal Border
          </text>
          <text x={1265} y={482} fill="#A8A29E" fontSize={12} fontFamily="Fraunces, Georgia, serif" fontStyle="italic" letterSpacing="0.06em">
            Eastern Kumaon Ridge
          </text>

          {/* Faint Cartographic Rivers */}
          <g fill="none" stroke="#9BB5C9" strokeWidth={2} strokeLinecap="round" opacity={0.55}>
            <path d={MAP_RIVER_PATHS.ganga} />
            <path d={MAP_RIVER_PATHS.ramganga} />
            <path d={MAP_RIVER_PATHS.sharda} />
            <path d={MAP_RIVER_PATHS.goriganga} />
          </g>
          <text x={268} y={608} fill="#6B8CA6" fontSize={10.5} fontFamily="Fraunces, Georgia, serif" fontStyle="italic">Ganga</text>
          <text x={1232} y={208} fill="#6B8CA6" fontSize={10.5} fontFamily="Fraunces, Georgia, serif" fontStyle="italic">Ramganga</text>
          <text x={1196} y={554} fill="#6B8CA6" fontSize={10.5} fontFamily="Fraunces, Georgia, serif" fontStyle="italic">Sharda</text>
          <text x={1524} y={392} fill="#6B8CA6" fontSize={10.5} fontFamily="Fraunces, Georgia, serif" fontStyle="italic">Goriganga</text>

          {/* Major Himalayan Reference Peaks */}
          <PeakMarker x={1516} y={102} name="Panchachuli" elev="6,904 m" />
          <PeakMarker x={1195} y={84} name="Nanda Devi" elev="7,816 m" />

          {/* Dashed leader connecting Munsiyari main node to the Inset Map on Full view */}
          {focus === 'full' && (
            <g pointerEvents="none" opacity={0.42}>
              <line x1={700} y1={210} x2={1466} y2={204} stroke="#1E3A8A" strokeWidth={1.1} strokeDasharray="5 5" />
              <line x1={700} y1={420} x2={1466} y2={204} stroke="#1E3A8A" strokeWidth={0.9} strokeDasharray="5 5" opacity={0.55} />
            </g>
          )}

          {/* Main Route Paths */}
          {mainSegments.map((seg, idx) => {
            const { d } = buildCurvePath(seg.from, seg.to, seg.curveOffset);
            const marker =
              seg.color === '#854D0E'
                ? 'url(#arrow-highway)'
                : seg.color === '#9A3412'
                  ? 'url(#arrow-mountain)'
                  : 'url(#arrow-local)';
            return (
              <g key={`seg-${idx}`}>
                {/* Soft paper halo so route stands cleanly above grid/rivers */}
                <path
                  d={d}
                  fill="none"
                  stroke="#FBF9F5"
                  strokeWidth={seg.subtle ? 4.5 : 7}
                  strokeLinecap="round"
                  opacity={0.85}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={seg.subtle ? 2 : 3.2}
                  strokeDasharray={seg.dashed ? '6 5' : undefined}
                  strokeLinecap="round"
                  markerEnd={!seg.subtle ? marker : undefined}
                  opacity={seg.subtle ? 0.85 : 1}
                />
              </g>
            );
          })}

          {/* Between-Stop Distance Labels */}
          {mainSegments.map((seg, idx) => {
            const { mid } = buildCurvePath(seg.from, seg.to, seg.curveOffset);
            const lx = mid.x + (seg.labelOffset?.dx ?? 0);
            const ly = mid.y + (seg.labelOffset?.dy ?? 0);
            const text = `${formatDistance(seg.km)}`;
            return (
              <DistanceBadge
                key={`dist-${idx}`}
                x={lx}
                y={ly}
                text={text}
                color={seg.color}
                fontSize={seg.subtle ? 9.5 : 10.8}
              />
            );
          })}

          {/* Place Nodes + Names + Elevations */}
          {uniqueMainNodes.map((stop) => {
            if (!stop.mainPos) return null;
            const isSelected = selectedStopId === stop.id;
            const label = stop.shortLabel ?? stop.name;
            const dx = stop.mainLabel?.dx ?? 0;
            const dy = stop.mainLabel?.dy ?? -22;
            const anchor = stop.mainLabel?.align ?? 'middle';
            const color = CATEGORY_STYLE[stop.category].stroke;
            const isMajorHub = stop.id === 'd1-home' || stop.id === 'd1-kichha' || stop.id === 'd3-panchachuli' || stop.id === 'd2-kalamuni';

            return (
              <g
                key={stop.id}
                transform={`translate(${stop.mainPos.x}, ${stop.mainPos.y})`}
                onClick={() => onSelectStop(stop.id)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`${stop.name}, elevation ${formatElevationCompact(stop.elevationM, unit)}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectStop(stop.id);
                  }
                }}
              >
                {isSelected && (
                  <circle r={isMajorHub ? 17 : 14} fill={color} fillOpacity={0.14} stroke={color} strokeWidth={1.2} />
                )}
                <circle
                  r={isMajorHub ? 8 : 6.2}
                  fill="#FBF9F5"
                  stroke={color}
                  strokeWidth={isMajorHub ? 3.2 : 2.6}
                />
                {isMajorHub && <circle r={2.8} fill={color} />}

                {/* Haloed crisp text */}
                <text
                  x={dx}
                  y={dy}
                  textAnchor={anchor}
                  fill="#1C1917"
                  fontSize={isMajorHub ? 13.5 : 12.2}
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fontWeight={isMajorHub ? 700 : 600}
                  paintOrder="stroke"
                  stroke="#FBF9F5"
                  strokeWidth={4}
                  strokeLinejoin="round"
                >
                  {label}
                </text>
                <text
                  x={dx}
                  y={dy + 13}
                  textAnchor={anchor}
                  fill="#57534E"
                  fontSize={10.2}
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight={500}
                  paintOrder="stroke"
                  stroke="#FBF9F5"
                  strokeWidth={3.5}
                  strokeLinejoin="round"
                >
                  {formatElevationCompact(stop.elevationM, unit)}
                </text>
              </g>
            );
          })}

          {/* ==================== INSET BOX: MUNSIYARI LOCAL LOOP (Days 3-8) ==================== */}
          {focus === 'full' && (
            <g filter="url(#paperShadow)">
              <rect
                x={40}
                y={136}
                width={660}
                height={380}
                rx={6}
                fill="#FBF9F5"
                fillOpacity={0.97}
                stroke="#C7BEAE"
                strokeWidth={1.2}
              />
              {/* Inset Header Strip */}
              <rect x={40} y={136} width={660} height={32} rx={6} fill="#F2EDE2" />
              <rect x={40} y={162} width={660} height={6} fill="#F2EDE2" />
              <line x1={40} y1={168} x2={700} y2={168} stroke="#D6CEBE" strokeWidth={0.9} />
              <text
                x={56}
                y={156}
                fill="#1C1917"
                fontSize={11}
                fontFamily="IBM Plex Mono, monospace"
                fontWeight={600}
                letterSpacing="0.08em"
              >
                INSET · MUNSIYARI LOCAL &amp; TREKS (DAYS 3–8)
              </text>
              <text
                x={684}
                y={156}
                textAnchor="end"
                fill="#0F766E"
                fontSize={9.8}
                fontFamily="IBM Plex Mono, monospace"
              >
                -- dashed = foot trek
              </text>

              <g clipPath="url(#insetClip)">
                {localEdgeDefinitions.map((edge, idx) => {
                  const a = get(edge.fromId);
                  const b = get(edge.toId);
                  const km = get(edge.kmId).distanceFromPrevKm;
                  if (!a.insetPos || !b.insetPos) return null;
                  const { d, mid } = buildCurvePath(a.insetPos, b.insetPos, (edge.curveOffset ?? 0) * 0.65);
                  const isTrek = edge.mode === 'trek';
                  const badgeText = edge.label === 'trek' ? `${km}km` : edge.label === 'ret' ? `ret ${km}km` : `${km}km`;
                  return (
                    <g key={`inset-edge-${idx}`}>
                      <path
                        d={d}
                        fill="none"
                        stroke={edge.color}
                        strokeWidth={isTrek ? 2.2 : 2}
                        strokeDasharray={isTrek ? '4 3' : edge.label === 'ret' ? '3 3' : undefined}
                        strokeLinecap="round"
                        opacity={0.92}
                      />
                      <DistanceBadge
                        x={mid.x + (edge.dx ?? 0) * 0.55}
                        y={mid.y + (edge.dy ?? 0) * 0.55}
                        text={badgeText}
                        color={edge.color}
                        fontSize={8.5}
                        isTrek={isTrek}
                      />
                    </g>
                  );
                })}

                {localNodes.map((stop) => {
                  if (!stop.insetPos) return null;
                  const isSelected = selectedStopId === stop.id;
                  const isPeak = stop.id === 'd5-zero-point' || stop.id === 'd4-khaliya';
                  const isHub = stop.id === 'd3-panchachuli';
                  const color = isPeak ? '#0F766E' : CATEGORY_STYLE[stop.category].stroke;
                  const label = stop.shortLabel ?? stop.name;
                  const dx = stop.insetLabel?.dx ?? 0;
                  const dy = stop.insetLabel?.dy ?? -10;
                  const anchor = stop.insetLabel?.align ?? 'middle';
                  return (
                    <g
                      key={`inset-${stop.id}`}
                      transform={`translate(${stop.insetPos.x}, ${stop.insetPos.y})`}
                      onClick={() => onSelectStop(stop.id)}
                      className="cursor-pointer"
                    >
                      {isSelected && <circle r={11} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={1.1} />}
                      <circle r={isHub || isPeak ? 5.6 : 4.2} fill="#FBF9F5" stroke={color} strokeWidth={2.2} />
                      {(isHub || isPeak) && <circle r={2} fill={color} />}
                      <text
                        x={dx}
                        y={dy}
                        textAnchor={anchor}
                        fill="#1C1917"
                        fontSize={isHub || isPeak ? 10.5 : 9.4}
                        fontFamily="Plus Jakarta Sans, sans-serif"
                        fontWeight={isHub || isPeak ? 700 : 600}
                        paintOrder="stroke"
                        stroke="#FBF9F5"
                        strokeWidth={3.2}
                      >
                        {label}
                      </text>
                      <text
                        x={dx}
                        y={dy + 10.5}
                        textAnchor={anchor}
                        fill="#57534E"
                        fontSize={8.4}
                        fontFamily="IBM Plex Mono, monospace"
                        paintOrder="stroke"
                        stroke="#FBF9F5"
                        strokeWidth={2.8}
                      >
                        {formatElevationCompact(stop.elevationM, unit)}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* Day 8 Rest Note footer */}
              <line x1={40} y1={488} x2={700} y2={488} stroke="#E5DEC9" strokeWidth={0.9} />
              <text
                x={56}
                y={506}
                fill="#57534E"
                fontSize={9.6}
                fontFamily="IBM Plex Mono, monospace"
              >
                Day 8 Rest: No highway travel; market after 5 PM only
              </text>
              <text
                x={684}
                y={506}
                textAnchor="end"
                fill="#78716C"
                fontSize={9.2}
                fontFamily="IBM Plex Mono, monospace"
              >
                Click any stop to inspect
              </text>
            </g>
          )}
        </g>
      )}

      {/* ==================== ZOOMED MUNSIYARI LOCAL VIEW (DAYS 3–8) ==================== */}
      {isLocalView && (
        <g>
          <PeakMarker x={1350} y={120} name="Panchachuli Peaks" elev="6,904 m" />
          <PeakMarker x={1118} y={88} name="Khaliya Ridge / Zero Pt" elev={formatElevationCompact(get('d5-zero-point').elevationM, unit)} />

          <text x={1185} y={448} fill="#6B8CA6" fontSize={13} fontFamily="Fraunces, Georgia, serif" fontStyle="italic" opacity={0.8}>
            Gori Ganga Valley
          </text>

          {localEdgeDefinitions.map((edge, idx) => {
            const a = get(edge.fromId);
            const b = get(edge.toId);
            const km = get(edge.kmId).distanceFromPrevKm;
            if (!a.localPos || !b.localPos) return null;
            const { d, mid } = buildCurvePath(a.localPos, b.localPos, edge.curveOffset ?? 0);
            const isTrek = edge.mode === 'trek';
            const badgeText =
              edge.label === 'trek'
                ? `${formatDistance(km)} trek`
                : edge.label === 'ret'
                  ? `return ${formatDistance(km)}`
                  : formatDistance(km);
            return (
              <g key={`loc-edge-${idx}`}>
                <path
                  d={d}
                  fill="none"
                  stroke="#FBF9F5"
                  strokeWidth={7}
                  strokeLinecap="round"
                  opacity={0.85}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={edge.color}
                  strokeWidth={isTrek ? 3 : 3.2}
                  strokeDasharray={isTrek ? '7 5' : edge.label === 'ret' ? '6 5' : undefined}
                  strokeLinecap="round"
                  markerEnd={edge.color === '#1E3A8A' ? 'url(#arrow-local)' : edge.color === '#9A3412' ? 'url(#arrow-mountain)' : undefined}
                />
                <DistanceBadge
                  x={mid.x + (edge.dx ?? 0)}
                  y={mid.y + (edge.dy ?? 0)}
                  text={badgeText}
                  color={edge.color}
                  fontSize={11}
                  isTrek={isTrek}
                />
              </g>
            );
          })}

          {localNodes.map((stop) => {
            if (!stop.localPos) return null;
            const isSelected = selectedStopId === stop.id;
            const isPeak = stop.id === 'd5-zero-point' || stop.id === 'd4-khaliya';
            const isHub = stop.id === 'd3-panchachuli';
            const color = isPeak ? '#0F766E' : CATEGORY_STYLE[stop.category].stroke;
            const dx = stop.localLabel?.dx ?? 0;
            const dy = stop.localLabel?.dy ?? -20;
            const anchor = stop.localLabel?.align ?? 'middle';
            return (
              <g
                key={`loc-node-${stop.id}`}
                transform={`translate(${stop.localPos.x}, ${stop.localPos.y})`}
                onClick={() => onSelectStop(stop.id)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`${stop.name}, elevation ${formatElevationCompact(stop.elevationM, unit)}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectStop(stop.id);
                  }
                }}
              >
                {isSelected && <circle r={18} fill={color} fillOpacity={0.14} stroke={color} strokeWidth={1.3} />}
                <circle
                  r={isHub || isPeak ? 8.5 : 6.5}
                  fill="#FBF9F5"
                  stroke={color}
                  strokeWidth={isHub || isPeak ? 3.2 : 2.6}
                />
                {(isHub || isPeak) && <circle r={3} fill={color} />}
                <text
                  x={dx}
                  y={dy}
                  textAnchor={anchor}
                  fill="#1C1917"
                  fontSize={isHub || isPeak ? 14 : 12.5}
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fontWeight={isHub || isPeak ? 700 : 600}
                  paintOrder="stroke"
                  stroke="#FBF9F5"
                  strokeWidth={4}
                >
                  {stop.name}
                </text>
                <text
                  x={dx}
                  y={dy + 14}
                  textAnchor={anchor}
                  fill="#57534E"
                  fontSize={10.5}
                  fontFamily="IBM Plex Mono, monospace"
                  paintOrder="stroke"
                  stroke="#FBF9F5"
                  strokeWidth={3.5}
                >
                  {formatElevationCompact(stop.elevationM, unit)}
                </text>
              </g>
            );
          })}

          {/* Day 8 Callout inside Local Map */}
          <g transform="translate(42, 816)">
            <rect x={0} y={0} width={352} height={46} rx={4} fill="#F5F1E6" stroke="#DFD7C3" strokeWidth={1} />
            <text x={14} y={19} fill="#44403C" fontSize={10.5} fontFamily="IBM Plex Mono, monospace" fontWeight={600}>
              DAY 8 · REST DAY IN MUNSIYARI
            </text>
            <text x={14} y={35} fill="#57534E" fontSize={11} fontFamily="Plus Jakarta Sans, sans-serif">
              No highway travel; market after 5 PM only
            </text>
          </g>
        </g>
      )}

      {/* ==================== BOTTOM-RIGHT LEGEND & SUMMARY PANEL ==================== */}
      <g transform="translate(1158, 728)" filter="url(#paperShadow)">
        <rect x={0} y={0} width={402} height={154} rx={6} fill="#FBF9F5" fillOpacity={0.96} stroke="#C7BEAE" strokeWidth={1} />
        <text x={18} y={24} fill="#78716C" fontSize={10} fontFamily="IBM Plex Mono, monospace" fontWeight={600} letterSpacing="0.14em">
          EXPEDITION SUMMARY &amp; LEGEND
        </text>
        <line x1={18} y1={32} x2={384} y2={32} stroke="#E5DEC9" strokeWidth={0.9} />

        {/* Totals */}
        <g transform="translate(18, 52)">
          <text x={0} y={0} fill="#78716C" fontSize={9.5} fontFamily="IBM Plex Mono, monospace">TOTAL BIKE</text>
          <text x={0} y={18} fill="#1C1917" fontSize={16} fontFamily="IBM Plex Mono, monospace" fontWeight={600}>
            {formatDistance(stats.bikeKm)}
          </text>

          <text x={124} y={0} fill="#78716C" fontSize={9.5} fontFamily="IBM Plex Mono, monospace">FOOT TREK</text>
          <text x={124} y={18} fill="#0F766E" fontSize={16} fontFamily="IBM Plex Mono, monospace" fontWeight={600}>
            {formatDistance(stats.trekKm)}
          </text>

          <text x={242} y={0} fill="#78716C" fontSize={9.5} fontFamily="IBM Plex Mono, monospace">MAX ELEV.</text>
          <text x={242} y={18} fill="#9A3412" fontSize={16} fontFamily="IBM Plex Mono, monospace" fontWeight={600}>
            {formatElevationCompact(stats.maxElevationM, unit)}
          </text>
        </g>

        <line x1={18} y1={84} x2={384} y2={84} stroke="#E5DEC9" strokeWidth={0.9} />

        {/* Line Legend */}
        <g transform="translate(18, 106)" fontSize={11} fontFamily="Plus Jakarta Sans, sans-serif" fill="#44403C">
          <BikeLegendIcon x={0} y={-4} color="#854D0E" />
          <text x={34} y={0}>Highway (Days 1, 10)</text>

          <BikeLegendIcon x={190} y={-4} color="#9A3412" />
          <text x={224} y={0}>Mountain (Days 2, 9)</text>

          <BikeLegendIcon x={0} y={22} color="#1E3A8A" />
          <text x={34} y={26}>Local Ride (Days 3–7)</text>

          <line x1={190} y1={22} x2={216} y2={22} stroke="#0F766E" strokeWidth={2.6} strokeDasharray="5 4" strokeLinecap="round" />
          <text x={224} y={26}>Khaliya Trek (Days 4–5)</text>
        </g>
      </g>

      {/* Compass Rose */}
      <CompassRose x={1512} y={668} scale={0.95} />

      {/* Schematic disclaimer */}
      <text
        x={42}
        y={892}
        fill="#A8A29E"
        fontSize={9.5}
        fontFamily="IBM Plex Mono, monospace"
      >
        Schematic bike route · Approx. road/trek km &amp; elevation · Editable in app
      </text>
    </svg>
  );
};
