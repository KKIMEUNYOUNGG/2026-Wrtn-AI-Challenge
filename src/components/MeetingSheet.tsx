"use client";

import { FileUp } from "lucide-react";
import { useEffect, useState } from "react";
import { todayKST } from "@/lib/dates";
import { MAX_TEXT } from "@/lib/limits";
import { api } from "./api";
import { readDocument, type PdfPages } from "./document";
import PdfPictures from "./PdfPictures";
import { Button, ErrorText, Field, inputClass, Sheet, useAction, useTeam } from "./ui";

export default function MeetingSheet({ onClose }: { onClose: () => void }) {
  const { refresh, toast } = useTeam();
  const [kind, setKind] = useState<"kakao" | "memo">("kakao");
  const [heldOn, setHeldOn] = useState(todayKST());
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [reading, setReading] = useState(false);
  const [pdf, setPdf] = useState<PdfPages | null>(null);
  const [drawing, setDrawing] = useState(false);
  const { busy, error, run } = useAction();
  useEffect(() => () => pdf?.close(), [pdf]);

  const readFile = (file: File) =>
    run(async () => {
      setNote("");
      setPdf(null);
      setReading(true);
      try {
        const r = await readDocument(file);
        if (r.text.length > MAX_TEXT) {
          r.pdf?.close();
          throw new Error(
            `파일의 글이 ${r.text.length.toLocaleString()}자라 너무 길어요. ${MAX_TEXT.toLocaleString()}자까지 넣을 수 있으니 필요한 부분만 복사해서 붙여 넣어 주세요.`,
          );
        }
        setText(r.text);
        if (/\.(pdf|md|markdown)$/i.test(file.name)) setKind("memo");
        setPdf(r.pdf ?? null);
        setNote(
          !r.text
            ? "글자로 된 내용이 없는 PDF예요. 아래에서 읽을 쪽을 골라 주세요."
            : `${file.name}에서 글을 가져왔어요. 빠지거나 틀린 곳이 없는지 확인해 주세요.${
            r.emptyPages ? ` 글자가 없는 ${r.emptyPages}쪽은 비워 뒀어요.` : ""
          }`,
        );
      } finally {
        setReading(false);
      }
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
        <div>
          <label
            className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-line px-5 font-semibold focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand ${
              busy || drawing ? "pointer-events-none opacity-60" : "cursor-pointer"
            }`}
          >
            <FileUp className="size-5" aria-hidden />
            {reading ? "파일을 읽고 있어요" : "파일에서 가져오기"}
            <input
              type="file"
              accept=".pdf,.txt,.md,.markdown,application/pdf,text/plain,text/markdown"
              className="sr-only"
              disabled={busy || drawing}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void readFile(file);
              }}
            />
          </label>
          <p className="mt-1.5 text-sm text-sub">PDF, 텍스트(.txt), 마크다운(.md). 노션에서 내보낸 파일도 돼요.</p>
        </div>
        {note && <p className="font-medium" role="status">{note}</p>}
        {pdf && (
          <PdfPictures
            key={note}
            pdf={pdf}
            disabled={busy}
            onBusy={setDrawing}
            onText={(more) => setText((t) => [t.trim(), more].filter(Boolean).join("\n\n").slice(0, MAX_TEXT))}
          />
        )}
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
        <Field label="기준 날짜" hint="대화에 날짜가 없을 때 이 날짜로 기록해요.">
          <input type="date" className={inputClass} value={heldOn} onChange={(e) => setHeldOn(e.target.value)} />
        </Field>
        <ErrorText>{error}</ErrorText>
        <Button
          className="w-full"
          busy={busy && !reading}
          disabled={reading || drawing || text.trim().length < 10 || !heldOn}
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
          {busy && !reading ? "대화를 읽고 있어요. 최대 1분쯤 걸려요" : "활동 찾기"}
        </Button>
      </div>
    </Sheet>
  );
}
