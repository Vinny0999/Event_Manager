/** Draws a poster for any event from its category and title, so nothing ever looks like a missing image. */

export interface Shape {
  d: string;
  fill?: string;
  stroke?: string;
  width?: number;
  opacity?: number;
}

export interface Artwork {
  background: string;
  shapes: Shape[];
}

type Random = () => number;
type Palette = readonly [ground: string, main: string, light: string, accent: string];
interface Canvas {
  w: number;
  h: number;
  random: Random;
  palette: Palette;
}

const PALETTES: Record<string, readonly Palette[]> = {
  music: [
    ['#1d0512', '#ff2d55', '#ffb199', '#ffd60a'],
    ['#160a33', '#bf3bff', '#ff8ad8', '#ffd1f0'],
    ['#2a0a06', '#ff5a36', '#ffc46b', '#fff0c9']
  ],
  technology: [
    ['#020f2e', '#0a84ff', '#8fd3ff', '#ffffff'],
    ['#071a24', '#12b5c9', '#9ff3e6', '#eafffb'],
    ['#0d0b33', '#5b5bff', '#b9c0ff', '#ffffff']
  ],
  arts: [
    ['#f4e8d8', '#7a2ff0', '#ff6a3d', '#16161d'],
    ['#ffd9e2', '#d6246e', '#2b2bd6', '#ffb000'],
    ['#dfe9ff', '#1f4bff', '#ff4b4b', '#10131f']
  ],
  food: [
    ['#4a0d1e', '#c2183f', '#ff8a4c', '#ffd9a8'],
    ['#5a2408', '#ff8a00', '#ffd166', '#fff1d0'],
    ['#26300f', '#8aa82c', '#e6e08a', '#fff6cf']
  ],
  sports: [
    ['#04301c', '#1fb55b', '#a8f0a1', '#f7ff5c'],
    ['#07263f', '#1c86d1', '#a6e1ff', '#ff7a3c'],
    ['#3a0f08', '#e8492e', '#ffb59a', '#ffe95c']
  ],
  wellness: [
    ['#06343d', '#2aa7b8', '#b6f0e4', '#ffe3c2'],
    ['#3b1c35', '#c76b98', '#ffd3dd', '#fff1e0'],
    ['#163a2c', '#4fa57d', '#d3f2d0', '#fff3c4']
  ],
  business: [
    ['#14123f', '#5e5ce6', '#b7b5ff', '#ffd9a0'],
    ['#0b2a2c', '#2f9c95', '#a9e8dc', '#fff0b8']
  ],
  education: [
    ['#0c1230', '#c79a56', '#f3dcae', '#ffffff'],
    ['#1a0f2b', '#e07a5f', '#ffd0a8', '#ffffff']
  ],
  category: [['#1d1d1f', '#6e6e73', '#d2d2d7', '#ffffff']]
};

const hash = (text: string): number => {
  let value = 2166136261;
  for (const character of text) value = Math.imul(value ^ character.charCodeAt(0), 16777619);
  return value >>> 0;
};

/** Mulberry32: tiny, and gives the server and the browser the same drawing. */
const randomFrom = (seed: number): Random => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
  return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
};

const mix = (from: string, to: string, amount: number): string => {
  const channel = (color: string, index: number) => Number.parseInt(color.slice(1 + index * 2, 3 + index * 2), 16);
  const value = [0, 1, 2].map((index) => Math.round(channel(from, index) + (channel(to, index) - channel(from, index)) * amount));
  return `#${value.map((part) => part.toString(16).padStart(2, '0')).join('')}`;
};

const n = (value: number) => Math.round(value * 10) / 10;
const circle = (x: number, y: number, r: number) =>
  `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0Z`;

/** A plucked string: lines that swell where the sound is. */
const strings = ({ w, h, random, palette }: Canvas): Shape[] => {
  const lines = 30;
  const steps = Math.round(w / 7);
  const center = 0.5 + (random() - 0.5) * 0.24;
  const phases = Array.from({ length: 4 }, () => random() * Math.PI * 2);
  return Array.from({ length: lines }, (_, line) => {
    const t = line / (lines - 1);
    const swell = Math.sin(t * Math.PI) ** 1.5;
    const points = Array.from({ length: steps + 1 }, (_, step) => {
      const x = step / steps;
      const envelope = Math.exp(-((x - center) ** 2) / (2 * 0.17 ** 2)) * swell;
      const wave = Math.sin(x * 21 + phases[0] + t * 5) * 0.6 + Math.sin(x * 39 + phases[1] - t * 7) * 0.4 + Math.sin(x * 9 + phases[2] + t * 3) * 0.7;
      return `${n(x * w)} ${n(h * (0.06 + t * 0.88) + wave * envelope * h * 0.12)}`;
    });
    return { d: `M${points.join('L')}`, stroke: mix(palette[1], palette[2], t), width: 1.6 + swell * 1.8, opacity: 0.45 + swell * 0.55 };
  });
};

