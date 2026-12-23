import { describe, expect, it } from "vitest";
import { measureGrid, mergeTimetable } from "@/lib/grid";

/** 에브리타임 모양의 가상 시간표를 화소로 그린다. [요일, 시작, 끝](맨 위 눈금부터의 시간) */
function draw(cells: [number, number, number][], height = 1500) {
  const width = 1080;
  const data = new Uint8Array(width * height * 4).fill(255);
  const rect = (x0: number, y0: number, x1: number, y1: number, c: number[]) => {
    for (let y = Math.round(y0); y < Math.min(height, Math.round(y1)); y++)
      for (let x = Math.round(x0); x < Math.min(width, x1); x++) c.forEach((v, i) => (data[(y * width + x) * 4 + i] = v));
  };
  const line = [236, 236, 236];
  const col = (d: number) => 73 + d * 196.5;
  for (let d = 0; d <= 5; d++) rect(col(d) - 1, 20, col(d) + 2, height, line);
  rect(24, 20, 27, height, line);
  for (let y = 65; y < height; y += 157) rect(24, y, 1055, y + 3, line);
  rect(24, 20, 1055, 23, line);
  cells.forEach(([d, a, b], i) =>
    rect(col(d) + 2, 66 + a * 157, col(d + 1) - 1, 66 + b * 157, i % 2 ? [236, 193, 105] : [122, 163, 232]),
  );
  return { width, height, data };
}

describe("시간표 칸 재기", () => {
  it("칸의 시작과 끝을 5분 단위로 잰다", () => {
    const g = measureGrid(draw([[0, 3, 5.75], [2, 4.5, 5.75], [2, 6, 8], [4, 0, 1]]))!;
    expect(g.days).toBe(5);
    expect(g.cells.map((c) => [c.day, c.from, c.to])).toEqual([[0, 180, 345], [2, 270, 345], [2, 360, 480], [4, 0, 60]]);
  });
  it("사진 아래에서 잘린 칸을 표시한다", () => {
    expect(measureGrid(draw([[1, 7, 12]]))!.cells[0].cut).toBe(true);
  });
  it("격자가 없는 사진이면 null", () => {
    expect(measureGrid({ width: 300, height: 300, data: new Uint8Array(300 * 300 * 4).fill(200) })).toBeNull();
  });
});

describe("AI 결과와 합치기", () => {
  const grid = { days: 5, cells: [{ day: 0, from: 30, to: 105, cut: false }, { day: 1, from: 660, to: 780, cut: false }] };
  it("이름은 AI, 시각은 측정값을 쓰고 없는 칸은 버린다", () => {
    const r = mergeTimetable(
      {
        firstHour: 7,
        blocks: [
          { day: 0, start: "07:00", end: "09:00", label: "채플" },
          { day: 1, start: "18:00", end: "20:00", label: "동아리" },
          { day: 3, start: "10:00", end: "11:00", label: "없는 수업" },
        ],
      },
      grid,
    );
    expect(r.blocks).toEqual([
      { day: 0, start: "07:30", end: "08:45", label: "채플" },
      { day: 1, start: "18:00", end: "20:00", label: "동아리" },
    ]);
  });
  it("AI와 측정이 많이 어긋나면 알린다", () => {
    expect(mergeTimetable({ firstHour: 9, blocks: [{ day: 4, start: "09:00", end: "10:00", label: "" }] }, grid).unsure).toBe(true);
  });
  it("격자를 못 찾으면 AI가 읽은 그대로 쓴다", () => {
    const blocks = [{ day: 0, start: "09:00", end: "10:00", label: "가" }];
    expect(mergeTimetable({ firstHour: 9, blocks }, null)).toMatchObject({ blocks, measured: false });
  });
});
