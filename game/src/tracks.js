// The 12 LANTERN GP circuits: hand-laid control points swept into closed Catmull-Rom
// centrelines, each with its own night-festival theme, lantern palette, corner names
// for the finish diagnosis, and a rival-pace step so later circuits race harder.
import { SAMPLES, SECTORS } from './config.js';
import { clamp } from './random.js';

// Control points are [x, y] in a ~1600x1100 design space, scaled up at build time.
export const CIRCUITS = [
  { name: 'Night Market Loop', place: 'Lantern Market', pace: 0.90, sky: '#131a33', ground: '#16241f',
    lantern: ['#ffb84d', '#ff5d73', '#ffd23e'], corners: ['Stall Row', 'Paper Gate', 'Noodle Bend', 'Lantern Arch', 'Market Hairpin', 'String Lights', 'Vendor Chicane', 'Festival Bend'],
    pts: [[300, 300], [700, 180], [1150, 220], [1380, 420], [1250, 680], [900, 760], [520, 720], [280, 560]] },
  { name: 'Dam Crest Run', place: 'Moon Dam', pace: 0.92, sky: '#101c38', ground: '#14202b',
    lantern: ['#4dd2ff', '#ffd23e', '#ff8a5c'], corners: ['Crest Kink', 'Spillway', 'Reservoir Bend', 'Turbine Turn', 'Dam Hairpin', 'Floodgate', 'Mist Chicane', 'Crest Bend'],
    pts: [[250, 500], [420, 250], [800, 170], [1200, 200], [1420, 380], [1300, 620], [1050, 800], [650, 830], [360, 740]] },
  { name: 'Terrace Switchbacks', place: 'Rice Terraces', pace: 0.94, sky: '#121e30', ground: '#17281c',
    lantern: ['#7dff8a', '#ffd23e', '#ffb84d'], corners: ['First Terrace', 'Irrigation Bend', 'Paddy Hairpin', 'Mirror Pool', 'Switchback One', 'Switchback Two', 'Harvest Turn', 'Terrace Climb'],
    pts: [[300, 800], [280, 450], [520, 300], [760, 420], [700, 640], [980, 700], [1120, 480], [1360, 300], [1420, 620], [1100, 860], [650, 880]] },
  { name: 'Harbor Lights GP', place: 'Old Harbor', pace: 0.95, sky: '#0f1a36', ground: '#12222e',
    lantern: ['#4dd2ff', '#ff5d73', '#ffd23e'], corners: ['Pier Bend', 'Crane Kink', 'Fish Market', 'Lighthouse Turn', 'Tide Hairpin', 'Net Loft', 'Harbor Chicane', 'Quay Bend'],
    pts: [[280, 350], [600, 200], [1000, 240], [1330, 180], [1440, 450], [1200, 600], [900, 520], [760, 760], [430, 800], [240, 600]] },
  { name: 'Bamboo Grove Circuit', place: 'Bamboo Grove', pace: 0.96, sky: '#0f2018', ground: '#132619',
    lantern: ['#a8ff6e', '#ffd23e', '#ff8a5c'], corners: ['Grove Entry', 'Panda Bend', 'Bamboo Hairpin', 'Firefly Turn', 'Shoot Chicane', 'Temple Gate', 'Stream Bend', 'Grove Bend'],
    pts: [[320, 280], [640, 160], [980, 260], [1240, 200], [1400, 430], [1180, 620], [820, 560], [700, 820], [400, 760], [250, 520]] },
  { name: 'Old Town Cobbles', place: 'Old Town', pace: 0.97, sky: '#1a1430', ground: '#1d1a24',
    lantern: ['#ff5d73', '#ffb84d', '#b48cff'], corners: ['Clock Square', 'Alley Kink', 'Cathedral Bend', 'Cobble Hairpin', 'Bakery Turn', 'Bridge Arch', 'Lantern Alley', 'Town Bend'],
    pts: [[260, 420], [480, 220], [830, 300], [1080, 180], [1360, 320], [1280, 560], [980, 640], [1080, 840], [700, 860], [420, 700], [240, 600]] },
  { name: 'Summit Lantern Pass', place: 'Summit Pass', pace: 0.98, sky: '#0d1830', ground: '#16202a',
    lantern: ['#ffd23e', '#4dd2ff', '#ff5d73'], corners: ['Cloud Bend', 'Ridge Kink', 'Summit Hairpin', 'Pine Turn', 'Pass Chicane', 'Star Gate', 'Descent Bend', 'Summit Bend'],
    pts: [[300, 700], [260, 380], [520, 220], [860, 320], [1120, 200], [1400, 360], [1300, 640], [960, 720], [820, 880], [480, 860]] },
  { name: 'Riverbend Festival', place: 'Riverbend', pace: 0.99, sky: '#101d33', ground: '#14261f',
    lantern: ['#ffb84d', '#7dff8a', '#4dd2ff'], corners: ['Boat Bend', 'Reed Kink', 'River Hairpin', 'Bridge Turn', 'Festival Chicane', 'Willow Bend', 'Lantern Dock', 'River Bend'],
    pts: [[270, 300], [560, 420], [820, 240], [1150, 300], [1400, 520], [1150, 760], [780, 640], [560, 840], [300, 700], [230, 470]] },
  { name: 'Volcano Rim Night', place: 'Volcano Rim', pace: 1.0, sky: '#1d1024', ground: '#22161c',
    lantern: ['#ff8a5c', '#ff5d73', '#ffd23e'], corners: ['Ash Bend', 'Rim Kink', 'Crater Hairpin', 'Ember Turn', 'Lava Chicane', 'Obsidian Gate', 'Smoke Bend', 'Rim Bend'],
    pts: [[320, 320], [700, 190], [1100, 230], [1390, 400], [1260, 660], [920, 740], [600, 660], [380, 820], [250, 560]] },
  { name: 'Snow Lantern Village', place: 'Snow Village', pace: 1.01, sky: '#16223d', ground: '#1d2b33',
    lantern: ['#dff4ff', '#ffd23e', '#ff8ab0'], corners: ['Snow Gate', 'Icicle Bend', 'Village Hairpin', 'Pine Turn', 'Frozen Chicane', 'Chimney Bend', 'Lantern Row', 'Village Bend'],
    pts: [[290, 380], [500, 200], [860, 280], [1090, 170], [1380, 330], [1300, 590], [1010, 680], [1100, 850], [690, 870], [410, 710], [250, 580]] },
  { name: 'Desert Oasis GP', place: 'Desert Oasis', pace: 1.02, sky: '#1c1630', ground: '#26201a',
    lantern: ['#ffd23e', '#ff8a5c', '#7dffd4'], corners: ['Dune Bend', 'Palm Kink', 'Oasis Hairpin', 'Mirage Turn', 'Canyon Chicane', 'Caravan Gate', 'Sand Bend', 'Oasis Bend'],
    pts: [[260, 520], [400, 260], [780, 180], [1210, 210], [1430, 420], [1290, 660], [1020, 800], [640, 820], [350, 720]] },
  { name: 'Grand Lantern Final', place: 'Capital Festival', pace: 1.04, sky: '#141232', ground: '#182228',
    lantern: ['#ffd23e', '#ff5d73', '#4dd2ff', '#7dff8a'], corners: ['Parade Bend', 'Dragon Kink', 'Grand Hairpin', 'Palace Turn', 'Final Chicane', 'Phoenix Gate', 'Crown Bend', 'Champion Bend'],
    pts: [[280, 330], [540, 190], [880, 300], [1120, 180], [1400, 340], [1310, 600], [990, 690], [1080, 850], [680, 870], [400, 710], [240, 540]] },
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build a circuit: evenly resampled centreline with tangents, normals, curvature,
// total length, sector boundaries, lantern posts and minimap bounds.
export function buildCircuit(index) {
  const def = CIRCUITS[index];
  const scale = 2.0;
  const raw = [];
  const n = def.pts.length;
  const per = 60;
  for (let i = 0; i < n; i++) {
    const p0 = def.pts[(i - 1 + n) % n];
    const p1 = def.pts[i];
    const p2 = def.pts[(i + 1) % n];
    const p3 = def.pts[(i + 2) % n];
    for (let j = 0; j < per; j++) raw.push(catmull(p0, p1, p2, p3, j / per));
  }
  // Resample evenly by arc length.
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const totalRaw = cum[cum.length - 1];
  const points = [];
  let seg = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const d = (i / SAMPLES) * totalRaw;
    while (seg < raw.length - 1 && cum[seg + 1] < d) seg++;
    const a = raw[seg % raw.length];
    const b = raw[(seg + 1) % raw.length];
    const segLen = Math.max(0.0001, cum[seg + 1] - cum[seg]);
    const t = (d - cum[seg]) / segLen;
    points.push({ x: (a[0] + (b[0] - a[0]) * t) * scale, y: (a[1] + (b[1] - a[1]) * t) * scale });
  }
  let length = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const a = points[i];
    const b = points[(i + 1) % SAMPLES];
    a.segLen = Math.hypot(b.x - a.x, b.y - a.y);
    length += a.segLen;
  }
  for (let i = 0; i < SAMPLES; i++) {
    const prev = points[(i - 1 + SAMPLES) % SAMPLES];
    const next = points[(i + 1) % SAMPLES];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const m = Math.hypot(dx, dy) || 1;
    points[i].tx = dx / m;
    points[i].ty = dy / m;
    points[i].nx = -dy / m;
    points[i].ny = dx / m;
    points[i].angle = Math.atan2(dy, dx);
  }
  for (let i = 0; i < SAMPLES; i++) {
    const a = points[(i - 4 + SAMPLES) % SAMPLES].angle;
    const b = points[(i + 4) % SAMPLES].angle;
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    points[i].curve = Math.abs(d); // radians of heading change over ~8 samples
  }
  // Lantern posts alternate sides every ~14 samples, just off the kerb.
  const lanterns = [];
  for (let i = 0; i < SAMPLES; i += 14) {
    const p = points[i];
    const side = (i / 14) % 2 === 0 ? 1 : -1;
    lanterns.push({
      x: p.x + p.nx * side * 92,
      y: p.y + p.ny * side * 92,
      color: def.lantern[(i / 14) % def.lantern.length],
      phase: (i * 0.37) % (Math.PI * 2),
    });
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  return {
    index, def, points, length, lanterns,
    sectorLen: SAMPLES / SECTORS,
    bounds: { minX, minY, maxX, maxY },
  };
}

