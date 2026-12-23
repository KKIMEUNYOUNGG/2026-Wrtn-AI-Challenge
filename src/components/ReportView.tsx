"use client";

import { ArrowLeft, Check, Copy, ImageDown, Printer } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { shortDate } from "@/lib/dates";
import { reportPeriod, reportRows, type Row } from "@/lib/report";
import type { Report, ReportContent } from "@/lib/types";
import FormFill from "./FormFill";
import { drawSlide } from "./slide";
import { Button, PROGRESS, useTeam } from "./ui";

const label = (p: "planned" | "doing" | "done") => (p === "done" ? "완료" : PROGRESS[p]);

const TYPED_NOTE = "과제 내용은 교수님의 공지 원문이 아니라 팀원이 직접 적은 것입니다.";

type Mode = "glance" | "form" | "talk";
const MODES: [Mode, string][] = [
  ["glance", "한눈에 보기"],
  ["form", "양식에 맞추기"],
  ["talk", "발표 대본"],
];

const OPEN_LABEL = { doing: "진행 중", planned: "예정", done: "완료" };
const period = (p: [string, string] | null) => (p ? (p[0] === p[1] ? shortDate(p[0]) : `${shortDate(p[0])} ~ ${shortDate(p[1])}`) : "");
/** 끝난 일이 없으면 진행 중이거나 하기로 한 일을 상태와 함께 보여 준다. */
const cells = (r: Row) =>
  r.done.length > 0 ? r.done : r.open.length > 0 ? r.open.map((o) => `(${OPEN_LABEL[o.progress]}) ${o.text}`) : ["확인된 기록 없음"];

const talkText = (c: ReportContent) =>
  c.members
    .map((m) => `${m.name}${m.role ? ` (${m.role.text})` : ""}\n${m.script.map((x) => x.text).join(" ") || "확인된 활동 기록이 없습니다."}`)
    .join("\n\n");

const escapeHtml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** 파워포인트, 한글, 워드, 노션에 붙이면 표가 되도록 두 가지 모양으로 복사한다. */
async function copyTable(rows: Row[]) {
  const table = [["이름", "역할", "한 일", "기간"], ...rows.map((r) => [r.name, r.role, cells(r).join("\n"), period(r.period)])];
  const html = `<table border="1" style="border-collapse:collapse">${table
    .map((line, i) => `<tr>${line.map((t) => (i ? `<td>${escapeHtml(t).replace(/\n/g, "<br>")}</td>` : `<th>${t}</th>`)).join("")}</tr>`)
    .join("")}</table>`;
  const plain = table.map((line) => line.map((t) => t.replace(/\n/g, ", ")).join("\t")).join("\n");
  if (typeof ClipboardItem === "undefined") return navigator.clipboard.writeText(plain);
  return navigator.clipboard.write([
    new ClipboardItem({
      "text/html": new Blob([html], { type: "text/html" }),
      "text/plain": new Blob([plain], { type: "text/plain" }),
    }),
  ]);
}

