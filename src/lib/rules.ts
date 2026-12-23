import type { ActivityRecord, Task, TaskStatus } from "./types";

type T = Pick<Task, "assignee_ids" | "status" | "claimed_by">;

/** 할 일 상태를 바꿀 수 있는지 검사한다. 문제가 없으면 null, 있으면 안내 문구. */
export function taskMoveError(task: T, to: TaskStatus, meId: string, memberIds: string[]): string | null {
  if (to === task.status) return null;
  if (task.assignee_ids.length === 0) return "먼저 담당자를 정해 주세요.";
  const mine = task.assignee_ids.includes(meId);
  if (to === "confirmed") {
    if (task.status !== "claimed") return "담당자가 완료했다고 표시한 뒤에 확인할 수 있어요.";
    if (!mine) return null;
    // 팀원 전원이 함께 맡은 일은 확인할 사람이 없으므로, 완료를 표시하지 않은 사람이 확인한다.
    const everyone = memberIds.length > 1 && memberIds.every((id) => task.assignee_ids.includes(id));
    if (everyone && task.claimed_by && task.claimed_by !== meId) return null;
    return "본인이 한 일은 다른 팀원이 확인해야 해요.";
  }
  // 완료 주장을 돌려보내는 것은 다른 팀원도 할 수 있다.
  if (!mine && !(task.status === "claimed" && to === "doing")) {
    return "담당자만 진행 상태를 바꿀 수 있어요.";
  }
  return null;
}

/** 진행도를 적을 수 있는지 검사한다. 진행도는 참고용이라 100%여도 할 일의 상태는 바뀌지 않는다. */
export function percentError(task: Pick<Task, "assignee_ids" | "status">, meId: string): string | null {
  if (!task.assignee_ids.includes(meId)) return "진행도는 담당자만 바꿀 수 있어요.";
  if (task.status !== "doing") return "진행 중인 할 일에만 진행도를 적을 수 있어요.";
  return null;
}

/**
 * 담당자를 바꿀 때의 새 상태. 진행 중에 사람을 더해도 진행 상태는 유지하지만,
 * 완료 표시는 새 담당자 모두의 것이 아니므로 다시 표시하게 한다.
 */
export function statusAfterReassign(status: TaskStatus, before: string[], after: string[]): TaskStatus {
  if (!after.some((id) => before.includes(id))) return "todo";
  return status === "claimed" ? "doing" : status;
}

type R = Pick<ActivityRecord, "member_id">;

export function recordConfirmError(record: R, meId: string): string | null {
  if (!record.member_id) return "누구의 활동인지 먼저 골라 주세요.";
  if (record.member_id === meId) return "본인 활동은 다른 팀원이 확인해야 해요.";
  return null;
}
