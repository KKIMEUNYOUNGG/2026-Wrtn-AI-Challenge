"use client";

import { Copy } from "lucide-react";
import { useState } from "react";
import type { FormItem } from "@/lib/report";
import type { ReportContent } from "@/lib/types";
import { api } from "./api";
import { Button, ErrorText, Field, inputClass, PROGRESS, useAction, useTeam } from "./ui";

type Filled = { item: string; text: string; refs: string[]; empty: boolean };

/** 교수님이 주신 양식의 항목을 확인된 기록으로 채운다. */
export default function FormFill({ c }: { c: ReportContent }) {
  const { toast } = useTeam();
  const [form, setForm] = useState("");
  const [items, setItems] = useState<Filled[] | null>(null);
  const [dropped, setDropped] = useState(0);
  const { busy, error, run } = useAction();

  const fill = () =>
    run(async () => {
      const r = await api<{ items: FormItem[]; dropped: number }>("report/form", "POST", { form });
      setDropped(r.dropped);
      setItems(
        r.items.map((i) => ({
          item: i.item,
          text: i.sentences.map((s) => s.text).join("\n"),
          refs: [...new Set(i.sentences.flatMap((s) => s.refs))],
          empty: i.sentences.length === 0,
        })),
      );
    });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(items!.map((i) => `${i.item}\n${i.text.trim() || "(직접 작성)"}`).join("\n\n"));
      toast("복사했어요. 양식에 붙여 넣으세요.");
    } catch {
      toast("복사하지 못했어요. 글을 길게 눌러 직접 복사해 주세요.");
    }
  };

  if (!items) {
    return (
      <div className="space-y-4">
        <Field label="교수님 양식의 항목" hint="항목 이름만 적어도 돼요. 확인된 기록에 있는 내용만 채우고, 없는 항목은 비워 둬요.">
          <textarea
            className={`${inputClass} min-h-48 leading-relaxed`}
            value={form}
            maxLength={3000}
            onChange={(e) => setForm(e.target.value)}
            placeholder={"예:\n팀명\n팀원별 역할\n주요 활동 내용\n어려웠던 점"}
          />
        </Field>
        <ErrorText>{error}</ErrorText>
        <Button className="w-full" busy={busy} disabled={form.trim().length < 2} onClick={fill}>
          {busy ? "기록에서 찾고 있어요. 최대 1분쯤 걸려요" : "양식 채우기"}
        </Button>
      </div>
    );
  }

  const source = (ref: string) => {
    const e = c.evidence.find((x) => x.ref === ref);
    return e ? `${c.members.find((m) => m.id === e.memberId)?.name} · ${e.activity} (${e.progress === "done" ? "완료" : PROGRESS[e.progress]})` : "";
  };
  return (
    <div className="space-y-5">
      <p className="text-sm leading-relaxed text-sub">
        내용을 확인하고 고친 뒤 복사하세요. 이 화면을 나가면 사라져요.
        {dropped > 0 && ` 근거가 맞지 않는 문장 ${dropped}개는 뺐어요.`}
      </p>
      {items.map((i, n) => (
        <section key={n}>
          <Field label={i.item}>
            <textarea
              className={`${inputClass} leading-relaxed ${i.empty ? "border-dashed" : ""}`}
              rows={Math.min(10, Math.max(2, i.text.split("\n").reduce((sum, line) => sum + Math.ceil((line.length + 1) / 26), 0)))}
              value={i.text}
              placeholder="기록에 없는 내용이에요. 직접 적어 주세요."
              onChange={(e) => setItems(items.map((x, k) => (k === n ? { ...x, text: e.target.value } : x)))}
            />
          </Field>
          {i.refs.some(source) && (
            <details className="mt-1.5 text-sm text-sub">
              <summary className="w-fit underline underline-offset-4">근거 보기</summary>
              <ul className="mt-1.5 list-disc space-y-1 pl-5">
                {i.refs.filter(source).map((r) => (
                  <li key={r}>{source(r)}</li>
                ))}
              </ul>
            </details>
          )}
        </section>
      ))}
      <div className="flex gap-2">
        <Button kind="secondary" onClick={() => setItems(null)}>
          다른 양식
        </Button>
        <Button className="flex-1" onClick={copy}>
          <Copy className="size-4" aria-hidden />
          모두 복사
        </Button>
      </div>
    </div>
  );
}
