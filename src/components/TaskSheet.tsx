"use client";

import { useState } from "react";
import { shortDate } from "@/lib/dates";
import type { Task } from "@/lib/types";
import { api } from "./api";
import { Button, ErrorText, Field, inputClass, MemberSelect, Quote, Sheet, StatusChip, useAction, useTeam } from "./ui";

/** 할 일 새로 만들기 · 고치기 */
export default function TaskSheet({ task, onClose }: { task?: Task; onClose: () => void }) {
  const { state, refresh, toast } = useTeam();
  const [title, setTitle] = useState(task?.title ?? "");
  const [detail, setDetail] = useState(task?.detail ?? "");
  const [due, setDue] = useState(task?.due_date ?? "");
  const [assigneeId, setAssigneeId] = useState(task?.assignee_id ?? null);
  const { busy, error, run } = useAction();
  const locked = task?.status === "confirmed";
  const who = (id: string | null) => state.members.find((m) => m.id === id)?.name ?? "";

  const save = () =>
    run(async () => {
      const data = { title, detail, dueDate: due || null, assigneeId };
      if (task) await api(`tasks/${task.id}`, "PATCH", data);
      else await api("tasks", "POST", data);
      await refresh();
      toast(task ? "고쳤어요." : "할 일을 추가했어요.");
      onClose();
    });

  return (
    <Sheet title={task ? "할 일" : "할 일 추가"} onClose={onClose}>
      <div className="space-y-4">
        {task && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-sub">
            <StatusChip status={task.status} />
            {locked && `${who(task.confirmed_by)}님이 확인했어요`}
            {task.start_date && !locked && `추천 시작일 ${shortDate(task.start_date)}`}
          </div>
        )}
        <Field label="할 일">
          <input
            className={inputClass}
            value={title}
            maxLength={80}
            disabled={locked}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>
        <Field label="설명">
          <textarea
            className={`${inputClass} min-h-24`}
            value={detail}
            maxLength={300}
            disabled={locked}
            onChange={(e) => setDetail(e.target.value)}
          />
        </Field>
        {task?.quote && <Quote label={task.source === "notice" ? "공지" : "대화"}>{task.quote}</Quote>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="마감일">
            <input
              type="date"
              className={inputClass}
              value={due}
              disabled={locked}
              onChange={(e) => setDue(e.target.value)}
            />
          </Field>
          <div className="[&_select]:min-h-12 [&_select]:w-full">
            <span className="mb-1.5 block text-sm font-semibold">담당자</span>
            <MemberSelect label="담당자" value={assigneeId} onChange={setAssigneeId} disabled={locked} />
          </div>
        </div>
        {task && !locked && task.status !== "todo" && assigneeId !== task.assignee_id && (
          <p className="text-sm text-sub">담당자를 바꾸면 상태가 예정으로 돌아가요.</p>
        )}
        <ErrorText>{error}</ErrorText>
        {locked ? (
          task.assignee_id === state.me.id && (
            <Button
              kind="secondary"
              className="w-full"
              busy={busy}
              onClick={() =>
                run(async () => {
                  await api(`tasks/${task.id}`, "PATCH", { status: "doing" });
                  await refresh();
                  onClose();
                })
              }
            >
              진행 중으로 되돌리기
            </Button>
          )
        ) : (
          <div className="flex gap-2">
            {task && (
              <Button
                kind="danger"
                disabled={busy}
                onClick={() => {
                  if (!window.confirm("이 할 일을 지울까요?")) return;
                  void run(async () => {
                    await api(`tasks/${task.id}`, "DELETE");
                    await refresh();
                    toast("할 일을 지웠어요.");
                    onClose();
                  });
                }}
              >
                지우기
              </Button>
            )}
            <Button className="flex-1" busy={busy} disabled={!title.trim()} onClick={save}>
              {task ? "저장" : "추가"}
            </Button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
