import { describe, expect, it } from "vitest";
import { dday, fitSchedule, isDate, todayKST } from "@/lib/dates";
import { keepGrounded, keepQuoted, quoteExists } from "@/lib/evidence";
import { recordConfirmError, statusAfterReassign, taskMoveError, percentError } from "@/lib/rules";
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
  const team = ["a", "b", "c"];
  it("본인이 한 일은 본인이 확인할 수 없다", () => {
    expect(taskMoveError({ assignee_ids: ["a"], claimed_by: null, status: "claimed" }, "confirmed", "a", team)).toBeTruthy();
    expect(taskMoveError({ assignee_ids: ["a"], claimed_by: null, status: "claimed" }, "confirmed", "b", team)).toBeNull();
    expect(recordConfirmError({ member_id: "a" }, "a")).toBeTruthy();
    expect(recordConfirmError({ member_id: null }, "a")).toBeTruthy();
    expect(recordConfirmError({ member_id: "a" }, "b")).toBeNull();
  });
  it("완료 주장 없이 바로 확인할 수 없고, 남의 상태는 못 바꾼다", () => {
    expect(taskMoveError({ assignee_ids: ["a"], claimed_by: null, status: "doing" }, "confirmed", "b", team)).toBeTruthy();
    expect(taskMoveError({ assignee_ids: ["a"], claimed_by: null, status: "todo" }, "claimed", "b", team)).toBeTruthy();
    expect(taskMoveError({ assignee_ids: ["a"], claimed_by: null, status: "claimed" }, "doing", "b", team)).toBeNull();
    expect(taskMoveError({ assignee_ids: [], claimed_by: null, status: "todo" }, "doing", "a", team)).toBeTruthy();
  });
});

describe("함께 맡은 할 일", () => {
  const task = (ids: string[], status: "todo" | "doing" | "claimed", by: string | null = null) => ({ assignee_ids: ids, status, claimed_by: by });
  it("담당자 누구나 진행 상태를 바꾸고, 담당자가 아닌 팀원이 확인한다", () => {
    expect(taskMoveError(task(["a", "b"], "doing"), "claimed", "b", ["a", "b", "c"])).toBeNull();
    expect(taskMoveError(task(["a", "b"], "claimed", "a"), "confirmed", "b", ["a", "b", "c"])).toBeTruthy();
    expect(taskMoveError(task(["a", "b"], "claimed", "a"), "confirmed", "c", ["a", "b", "c"])).toBeNull();
  });
  it("팀원 전원이 담당이면 완료를 표시하지 않은 사람이 확인한다", () => {
    expect(taskMoveError(task(["a", "b"], "claimed", "a"), "confirmed", "a", ["a", "b"])).toBeTruthy();
    expect(taskMoveError(task(["a", "b"], "claimed", "a"), "confirmed", "b", ["a", "b"])).toBeNull();
  });
  it("혼자뿐인 팀에서는 스스로 확인할 수 없다", () => {
    expect(taskMoveError(task(["a"], "claimed", "a"), "confirmed", "a", ["a"])).toBeTruthy();
  });
  it("진행 중에 사람을 더해도 상태를 유지하고, 완료 표시는 다시 받는다", () => {
    expect(statusAfterReassign("doing", ["a"], ["a", "b"])).toBe("doing");
    expect(statusAfterReassign("claimed", ["a"], ["a", "b"])).toBe("doing");
    expect(statusAfterReassign("doing", ["a"], ["b"])).toBe("todo");
  });
});

describe("진행도", () => {
  const t = { assignee_ids: ["a", "b"], status: "doing" as const };
  it("담당자라면 누구나 바꿀 수 있고 다른 팀원은 바꿀 수 없다", () => {
    expect(percentError(t, "a")).toBeNull();
    expect(percentError(t, "b")).toBeNull();
    expect(percentError(t, "c")).not.toBeNull();
  });
  it("진행 중이 아니면 적을 수 없다", () => {
    expect(percentError({ ...t, status: "claimed" }, "a")).not.toBeNull();
  });
});
