import { describe, expect, it } from "vitest";
import { dday, fitSchedule, isDate, todayKST } from "@/lib/dates";
import { keepGrounded, keepQuoted, quoteExists } from "@/lib/evidence";
import { recordConfirmError, taskMoveError } from "@/lib/rules";
import type { Evidence } from "@/lib/types";

describe("원문 근거 검증", () => {
  const chat = "[하늘] [오전 11:20] 설문 문항 12개 다 만들어서\n구글폼으로 올렸어!";
  it("띄어쓰기와 줄바꿈이 달라도 원문이면 통과한다", () => {
    expect(quoteExists(chat, "설문 문항 12개 다 만들어서 구글폼으로 올렸어!")).toBe(true);
  });
  it("원문에 없는 말, 빈 근거, 한 글자 근거는 거른다", () => {
    expect(quoteExists(chat, "보고서를 전부 완성했어")).toBe(false);
    expect(quoteExists(chat, "")).toBe(false);
    expect(quoteExists(chat, "설")).toBe(false);
  });
  it("걸러 낸 개수를 센다", () => {
    const r = keepQuoted(chat, [{ quote: "설문 문항" }, { quote: "지어낸 말" }]);
    expect(r).toEqual({ kept: [{ quote: "설문 문항" }], dropped: 1 });
  });
});

describe("보고서 문장 검증", () => {
  const ev = (ref: string, memberId: string): Evidence => ({
    ref, memberId, date: null, activity: "", progress: "done", quote: "", source: "", confirmedBy: "",
  });
  const evidence = [ev("E1", "a"), ev("E2", "b")];
  it("근거 번호가 없거나 없는 번호면 버린다", () => {
    const r = keepGrounded(
      [
        { text: "맞음", refs: ["E1"] },
        { text: "근거 없음", refs: [] },
        { text: "없는 번호", refs: ["E9"] },
        { text: "섞임", refs: ["E1", "E9"] },
      ],
      evidence,
    );
    expect(r.kept.map((s) => s.text)).toEqual(["맞음"]);
    expect(r.dropped).toBe(3);
  });
  it("다른 팀원의 근거로 쓴 문장은 버린다", () => {
    expect(keepGrounded([{ text: "남의 일", refs: ["E2"] }], evidence, "a").kept).toEqual([]);
  });
});

describe("날짜", () => {
  it("한국 시간으로 오늘을 계산한다", () => {
    expect(todayKST(new Date("2026-12-23T15:30:00Z"))).toBe("2026-12-24");
  });
  it("없는 날짜를 거른다", () => {
    expect(isDate("2026-02-30")).toBe(false);
    expect(isDate("2027-01-08")).toBe(true);
  });
  it("추천 일정을 오늘과 최종 마감 사이로 맞춘다", () => {
    expect(fitSchedule("2026-12-01", "2027-02-01", "2027-01-08", "2026-12-23")).toEqual({
      startDate: "2026-12-23",
      dueDate: "2027-01-08",
    });
    expect(fitSchedule("", "엉뚱한 값", "2027-01-08", "2026-12-23").dueDate).toBe("2027-01-08");
  });
  it("D-day를 센다", () => {
    expect([dday("2027-01-08", "2026-12-23"), dday("2026-12-23", "2026-12-23")]).toEqual(["D-16", "D-DAY"]);
  });
});

describe("확인 규칙", () => {
  it("본인이 한 일은 본인이 확인할 수 없다", () => {
    expect(taskMoveError({ assignee_id: "a", status: "claimed" }, "confirmed", "a")).toBeTruthy();
    expect(taskMoveError({ assignee_id: "a", status: "claimed" }, "confirmed", "b")).toBeNull();
    expect(recordConfirmError({ member_id: "a" }, "a")).toBeTruthy();
    expect(recordConfirmError({ member_id: null }, "a")).toBeTruthy();
    expect(recordConfirmError({ member_id: "a" }, "b")).toBeNull();
  });
  it("완료 주장 없이 바로 확인할 수 없고, 남의 상태는 못 바꾼다", () => {
    expect(taskMoveError({ assignee_id: "a", status: "doing" }, "confirmed", "b")).toBeTruthy();
    expect(taskMoveError({ assignee_id: "a", status: "todo" }, "claimed", "b")).toBeTruthy();
    expect(taskMoveError({ assignee_id: "a", status: "claimed" }, "doing", "b")).toBeNull();
    expect(taskMoveError({ assignee_id: null, status: "todo" }, "doing", "a")).toBeTruthy();
  });
});
