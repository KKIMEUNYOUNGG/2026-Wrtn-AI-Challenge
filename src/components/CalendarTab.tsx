"use client";

import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { useState } from "react";
import { shortDate, todayKST } from "@/lib/dates";
import type { Meeting, Task, TeamEvent } from "@/lib/types";
import { api } from "./api";
import FreeTime from "./FreeTime";
import { Button, ErrorText, Field, inputClass, namesOf, Sheet, StatusChip, useAction, useTeam } from "./ui";

const pad = (n: number) => String(n).padStart(2, "0");

// 색만으로 구분하지 않도록 채움, 테두리, 취소선도 함께 다르게 한다.
const KIND = {
  final: { name: "최종 제출", look: "bg-brand text-white" },
  meeting: { name: "회의", look: "border border-ink bg-white text-ink" },
  task: { name: "할 일 마감", look: "bg-brand/18 text-brand-deep" },
  done: { name: "끝난 할 일", look: "bg-line/70 text-sub line-through" },
};

type Bar = { kind: keyof typeof KIND; text: string };

function barsOf(d: { final: boolean; tasks: Task[]; events: TeamEvent[]; meetings: Meeting[] }): Bar[] {
  const tasks = d.tasks.map((t): Bar => ({ kind: t.status === "confirmed" ? "done" : "task", text: t.title }));
  return [
    ...(d.final ? [{ kind: "final", text: "제출" } as Bar] : []),
    ...d.events.map((e): Bar => ({ kind: "meeting", text: e.title })),
    ...d.meetings.map((m): Bar => ({ kind: "meeting", text: m.kind === "kakao" ? "카톡 기록" : "회의 메모" })),
    ...tasks.filter((t) => t.kind === "task"),
    ...tasks.filter((t) => t.kind === "done"),
  ];
}

