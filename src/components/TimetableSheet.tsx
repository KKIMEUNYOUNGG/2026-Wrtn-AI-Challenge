"use client";

import { ImageUp, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { measureGrid, mergeTimetable, type Grid } from "@/lib/grid";
import { todayKST } from "@/lib/dates";
import { DAYS, dayOf, isBlock } from "@/lib/schedule";
import type { Block } from "@/lib/types";
import { api } from "./api";
import { drawImage, openImage, toJpeg, type SentImage } from "./image";
import { Button, ErrorText, Sheet, useAction, useTeam } from "./ui";

type Row = Block & { key: number };
let nextKey = 1;
const toRows = (blocks: Block[]): Row[] => blocks.map((b) => ({ ...b, key: nextKey++ }));

/** 캡처에서 칸의 위치를 재고, 보내기 좋은 크기로 줄인다. */
async function prepare(file: File): Promise<{ image: SentImage; grid: Grid | null }> {
  const bitmap = await openImage(file);
  const { canvas, g } = drawImage(bitmap, 4000);
  const grid = measureGrid(g.getImageData(0, 0, canvas.width, canvas.height));
  const image = toJpeg(drawImage(bitmap, 1800).canvas);
  bitmap.close();
  return { image, grid };
}

export default function TimetableSheet({ initial, onClose }: { initial: Block[] | null; onClose: () => void }) {
  const { refresh, toast } = useTeam();
  const [rows, setRows] = useState<Row[] | null>(() => (initial ? toRows(initial) : null));
  const [preview, setPreview] = useState("");
  const [note, setNote] = useState("");
  const { busy, error, run } = useAction();
  useEffect(() => () => URL.revokeObjectURL(preview), [preview]);

  const read = (file: File | undefined) =>
    file &&
    run(async () => {
      const { image, grid } = await prepare(file);
      const ai = await api<{ firstHour: number; blocks: Block[]; dropped: number }>("schedule/analyze", "POST", image);
      const r = mergeTimetable(ai, grid);
      if (ai.blocks.length === 0 || r.blocks.length === 0) throw new Error("시간표를 찾지 못했어요. 요일과 시각이 보이는 캡처를 골라 주세요.");
      setPreview(URL.createObjectURL(file));
      setRows((old) => [...toRows(r.blocks), ...(old ?? []).filter((x) => x.date)]);
      setNote(
        [
          `${r.blocks.length}개를 읽었어요.`,
          !r.measured && ai.dropped > 0 && `시간이 맞지 않는 ${ai.dropped}개는 뺐어요.`,
          r.cut && "아래쪽이 잘린 캡처예요. 마지막 일정이 끝나는 시각을 꼭 확인해 주세요.",
          r.unsure ? "시각이 어긋났을 수 있으니 하나씩 확인해 주세요." : "캡처와 같은지 확인해 주세요.",
        ]
          .filter(Boolean)
          .join(" "),
      );
    });

  const edit = (key: number, patch: Partial<Block>) =>
    setRows((list) => list!.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const picker = (
    <label
      className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 font-semibold focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand ${
        rows ? "border border-line" : "bg-brand text-white"
      } ${busy ? "pointer-events-none opacity-60" : "cursor-pointer"}`}
    >
      <ImageUp className="size-5" aria-hidden />
      {busy ? "처리하고 있어요" : rows ? "캡처로 다시 넣기" : "시간표 캡처 고르기"}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        disabled={busy}
        onChange={(e) => {
          read(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </label>
  );

  if (!rows) {
    return (
      <Sheet title="내 시간표" onClose={onClose}>
        <div className="space-y-4">
          <p className="leading-relaxed text-sub">
            에브리타임 같은 시간표 앱의 캡처를 골라 주세요. 요일과 시각이 함께 보이면 더 정확해요. 사진은 읽기만 하고 팀로그에 저장하지 않아요.
          </p>
          {picker}
          <Button kind="secondary" className="w-full" disabled={busy} onClick={() => setRows([])}>
            직접 넣기
          </Button>
          <ErrorText>{error}</ErrorText>
        </div>
      </Sheet>
    );
  }

  const bad = rows.some((r) => !isBlock(r) || r.date === "");
  const cell = "min-h-11 rounded-xl border border-line bg-white px-2 text-base";
  const item = (r: Row, name: string) => (
    <li key={r.key} className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-1.5 rounded-xl bg-soft p-2">
      <input
        aria-label="일정 이름"
        placeholder="수업, 알바 등"
        className={`${cell} col-span-3 min-w-0`}
        value={r.label}
        maxLength={40}
        onChange={(e) => edit(r.key, { label: e.target.value })}
      />
      <button
        type="button"
        aria-label={`${name} ${r.start} ${r.label} 빼기`}
        className="grid size-11 place-items-center rounded-xl text-sub hover:bg-white"
        onClick={() => setRows(rows.filter((x) => x.key !== r.key))}
      >
        <Trash2 className="size-4" />
      </button>
      {r.date !== undefined && (
        <input
          type="date"
          aria-label="날짜"
          className={`${cell} col-span-4 min-w-0`}
          value={r.date}
          min={todayKST()}
          onChange={(e) => edit(r.key, { date: e.target.value, ...(e.target.value ? { day: dayOf(e.target.value) } : {}) })}
        />
      )}
      <input
        type="time"
        aria-label="시작 시각"
        className={`${cell} min-w-0`}
        value={r.start}
        onChange={(e) => edit(r.key, { start: e.target.value })}
      />
      <span aria-hidden>~</span>
      <input
        type="time"
        aria-label="끝나는 시각"
        className={`${cell} min-w-0`}
        value={r.end}
        onChange={(e) => edit(r.key, { end: e.target.value })}
      />
    </li>
  );
  return (
    <Sheet title="내 시간표" onClose={onClose}>
      <div className="space-y-4">
        {note && <p className="font-medium">{note}</p>}
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element -- 기기 안의 사진이라 최적화 대상이 아니다
          <img src={preview} alt="올린 시간표 캡처" className="max-h-80 w-full rounded-xl border border-line object-contain" />
        )}
        {DAYS.map((d, day) => {
          const list = rows.filter((r) => !r.date && r.day === day);
          return (
            <section key={d}>
              <div className="flex items-center justify-between">
                <h3 className="font-bold">{d}요일</h3>
                <Button
                  kind="ghost"
                  small
                  aria-label={`${d}요일 일정 추가`}
                  onClick={() => setRows([...rows, { key: nextKey++, day, start: "09:00", end: "10:00", label: "" }])}
                >
                  <Plus className="size-4" aria-hidden />
                  추가
                </Button>
              </div>
              <ul className="space-y-2">
                {list.map((r) => item(r, `${d}요일`))}
              </ul>
            </section>
          );
        })}
        <section className="border-t border-line pt-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold">하루만 있는 일정</h3>
            <Button
              kind="ghost"
              small
              aria-label="하루만 있는 일정 추가"
              onClick={() => {
                const date = todayKST();
                setRows([...rows, { key: nextKey++, day: dayOf(date), date, start: "13:00", end: "18:00", label: "" }]);
              }}
            >
              <Plus className="size-4" aria-hidden />
              추가
            </Button>
          </div>
          <p className="mb-2 text-sm text-sub">병원, 약속처럼 그날만 바쁜 시간이에요. 팀원에게 이름은 보이지 않아요.</p>
          <ul className="space-y-2">{rows.filter((r) => r.date !== undefined).map((r) => item(r, "하루 일정"))}</ul>
        </section>
        {picker}
        {bad && <p className="text-sm text-danger">날짜와 시각을 확인해 주세요. 끝나는 시각이 시작 시각보다 늦어야 해요.</p>}
        <ErrorText>{error}</ErrorText>
        <Button
          className="w-full"
          busy={busy}
          disabled={bad}
          onClick={() =>
            run(async () => {
              const blocks = rows
                .map(({ day, start, end, label, date }) => ({ day, start, end, label, ...(date ? { date } : {}) }))
                .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
              await api("schedule", "PUT", { blocks });
              await refresh();
              toast("시간표를 저장했어요.");
              onClose();
            })
          }
        >
          {rows.length === 0 ? "바쁜 시간 없음으로 저장" : "저장"}
        </Button>
      </div>
    </Sheet>
  );
}