// Point on the centreline at fractional sample position s (wraps).
export function pointAt(circuit, s) {
  const n = SAMPLES;
  const i = ((Math.floor(s) % n) + n) % n;
  const j = (i + 1) % n;
  const t = s - Math.floor(s);
  const a = circuit.points[i];
  const b = circuit.points[j];
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny, angle: a.angle, curve: a.curve,
  };
}

// Nearest centreline sample to (x, y), searching a window around hint index.
export function nearestSample(circuit, x, y, hint) {
  const n = SAMPLES;
  let best = hint;
  let bestD = Infinity;
  for (let k = -40; k <= 40; k++) {
    const i = (((hint + k) % n) + n) % n;
    const p = circuit.points[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  // Refine with the fractional projection onto the next segment.
  const p = circuit.points[best];
  const q = circuit.points[(best + 1) % n];
  const vx = q.x - p.x;
  const vy = q.y - p.y;
  const len2 = vx * vx + vy * vy || 1;
  const t = clamp(((x - p.x) * vx + (y - p.y) * vy) / len2, 0, 1);
  const px = p.x + vx * t;
  const py = p.y + vy * t;
  const lateral = (x - px) * p.nx + (y - py) * p.ny;
  return { s: best + t, dist: Math.hypot(x - px, y - py), lateral, index: best };
}

export function sectorOf(s) {
  const n = SAMPLES;
  const wrapped = ((s % n) + n) % n;
  return Math.floor(wrapped / (n / SECTORS)) % SECTORS;
}
