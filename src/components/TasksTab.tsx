"use client";

import { FileText, Plus, User, Users } from "lucide-react";
import { useState } from "react";
import { shortDate, todayKST } from "@/lib/dates";
import { isTypedNotice } from "@/lib/notice";
import { taskMoveError } from "@/lib/rules";
import type { Task, TaskStatus } from "@/lib/types";
import { api } from "./api";
import NoticeSheet from "./NoticeSheet";
import TaskSheet from "./TaskSheet";
import { Button, Empty, ErrorText, namesOf, StatusChip, TaskQuote, useAction, useTeam } from "./ui";

export default function TasksTab() {
  const { state } = useTeam();
  const { tasks, team, me } = state;
  const [mineOnly, setMineOnly] = useState(false);
  const [sheet, setSheet] = useState<"notice" | "new" | string | null>(null);
  const leader = me.role === "leader";
  const shown = mineOnly ? tasks.filter((t) => t.assignee_ids.includes(me.id)) : tasks;
  const done = tasks.filter((t) => t.status === "confirmed").length;
  const opened = tasks.find((t) => t.id === sheet);

  return (
    <div className="space-y-4">
      {team.notice_summary ? (
        <details className="group rounded-2xl bg-tint px-4 py-3.5">
          <summary className="list-none leading-relaxed">
            <span className="mr-2 font-bold text-brand-deep">과제</span>
            {team.notice_summary}
            <span className="ml-1.5 whitespace-nowrap text-sm font-semibold text-brand-deep underline underline-offset-4 group-open:hidden">
              조건 {team.requirements.length}개 보기
            </span>
          </summary>
          <ul className="mt-3 space-y-3">
            {team.requirements.map((r, i) => (
              <li key={i} className="space-y-1.5 text-sm">
                <p className="font-medium">{r.text}</p>
                <p className="text-sub">{isTypedNotice(team.notice_text) ? "직접 적은 내용" : "원문"}: {r.quote}</p>
              </li>
            ))}
          </ul>
          {leader && (
            <Button kind="secondary" small className="mt-3" onClick={() => setSheet("notice")}>
              공지 다시 분석
            </Button>
          )}
        </details>
      ) : leader ? (
        <div className="rounded-2xl bg-tint p-5">
          <p className="text-lg font-bold">과제 공지부터 넣어 볼까요?</p>
          <p className="mt-1 leading-relaxed text-sub">공지를 붙여 넣거나, 캡처를 올리거나, 들은 내용을 직접 적으면 할 일과 추천 일정을 만들어 드려요.</p>
          <Button className="mt-4 w-full" onClick={() => setSheet("notice")}>
            <FileText className="size-5" aria-hidden />
            과제 공지 분석
          </Button>
        </div>
      ) : (
        <p className="rounded-2xl bg-tint px-4 py-3.5 text-brand-deep">팀장이 과제 공지를 넣으면 할 일이 여기에 나와요.</p>
      )}

      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-sub">{tasks.length > 0 && `${tasks.length}개 중 ${done}개 확인 완료`}</p>
        <div className="flex gap-2">
          {tasks.length > 0 && (
            <Button kind="secondary" small aria-pressed={mineOnly} onClick={() => setMineOnly(!mineOnly)}>
              {mineOnly ? "전체 보기" : "내 할 일만"}
            </Button>
          )}
          <Button kind="secondary" small onClick={() => setSheet("new")}>
            <Plus className="size-4" aria-hidden />
            추가
          </Button>
        </div>
      </div>

      {shown.length === 0 ? (
        <Empty title={mineOnly ? "내가 맡은 할 일이 없어요" : "아직 할 일이 없어요"}>
          {mineOnly && "전체 보기에서 맡을 일을 골라 보세요."}
        </Empty>
      ) : (
        <ul className="space-y-3">
          {shown.map((t) => (
            <TaskCard key={t.id} task={t} onOpen={() => setSheet(t.id)} />
          ))}
        </ul>
      )}

      {sheet === "notice" && <NoticeSheet onClose={() => setSheet(null)} />}
      {sheet === "new" && <TaskSheet onClose={() => setSheet(null)} />}
      {opened && <TaskSheet key={opened.id} task={opened} onClose={() => setSheet(null)} />}
    </div>
  );
}

function TaskCard({ task, onOpen }: { task: Task; onOpen: () => void }) {
  const { state, refresh } = useTeam();
  const { busy, error, run } = useAction();
  const mine = task.assignee_ids.includes(state.me.id);
  const nobody = task.assignee_ids.length === 0;
  const canConfirm =
    task.status === "claimed" && !taskMoveError(task, "confirmed", state.me.id, state.members.map((m) => m.id));
  const late = !!task.due_date && task.due_date < todayKST() && (task.status === "todo" || task.status === "doing");
  const patch = (data: { status?: TaskStatus; assigneeIds?: string[] }) =>
    run(async () => {
      try {
        await api(`tasks/${task.id}`, "PATCH", data);
      } finally {
        await refresh();
      }
    });

  return (
    <li className="rounded-2xl border border-line p-4">
      <button type="button" onClick={onOpen} className="block w-full text-left">
        <span className="flex items-start justify-between gap-3">
          <span className="text-base font-bold leading-snug">{task.title}</span>
          <StatusChip status={task.status} />
        </span>
        {task.due_date && (
          <span className={`mt-1 block text-sm ${late ? "font-semibold text-danger" : "text-sub"}`}>
            {shortDate(task.due_date)}까지{late && ", 마감이 지났어요"}
          </span>
        )}
      </button>
      {task.quote && (
        <div className="mt-2.5">
          <TaskQuote task={task} />
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpen}
          aria-label={`${task.title} 담당자: ${namesOf(state, task.assignee_ids) || "없음"}`}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg pr-2 text-left text-sm font-medium ${nobody ? "text-sub" : ""}`}
        >
          {task.assignee_ids.length > 1 ? (
            <Users className="size-4 shrink-0 text-sub" aria-hidden />
          ) : (
            <User className="size-4 shrink-0 text-sub" aria-hidden />
          )}
          {namesOf(state, task.assignee_ids) || "담당자 고르기"}
        </button>
        <div className="ml-auto flex items-center gap-2">
          {nobody && (
            <Button small busy={busy} onClick={() => patch({ assigneeIds: [state.me.id] })}>
              내가 할게요
            </Button>
          )}
          {mine && task.status === "todo" && (
            <Button small busy={busy} onClick={() => patch({ status: "doing" })}>
              시작하기
            </Button>
          )}
          {mine && task.status === "doing" && (
            <Button small busy={busy} onClick={() => patch({ status: "claimed" })}>
              다 했어요
            </Button>
          )}
          {mine && !canConfirm && task.status === "claimed" && <span className="text-sm text-sub">팀원 확인을 기다려요</span>}
          {canConfirm && (
            <>
              <Button small kind="secondary" disabled={busy} onClick={() => patch({ status: "doing" })}>
                아직이에요
              </Button>
              <Button small busy={busy} onClick={() => patch({ status: "confirmed" })}>
                확인했어요
              </Button>
            </>
          )}
        </div>
      </div>
      {error && (
        <div className="mt-3">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
    </li>
  );
}
