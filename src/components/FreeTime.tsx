"use client";

import { CalendarPlus } from "lucide-react";
import { useState } from "react";
import { minutesKST, shortDate, todayKST } from "@/lib/dates";
import { commonFree, DAYS, suggestMeetings, toTime, type Suggestion } from "@/lib/schedule";
import { api } from "./api";
import TimetableSheet from "./TimetableSheet";
import { Button, ErrorText, useAction, useTeam } from "./ui";

export default function FreeTime() {
  const { state, refresh, toast } = useTeam();
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState(60);
  const { busy, error, run } = useAction();
  const { members, schedules, me } = state;
  const mine = schedules.find((s) => s.member_id === me.id);
  const missing = members.filter((m) => !schedules.some((s) => s.member_id === m.id));
  const all = schedules.map((s) => s.blocks);
  const ideas = suggestMeetings(all, state.events, minutes, todayKST(), minutesKST());

  const add = (s: Suggestion) =>
    run(async () => {
      await api("events", "POST", { title: "팀 회의", onDate: s.date, startTime: s.start, endTime: s.end });
      await refresh();
      toast(`${shortDate(s.date)} ${s.start} 회의를 추가했어요.`);
    });

  return (
    <section className="border-t border-line pt-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">모두 비는 시간</h2>
        {mine && (
          <Button kind="secondary" small onClick={() => setOpen(true)}>
            내 시간표·일정 고치기
          </Button>
        )}
      </div>

      {!mine && (
        <div className="mb-4 rounded-2xl bg-tint p-5">
          <p className="font-bold">내 시간표를 넣어 주세요</p>
          <p className="mt-1 leading-relaxed text-sub">캡처 한 장이면 돼요. 팀원에게는 수업 이름 없이 바쁜 시간만 보여요.</p>
          <Button className="mt-4 w-full" onClick={() => setOpen(true)}>
            시간표 넣기
          </Button>
        </div>
      )}

      {schedules.length > 0 && (
        <>
          <p className="text-sm text-sub">
            {members.length}명 중 {schedules.length}명의 시간표로 계산했어요.
            {missing.length > 0 && ` 아직 안 넣은 팀원: ${missing.map((m) => m.name).join(", ")}`}
          </p>

          <div className="mt-4 flex items-center justify-between">
            <h3 className="font-bold">추천 회의 시간</h3>
            <select
              aria-label="회의 길이"
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
              className="min-h-10 rounded-xl border border-line bg-white px-2.5 text-sm font-medium"
            >
              <option value={60}>1시간</option>
              <option value={90}>1시간 30분</option>
              <option value={120}>2시간</option>
            </select>
          </div>
          {ideas.length === 0 && <p className="py-3 text-sub">앞으로 7일 안에는 모두 비는 시간이 없어요. 회의 길이를 줄여 보세요.</p>}
          <ul className="divide-y divide-line">
            {ideas.map((s) => (
              <li key={s.date} className="flex items-center justify-between gap-3 py-2.5">
                <span>
                  <span className="font-semibold">{shortDate(s.date)}</span>
                  <span className="ml-2 tabular-nums">
                    {s.start}~{s.end}
                  </span>
                </span>
                <Button small kind="secondary" disabled={busy} onClick={() => add(s)}>
                  <CalendarPlus className="size-4" aria-hidden />
                  회의 잡기
                </Button>
              </li>
            ))}
          </ul>
          <ErrorText>{error}</ErrorText>

          <h3 className="mb-1 mt-4 font-bold">요일별 모두 비는 시간</h3>
          <dl className="divide-y divide-line">
            {DAYS.map((d, i) => {
              const spans = commonFree(all, i, minutes);
              return (
                <div key={d} className="flex gap-4 py-2.5">
                  <dt className="w-5 font-semibold">{d}</dt>
                  <dd className="flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
                    {spans.length === 0 ? (
                      <span className="text-sub">없음</span>
                    ) : (
                      spans.map((s) => (
                        <span key={s.start}>
                          {toTime(s.start)}~{toTime(s.end)}
                        </span>
                      ))
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
          <p className="mt-1 text-sm text-sub">오전 9시부터 밤 10시 사이에서 찾아요. 하루만 있는 일정은 추천 회의 시간에만 반영해요.</p>
        </>
      )}
      {open && <TimetableSheet initial={mine?.blocks ?? null} onClose={() => setOpen(false)} />}
    </section>
  );
}
