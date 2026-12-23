import { describe, expect, it } from "vitest";
import { checkForm, reportRows, sentenceProgress } from "@/lib/report";
import type { Evidence, ReportContent } from "@/lib/types";

const ev = (ref: string, memberId: string, progress: Evidence["progress"], activity: string): Evidence => ({
  ref, memberId, progress, activity, date: "2026-12-22", quote: "", source: "메모", confirmedBy: "서연",
});
const evidence = [ev("E1", "a", "planned", "설문 만들기로 함"), ev("E2", "a", "done", "설문 12개 만듦"), ev("E3", "b", "doing", "목차 잡는 중")];
const person = (id: string, name: string, highlights: { text: string; refs: string[] }[]) => ({ id, name, role: null, highlights, script: [] });
const c: ReportContent = {
  teamName: "3조", summary: "가게 조사", dueDate: null, createdOn: "2026-12-23", overview: [], evidence, droppedSentences: 0, pendingRecords: 0,
  members: [person("a", "하늘", [{ text: "설문 12개 제작", refs: ["E1", "E2"] }, { text: "설문을 만들기로 함", refs: ["E1", "E2"] }]), person("b", "도윤", [])],
};

describe("활동 정리", () => {
  it("완료 기록이 없는 일은 완료로 올리지 않는다", () => {
    expect(sentenceProgress({ text: "목차 완성", refs: ["E3"] }, evidence)).toBe("doing");
    const [a, b] = reportRows(c);
    expect(a.done).toEqual(["설문 12개 제작"]);
    expect(a.open).toEqual([{ text: "설문을 만들기로 함", progress: "planned" }]);
    expect(b.done).toEqual([]);
    expect(b.open[0].progress).toBe("doing");
  });
  it("양식은 근거가 맞는 문장만 채운다", () => {
    const r = checkForm("팀명\n활동\n소감", [
      { item: "팀명", sentences: [{ text: "멋진 3조", refs: ["T1"] }] },
      { item: "활동", sentences: [
        { text: "하늘: 설문 12개 만듦", refs: ["E2"] },
        { text: "도윤: 설문 12개 만듦", refs: ["E2"] },
        { text: "하늘: 발표함", refs: ["E9"] },
      ] },
      { item: "소감", sentences: [] },
      { item: "없는 항목", sentences: [] },
    ], c);
    expect(r.items).toEqual([
      { item: "팀명", sentences: [{ text: "3조", refs: ["T1"] }] },
      { item: "활동", sentences: [{ text: "하늘: 설문 12개 만듦", refs: ["E2"] }] },
      { item: "소감", sentences: [] },
    ]);
    expect(r.dropped).toBe(2);
  });
});
