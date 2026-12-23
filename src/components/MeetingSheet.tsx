"use client";

import { useState } from "react";
import { todayKST } from "@/lib/dates";
import { MAX_TEXT } from "@/lib/limits";
import { api } from "./api";
import { Button, ErrorText, Field, inputClass, Sheet, useAction, useTeam } from "./ui";

export default function MeetingSheet({ onClose }: { onClose: () => void }) {
  const { refresh, toast } = useTeam();
  const [kind, setKind] = useState<"kakao" | "memo">("kakao");
  const [heldOn, setHeldOn] = useState(todayKST());
  const [text, setText] = useState("");
  const { busy, error, run } = useAction();

  const readFile = (file: File | undefined) =>
    file &&
    run(async () => {
      const content = await file.text();
      if (content.length > MAX_TEXT) {
        throw new Error("파일이 너무 길어요. 필요한 날짜의 대화만 복사해서 붙여 넣어 주세요.");
      }
      setText(content);
    });

  return (
    <Sheet title="대화 · 메모 분석" onClose={onClose}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 rounded-xl bg-soft p-1" role="group" aria-label="자료 종류">
          {(["kakao", "memo"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={`min-h-11 rounded-lg text-sm font-semibold ${kind === k ? "bg-white shadow-sm" : "text-sub"}`}
            >
              {k === "kakao" ? "카톡 대화" : "회의 메모"}
            </button>
          ))}
        </div>
        <Field
          label={kind === "kakao" ? "대화 내용" : "메모 내용"}
          hint={`${text.length.toLocaleString()} / ${MAX_TEXT.toLocaleString()}자. 팀원들도 원문을 볼 수 있어요. 과제와 관계없는 개인 이야기는 빼고 넣어 주세요.`}
        >
          <textarea
            className={`${inputClass} min-h-56 leading-relaxed`}
            value={text}
            maxLength={MAX_TEXT}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              kind === "kakao" ? "카톡에서 대화를 복사하거나 '대화 내보내기'한 내용을 붙여 넣으세요" : "누가 무엇을 하기로 했는지 적은 메모"
            }
          />
        </Field>
        <input
          type="file"
          accept=".txt,text/plain"
          aria-label="텍스트 파일 고르기"
          className="block w-full text-sm text-sub file:mr-3 file:min-h-10 file:rounded-xl file:border file:border-solid file:border-line file:bg-white file:px-3.5 file:font-semibold file:text-ink"
          onChange={(e) => readFile(e.target.files?.[0])}
        />
        <Field label="기준 날짜" hint="대화에 날짜가 없을 때 이 날짜로 기록해요.">
          <input type="date" className={inputClass} value={heldOn} onChange={(e) => setHeldOn(e.target.value)} />
        </Field>
        <ErrorText>{error}</ErrorText>
        <Button
          className="w-full"
          busy={busy}
          disabled={text.trim().length < 10 || !heldOn}
          onClick={() =>
            run(async () => {
              const r = await api<{ found: number; dropped: number }>("meetings", "POST", { kind, heldOn, text });
              await refresh();
              toast(
                `활동 ${r.found}개를 찾았어요.${r.dropped ? ` 원문에 근거가 없는 ${r.dropped}개는 뺐어요.` : ""}`,
              );
              onClose();
            })
          }
        >
          {busy ? "대화를 읽고 있어요. 최대 1분쯤 걸려요" : "활동 찾기"}
        </Button>
      </div>
    </Sheet>
  );
}
