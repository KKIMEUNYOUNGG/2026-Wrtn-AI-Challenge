"use client";

import { ImageUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MAX_TEXT } from "@/lib/limits";
import type { NoticeForm } from "@/lib/notice";
import { api } from "./api";
import { textImage } from "./image";
import { ErrorText, Field, inputClass, useAction } from "./ui";

/** 캡처를 글자로 옮기고, 사용자가 사진과 비교해 고치게 한다. */
export function NoticeCapture({ text, onText }: { text: string; onText: (text: string) => void }) {
  const [previews, setPreviews] = useState<string[]>([]);
  const { busy, error, run } = useAction();

  const read = (files: File[]) =>
    run(async () => {
      let all = previews.length > 0 ? text : ""; // 처음 넣는 캡처는 이전 글을 대신한다
      for (const file of files.slice(0, 5)) {
        const r = await api<{ text: string }>("notice/read", "POST", await textImage(file));
        if (!r.text.trim()) throw new Error("캡처에서 글자를 찾지 못했어요. 글자가 잘 보이는 캡처를 골라 주세요.");
        all = [all.trim(), r.text.trim()].filter(Boolean).join("\n").slice(0, MAX_TEXT);
        onText(all);
        setPreviews((list) => [...list, URL.createObjectURL(file)]);
      }
    });

  // 컴퓨터에서는 캡처한 뒤 Ctrl+V로 바로 넣을 수 있다.
  const latest = useRef(read);
  useEffect(() => {
    latest.current = read;
  });
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const images = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
      if (images.length === 0) return;
      e.preventDefault();
      void latest.current(images);
    };
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, []);

  return (
    <div className="space-y-4">
      <label
        className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 font-semibold focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand ${
          previews.length > 0 ? "border border-line" : "bg-brand text-white"
        } ${busy ? "pointer-events-none opacity-60" : "cursor-pointer"}`}
      >
        <ImageUp className="size-5" aria-hidden />
        {busy ? "글자를 읽고 있어요. 최대 1분쯤 걸려요" : previews.length > 0 ? "캡처 더 넣기" : "공지 캡처 고르기"}
        <input
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            if (files.length > 0) void read(files);
          }}
        />
      </label>
      {previews.length === 0 && !busy && (
        <p className="text-sm leading-relaxed text-sub">
          컴퓨터에서는 캡처한 뒤 Ctrl+V를 눌러도 돼요. 사진은 글자를 읽는 데만 쓰고 팀로그에 저장하지 않아요.
        </p>
      )}
      <ErrorText>{error}</ErrorText>
      {previews.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- 기기 안의 사진이라 최적화 대상이 아니다
        <img key={src} src={src} alt={`올린 공지 캡처 ${i + 1}`} className="max-h-72 w-full rounded-xl border border-line object-contain" />
      ))}
      {previews.length > 0 && (
        <Field label="AI가 읽은 글" hint="캡처와 다른 곳이 있으면 고쳐 주세요. 이 글이 할 일의 근거가 돼요.">
          <textarea
            className={`${inputClass} min-h-60 leading-relaxed`}
            value={text}
            maxLength={MAX_TEXT}
            onChange={(e) => onText(e.target.value)}
          />
        </Field>
      )}
    </div>
  );
}

const AREAS: { key: "what" | "format" | "grading" | "etc"; label: string; example: string; required?: boolean }[] = [
  { key: "what", label: "해야 할 것", example: "예: 학교 주변 가게를 조사해서 보고서와 발표 자료 만들기", required: true },
  { key: "format", label: "분량과 형식", example: "예: A4 10쪽 이내, PDF로 제출" },
  { key: "grading", label: "평가 기준", example: "예: 발표 40점, 보고서 60점" },
  { key: "etc", label: "그 밖에 들은 말", example: "예: 팀원 모두 발표해야 함" },
];

/** 교수님께 말로 들은 내용을 적는 양식 */
export function NoticeFormFields({ form, onChange }: { form: NoticeForm; onChange: (form: NoticeForm) => void }) {
  const set = (key: keyof NoticeForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    onChange({ ...form, [key]: e.target.value });
  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-sub">교수님께 들은 만큼만 적으세요. *가 있는 두 칸만 채워도 돼요.</p>
      <Field label="과제 이름 *">
        <input className={inputClass} value={form.name} maxLength={60} placeholder="예: 마케팅원론 기말 팀 과제" onChange={set("name")} />
      </Field>
      <Field label="제출일">
        <input type="date" className={inputClass} value={form.due} onChange={set("due")} />
      </Field>
      {AREAS.map(({ key, label, example, required }) => (
        <Field key={key} label={required ? `${label} *` : label}>
          <textarea
            className={`${inputClass} ${required ? "min-h-24" : "min-h-14"}`}
            rows={required ? 3 : 1}
            value={form[key]}
            maxLength={2000}
            placeholder={example}
            onChange={set(key)}
          />
        </Field>
      ))}
    </div>
  );
}
