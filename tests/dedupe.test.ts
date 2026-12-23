import { describe, expect, it } from "vitest";
import { findExisting, findOutdated, isSameTask } from "@/lib/dedupe";
import type { Task } from "@/lib/types";

const task = (over: Partial<Task>): Task => ({
  id: "1", title: "보고서 작성", detail: "", quote: "A4 10쪽 이내, PDF 파일로 제출합니다.", source: "notice",
  assignee_ids: [], claimed_by: null, start_date: null, due_date: null, status: "todo", confirmed_by: null, confirmed_at: null, created_at: "", ...over,
});

describe("공지를 다시 분석할 때", () => {
  it("이름이 같거나 같은 공지 문장이면 이미 있는 할 일로 본다", () => {
    const list = [task({})];
    expect(findExisting({ title: "보고서  작성", quote: "" }, list)).toBeTruthy();
    expect(findExisting({ title: "최종 보고서 쓰기", quote: "PDF 파일로 제출합니다." }, list)).toBeTruthy();
    expect(findExisting({ title: "발표 준비", quote: "발표 시간은 10분입니다." }, list)).toBeUndefined();
    expect(findExisting({ title: "발표 준비", quote: "PDF" }, list)).toBeUndefined();
  });
  it("맡았거나 시작한 할 일, 직접 만든 할 일은 지울 후보에 넣지 않는다", () => {
    const list = [
      task({ id: "a" }),
      task({ id: "b", assignee_ids: ["x"] }),
      task({ id: "c", status: "doing" }),
      task({ id: "d", source: "manual" }),
      task({ id: "e", quote: "발표 시간은 10분입니다." }),
    ];
    expect(findOutdated(list, "발표 시간은 10분입니다.").map((t) => t.id)).toEqual(["a"]);
  });
  it("이름과 근거가 모두 같을 때만 같은 저장으로 본다", () => {
    expect(isSameTask(task({}), task({ id: "2" }))).toBe(true);
    expect(isSameTask(task({}), task({ title: "보고서 검토" }))).toBe(false);
  });
});
