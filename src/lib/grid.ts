import { toMin, toTime } from "./schedule";
import type { Block } from "./types";

/**
 * 시간표 캡처에서 색칠된 칸의 위치를 화소로 직접 잰다.
 * 글자를 읽는 일은 AI가, 칸의 위아래 끝을 재는 일은 프로그램이 맡는다.
 * 에브리타임처럼 가는 회색 격자 위에 색 칸이 놓인 화면을 대상으로 하고,
 * 격자를 찾지 못하면 null을 돌려준다(이때는 AI가 읽은 시각을 그대로 쓴다).
 */
export type Pixels = { width: number; height: number; data: Uint8ClampedArray | Uint8Array };
/** from, to: 맨 위 눈금에서 몇 분 떨어져 있는지. cut: 사진 아래쪽 끝에 닿아 잘렸을 수 있음 */
export type Cell = { day: number; from: number; to: number; cut: boolean };
export type Grid = { days: number; cells: Cell[] };

const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

/** 이어진 번호를 한 줄로 묶어 가운데 위치를 구한다. */
function lines(hits: number[]): number[] {
  const groups: number[][] = [];
  for (const h of hits) {
    const last = groups.at(-1);
    if (last && h - last[last.length - 1] <= 2) last.push(h);
    else groups.push([h]);
  }
  return groups.filter((g) => g.length <= 8).map((g) => (g[0] + g[g.length - 1]) / 2);
}

export function measureGrid({ width: w, height: h, data }: Pixels): Grid | null {
  const at = (x: number, y: number) => {
    const i = (Math.round(y) * w + Math.round(x)) * 4;
    return [data[i], data[i + 1], data[i + 2]] as const;
  };
  const isLine = (x: number, y: number) => {
    const [r, g, b] = at(x, y);
    return Math.max(r, g, b) - Math.min(r, g, b) <= 8 && r >= 215 && r <= 246;
  };

  // 1. 세로줄: 요일 칸의 경계
  const vertical: number[] = [];
  for (let x = 0; x < w; x++) {
    let n = 0;
    for (let y = 0; y < h; y += 3) if (isLine(x, y)) n++;
    if (n > (h / 3) * 0.25) vertical.push(x);
  }
  let xs = lines(vertical);
  // 맨 왼쪽 테두리는 버리고, 시각 눈금 오른쪽 줄부터 쓴다.
  while (xs.length > 2 && xs[1] - xs[0] < (xs[2] - xs[1]) * 0.6) xs = xs.slice(1);
  if (xs.length < 4) return null;
  const col = median(xs.slice(1).map((x, i) => x - xs[i]));
  if (w - xs[xs.length - 1] > col * 0.8) xs.push(xs[xs.length - 1] + col); // 오른쪽 테두리가 없는 캡처
  const days = xs.length - 1;
  if (days < 5 || days > 7 || xs.slice(1).some((x, i) => Math.abs(x - xs[i] - col) > col * 0.08)) return null;

  // 2. 가로줄: 시각 눈금. 눈금 칸은 색 칸에 가려지지 않아서 여기서만 잰다.
  const horizontal: number[] = [];
  const axisFrom = Math.max(2, xs[0] - 44 * (w / 1080));
  for (let y = 0; y < h; y++) {
    let n = 0;
    let total = 0;
    for (let x = axisFrom; x < xs[0] - 3; x += 2) {
      total++;
      if (isLine(x, y)) n++;
    }
    if (n > total * 0.8) horizontal.push(y);
  }
  const ys = lines(horizontal);
  if (ys.length < 4) return null;
  const hour = median(ys.slice(1).map((y, i) => y - ys[i]));
  // 요일 줄은 한 시간 칸보다 낮다. 간격이 처음으로 한 시간인 줄이 맨 위 눈금이다.
  const first = ys.findIndex((y, i) => i + 2 < ys.length && Math.abs(ys[i + 1] - y - hour) < hour * 0.04 && Math.abs(ys[i + 2] - ys[i + 1] - hour) < hour * 0.04);
  if (first < 0) return null;
  const top = ys[first];
  const hours = ys.slice(first).filter((y) => Math.abs((y - top) / hour - Math.round((y - top) / hour)) < 0.04);
  const exact = (hours[hours.length - 1] - top) / Math.round((hours[hours.length - 1] - top) / hour);
  const bottom = Math.min(h - 1, hours[hours.length - 1] + exact);

  // 3. 요일마다 글자가 없는 왼쪽 가장자리를 따라 내려가며 색 칸을 찾는다.
  const cells: Cell[] = [];
  for (let day = 0; day < days; day++) {
    const probe = Math.min(w - 1, xs[day] + Math.max(3, col * 0.02));
    // 사진 압축으로 생긴 얼룩을 줄이려고 옆 화소 세 개의 가운데 값을 쓴다.
    const sample = (y: number) => {
      const p = [at(probe - 1, y), at(probe, y), at(Math.min(w - 1, probe + 1), y)];
      return [0, 1, 2].map((i) => median(p.map((v) => v[i])));
    };
    type Run = { from: number; to: number; color: readonly number[] };
    const runs: Run[] = [];
    let open: Run | null = null;
    let white = false; // 마지막 칸 뒤로 빈 배경이 보였는지
    for (let y = Math.floor(top); y <= bottom; y++) {
      const c = sample(y);
      const spread = Math.max(...c) - Math.min(...c);
      const near = open && c.every((v, i) => Math.abs(v - open!.color[i]) <= 26);
      if (open && near) {
        open.to = y;
        white = false;
      } else if (spread >= 45) {
        // 다른 색이 두 줄 이상 이어질 때만 새 칸으로 본다(경계의 번진 화소 제외).
        const next = y + 2 <= bottom ? sample(y + 2) : c;
        if (next.every((v, i) => Math.abs(v - c[i]) <= 20)) {
          const last = runs.at(-1);
          // 압축 얼룩이나 떠 있는 버튼 때문에 끊긴 칸은 다시 잇는다.
          if (last && !white && y - last.to <= hour * 1.6 && c.every((v, i) => Math.abs(v - last.color[i]) <= 40)) {
            open = last;
            open.to = y;
          } else {
            open = { from: y, to: y, color: c };
            runs.push(open);
          }
          white = false;
        }
      } else {
        open = null;
        if (Math.min(...c) >= 246) white = true;
      }
    }
    for (const r of runs) {
      const from = Math.round(((r.from - top) / exact) * 12) * 5;
      const to = Math.round(((r.to + 1 - top) / exact) * 12) * 5;
      if (to - from >= 15) cells.push({ day, from: Math.max(0, from), to, cut: r.to >= h - 3 });
    }
  }
  return cells.length > 0 ? { days, cells } : null;
}

