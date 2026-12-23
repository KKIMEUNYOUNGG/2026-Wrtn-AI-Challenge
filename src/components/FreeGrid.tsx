"use client";

import { useState } from "react";
import { minutesKST, shortDate, todayKST } from "@/lib/dates";
import { almostFree, CLOSE, dayOf, DAYS, daySlots, nextWeek, OPEN, toMin, toTime, type NearSuggestion, type Slot, type Suggestion } from "@/lib/schedule";
import type { Block } from "@/lib/types";

const HOUR = 26; // 한 시간의 높이(px)
const at = (t: number) => ((t - OPEN) / 60) * HOUR;
const box = (start: number, end: number) => {
  const [a, b] = [Math.max(start, OPEN), Math.min(end, CLOSE)];
  return { top: at(a), height: Math.max(at(b) - at(a), 0) };
};
const HOURS = [9, 12, 15, 18, 21];

/** 앞으로 7일을 시간표처럼 그리고, 모두 비는 시간은 연하게, 추천 회의 시간만 진하게 보여 준다. */
export default function FreeGrid({
  people,
  events,
  ideas,
  near,
  minutes,
}: {
  people: { name: string; blocks: Block[] }[];
  events: { id: string; title: string; on_date: string; start_time: string; end_time: string }[];
  ideas: Suggestion[];
  near: NearSuggestion[];
  minutes: number;
}) {
  const [picked, setPicked] = useState<{ date: string; slot: Slot } | null>(null);
  const today = todayKST();
  const now = minutesKST();
  const week = nextWeek(today);
  const many = people.length > 2; // 세 명부터는 한 명만 안 되는 시간도 옅게 보여 준다
  const names = people.map((p) => p.name);
  const almost = (date: string) =>
    many
      ? almostFree(
          daySlots(people, date)
            .map((s) => ({ ...s, start: date === today ? Math.max(s.start, now) : s.start }))
            .filter((s) => s.end > s.start),
          names,
          minutes,
        )
      : [];
  /** 고른 회의 길이보다 긴, 모두 비는 시간만. 오늘은 지난 시간을 뺀다. */
  const open = (date: string) =>
    daySlots(people, date)
      .filter((s) => s.free.length === people.length)
      .map((s) => ({ ...s, start: date === today ? Math.max(s.start, now) : s.start }))
      .filter((s) => s.end - s.start >= minutes);
  const who = (s: Slot) => {
    const missing = names.filter((n) => !s.free.includes(n));
    if (missing.length === 0) return people.length > 1 ? "모두 비어요" : `${names[0]}님이 비어요`;
    if (s.free.length === 0) return people.length > 1 ? "모두 안 돼요" : "비는 시간이 아니에요";
    if (!many) return `${s.free.join(", ")}님만 비어요`;
    return missing.length === 1 ? `${missing[0]}님만 안 돼요` : `${missing.join(", ")}님은 안 돼요`;
  };

  return (
    <div className="mt-4">
      <div className="grid grid-cols-[1.5rem_repeat(7,minmax(0,1fr))]">
        <span />
        {week.map((d) => (
          <div key={d} className="pb-2 text-center leading-tight">
            <div className="text-sm font-semibold">{DAYS[dayOf(d)]}</div>
            <div className="text-xs tabular-nums text-sub">{d === today ? "오늘" : Number(d.slice(8))}</div>
          </div>
        ))}
        <div className="relative text-xs tabular-nums text-sub" style={{ height: at(CLOSE) }} aria-hidden>
          {HOURS.map((h) => (
            <span key={h} className={`absolute right-1.5 ${h * 60 === OPEN ? "" : "-translate-y-1/2"}`} style={{ top: at(h * 60) }}>
              {h}
            </span>
          ))}
        </div>
        <div className="relative col-span-7 grid grid-cols-7 divide-x divide-line overflow-hidden rounded-xl border border-line">
          {HOURS.slice(1).map((h) => (
            <span key={h} className="pointer-events-none absolute inset-x-0 h-px bg-line" style={{ top: at(h * 60) }} aria-hidden />
          ))}
          {week.map((d) => (
            <div key={d} className="relative" style={{ height: at(CLOSE) }}>
              {almost(d).map((s) => (
                <span key={s.start} className="absolute inset-x-0.5 rounded-md bg-[#eef7f2]" style={box(s.start, s.end)} aria-hidden />
              ))}
              {open(d).map((s) => (
                <span key={s.start} className={`absolute inset-x-0.5 rounded-md ${many ? "bg-[#bfe3d2]" : "bg-tint"}`} style={box(s.start, s.end)} aria-hidden />
              ))}
              {events
                .filter((e) => e.on_date === d && e.start_time)
                .map((e) => {
                  const start = toMin(e.start_time);
                  return (
                    <span
                      key={e.id}
                      className="absolute inset-x-0.5 grid place-items-center overflow-hidden rounded-md border border-ink bg-white text-xs font-semibold"
                      style={box(start, e.end_time > e.start_time ? toMin(e.end_time) : start + 60)}
                      aria-hidden
                    >
                      회의
                    </span>
                  );
                })}
              {ideas
                .filter((i) => i.date === d)
                .map((i) => (
                  <span
                    key={i.start}
                    className="absolute inset-x-0.5 grid place-items-center rounded-md whitespace-nowrap bg-brand text-xs font-bold tabular-nums text-white max-[360px]:text-[10px]"
                    style={box(toMin(i.start), toMin(i.end))}
                    aria-hidden
                  >
                    {i.start}
                  </span>
                ))}
              {near
                .filter((i) => i.date === d)
                .map((i) => (
                  <span
                    key={i.start}
                    className="absolute inset-x-0.5 grid place-items-center whitespace-nowrap rounded-md border border-dashed border-brand bg-white text-xs font-bold tabular-nums text-brand-deep max-[360px]:text-[10px]"
                    style={box(toMin(i.start), toMin(i.end))}
                    aria-hidden
                  >
                    {i.start}
                  </span>
                ))}
              {daySlots(people, d).map((s) => {
                const on = picked?.date === d && picked.slot.start === s.start;
                return (
                  <button
                    key={s.start}
                    type="button"
                    aria-pressed={on}
                    aria-label={`${shortDate(d)} ${toTime(s.start)}~${toTime(s.end)} ${who(s)}`}
                    onClick={() => setPicked(on ? null : { date: d, slot: s })}
                    className={`absolute inset-x-0.5 rounded-md ${on ? "ring-2 ring-inset ring-ink" : ""}`}
                    style={box(s.start, s.end)}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <p className="mt-3 text-sm" aria-live="polite">
        {picked ? (
          <>
            <b>{shortDate(picked.date)}</b> {toTime(picked.slot.start)}~{toTime(picked.slot.end)} · {who(picked.slot)}
          </>
        ) : (
          <span className="text-sub">
            {near.length > 0
              ? "옅은 칸은 한 명만 안 되는 시간이에요. 누르면 누가 안 되는지 보여요."
              : many
                ? "초록 칸은 모두 비는 시간, 옅은 칸은 한 명만 안 되는 시간이에요. 누르면 누가 안 되는지 보여요."
                : "연한 칸은 모두 비는 시간, 진한 칸은 추천 시간이에요. 누르면 누가 비는지 보여요."}
          </span>
        )}
      </p>
    </div>
  );
}