export default function CalendarTab() {
  const { state } = useTeam();
  const today = todayKST();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState(today);
  const [adding, setAdding] = useState(false);

  const [y, m] = month.split("-").map(Number);
  const blanks = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const move = (n: number) => {
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    setMonth(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`);
  };

  const at = (date: string) => ({
    tasks: state.tasks.filter((t) => t.due_date === date),
    events: state.events.filter((e) => e.on_date === date),
    meetings: state.meetings.filter((x) => x.held_on === date),
    final: state.team.due_date === date,
  });
  const picked = at(day);
  const nothing = !picked.final && picked.tasks.length + picked.events.length + picked.meetings.length === 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">
          {y}년 {m}월
        </h2>
        <div className="flex">
          <button type="button" aria-label="이전 달" onClick={() => move(-1)} className="grid size-11 place-items-center rounded-full hover:bg-soft">
            <ChevronLeft className="size-5" />
          </button>
          <button type="button" aria-label="다음 달" onClick={() => move(1)} className="grid size-11 place-items-center rounded-full hover:bg-soft">
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>

      <div>
        <div className="grid grid-cols-7 pb-1 text-center text-xs font-medium text-sub" aria-hidden>
          {["일", "월", "화", "수", "목", "금", "토"].map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 border-t border-line">
          {Array.from({ length: blanks }, (_, i) => (
            <span key={`b${i}`} className="border-b border-line" />
          ))}
          {Array.from({ length: count }, (_, i) => {
            const date = `${month}-${pad(i + 1)}`;
            const items = barsOf(at(date));
            // 하나뿐이면 두 줄까지 보여 주고, 네 개부터는 두 개만 보이고 나머지는 개수로 적는다.
            const shown = items.length > 3 ? items.slice(0, 2) : items;
            return (
              <button
                key={date}
                type="button"
                onClick={() => setDay(date)}
                aria-pressed={day === date}
                aria-label={[shortDate(date), date === today && "오늘", ...items.map((x) => `${KIND[x.kind].name} ${x.text}`)]
                  .filter(Boolean)
                  .join(", ")}
                className={`flex min-h-21 min-w-0 flex-col gap-0.5 border-b border-line px-0.5 pb-1 pt-1 text-sm tabular-nums ${
                  day === date ? "bg-soft font-bold ring-2 ring-inset ring-brand" : "hover:bg-soft"
                }`}
              >
                <span className={`mx-auto ${date === today ? "grid size-6 place-items-center rounded-full bg-ink font-bold text-white" : "leading-6"}`}>
                  {i + 1}
                </span>
                {shown.map((x, k) => (
                  <span
                    key={k}
                    className={`w-full break-all rounded px-1 text-left text-[11px] font-semibold leading-4 sm:text-xs sm:leading-[1.125rem] ${
                      items.length === 1 ? "line-clamp-2" : "overflow-hidden whitespace-nowrap"
                    } ${KIND[x.kind].look}`}
                  >
                    {x.text}
                  </span>
                ))}
                {items.length > shown.length && (
                  <span className="w-full px-1 text-left text-[11px] font-semibold leading-4 text-sub">+{items.length - shown.length}개</span>
                )}
              </button>
            );
          })}
        </div>
        <p className="mt-3 flex flex-wrap justify-end gap-2 text-xs font-semibold" aria-hidden>
          {Object.values(KIND).map((k) => (
            <span key={k.name} className={`rounded px-1.5 py-0.5 ${k.look}`}>
              {k.name}
            </span>
          ))}
        </p>
      </div>

      <section aria-live="polite">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-bold">{shortDate(day)}</h3>
          <Button kind="secondary" small onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden />
            회의 추가
          </Button>
        </div>
        {nothing && <p className="py-4 text-sub">이날은 일정이 없어요.</p>}
        <ul className="divide-y divide-line">
          {picked.final && <li className="py-3 font-bold text-brand">최종 제출일</li>}
          {picked.events.map((e) => (
            <EventRow key={e.id} id={e.id} title={e.title} time={[e.start_time, e.end_time].filter(Boolean).join("~")} />
          ))}
          {picked.meetings.map((x) => (
            <li key={x.id} className="py-3">
              <p className="font-medium">{x.title}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-sub">{x.summary}</p>
            </li>
          ))}
          {picked.tasks.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 py-3">
              <span>
                <span className="font-medium">{t.title}</span>
                <span className="ml-2 text-sm text-sub">
                  {namesOf(state, t.assignee_ids) || "담당자 없음"}
                </span>
              </span>
              <StatusChip status={t.status} />
            </li>
          ))}
        </ul>
      </section>
      <FreeTime />
      {adding && <EventSheet date={day} onClose={() => setAdding(false)} />}
    </div>
  );
}

function EventRow({ id, title, time }: { id: string; title: string; time: string }) {
  const { refresh, toast } = useTeam();
  const { busy, error, run } = useAction();
  return (
    <li className="py-2">
      <div className="flex items-center justify-between gap-3">
        <span>
          <span className="font-medium">{title}</span>
          {time && <span className="ml-2 text-sm tabular-nums text-sub">{time}</span>}
        </span>
        <button
          type="button"
          disabled={busy}
          aria-label={`${title} 지우기`}
          className="grid size-10 place-items-center rounded-full text-sub hover:bg-soft"
          onClick={() => {
            if (!window.confirm(`'${title}' 일정을 지울까요?`)) return;
            void run(async () => {
              await api(`events/${id}`, "DELETE");
              await refresh();
              toast("일정을 지웠어요.");
            });
          }}
        >
          <X className="size-4" />
        </button>
      </div>
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

function EventSheet({ date, onClose }: { date: string; onClose: () => void }) {
  const { refresh, toast } = useTeam();
  const [title, setTitle] = useState("팀 회의");
  const [onDate, setOnDate] = useState(date);
  const [startTime, setStart] = useState("");
  const [endTime, setEnd] = useState("");
  const { busy, error, run } = useAction();
  return (
    <Sheet title="회의 추가" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await api("events", "POST", { title, onDate, startTime, endTime });
            await refresh();
            toast("회의를 추가했어요.");
            onClose();
          });
        }}
      >
        <Field label="이름">
          <input className={inputClass} value={title} maxLength={60} required onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="날짜">
          <input type="date" className={inputClass} value={onDate} required onChange={(e) => setOnDate(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="시작">
            <input type="time" className={inputClass} value={startTime} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="끝">
            <input type="time" className={inputClass} value={endTime} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" className="w-full" busy={busy}>
          추가
        </Button>
      </form>
    </Sheet>
  );
}
