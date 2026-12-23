"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { shortDate, todayKST } from "@/lib/dates";
import { findExisting, findOutdated } from "@/lib/dedupe";
import { MAX_TEXT } from "@/lib/limits";
import { formToText, isTypedNotice, textToForm } from "@/lib/notice";
import type { NoticeDraft, TeamState } from "@/lib/types";
import { api } from "./api";
import { NoticeCapture, NoticeFormFields } from "./NoticeInputs";
import { AssigneePicker, Button, ErrorText, Field, inputClass, Quote, Sheet, useAction, useTeam } from "./ui";

type Mode = "paste" | "capture" | "form";
const MODES: [Mode, string][] = [
  ["paste", "붙여 넣기"],
  ["capture", "캡처"],
  ["form", "직접 적기"],
];

type DraftTask = NoticeDraft["tasks"][number] & { key: number; assigneeIds: string[] };
type Skipped = { task: DraftTask; existing: string };

export default function NoticeSheet({ onClose }: { onClose: () => void }) {
  const { state, refresh, toast } = useTeam();
  const saved = state.team.notice_text;
  const [mode, setMode] = useState<Mode>(isTypedNotice(saved) ? "form" : "paste");
  const [pasted, setPasted] = useState(isTypedNotice(saved) ? "" : saved);
  const [form, setForm] = useState(() => textToForm(saved));
  const text = mode === "form" ? formToText(form) : pasted;
  const [draft, setDraft] = useState<NoticeDraft | null>(null);
  const [tasks, setTasks] = useState<DraftTask[]>([]);
  const [skipped, setSkipped] = useState<Skipped[]>([]);
  const [removeIds, setRemoveIds] = useState<string[]>([]);
  const { busy, error, run } = useAction();

  const analyze = () =>
    run(async () => {
      const d = await api<NoticeDraft>("notice/analyze", "POST", { text });
      const { tasks: current } = await api<TeamState>("state");
      const add: DraftTask[] = [];
      const skip: Skipped[] = [];
      d.tasks.forEach((t, key) => {
        const task = { ...t, key, assigneeIds: [] };
        const existing = findExisting(t, current);
        if (existing) skip.push({ task, existing: existing.title });
        else add.push(task);
      });
      // 직접 고른 제출일이 있으면 AI가 읽은 날짜보다 우선한다.
      setDraft(mode === "form" && form.due ? { ...d, dueDate: form.due } : d);
      setTasks(add);
      setSkipped(skip);
      setRemoveIds([]);
      await refresh();
    });

  const edit = (key: number, patch: Partial<DraftTask>) =>
    setTasks((list) => list.map((t) => (t.key === key ? { ...t, ...patch } : t)));

  const outdated = draft ? findOutdated(state.tasks, text) : [];

  const save = () =>
    run(async () => {
      if (!draft) return;
      const { added } = await api<{ added: number }>("notice", "POST", {
        removeIds,
        text,
        summary: draft.summary,
        dueDate: draft.dueDate || null,
        requirements: draft.requirements,
        tasks: tasks.map((t) => ({
          title: t.title,
          detail: t.detail,
          quote: t.quote,
          assigneeIds: t.assigneeIds,
          startDate: t.startDate || null,
          dueDate: t.dueDate || null,
        })),
      });
      await refresh();
      toast(added > 0 ? `할 일 ${added}개를 추가했어요.` : "공지를 저장했어요.");
      onClose();
    });

  if (!draft) {
    const ready = mode === "form" ? !!form.name.trim() && !!form.what.trim() : pasted.trim().length >= 10;
    return (
      <Sheet title="과제 공지 분석" onClose={onClose}>
        <div className="space-y-4">
          <div className="grid grid-cols-3 rounded-xl bg-soft p-1" role="group" aria-label="공지 넣는 방법">
            {MODES.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={mode === id}
                disabled={busy}
                onClick={() => setMode(id)}
                className={`min-h-11 rounded-lg text-sm font-semibold ${mode === id ? "bg-white text-ink shadow-sm" : "text-sub"}`}
              >
                {label}
              </button>
            ))}
          </div>

          {mode === "paste" && (
            <Field label="공지 내용" hint="교수님 공지를 통째로 복사해서 붙여 넣으세요.">
              <textarea
                className={`${inputClass} min-h-60 leading-relaxed`}
                value={pasted}
                maxLength={MAX_TEXT}
                onChange={(e) => setPasted(e.target.value)}
              />
            </Field>
          )}
          {mode === "capture" && <NoticeCapture text={pasted} onText={setPasted} />}
          {mode === "form" && <NoticeFormFields form={form} onChange={setForm} />}

          <ErrorText>{error}</ErrorText>
          {(mode !== "capture" || pasted.trim() !== "") && (
            <Button className="w-full" busy={busy} disabled={!ready || text.length > MAX_TEXT} onClick={analyze}>
              {busy ? "내용을 읽고 있어요. 최대 1분쯤 걸려요" : "할 일 뽑기"}
            </Button>
          )}
        </div>
      </Sheet>
    );
  }

  const quoteLabel = mode === "form" ? "직접 적은 내용" : "원문";
  return (
    <Sheet title="분석 결과 확인" onClose={onClose}>
      <div className="space-y-6">
        <p className="leading-relaxed">{draft.summary}</p>
        <Field label="최종 마감일" hint={draft.dueDate ? undefined : "마감일을 찾지 못했어요. 직접 골라 주세요."}>
          <input
            type="date"
            className={inputClass}
            value={draft.dueDate}
            onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })}
          />
        </Field>
        {draft.dueDate && draft.dueDate < todayKST() && (
          <p role="alert" className="rounded-xl bg-danger/8 px-3.5 py-3 text-sm text-danger">
            최종 마감일({shortDate(draft.dueDate)})이 이미 지났어요. 공지의 날짜가 맞는지 확인하고, 할 일의 마감일도 고쳐 주세요.
          </p>
        )}

        {draft.requirements.length > 0 && (
          <section>
            <h3 className="mb-2 font-bold">꼭 지킬 조건 {draft.requirements.length}개</h3>
            <ul className="space-y-3">
              {draft.requirements.map((r, i) => (
                <li key={i} className="space-y-1.5">
                  <p>{r.text}</p>
                  <Quote label={quoteLabel}>{r.quote}</Quote>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h3 className="font-bold">{skipped.length > 0 ? "새로 추가할 할 일" : "할 일"} {tasks.length}개</h3>
          <p className="mb-3 mt-0.5 text-sm text-sub">{tasks.length > 0 ? "AI가 추천한 일정이에요. 고치거나 지운 뒤 추가하세요." : "새로 추가할 할 일이 없어요."}
          </p>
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
                <Quote label={quoteLabel}>{t.quote}</Quote>
                <div>
                  <p className="mb-1.5 text-sm font-semibold">
                    담당자 <span className="font-normal text-sub">여러 명을 고를 수 있어요</span>
                  </p>
                  <AssigneePicker
                    label={`${t.title} 담당자`}
                    value={t.assigneeIds}
                    onChange={(assigneeIds) => edit(t.key, { assigneeIds })}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm">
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

        {skipped.length > 0 && (
          <section>
            <h3 className="font-bold">이미 있는 할 일 {skipped.length}개</h3>
            <p className="mt-0.5 text-sm text-sub">담당자와 진행 상태를 그대로 두고, 다시 추가하지 않아요.</p>
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {skipped.map(({ task, existing }) => (
                <li key={task.key} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 text-sm">
                    <span className="font-medium">{existing}</span>
                    {existing !== task.title && <span className="block text-sub">새 분석: {task.title}</span>}
                  </span>
                  {existing !== task.title && (
                    <Button
                      kind="ghost"
                      small
                      className="shrink-0"
                      onClick={() => {
                        setTasks([...tasks, task]);
                        setSkipped(skipped.filter((s) => s.task.key !== task.key));
                      }}
                    >
                      따로 추가
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {outdated.length > 0 && (
          <fieldset>
            <legend className="font-bold">새 공지에 근거가 없는 할 일 {outdated.length}개</legend>
            <p className="mt-0.5 text-sm text-sub">아무도 맡지 않은 할 일이에요. 지울 것만 고르세요.</p>
            {outdated.map((t) => (
              <label key={t.id} className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  className="size-5 accent-brand"
                  checked={removeIds.includes(t.id)}
                  onChange={(e) =>
                    setRemoveIds(e.target.checked ? [...removeIds, t.id] : removeIds.filter((id) => id !== t.id))
                  }
                />
                {t.title}
              </label>
            ))}
          </fieldset>
        )}

        {draft.dropped > 0 && (
          <p className="text-sm text-sub">{mode === "form" ? "적은 내용" : "원문"}에서 근거를 찾지 못한 항목 {draft.dropped}개는 뺐어요.</p>
        )}
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <Button kind="secondary" onClick={() => setDraft(null)} disabled={busy}>
            다시 분석
          </Button>
          <Button className="flex-1" busy={busy} onClick={save}>
            {[tasks.length > 0 && `할 일 ${tasks.length}개 추가`, removeIds.length > 0 && `${removeIds.length}개 지우기`]
              .filter(Boolean)
              .join(", ") || "공지만 저장"}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