export type TimetableRead = { firstHour: number; blocks: Block[] };

/**
 * AI가 읽은 이름과 프로그램이 잰 시각을 합친다.
 * 칸의 개수와 시각은 측정값을, 맨 위 눈금의 숫자와 이름은 AI를 따른다.
 */
export function mergeTimetable(ai: TimetableRead, grid: Grid | null): { blocks: Block[]; measured: boolean; cut: boolean; unsure: boolean } {
  if (!grid || !(ai.firstHour >= 0 && ai.firstHour <= 23)) return { blocks: ai.blocks, measured: false, cut: false, unsure: false };
  const base = ai.firstHour * 60;
  const used = new Set<Block>();
  const blocks = grid.cells
    .filter((c) => base + c.from < 24 * 60 - 5)
    .map((c) => {
      const start = base + c.from;
      const end = Math.min(base + c.to, 23 * 60 + 55);
      const overlap = (b: Block) => Math.min(end, toMin(b.end)) - Math.max(start, toMin(b.start));
      const match = ai.blocks
        .filter((b) => b.day === c.day && !used.has(b) && overlap(b) > 0)
        .sort((a, b) => overlap(b) - overlap(a))[0];
      if (match) used.add(match);
      return { day: c.day, start: toTime(start), end: toTime(end), label: match?.label ?? "", matched: !!match };
    });
  const matched = blocks.filter((b) => b.matched).length;
  return {
    blocks: blocks.map(({ day, start, end, label }) => ({ day, start, end, label })),
    measured: true,
    cut: grid.cells.some((c) => c.cut),
    // AI가 읽은 칸과 잰 칸이 많이 다르면 눈금을 잘못 읽었을 수 있다.
    unsure: matched < Math.max(blocks.length, ai.blocks.length) * 0.7,
  };
}
