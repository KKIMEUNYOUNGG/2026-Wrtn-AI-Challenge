"use client";

import { CalendarDays, ListChecks, NotebookPen, Share2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { dday, todayKST } from "@/lib/dates";
import type { TeamState } from "@/lib/types";
import { api, messageOf, RequestError } from "./api";
import CalendarTab from "./CalendarTab";
import Entry from "./Entry";
import LogTab from "./LogTab";
import TasksTab from "./TasksTab";
import TeamSheet from "./TeamSheet";
import { Button, TeamContext } from "./ui";

const TABS = [
  { id: "calendar", label: "달력", icon: CalendarDays },
  { id: "tasks", label: "할 일", icon: ListChecks },
  { id: "log", label: "기록", icon: NotebookPen },
] as const;

export default function App({ inviteCode }: { inviteCode: string }) {
  const [state, setState] = useState<TeamState | null>(null);
  const [phase, setPhase] = useState<"loading" | "entry" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("tasks");
  const [teamOpen, setTeamOpen] = useState(false);
  const [toastText, setToastText] = useState<{ text: string } | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await api<TeamState>("state");
      setState(next);
      setPhase("ready");
    } catch (e) {
      if (e instanceof RequestError && e.status === 401) {
        setState(null);
        setPhase("entry");
      } else {
        setError(messageOf(e));
        // 이미 화면이 떠 있으면 그대로 두고 다음 새로고침 때 다시 시도한다.
        setPhase((p) => (p === "ready" ? p : "error"));
      }
    }
  }, []);

  useEffect(() => {
    // 다른 팀원이 바꾼 내용을 20초마다, 그리고 화면으로 돌아올 때 가져온다.
    if (phase === "entry" || phase === "error") return;
    const sync = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const first = setTimeout(sync, 0);
    const id = setInterval(sync, 20_000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearTimeout(first);
      clearInterval(id);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [refresh, phase]);

  const toast = useCallback((text: string) => setToastText({ text }), []);
  useEffect(() => {
    if (!toastText) return;
    const id = setTimeout(() => setToastText(null), 3500);
    return () => clearTimeout(id);
  }, [toastText]);

  const ctx = useMemo(() => (state ? { state, refresh, toast } : null), [state, refresh, toast]);

  if (phase === "loading") {
    return <p className="grid min-h-dvh place-items-center text-sub">불러오는 중이에요</p>;
  }
  if (phase === "error") {
    return (
      <main className="mx-auto grid min-h-dvh max-w-md place-content-center gap-4 px-6 text-center">
        <h1 className="text-xl font-bold">화면을 열지 못했어요</h1>
        <p className="text-sub">{error}</p>
        <Button onClick={refresh}>다시 시도</Button>
      </main>
    );
  }
  if (phase === "entry" || !ctx || !state) return <Entry inviteCode={inviteCode} onDone={refresh} />;

  const { team } = state;
  return (
    <TeamContext value={ctx}>
      <div className="mx-auto min-h-dvh max-w-xl pb-28">
        <header className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold">{team.name}</h1>
            <p className="text-sm text-sub">
              {team.due_date ? (
                <>
                  최종 제출 <b className="font-bold text-brand">{dday(team.due_date, todayKST())}</b>
                </>
              ) : (
                "아직 마감일이 없어요"
              )}
            </p>
          </div>
          <Button kind="secondary" small onClick={() => setTeamOpen(true)} className="shrink-0">
            <Share2 className="size-4" aria-hidden />팀 {state.members.length}명
          </Button>
        </header>

        <main className="px-5">
          {tab !== "calendar" && state.members.length === 1 && state.tasks.length + state.records.length > 0 && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-line p-4">
              <p className="text-sm leading-relaxed">
                <b className="block">지금은 혼자예요</b>
                한 일은 다른 팀원이 확인해야 보고서에 들어가요.
              </p>
              <Button small className="shrink-0" onClick={() => setTeamOpen(true)}>
                팀원 초대
              </Button>
            </div>
          )}
          {tab === "calendar" && <CalendarTab />}
          {tab === "tasks" && <TasksTab />}
          {tab === "log" && <LogTab />}
        </main>

        <nav
          aria-label="메뉴"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]"
        >
          <div className="mx-auto grid max-w-xl grid-cols-3">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-current={tab === id ? "page" : undefined}
                onClick={() => {
                  setTab(id);
                  window.scrollTo(0, 0);
                }}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${
                  tab === id ? "text-brand" : "text-sub"
                }`}
              >
                <Icon className="size-6" strokeWidth={tab === id ? 2.4 : 1.8} aria-hidden />
                {label}
              </button>
            ))}
          </div>
        </nav>

        {teamOpen && <TeamSheet onClose={() => setTeamOpen(false)} />}
        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-30 px-5">
          {toastText && (
            <p className="mx-auto w-fit max-w-full rounded-xl bg-ink px-4 py-3 text-sm font-medium text-white">
              {toastText.text}
            </p>
          )}
        </div>
      </div>
    </TeamContext>
  );
}