/** A halftone field around a bright point. */
const halftone = ({ w, h, random, palette }: Canvas): Shape[] => {
  const gap = 19;
  const focus = { x: w * (0.3 + random() * 0.4), y: h * (0.3 + random() * 0.35) };
  const twist = random() * 6;
  const reach = Math.max(w, h) * 0.62;
  const buckets = ['', '', '', '', ''];
  for (let row = 0; row * gap < h + gap; row += 1) {
    for (let column = 0; column * gap < w + gap; column += 1) {
      const x = column * gap + (row % 2 ? gap / 2 : 0);
      const y = row * gap;
      const distance = Math.hypot(x - focus.x, y - focus.y) / reach;
      const angle = Math.atan2(y - focus.y, x - focus.x);
      const wave = 0.5 + 0.5 * Math.sin(distance * 15 - angle * 2 + twist);
      const strength = Math.max(0, 1 - distance) * (0.35 + wave * 0.65);
      const radius = strength * gap * 0.52;
      if (radius > 0.7) buckets[Math.min(4, Math.floor(strength * 5.4))] += circle(x, y, radius);
    }
  }
  return buckets.map((d, index) => ({ d, fill: index > 3 ? mix(palette[2], palette[3], 0.45) : mix(palette[1], palette[2], index / 3) })).filter(({ d }) => d);
};

/** Cut-paper tiles. */
const tiles = ({ w, h, random, palette }: Canvas): Shape[] => {
  const size = 100;
  const shapes: Shape[] = [];
  const colors = [palette[1], palette[2], palette[3], mix(palette[0], palette[1], 0.35)];
  for (let y = 0; y < h; y += size) {
    for (let x = 0; x < w; x += size) {
      const pick = Math.floor(random() * 8);
      const fill = colors[Math.floor(random() * colors.length)];
      const [r, b] = [x + size, y + size];
      const quarter = [
        `M${x} ${y}H${r}A${size} ${size} 0 0 1 ${x} ${b}Z`, `M${r} ${y}V${b}A${size} ${size} 0 0 1 ${x} ${y}Z`,
        `M${r} ${b}H${x}A${size} ${size} 0 0 1 ${r} ${y}Z`, `M${x} ${b}V${y}A${size} ${size} 0 0 1 ${r} ${b}Z`
      ];
      if (pick < 4) shapes.push({ d: quarter[pick], fill });
      else if (pick === 4) shapes.push({ d: circle(x + size / 2, y + size / 2, size / 2), fill });
      else if (pick === 5) shapes.push({ d: `M${x} ${y}H${r}V${b}H${x}Z`, fill }, { d: circle(x + size / 2, y + size / 2, size * 0.22), fill: palette[0] });
      else if (pick === 6) shapes.push({ d: `M${x} ${y}H${r}A${size / 2} ${size / 2} 0 0 1 ${x} ${y}ZM${x} ${y + size / 2}H${r}A${size / 2} ${size / 2} 0 0 1 ${x} ${y + size / 2}Z`, fill });
    }
  }
  return shapes;
};

/** Rims of glasses and plates on a table, seen from above. */
const table = ({ w, h, random, palette }: Canvas): Shape[] => {
  const spots = Math.round((w / 400) * 7);
  const shapes: Shape[] = [];
  for (let index = 0; index < spots; index += 1) {
    const x = ((index + 0.5) / spots) * w + (random() - 0.5) * 90;
    const y = h * (0.1 + random() * 0.8);
    const r = 58 + random() * 92;
    const fill = mix(palette[1], palette[2], random());
    shapes.push(
      { d: circle(x, y, r), fill, opacity: 0.82 },
      { d: circle(x, y, r * 0.8), stroke: palette[3], width: 1.4, opacity: 0.75 },
      { d: circle(x + r * 0.12, y + r * 0.08, r * 0.52), fill: mix(fill, palette[3], 0.45), opacity: 0.7 }
    );
  }
  return shapes;
};