/** 전체 화면 보고서. 인쇄하면 이 부분만 나온다. */
export default function ReportView({ report, onClose }: { report: Report; onClose: () => void }) {
  const { toast } = useTeam();
  const [mode, setMode] = useState<Mode>("glance");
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

  const rows = reportRows(c);
  const copy = async () => {
    try {
      if (mode === "talk") await navigator.clipboard.writeText(talkText(c));
      else await copyTable(rows);
      toast(mode === "talk" ? "대본을 복사했어요." : "표를 복사했어요. 발표 자료나 문서에 붙여 넣으세요.");
    } catch {
      toast("복사하지 못했어요. 글을 길게 눌러 직접 복사해 주세요.");
    }
  };
  const saveImage = async () => {
    try {
      const url = URL.createObjectURL(await drawSlide(c));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${c.teamName} 팀원 활동 정리.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast("발표 자료 크기의 그림으로 저장했어요.");
    } catch {
      toast("그림을 저장하지 못했어요. 표 복사를 써 주세요.");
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
          {mode !== "form" && (
            <Button kind="ghost" small onClick={() => window.print()}>
              <Printer className="size-4" aria-hidden />
              PDF · 인쇄
            </Button>
          )}
        </div>
        <div className="mx-auto grid max-w-2xl grid-cols-3 px-5" role="group" aria-label="보고서 종류">
          {MODES.map(([id, text]) => (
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
        <h1 className="text-2xl font-extrabold leading-tight">{c.teamName}</h1>
        <p className="mt-1.5 text-sm text-sub">
          {[period(reportPeriod(c)) && `활동 기간 ${period(reportPeriod(c))}`, c.dueDate && `최종 제출 ${shortDate(c.dueDate)}`].filter(Boolean).join(" · ")}
        </p>

        {mode === "glance" && (
          <>
            <Glance rows={rows} />
            <div className="no-print mt-5 grid grid-cols-2 gap-2">
              <Button onClick={copy}>
                <Copy className="size-4" aria-hidden />표 복사
              </Button>
              <Button kind="secondary" onClick={saveImage}>
                <ImageDown className="size-4" aria-hidden />
                그림으로 저장
              </Button>
            </div>
            <p className="no-print mt-2 text-sm text-sub">발표 자료 마지막 장이나 문서에 붙여 넣어 쓰세요.</p>
            <details className="mt-8 border-t border-line pt-4">
              <summary className="min-h-10 font-bold">자세한 기록과 근거 {c.evidence.length}개</summary>
              <Detail c={c} rows={rows} />
            </details>
          </>
        )}
        <div className={mode === "form" ? "mt-6" : "hidden"}>
          <FormFill c={c} />
        </div>
        {mode === "talk" && (
          <>
            <Talk c={c} />
            <Button className="no-print mt-8 w-full" onClick={copy}>
              <Copy className="size-4" aria-hidden />
              대본 복사
            </Button>
          </>
        )}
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

function Glance({ rows }: { rows: Row[] }) {
  return (
    <ul className="mt-6 overflow-hidden rounded-2xl border border-line">
      {rows.map((r) => (
        <li key={r.id} className="keep grid grid-cols-[7.5rem_1fr] border-t border-line first:border-t-0 sm:grid-cols-[11rem_1fr]">
          <div className="bg-tint px-4 py-4 [print-color-adjust:exact]">
            <h2 className="text-lg font-extrabold leading-tight">{r.name}</h2>
            {r.role && <p className="mt-1 text-sm font-semibold leading-snug text-brand-deep">{r.role}</p>}
          </div>
          <div className="px-4 py-4">
            {r.done.length > 0 ? (
              <ul className="space-y-1.5">
                {r.done.map((t, i) => (
                  <li key={i} className="flex gap-2 leading-snug">
                    <Check className="mt-0.5 size-4 shrink-0 text-brand" strokeWidth={3} aria-hidden />
                    {t}
                  </li>
                ))}
              </ul>
            ) : r.open.length > 0 ? (
              <ul className="space-y-1.5 leading-snug">
                {r.open.map((o, i) => (
                  <li key={i}>
                    <span className="mr-1.5 text-sm font-semibold text-sub">{OPEN_LABEL[o.progress]}</span>
                    {o.text}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sub">확인된 기록이 없습니다.</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Detail({ c, rows }: { c: ReportContent; rows: Row[] }) {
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
      {rows.some((r) => r.done.length > 0 && r.open.length > 0) && (
        <section className="mt-8">
          <h2 className="text-lg font-bold">하기로 했거나 진행 중이던 일</h2>
          <ul className="mt-2 space-y-1.5">
            {rows
              .filter((r) => r.done.length > 0)
              .flatMap((r) => r.open.map((o) => ({ ...o, name: r.name })))
              .map((o, i) => (
                <li key={i}>
                  <b className="mr-1">{o.name}</b> {o.text}
                </li>
              ))}
          </ul>
        </section>
      )}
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
