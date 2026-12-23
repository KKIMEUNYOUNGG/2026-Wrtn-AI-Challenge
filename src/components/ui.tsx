"use client";

import { Check, LoaderCircle, X } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { quoteExists } from "@/lib/evidence";
import { isTypedNotice } from "@/lib/notice";
import type { Progress, Task, TaskStatus, TeamState } from "@/lib/types";
import { messageOf } from "./api";

type Ctx = {
  state: TeamState;
  refresh: () => Promise<void>;
  toast: (message: string) => void;
};
export const TeamContext = createContext<Ctx | null>(null);
export const useTeam = () => useContext(TeamContext)!;

/** 버튼을 누른 뒤 진행 중 표시와 오류 안내를 맡는다. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(fn: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

const KIND = {
  primary: "bg-brand text-white hover:bg-brand-deep disabled:bg-line disabled:text-sub",
  secondary: "border border-line bg-white text-ink hover:bg-soft disabled:text-sub",
  ghost: "text-sub hover:bg-soft hover:text-ink",
  danger: "text-danger hover:bg-soft",
};

export function Button({
  kind = "primary",
  small,
  busy,
  className = "",
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: keyof typeof KIND; small?: boolean; busy?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={rest.disabled || busy}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-colors ${
        small ? "min-h-10 px-3.5 text-sm" : "min-h-12 px-5 text-base"
      } ${KIND[kind]} ${className}`}
    >
      {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export const inputClass =
  "w-full min-h-12 rounded-xl border border-line bg-white px-3.5 py-2.5 text-base text-ink placeholder:text-sub/80 focus:border-brand focus:outline-2 focus:outline-brand/25";

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-sm text-sub">{hint}</span>}
    </label>
  );
}

export function ErrorText({ children }: { children: string }) {
  return children ? (
    <p role="alert" className="rounded-xl bg-danger/8 px-3.5 py-3 text-sm text-danger">
      {children}
    </p>
  ) : null;
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        // 파일 고르기를 취소해도 같은 이벤트가 올라온다. 그때는 창을 닫지 않는다.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      className="mx-auto mb-0 mt-auto max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white text-ink sm:my-auto sm:rounded-2xl"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between bg-white px-5 pb-2 pt-4">
        <h2 className="text-lg font-bold">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="-mr-2 grid size-11 place-items-center rounded-full text-sub hover:bg-soft"
        >
          <X className="size-5" />
        </button>
      </div>
      <div className="px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2">{children}</div>
    </dialog>
  );
}

export const STATUS: Record<TaskStatus, string> = {
  todo: "예정",
  doing: "진행 중",
  claimed: "완료 주장",
  confirmed: "팀원 확인",
};
export const PROGRESS: Record<Progress, string> = { planned: "예정", doing: "진행 중", done: "완료 주장" };

// 점선은 아직 확인되지 않은 주장, 채워진 색은 확인된 사실을 뜻한다.
const CHIP: Record<TaskStatus, string> = {
  todo: "border-line text-sub",
  doing: "border-tint bg-tint text-brand-deep",
  claimed: "border-dashed border-brand text-brand-deep",
  confirmed: "border-brand bg-brand text-white",
};
export function StatusChip({ status }: { status: TaskStatus }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${CHIP[status]}`}
    >
      {STATUS[status]}
    </span>
  );
}
export const progressStatus = (p: Progress): TaskStatus => (p === "planned" ? "todo" : p === "doing" ? "doing" : "claimed");

/** 원문 근거 */
export function Quote({ children, label = "원문" }: { children: string; label?: string }) {
  if (!children) return null;
  return (
    <blockquote className="w-fit max-w-full rounded-2xl rounded-tl-sm bg-soft px-3.5 py-2 text-sm leading-relaxed text-sub">
      <span className="mr-1.5 text-xs font-semibold text-ink">{label}</span>
      {children}
    </blockquote>
  );
}

/** 할 일의 근거가 어디서 왔는지. 직접 적은 글이면 공지 원문과 구분한다. */
export function TaskQuote({ task }: { task: Task }) {
  const { team } = useTeam().state;
  const typed = isTypedNotice(team.notice_text) && quoteExists(team.notice_text, task.quote);
  return <Quote label={task.source !== "notice" ? "대화" : typed ? "직접 적은 내용" : "공지"}>{task.quote}</Quote>;
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line px-5 py-8 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-1.5 text-sm leading-relaxed text-sub">{children}</div>}
    </div>
  );
}

/** 담당자 고르기. 누를 때마다 더하거나 뺀다. 여러 명을 고르면 함께 맡는다. */
export function AssigneePicker({
  value,
  onChange,
  label,
  disabled,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  label: string;
  disabled?: boolean;
}) {
  const { state } = useTeam();
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {state.members.map((m) => {
        const on = value.includes(m.id);
        return (
          <button
            key={m.id}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onChange(on ? value.filter((id) => id !== m.id) : [...value, m.id])}
            className={`inline-flex min-h-10 items-center gap-1 rounded-full border px-3.5 text-sm font-semibold disabled:opacity-60 ${
              on ? "border-brand bg-brand text-white" : "border-line bg-white text-sub"
            }`}
          >
            {on && <Check className="size-4" aria-hidden />}
            {m.name}
            {m.id === state.me.id && " (나)"}
          </button>
        );
      })}
    </div>
  );
}

export const namesOf = (state: TeamState, ids: string[]) =>
  ids
    .map((id) => state.members.find((m) => m.id === id)?.name)
    .filter(Boolean)
    .join(", ");

export function MemberSelect({
  value,
  onChange,
  empty = "담당자 없음",
  label,
  disabled,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
  empty?: string;
  label: string;
  disabled?: boolean;
}) {
  const { state } = useTeam();
  return (
    <select
      aria-label={label}
      disabled={disabled}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
      className="min-h-10 max-w-full rounded-xl border border-line bg-white px-2.5 text-sm font-medium disabled:text-sub"
    >
      <option value="">{empty}</option>
      {state.members.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
          {m.id === state.me.id ? " (나)" : ""}
        </option>
      ))}
    </select>
  );
}
