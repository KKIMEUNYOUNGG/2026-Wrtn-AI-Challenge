"use client";

import { ArrowLeft, Copy, Printer } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { shortDate } from "@/lib/dates";
import type { Report, ReportContent, Sentence } from "@/lib/types";
import { Button, PROGRESS, useTeam } from "./ui";

const label = (p: "planned" | "doing" | "done") => (p === "done" ? "완료" : PROGRESS[p]);

const TYPED_NOTE = "과제 내용은 교수님의 공지 원문이 아니라 팀원이 직접 적은 것입니다.";

function asText(c: ReportContent, mode: "submit" | "talk"): string {
  const s = (x: Sentence) => `${x.text} [${x.refs.join(", ")}]`;
  if (mode === "talk") {
    return c.members
      .map((m) => `${m.name}${m.role ? ` (${m.role.text})` : ""}\n${m.script.map((x) => x.text).join(" ") || "확인된 활동 기록이 없습니다."}`)
      .join("\n\n");
  }
  return [
    `${c.teamName} 활동 보고서`,
    c.typedNotice ? `${c.summary}\n(${TYPED_NOTE})` : c.summary,
    `진행 과정\n${c.overview.map(s).join("\n")}`,
    ...c.members.map(
      (m) =>
        `${m.name}${m.role ? ` - ${m.role.text}` : ""}\n${m.highlights.map((x) => `- ${s(x)}`).join("\n") || "- 확인된 활동 기록이 없습니다."}`,
    ),
    `활동 근거\n${c.evidence
      .map(
        (e) =>
          `[${e.ref}] ${e.date ?? "날짜 없음"} ${c.members.find((m) => m.id === e.memberId)?.name}: ${e.activity} (${label(e.progress)}, ${e.source}, 확인: ${e.confirmedBy || "팀원"})${e.quote ? ` "${e.quote}"` : ""}`,
      )
      .join("\n")}`,
  ].join("\n\n");
}

/** 전체 화면 보고서. 인쇄하면 이 부분만 나온다. */
export default function ReportView({ report, onClose }: { report: Report; onClose: () => void }) {
  const { toast } = useTeam();
  const [mode, setMode] = useState<"submit" | "talk">("submit");
  const c = report.content;

  useEffect(() => {
    document.documentElement.dataset.report = "open";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => {
      delete document.documentElement.dataset.report;
      window.removeEventListener("keydown", esc);
    };
  }, [onClose]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(asText(c, mode));
      toast("보고서를 복사했어요.");
    } catch {
      toast("복사하지 못했어요. 글을 길게 눌러 직접 복사해 주세요.");
    }
  };

  return createPortal(
    <div id="report" role="dialog" aria-modal="true" aria-label="최종 보고서" className="fixed inset-0 z-20 overflow-y-auto bg-white print:static">
      <div className="no-print sticky top-0 z-10 border-b border-line bg-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-3 py-2">
          <Button kind="ghost" small onClick={onClose} autoFocus>
            <ArrowLeft className="size-4" aria-hidden />
            뒤로
          </Button>
          <div className="flex gap-2">
            <Button kind="secondary" small onClick={copy}>
              <Copy className="size-4" aria-hidden />
              복사
            </Button>
            <Button small onClick={() => window.print()}>
              <Printer className="size-4" aria-hidden />
              PDF · 인쇄
            </Button>
          </div>
        </div>
        <div className="mx-auto grid max-w-2xl grid-cols-2 px-5" role="group" aria-label="보고서 종류">
          {(
            [
              ["submit", "교수님 제출용"],
              ["talk", "발표용 역할 요약"],
            ] as const
          ).map(([id, text]) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => setMode(id)}
              className={`min-h-11 border-b-2 text-sm font-semibold ${mode === id ? "border-brand text-brand" : "border-transparent text-sub"}`}
            >
              {text}
            </button>
          ))}
        </div>
      </div>

      <article className="mx-auto max-w-2xl px-5 py-8 leading-relaxed print:max-w-none print:p-0">
        <h1 className="text-2xl font-extrabold leading-tight">
          {c.teamName} {mode === "submit" ? "활동 보고서" : "발표용 역할 요약"}
        </h1>
        <p className="mt-2 text-sm text-sub">
          {shortDate(c.createdOn)} 작성{c.dueDate && `, 최종 제출 ${shortDate(c.dueDate)}`}
        </p>

        {mode === "submit" ? <Submit c={c} /> : <Talk c={c} />}
      </article>
    </div>,
    document.body,
  );
}

