import { quoteExists } from "./evidence";
import type { Evidence, Progress, ReportContent, Sentence } from "./types";

/**
 * 문장이 어디까지 된 일인지 근거 기록으로 정한다. 완료 기록이 하나도 없으면 완료로 보지 않는다.
 * 완료 기록을 함께 달았어도 "하기로 함"처럼 쓴 문장은 완료로 올리지 않는다.
 */
export function sentenceProgress(s: Sentence, evidence: Evidence[]): Progress {
  const of = evidence.filter((e) => s.refs.includes(e.ref)).map((e) => e.progress);
  const text = s.text.replace(/[.\s]+$/, "");
  if (/(기로 (함|했음|했습니다)|예정(임|입니다)?)$/.test(text)) return "planned";
  if (/(하는 중|진행 ?중)(임|입니다)?$/.test(text)) return "doing";
  return of.includes("done") ? "done" : of.includes("doing") ? "doing" : "planned";
}

export type Row = { id: string; name: string; role: string; done: string[]; open: { text: string; progress: Progress }[]; period: [string, string] | null };

const span = (dates: (string | null)[]): [string, string] | null => {
  const d = dates.filter((x): x is string => !!x).sort();
  return d.length > 0 ? [d[0], d[d.length - 1]] : null;
};

/** 한눈에 보는 표. 완료한 일과 아직 끝나지 않은 일을 나눈다. */
export function reportRows(c: ReportContent): Row[] {
  return c.members.map((m) => {
    const mine = c.evidence.filter((e) => e.memberId === m.id);
    // AI 문장이 없으면 확인된 기록을 그대로 쓴다.
    const list = m.highlights.length > 0 ? m.highlights : mine.map((e) => ({ text: e.activity, refs: [e.ref] }));
    const items = list.map((s) => ({
      text: s.text.replace(/^할 일 '(.+)' 완료(.*)$/, "$1$2").replace(/\.$/, ""),
      progress: sentenceProgress(s, c.evidence),
    }));
    return {
      id: m.id,
      name: m.name,
      role: m.role?.text ?? "",
      done: items.filter((i) => i.progress === "done").map((i) => i.text),
      open: items.filter((i) => i.progress !== "done"),
      period: span(mine.map((e) => e.date)),
    };
  });
}

export const reportPeriod = (c: ReportContent) => span(c.evidence.map((e) => e.date));

export type FormItem = { item: string; sentences: Sentence[] };
export type FormFact = { ref: string; label: string; text: string };

/** 팀 이름처럼 활동 기록이 아니어도 앱이 정확히 아는 내용 */
export function formFacts(c: ReportContent): FormFact[] {
  return [
    { ref: "T1", label: "팀 이름", text: c.teamName },
    { ref: "T2", label: "팀원", text: c.members.map((m) => m.name).join(", ") },
    { ref: "T3", label: "최종 제출일", text: c.dueDate ?? "" },
    { ref: "T4", label: "과제 요약", text: c.summary },
  ].filter((f) => f.text);
}

/**
 * 양식에 채울 문장 검증.
 * - 양식에 없는 항목은 버린다.
 * - 근거 번호가 없거나 틀린 문장은 버린다.
 * - 이름이 나온 팀원의 근거가 없는 문장은 버린다. 남의 일을 바꿔 적는 것을 막는다.
 * - 팀 정보만 근거로 단 문장은 앱이 아는 내용으로 바꿔 쓴다.
 */
export function checkForm(form: string, items: FormItem[], c: ReportContent): { items: FormItem[]; dropped: number } {
  const facts = new Map(formFacts(c).map((f) => [f.ref, f]));
  const byRef = new Map(c.evidence.map((e) => [e.ref, e]));
  let dropped = 0;
  const kept = items
    .filter((i) => quoteExists(form, i.item))
    .map(({ item, sentences }) => {
      const seen = new Set<string>();
      const ok = sentences.flatMap((s): Sentence[] => {
        if (!s.text.trim() || s.refs.length === 0 || !s.refs.every((r) => facts.has(r) || byRef.has(r))) return [];
        const records = s.refs.flatMap((r) => byRef.get(r) ?? []);
        if (records.length === 0) {
          return s.refs.map((r) => ({ text: facts.get(r)!.text, refs: [r] })).filter((x) => !seen.has(x.text) && seen.add(x.text));
        }
        const wrong = c.members.some(
          (m) =>
            s.text.includes(m.name) &&
            !records.some((e) => e.memberId === m.id || e.activity.includes(m.name) || e.quote.includes(m.name)),
        );
        return wrong ? [] : [s];
      });
      dropped += sentences.filter((s) => s.text.trim()).length - Math.min(ok.length, sentences.length);
      return { item: item.trim(), sentences: ok };
    });
  return { items: kept, dropped: Math.max(0, dropped) };
}
