"use client";

import { MessageSquareText } from "lucide-react";
import { useState } from "react";
import { shortDate, todayKST } from "@/lib/dates";
import type { Meeting } from "@/lib/types";
import { api } from "./api";
import MeetingSheet from "./MeetingSheet";
import RecordCard from "./RecordCard";
import ReportView from "./ReportView";
import { Button, Empty, ErrorText, Quote, Sheet, useAction, useTeam } from "./ui";

export default function LogTab() {
  const { state, refresh } = useTeam();
  const { records, meetings, tasks, report } = state;
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  const [view, setView] = useState<"pending" | "confirmed" | "rejected">("pending");
  const { busy, error, run } = useAction();

  const by = (s: string) => records.filter((r) => r.state === s);
  const facts = by("confirmed").length + tasks.filter((t) => t.status === "confirmed").length;
  const shown = by(view);
  const meeting = meetings.find((m) => m.id === opened);
  const views = [
    ["pending", "확인 필요"],
    ["confirmed", "확인됨"],
    ["rejected", "뺀 기록"],
  ] as const;

  return (
    <div className="space-y-7">
      <Button className="w-full" onClick={() => setAdding(true)}>
        <MessageSquareText className="size-5" aria-hidden />
        카톡 · 회의 메모 분석
      </Button>

      <section>
        <h2 className="text-lg font-bold">활동 기록</h2>
        <div className="mb-3 mt-2 flex gap-4 border-b border-line" role="group" aria-label="기록 상태">
          {views.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className={`-mb-px min-h-11 border-b-2 text-sm font-semibold ${
                view === id ? "border-brand text-brand" : "border-transparent text-sub"
              }`}
            >
              {label} {by(id).length}
            </button>
          ))}
        </div>
        {shown.length === 0 ? (
          <Empty
            title={
              view === "pending"
                ? records.length
                  ? "확인할 기록이 없어요"
                  : "아직 기록이 없어요"
                : view === "confirmed"
                  ? "확인된 기록이 아직 없어요"
                  : "뺀 기록이 없어요"
            }
          >
            {view === "pending" && records.length === 0 && "카톡 대화를 넣으면 누가 무엇을 했는지 원문과 함께 정리해요."}
          </Empty>
        ) : (
          <ul className="space-y-3">
            {shown.map((r) => (
              <RecordCard key={r.id} record={r} />
            ))}
          </ul>
        )}
      </section>

      {meetings.length > 0 && (
        <section>
          <h2 className="mb-1 text-lg font-bold">넣은 자료</h2>
          <ul className="divide-y divide-line border-y border-line">
            {meetings.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => setOpened(m.id)} className="w-full py-3.5 text-left hover:bg-soft">
                  <span className="font-semibold">{m.title}</span>
                  <span className="ml-2 text-sm text-sub">결정 {m.decisions.length}개</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-sub">{m.summary}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl bg-tint p-5">
        <h2 className="text-lg font-bold">최종 보고서</h2>
        <p className="mt-1 leading-relaxed text-sub">
          {facts > 0
            ? `팀원이 확인한 활동 ${facts}개를 발표 자료나 교수님 양식에 옮겨 쓰기 좋게 정리해요.`
            : "팀원이 확인한 활동이 생기면 만들 수 있어요."}
        </p>
        <div className="mt-4 flex gap-2">
          {report && (
            <Button className="flex-1" onClick={() => setViewing(true)} disabled={busy}>
              보고서 보기
            </Button>
          )}
          <Button
            kind={report ? "secondary" : "primary"}
            className="flex-1"
            busy={busy}
            disabled={facts === 0}
            onClick={() =>
              run(async () => {
                await api("report", "POST");
                await refresh();
                setViewing(true);
              })
            }
          >
            {busy ? "쓰고 있어요" : report ? "새로 만들기" : "보고서 만들기"}
          </Button>
        </div>
        {report && (
          <p className="mt-2 text-sm text-sub">마지막으로 만든 날: {shortDate(todayKST(new Date(report.created_at)))}</p>
        )}
        {error && (
          <div className="mt-3 rounded-xl bg-white">
            <ErrorText>{error}</ErrorText>
          </div>
        )}
      </section>

      {adding && (
        <MeetingSheet
          onClose={() => {
            setAdding(false);
            setView("pending");
          }}
        />
      )}
      {meeting && <MeetingDetail meeting={meeting} onClose={() => setOpened(null)} />}
      {viewing && report && <ReportView report={report} onClose={() => setViewing(false)} />}
    </div>
  );
}

function MeetingDetail({ meeting: m, onClose }: { meeting: Meeting; onClose: () => void }) {
  const { refresh, toast } = useTeam();
  const [raw, setRaw] = useState("");
  const { busy, error, run } = useAction();
  return (
    <Sheet title={m.title} onClose={onClose}>
      <div className="space-y-5">
        <p className="leading-relaxed">{m.summary}</p>
        <section>
          <h3 className="mb-2 font-bold">결정한 내용</h3>
          {m.decisions.length === 0 && <p className="text-sub">결정한 내용을 찾지 못했어요.</p>}
          <ul className="space-y-3">
            {m.decisions.map((d, i) => (
              <li key={i} className="space-y-1.5">
                <p className="font-medium">{d.text}</p>
                <Quote>{d.quote}</Quote>
              </li>
            ))}
          </ul>
        </section>
        {raw && <pre className="whitespace-pre-wrap rounded-2xl bg-soft p-4 font-sans text-sm leading-relaxed">{raw}</pre>}
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <Button
            kind="danger"
            small
            disabled={busy}
            onClick={() => {
              if (!window.confirm("이 자료와 여기서 찾은 활동을 모두 지울까요?")) return;
              void run(async () => {
                await api(`meetings/${m.id}`, "DELETE");
                await refresh();
                toast("자료를 지웠어요.");
                onClose();
              });
            }}
          >
            자료 지우기
          </Button>
          {!raw && (
            <Button
              kind="secondary"
              small
              className="flex-1"
              busy={busy}
              onClick={() => run(async () => setRaw((await api<{ text: string }>(`meetings/${m.id}`)).text))}
            >
              원문 보기
            </Button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