/** Lanes of a track, with one runner ahead. */
const lanes = ({ w, h, random, palette }: Canvas): Shape[] => {
  const right = random() > 0.5;
  const cx = right ? w * 0.92 : w * 0.08;
  const cy = h * 1.05;
  const shapes: Shape[] = [];
  const count = Math.ceil(Math.hypot(w, h) / 36);
  const lead = Math.min(count - 3, 6 + Math.floor(random() * 4));
  for (let lane = count; lane > 1; lane -= 1) {
    const r = lane * 36;
    shapes.push({ d: circle(cx, cy, r), fill: mix(palette[0], palette[1], 0.25 + 0.7 * (1 - lane / count)) });
    shapes.push({ d: circle(cx, cy, r), stroke: palette[2], width: 1.5, opacity: 0.7 });
  }
  const arc = (r: number, from: number, to: number) => {
    const point = (angle: number) => `${n(cx + Math.cos(angle) * r * (right ? -1 : 1))} ${n(cy - Math.sin(angle) * r)}`;
    return `M${point(from)}A${r} ${r} 0 0 ${right ? 1 : 0} ${point(to)}`;
  };
  [0, 2, 3].forEach((offset, index) =>
    shapes.push({
      d: arc((lead + offset) * 36 + 18, 0.35 + index * 0.05, 1.32 - index * 0.24 - random() * 0.1),
      stroke: index ? palette[2] : palette[3], width: 20, opacity: index ? 0.55 : 1
    })
  );
  return shapes;
};

/** An opening flower. */
const petals = ({ w, h, random, palette }: Canvas): Shape[] => {
  const cx = w / 2;
  const cy = h * 0.52;
  const turn = random() * Math.PI;
  const count = 12;
  return [1.02, 0.76, 0.5].flatMap((scale, layer) =>
    Array.from({ length: count }, (_, index) => {
      const angle = turn + (index / count) * Math.PI * 2 + layer * 0.26;
      const reach = h * 0.6 * scale;
      const spread = reach * 0.34;
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      const tip = `${n(cx + dx * reach)} ${n(cy + dy * reach)}`;
      const side = (sign: number) => `${n(cx + dx * reach * 0.52 - dy * spread * sign)} ${n(cy + dy * reach * 0.52 + dx * spread * sign)}`;
      return {
        d: `M${n(cx)} ${n(cy)}Q${side(1)} ${tip}Q${side(-1)} ${n(cx)} ${n(cy)}Z`,
        fill: [palette[1], palette[2], palette[3]][layer], opacity: [0.4, 0.34, 0.5][layer]
      };
    })
  );
};

/** A skyline of rounded columns. */
const columns = ({ w, h, random, palette }: Canvas): Shape[] => {
  const width = 40;
  const count = Math.ceil(w / width);
  const phase = random() * 4;
  return Array.from({ length: count }, (_, index) => {
    const t = index / count;
    const height = h * (0.28 + 0.3 * t + 0.16 * Math.sin(t * 7 + phase) + random() * 0.12);
    const x = index * width;
    const top = h - height;
    const r = width / 2;
    const highlight = index % 5 === 2;
    return {
      d: `M${x} ${h}V${n(top + r)}A${r} ${r} 0 0 1 ${x + width} ${n(top + r)}V${h}Z`,
      fill: highlight ? palette[3] : mix(palette[1], palette[2], t * 0.75 + random() * 0.2)
    };
  });
};

/** Orbits on a night sky. */
const orbits = ({ w, h, random, palette }: Canvas): Shape[] => {
  const cx = w * (0.35 + random() * 0.3);
  const cy = h * 0.5;
  const stars = Array.from({ length: Math.round(w / 5) }, () => circle(random() * w, random() * h, 0.6 + random() * 1.1)).join('');
  const shapes: Shape[] = [{ d: stars, fill: palette[3], opacity: 0.7 }];
  for (let ring = 1; ring <= 6; ring += 1) {
    const r = ring * 48;
    const angle = random() * Math.PI * 2;
    shapes.push({ d: circle(cx, cy, r), stroke: palette[2], width: 1.2, opacity: 0.55 });
    shapes.push({ d: circle(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, 6 + random() * 13), fill: mix(palette[1], palette[2], random()) });
  }
  shapes.push({ d: circle(cx, cy, 27), fill: palette[2] });
  return shapes;
};

const STYLES: Record<string, (canvas: Canvas) => Shape[]> = {
  music: strings, technology: halftone, arts: tiles, food: table, sports: lanes, wellness: petals, business: columns, education: orbits,
  category: petals
};

const isHex = (color: string | undefined): color is string => /^#[\da-f]{6}$/i.test(color ?? '');

export const drawArtwork = (kind: string, seed: string, wide = false, color?: string): Artwork => {
  const known = kind in STYLES && kind !== 'category';
  const key = hash(seed || kind);
  const options = PALETTES[known ? kind : 'category'];
  // Categories added later have no palette of their own, so theirs is built from the color the admin chose.
  const palette: Palette = !known && isHex(color)
    ? [mix(color, '#000000', 0.78), color, mix(color, '#ffffff', 0.6), '#ffffff']
    : options[key % options.length];
  const canvas = { w: wide ? 1200 : 400, h: 500, random: randomFrom(key), palette };
  return {
    background: `radial-gradient(120% 90% at 50% 20%, ${mix(palette[0], palette[1], 0.22)}, ${palette[0]})`,
    shapes: STYLES[known ? kind : 'category'](canvas)
  };
};
