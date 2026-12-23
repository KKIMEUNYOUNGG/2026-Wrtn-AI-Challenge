"use client";

import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { useState } from "react";
import { shortDate, todayKST } from "@/lib/dates";
import { api } from "./api";
import FreeTime from "./FreeTime";
import { Button, ErrorText, Field, inputClass, Sheet, StatusChip, useAction, useTeam } from "./ui";

const pad = (n: number) => String(n).padStart(2, "0");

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
        <div className="grid grid-cols-7 gap-y-1">
          {Array.from({ length: blanks }, (_, i) => (
            <span key={`b${i}`} />
          ))}
          {Array.from({ length: count }, (_, i) => {
            const date = `${month}-${pad(i + 1)}`;
            const d = at(date);
            const n = d.tasks.length;
            const meet = d.events.length + d.meetings.length;
            const label = [d.final && "최종 제출", n && `마감 ${n}개`, meet && `회의 ${meet}개`].filter(Boolean).join(", ");
            return (
              <button
                key={date}
                type="button"
                onClick={() => setDay(date)}
                aria-pressed={day === date}
                aria-label={`${shortDate(date)}${date === today ? ", 오늘" : ""}${label ? `, ${label}` : ""}`}
                className={`mx-0.5 flex min-h-14 flex-col items-center gap-1 rounded-xl pt-1.5 text-sm tabular-nums ${
                  day === date ? "bg-tint font-bold text-brand-deep" : "hover:bg-soft"
                }`}
              >
                <span className={date === today ? "grid size-6 place-items-center rounded-full bg-ink text-white" : "leading-6"}>
                  {i + 1}
                </span>
                {d.final ? (
                  <span className="rounded bg-brand px-1 text-[11px] font-bold leading-4 text-white">제출</span>
                ) : (
                  <span className="flex gap-1">
                    {n > 0 && <span className="size-1.5 rounded-full bg-brand" />}
                    {meet > 0 && <span className="size-1.5 rounded-full border border-brand" />}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="mt-2 flex justify-end gap-3 text-xs text-sub" aria-hidden>
          <span className="flex items-center gap-1">
            <span className="size-1.5 rounded-full bg-brand" /> 할 일 마감
          </span>
          <span className="flex items-center gap-1">
            <span className="size-1.5 rounded-full border border-brand" /> 회의
          </span>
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
                  {state.members.find((p) => p.id === t.assignee_id)?.name ?? "담당자 없음"}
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
