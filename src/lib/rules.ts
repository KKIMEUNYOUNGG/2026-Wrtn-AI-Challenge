import type { ActivityRecord, Task, TaskStatus } from "./types";

type T = Pick<Task, "assignee_id" | "status">;

/** 할 일 상태를 바꿀 수 있는지 검사한다. 문제가 없으면 null, 있으면 안내 문구. */
export function taskMoveError(task: T, to: TaskStatus, meId: string): string | null {
  if (to === task.status) return null;
  if (!task.assignee_id) return "먼저 담당자를 정해 주세요.";
  const mine = task.assignee_id === meId;
  if (to === "confirmed") {
    if (task.status !== "claimed") return "담당자가 완료했다고 표시한 뒤에 확인할 수 있어요.";
    if (mine) return "본인이 한 일은 다른 팀원이 확인해야 해요.";
    return null;
  }
  // 완료 주장을 돌려보내는 것은 다른 팀원도 할 수 있다.
  if (!mine && !(task.status === "claimed" && to === "doing")) {
    return "담당자만 진행 상태를 바꿀 수 있어요.";
  }
  return null;
}

type R = Pick<ActivityRecord, "member_id">;

export function recordConfirmError(record: R, meId: string): string | null {
  if (!record.member_id) return "누구의 활동인지 먼저 골라 주세요.";
  if (record.member_id === meId) return "본인 활동은 다른 팀원이 확인해야 해요.";
  return null;
}
