"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { pictureNote } from "@/lib/document";
import { api } from "./api";
import type { PdfPages } from "./document";
import { toJpeg } from "./image";
import { Button, ErrorText, useAction } from "./ui";

const MAX_PICK = 3;

/** PDF의 그림은 글자처럼 꺼낼 수 없다. 사용자가 고른 쪽만 사진으로 만들어 AI가 옮겨 적게 한다. */
export default function PdfPictures({
  pdf,
  disabled,
  onBusy,
  onText,
}: {
  pdf: PdfPages;
  disabled: boolean;
  onBusy: (busy: boolean) => void;
  onText: (text: string) => void;
}) {
  const [picked, setPicked] = useState<number[]>(() => pdf.pictures.slice(0, MAX_PICK));
  const [done, setDone] = useState<number[]>([]);
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  const [message, setMessage] = useState("");
  const { busy, error, run } = useAction();

  useEffect(() => {
    let stop = false;
    void (async () => {
      for (let n = 1; n <= pdf.count && !stop; n++) {
        const canvas = await pdf.draw(n, 260).catch(() => null);
        if (canvas && !stop) setThumbs((t) => ({ ...t, [n]: canvas.toDataURL("image/jpeg", 0.7) }));
      }
    })();
    return () => {
      stop = true;
    };
  }, [pdf]);

  const read = () =>
    run(async () => {
      setMessage("");
      onBusy(true);
      try {
        const results = await Promise.allSettled(
          picked.map(async (n) => {
            const { text } = await api<{ text: string }>("meetings/picture", "POST", toJpeg(await pdf.draw(n, 2200)));
            return { n, text: text.trim() };
          }),
        );
        const ok = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
        const found = ok.filter((r) => r.text);
        if (found.length > 0) onText(found.map((r) => pictureNote(r.n, r.text)).join("\n\n"));
        setDone((d) => [...d, ...ok.map((r) => r.n)]);
        setPicked((p) => p.filter((n) => !ok.some((r) => r.n === n)));
        const empty = ok.filter((r) => !r.text).map((r) => `${r.n}쪽`);
        setMessage(
          [
            found.length > 0 && "그림 내용을 아래 글의 맨 끝에 넣었어요. 그림과 같은지 꼭 확인해 주세요.",
            empty.length > 0 && `${empty.join(", ")}에서는 그림을 찾지 못했어요.`,
          ]
            .filter(Boolean)
            .join(" "),
        );
        const failed = results.find((r) => r.status === "rejected");
        if (failed) throw failed.reason;
      } finally {
        onBusy(false);
      }
    });

  return (
    <section className="space-y-3 rounded-2xl bg-tint p-4">
      <div>
        <h3 className="font-bold">그림도 읽을까요?</h3>
        <p className="mt-1 text-sm leading-relaxed text-sub">
          그림이나 사진이 있는 쪽을 {MAX_PICK}쪽까지 고르면 AI가 글로 옮겨요. 고른 쪽은 사진으로 AI에 보내고, 팀로그에는 저장하지 않아요.
        </p>
      </div>
      <ul className="flex gap-2 overflow-x-auto pb-1">
        {Array.from({ length: pdf.count }, (_, i) => i + 1).map((n) => {
          const on = picked.includes(n);
          const read = done.includes(n);
          return (
            <li key={n} className="w-24 shrink-0">
              <button
                type="button"
                aria-pressed={on}
                aria-label={`${n}쪽${read ? ", 읽음" : ""}`}
                disabled={busy || disabled || read || (!on && picked.length >= MAX_PICK)}
                onClick={() => setPicked(on ? picked.filter((x) => x !== n) : [...picked, n].sort((a, b) => a - b))}
                className={`relative block w-full overflow-hidden rounded-lg border-2 bg-white ${on ? "border-brand" : "border-line"} disabled:opacity-60`}
              >
                {thumbs[n] ? (
                  // eslint-disable-next-line @next/next/no-img-element -- 기기 안에서 그린 그림이다
                  <img src={thumbs[n]} alt="" className="h-28 w-full object-contain" />
                ) : (
                  <span className="block h-28" />
                )}
                {on && (
                  <span className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-brand text-white">
                    <Check className="size-4" aria-hidden />
                  </span>
                )}
              </button>
              <p className="mt-1 text-center text-xs font-medium">
                {n}쪽{read && " · 읽음"}
              </p>
            </li>
          );
        })}
      </ul>
      {message && (
        <p className="text-sm font-medium" role="status">
          {message}
        </p>
      )}
      <ErrorText>{error}</ErrorText>
      <Button kind="secondary" className="w-full" busy={busy} disabled={disabled || picked.length === 0} onClick={read}>
        {busy ? "그림을 읽고 있어요. 최대 1분쯤 걸려요" : picked.length > 0 ? `고른 ${picked.length}쪽의 그림 읽기` : "읽을 쪽을 골라 주세요"}
      </Button>
    </section>
  );
}