function Refs({ refs }: { refs: string[] }) {
  return (
    <span className="ml-1 whitespace-nowrap text-xs font-semibold">
      {refs.map((r) => (
        <a key={r} href={`#ev-${r}`} className="mr-1 text-brand underline underline-offset-2">
          {r}
        </a>
      ))}
    </span>
  );
}

function Submit({ c }: { c: ReportContent }) {
  const name = (id: string) => c.members.find((m) => m.id === id)?.name;
  return (
    <>
      {c.summary && <p className="mt-6">{c.summary}</p>}
      {c.typedNotice && <p className="mt-1 text-sm text-sub">{TYPED_NOTE}</p>}
      {c.overview.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-bold">진행 과정</h2>
          <p className="mt-2">
            {c.overview.map((s, i) => (
              <span key={i}>
                {s.text}
                <Refs refs={s.refs} />{" "}
              </span>
            ))}
          </p>
        </section>
      )}
      <section className="mt-8">
        <h2 className="text-lg font-bold">팀원별 활동</h2>
        {c.members.map((m) => (
          <div key={m.id} className="keep mt-4 border-t border-line pt-4">
            <h3 className="font-bold">
              {m.name}
              {m.role && <span className="ml-2 font-medium text-sub">{m.role.text}</span>}
            </h3>
            {m.highlights.length > 0 ? (
              <ul className="mt-1.5 list-disc space-y-1 pl-5 marker:text-sub">
                {m.highlights.map((s, i) => (
                  <li key={i}>
                    {s.text}
                    <Refs refs={s.refs} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-sub">
                {c.evidence.some((e) => e.memberId === m.id)
                  ? "확인된 활동은 아래 근거 목록에 있습니다."
                  : "확인된 활동 기록이 없습니다."}
              </p>
            )}
          </div>
        ))}
      </section>
      <section className="mt-10">
        <h2 className="text-lg font-bold">활동 근거</h2>
        <p className="mt-1 text-sm text-sub">다른 팀원이 확인한 기록만 실었습니다. 팀원 전원이 함께 맡은 할 일은 완료를 표시하지 않은 팀원이 확인했습니다.</p>
        <ol className="mt-3">
          {c.evidence.map((e) => (
            <li key={e.ref} id={`ev-${e.ref}`} className="keep scroll-mt-28 border-t border-line py-3 text-sm target:bg-tint">
              <p>
                <b className="mr-2 text-brand">{e.ref}</b>
                <b>{name(e.memberId)}</b> {e.activity}
              </p>
              {e.quote && <p className="mt-1 text-sub">“{e.quote}”</p>}
              <p className="mt-1 text-xs text-sub">
                {[shortDate(e.date), e.source, label(e.progress), `확인 ${e.confirmedBy || "팀원"}`].filter(Boolean).join(" · ")}
              </p>
            </li>
          ))}
        </ol>
      </section>
      <p className="mt-6 border-t border-line pt-4 text-sm text-sub">
        문장은 AI가 위 기록만 보고 썼습니다. 팀원의 기여도는 점수로 매기지 않았습니다.
        {c.droppedSentences > 0 && ` 근거가 맞지 않는 문장 ${c.droppedSentences}개는 제외했습니다.`}
        {c.pendingRecords > 0 && ` 아직 확인되지 않은 기록 ${c.pendingRecords}개는 넣지 않았습니다.`}
      </p>
    </>
  );
}

function Talk({ c }: { c: ReportContent }) {
  return (
    <div className="mt-6 space-y-7">
      {c.members.map((m) => (
        <section key={m.id} className="keep">
          <h2 className="text-xl font-bold">
            {m.name}
            {m.role && <span className="ml-2 text-base font-semibold text-brand">{m.role.text}</span>}
          </h2>
          <p className="mt-2 text-lg">
            {m.script.length > 0 ? m.script.map((s) => s.text).join(" ") : "확인된 활동 기록이 없습니다."}
          </p>
        </section>
      ))}
    </div>
  );
}
