"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { MAX_TEXT } from "@/lib/limits";
import type { NoticeDraft } from "@/lib/types";
import { api } from "./api";
import { Button, ErrorText, Field, inputClass, MemberSelect, Quote, Sheet, useAction, useTeam } from "./ui";

type DraftTask = NoticeDraft["tasks"][number] & { key: number; assigneeId: string | null };

export default function NoticeSheet({ onClose }: { onClose: () => void }) {
  const { state, refresh, toast } = useTeam();
  const [text, setText] = useState(state.team.notice_text);
  const [draft, setDraft] = useState<NoticeDraft | null>(null);
  const [tasks, setTasks] = useState<DraftTask[]>([]);
  const { busy, error, run } = useAction();

  const analyze = () =>
    run(async () => {
      const d = await api<NoticeDraft>("notice/analyze", "POST", { text });
      setDraft(d);
      setTasks(d.tasks.map((t, key) => ({ ...t, key, assigneeId: null })));
    });

  const edit = (key: number, patch: Partial<DraftTask>) =>
    setTasks((list) => list.map((t) => (t.key === key ? { ...t, ...patch } : t)));

  const save = () =>
    run(async () => {
      if (!draft) return;
      await api("notice", "POST", {
        text,
        summary: draft.summary,
        dueDate: draft.dueDate || null,
        requirements: draft.requirements,
        tasks: tasks.map((t) => ({
          title: t.title,
          detail: t.detail,
          quote: t.quote,
          assigneeId: t.assigneeId,
          startDate: t.startDate || null,
          dueDate: t.dueDate || null,
        })),
      });
      await refresh();
      toast(`할 일 ${tasks.length}개를 추가했어요.`);
      onClose();
    });

  if (!draft) {
    return (
      <Sheet title="과제 공지 분석" onClose={onClose}>
        <div className="space-y-4">
          <Field label="공지 내용" hint="교수님 공지를 통째로 복사해서 붙여 넣으세요.">
            <textarea
              className={`${inputClass} min-h-60 leading-relaxed`}
              value={text}
              maxLength={MAX_TEXT}
              onChange={(e) => setText(e.target.value)}
            />
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button className="w-full" busy={busy} disabled={text.trim().length < 10} onClick={analyze}>
            {busy ? "공지를 읽고 있어요. 최대 1분쯤 걸려요" : "할 일 뽑기"}
          </Button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title="분석 결과 확인" onClose={onClose}>
      <div className="space-y-6">
        <p className="leading-relaxed">{draft.summary}</p>
        <Field label="최종 마감일" hint={draft.dueDate ? undefined : "공지에서 마감일을 찾지 못했어요. 직접 골라 주세요."}>
          <input
            type="date"
            className={inputClass}
            value={draft.dueDate}
            onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
          />
        </Field>

        {draft.requirements.length > 0 && (
          <section>
            <h3 className="mb-2 font-bold">꼭 지킬 조건 {draft.requirements.length}개</h3>
            <ul className="space-y-3">
              {draft.requirements.map((r, i) => (
                <li key={i} className="space-y-1.5">
                  <p>{r.text}</p>
                  <Quote>{r.quote}</Quote>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h3 className="font-bold">할 일 {tasks.length}개</h3>
          <p className="mb-3 mt-0.5 text-sm text-sub">AI가 추천한 일정이에요. 고치거나 지운 뒤 추가하세요.</p>
          <ul className="space-y-3">
            {tasks.map((t) => (
              <li key={t.key} className="space-y-3 rounded-2xl border border-line p-4">
                <div className="flex items-start gap-2">
                  <input
                    aria-label="할 일 이름"
                    className={`${inputClass} font-semibold`}
                    value={t.title}
                    maxLength={80}
                    onChange={(e) => edit(t.key, { title: e.target.value })}
                  />
                  <button
                    type="button"
                    aria-label={`${t.title} 빼기`}
                    onClick={() => setTasks((l) => l.filter((x) => x.key !== t.key))}
                    className="grid size-12 shrink-0 place-items-center rounded-xl text-sub hover:bg-soft"
                  >
                    <Trash2 className="size-5" />
                  </button>
                </div>
                {t.detail && <p className="text-sm leading-relaxed text-sub">{t.detail}</p>}
                <Quote>{t.quote}</Quote>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <MemberSelect
                    label={`${t.title} 담당자`}
                    value={t.assigneeId}
                    onChange={(assigneeId) => edit(t.key, { assigneeId })}
                  />
                  <input
                    type="date"
                    aria-label={`${t.title} 마감일`}
                    className="min-h-10 rounded-xl border border-line px-2.5"
                    value={t.dueDate}
                    onChange={(e) => edit(t.key, { dueDate: e.target.value })}
                  />
                  <span className="text-sub">까지</span>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {draft.dropped > 0 && (
          <p className="text-sm text-sub">원문에서 근거를 찾지 못한 항목 {draft.dropped}개는 뺐어요.</p>
        )}
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <Button kind="secondary" onClick={() => setDraft(null)} disabled={busy}>
            다시 분석
          </Button>
          <Button className="flex-1" busy={busy} onClick={save}>
            {tasks.length > 0 ? `할 일 ${tasks.length}개 추가` : "공지만 저장"}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
