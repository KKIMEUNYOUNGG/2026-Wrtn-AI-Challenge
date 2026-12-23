import { normalize, quoteExists } from "./evidence";
import type { Task } from "./types";

type Known = Pick<Task, "title" | "quote">;

/** 이름이 같거나, 같은 공지 문장에서 나온 할 일이면 이미 있는 것으로 본다. */
export function findExisting<T extends Known>(draft: Known, tasks: T[]): T | undefined {
  const title = normalize(draft.title);
  const quote = normalize(draft.quote);
  return (
    tasks.find((t) => normalize(t.title) === title) ??
    (quote.length >= 8
      ? tasks.find((t) => {
          const q = normalize(t.quote);
          return q.length >= 8 && (q.includes(quote) || quote.includes(q));
        })
      : undefined)
  );
}

/** 이름과 근거가 완전히 같은 할 일 (저장을 두 번 누른 경우) */
export const isSameTask = (a: Known, b: Known) =>
  normalize(a.title) === normalize(b.title) && normalize(a.quote) === normalize(b.quote);

/** 공지에서 만들었고 아직 아무도 맡거나 시작하지 않은 할 일 */
export const isUntouched = (t: Pick<Task, "source" | "status" | "assignee_ids">) =>
  t.source === "notice" && t.status === "todo" && t.assignee_ids.length === 0;

/** 새 공지에는 근거 문장이 더 이상 없는, 지워도 되는 옛 할 일 */
export const findOutdated = (tasks: Task[], notice: string) =>
  tasks.filter((t) => isUntouched(t) && t.quote !== "" && !quoteExists(notice, t.quote));
