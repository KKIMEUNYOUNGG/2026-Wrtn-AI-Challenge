import type { Block } from "./types";

export const DAYS = ["월", "화", "수", "목", "금", "토", "일"];
export const OPEN = 9 * 60;
export const CLOSE = 22 * 60;

export const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const toTime = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

export function isBlock(b: { day: number; start: string; end: string }): boolean {
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  return Number.isInteger(b.day) && b.day >= 0 && b.day <= 6 && time.test(b.start) && time.test(b.end) && b.start < b.end;
}

/** 날짜의 요일 (월=0 ... 일=6) */
export const dayOf = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;

type Span = { start: number; end: number };

/** 바쁜 시간을 모두 빼고 남는, 모두가 비는 시간을 구한다. */
export function freeSpans(busy: Span[], minMinutes: number, open = OPEN, close = CLOSE): Span[] {
  const free: Span[] = [];
  let cursor = open;
  for (const b of [...busy].sort((a, c) => a.start - c.start)) {
    if (b.start - cursor >= minMinutes) free.push({ start: cursor, end: Math.min(b.start, close) });
    cursor = Math.max(cursor, b.end);
  }
  if (close - cursor >= minMinutes) free.push({ start: cursor, end: close });
  return free.filter((f) => f.end - f.start >= minMinutes);
}

/** 매주 반복되는 일정만 보고 요일별로 모두 비는 시간을 구한다. */
export function commonFree(all: Block[][], day: number, minMinutes: number): Span[] {
  const busy = all.flat().filter((b) => !b.date && b.day === day).map((b) => ({ start: toMin(b.start), end: toMin(b.end) }));
  return freeSpans(busy, minMinutes);
}

export type Slot = Span & { free: string[] };

/** 하루를 비는 사람이 바뀌는 때마다 나눈다. 하루만 있는 일정도 그날이면 함께 본다. */
export function daySlots(people: { name: string; blocks: Block[] }[], date: string): Slot[] {
  const day = dayOf(date);
  const busy = people.map((p) =>
    p.blocks.filter((b) => (b.date ? b.date === date : b.day === day)).map((b) => ({ start: toMin(b.start), end: toMin(b.end) })),
  );
  const edges = [OPEN, CLOSE, ...busy.flat().flatMap((b) => [b.start, b.end])].filter((t) => t >= OPEN && t <= CLOSE);
  const times = [...new Set(edges)].sort((a, b) => a - b);
  const slots: Slot[] = [];
  for (let i = 0; i + 1 < times.length; i++) {
    const [start, end] = [times[i], times[i + 1]];
    const free = people.filter((_, k) => !busy[k].some((b) => b.start < end && b.end > start)).map((p) => p.name);
    const last = slots[slots.length - 1];
    if (last && last.free.join("\n") === free.join("\n")) last.end = end;
    else slots.push({ start, end, free });
  }
  return slots;
}

/** 오늘부터 7일의 날짜 */
export const nextWeek = (today: string) =>
  Array.from({ length: 7 }, (_, i) => new Date(Date.parse(`${today}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));

export type Suggestion = { date: string; start: string; end: string };

/**
 * 앞으로 7일 안에서 모두가 비는 회의 시간을 3개까지 추천한다.
 * 하루에 하나씩, 평일을 먼저, 가까운 날짜부터 고른다. 이미 잡힌 회의와 지난 시간은 피한다.
 */
export function suggestMeetings(
  all: Block[][],
  events: { on_date: string; start_time: string; end_time: string }[],
  minutes: number,
  today: string,
  nowMinutes: number,
): Suggestion[] {
  const found: (Suggestion & { weekend: boolean })[] = [];
  for (const [i, date] of nextWeek(today).entries()) {
    const day = dayOf(date);
    const busy = [
      ...all.flat().filter((b) => (b.date ? b.date === date : b.day === day)).map((b) => ({ start: toMin(b.start), end: toMin(b.end) })),
      ...events
        .filter((e) => e.on_date === date && e.start_time)
        .map((e) => ({ start: toMin(e.start_time), end: e.end_time > e.start_time ? toMin(e.end_time) : toMin(e.start_time) + 60 })),
    ];
    // 오늘은 지금부터 30분 뒤, 30분 단위로
    const open = i === 0 ? Math.max(OPEN, Math.ceil((nowMinutes + 30) / 30) * 30) : OPEN;
    const slot = freeSpans(busy, minutes, open)[0];
    if (slot) found.push({ date, start: toTime(slot.start), end: toTime(slot.start + minutes), weekend: day >= 5 });
  }
  return found
    .sort((a, b) => Number(a.weekend) - Number(b.weekend) || a.date.localeCompare(b.date))
    .slice(0, 3)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(({ date, start, end }) => ({ date, start, end }));
}

export type NearSuggestion = Suggestion & { missing: string };

/** 모두 비는 시간이 없을 때, 한 명만 빠지면 되는 시간을 3개까지 찾는다. 두 명 팀은 혼자 남으므로 찾지 않는다. */
export function suggestWithoutOne(
  people: { name: string; blocks: Block[] }[],
  events: { on_date: string; start_time: string; end_time: string }[],
  minutes: number,
  today: string,
  nowMinutes: number,
): NearSuggestion[] {
  if (people.length < 3) return [];
  const byDate = new Map<string, NearSuggestion>();
  for (const p of people) {
    const others = people.filter((x) => x !== p).map((x) => x.blocks);
    for (const s of suggestMeetings(others, events, minutes, today, nowMinutes)) {
      const old = byDate.get(s.date);
      if (!old || s.start < old.start) byDate.set(s.date, { ...s, missing: p.name });
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
}

/** 그 사람만 빼면 모두 비는 시간. 겹치는 구간은 하나로 합친다. */
export function almostFree(slots: Slot[], names: string[], minMinutes: number): Span[] {
  const spans = names.flatMap((n) => {
    const list: Span[] = [];
    for (const s of slots) {
      if (!names.every((x) => x === n || s.free.includes(x))) continue;
      const last = list[list.length - 1];
      if (last && last.end === s.start) last.end = s.end;
      else list.push({ start: s.start, end: s.end });
    }
    return list.filter((s) => s.end - s.start >= minMinutes);
  });
  const merged: Span[] = [];
  for (const s of spans.sort((a, b) => a.start - b.start)) {
    const last = merged[merged.length - 1];
    if (last && s.start <= last.end) last.end = Math.max(last.end, s.end);
    else merged.push({ ...s });
  }
  return merged;
}
