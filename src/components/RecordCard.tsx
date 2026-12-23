"use client";

import { useState } from "react";
import { shortDate } from "@/lib/dates";
import type { ActivityRecord, Progress } from "@/lib/types";
import { api } from "./api";
import {
  Button,
  ErrorText,
  Field,
  inputClass,
  MemberSelect,
  PROGRESS,
  progressStatus,
  Quote,
  Sheet,
  StatusChip,
  useAction,
  useTeam,
} from "./ui";

export default function RecordCard({ record: r }: { record: ActivityRecord }) {
  const { state, refresh, toast } = useTeam();
  const { busy, error, run } = useAction();
  const [editing, setEditing] = useState(false);
  const who = (id: string | null) => state.members.find((m) => m.id === id)?.name;
  const mine = r.member_id === state.me.id;

  const patch = (data: object, message?: string) =>
    run(async () => {
      try {
        await api(`records/${r.id}`, "PATCH", data);
        if (message) toast(message);
      } finally {
        await refresh();
      }
    });

  const toTask = () =>
    run(async () => {
      await api("tasks", "POST", { title: r.activity.slice(0, 80), assigneeIds: r.member_id ? [r.member_id] : [], recordId: r.id });
      await refresh();
      toast("할 일에 추가했어요.");
    });

  return (
    <li className={`rounded-2xl border p-4 ${r.state === "pending" ? "border-dashed border-brand/60" : "border-line"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-sub">
            {who(r.member_id) ? (
              <b className="font-bold text-ink">{who(r.member_id)}</b>
            ) : (
              <span>대화 속 이름: {r.speaker || "알 수 없음"}</span>
            )}
            {r.happened_on && ` · ${shortDate(r.happened_on)}`}
            {r.edited && " · 수정됨"}
          </p>
          <p className="mt-1 font-semibold leading-snug">{r.activity}</p>
        </div>
        <StatusChip status={r.state === "confirmed" && r.progress === "done" ? "confirmed" : progressStatus(r.progress)} />
      </div>
      <div className="mt-2.5">
        <Quote>{r.quote}</Quote>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {r.state === "confirmed" && <p className="text-sm text-brand-deep">{who(r.confirmed_by) ?? "팀원"}님이 확인했어요</p>}
        {r.state === "rejected" && <p className="text-sm text-sub">기록에서 뺐어요</p>}
        {r.state === "pending" && !r.member_id && (
          <MemberSelect
            label="누구의 활동인가요"
            empty="누구인가요?"
            value={null}
            disabled={busy}
            onChange={(memberId) => patch({ memberId })}
          />
        )}
        {r.state === "pending" && mine && <p className="text-sm text-sub">다른 팀원이 확인해야 해요</p>}

        <div className="ml-auto flex flex-wrap justify-end gap-2">
          {r.state !== "rejected" && r.progress === "planned" && !r.task_id && r.member_id && (
            <Button kind="secondary" small disabled={busy} onClick={toTask}>
              할 일로 추가
            </Button>
          )}
          {r.state !== "rejected" && (
            <Button kind="ghost" small onClick={() => setEditing(true)}>
              고치기
            </Button>
          )}
          {r.state === "rejected" && (
            <Button kind="ghost" small busy={busy} onClick={() => patch({ state: "pending" })}>
              되돌리기
            </Button>
          )}
          {r.state === "pending" && r.member_id && !mine && (
            <Button small busy={busy} onClick={() => patch({ state: "confirmed" }, "확인했어요. 보고서에 들어갑니다.")}>
              맞아요
            </Button>
          )}
        </div>
      </div>
      {error && (
        <div className="mt-3">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
      {editing && <EditSheet record={r} onClose={() => setEditing(false)} />}
    </li>
  );
}

function EditSheet({ record: r, onClose }: { record: ActivityRecord; onClose: () => void }) {
  const { refresh, toast } = useTeam();
  const [memberId, setMemberId] = useState(r.member_id);
  const [activity, setActivity] = useState(r.activity);
  const [happenedOn, setHappenedOn] = useState(r.happened_on ?? "");
  const [progress, setProgress] = useState<Progress>(r.progress);
  const { busy, error, run } = useAction();
  const send = (data: object, message: string) =>
    run(async () => {
      await api(`records/${r.id}`, "PATCH", data);
      await refresh();
      toast(message);
      onClose();
    });

  return (
    <Sheet title="활동 고치기" onClose={onClose}>
      <div className="space-y-4">
        <Quote>{r.quote}</Quote>
        <Field label="활동 내용">
          <textarea className={`${inputClass} min-h-24`} value={activity} maxLength={200} onChange={(e) => setActivity(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <div className="[&_select]:min-h-12 [&_select]:w-full">
            <span className="mb-1.5 block text-sm font-semibold">누구의 활동</span>
            <MemberSelect label="누구의 활동" empty="모르겠어요" value={memberId} onChange={setMemberId} />
          </div>
          <Field label="날짜">
            <input type="date" className={inputClass} value={happenedOn} onChange={(e) => setHappenedOn(e.target.value)} />
          </Field>
        </div>
        <Field label="진행 정도">
          <select className={inputClass} value={progress} onChange={(e) => setProgress(e.target.value as Progress)}>
            {(Object.keys(PROGRESS) as Progress[]).map((p) => (
              <option key={p} value={p}>
                {PROGRESS[p]}
              </option>
            ))}
          </select>
        </Field>
        {r.state === "confirmed" && <p className="text-sm text-sub">고치면 팀원 확인을 다시 받아야 해요.</p>}
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <Button kind="danger" disabled={busy} onClick={() => send({ state: "rejected" }, "기록에서 뺐어요.")}>
            기록에서 빼기
          </Button>
          <Button
            className="flex-1"
            busy={busy}
            disabled={!activity.trim()}
            onClick={() => send({ memberId, activity, happenedOn: happenedOn || null, progress }, "고쳤어요.")}
          >
            저장
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
