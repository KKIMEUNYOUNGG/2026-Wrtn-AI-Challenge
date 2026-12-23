import { shortDate } from "@/lib/dates";
import { reportPeriod, reportRows } from "@/lib/report";
import type { ReportContent } from "@/lib/types";

const W = 1920;
const H = 1080;
const FONT = '"Pretendard Variable", "Malgun Gothic", sans-serif';

/** 단어 단위로 줄을 바꾸고, 한 단어가 너무 길면 글자 단위로 나눈다. */
function wrap(g: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const ch of word) {
      if (g.measureText(line + ch).width > width) {
        lines.push(line);
        line = "";
      }
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** 발표 자료 한 장(16:9) 크기의 그림으로 만든다. */
export async function drawSlide(c: ReportContent): Promise<Blob> {
  const rows = reportRows(c);
  const all = JSON.stringify(rows) + c.teamName + "0123456789월일()~·역할한진행예정팀원활동정리";
  await Promise.all([400, 600, 800].map((w) => document.fonts.load(`${w} 30px ${FONT}`, all))).catch(() => {});
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!;
  g.textBaseline = "top";
  const X = 100;
  const NAME = 420;
  const textX = X + NAME;
  const textW = W - X - textX;

  const layout = (size: number) => {
    const gap = size * 1.5;
    const parts = rows.map((r) => {
      g.font = `400 ${size}px ${FONT}`;
      const list = r.done.length > 0 ? r.done : r.open.slice(0, 3).map((o) => `(${o.progress === "doing" ? "진행 중" : "예정"}) ${o.text}`);
      const lines = (list.length > 0 ? list : ["확인된 기록 없음"]).map((t) => wrap(g, t, textW - size));
      g.font = `600 ${size * 0.8}px ${FONT}`;
      const role = r.role ? wrap(g, r.role, NAME - 40) : [];
      const h = Math.max(lines.flat().length * gap, size * 1.7 + role.length * size * 1.15) + size * 1.3;
      return { r, lines, role, h };
    });
    return { size, gap, parts, total: parts.reduce((n, p) => n + p.h, 0) };
  };
  const top = 250;
  const room = H - top - 70;
  let l = layout(42);
  while (l.total > room && l.size > 12) l = layout(l.size - 1);

  g.fillStyle = "#fff";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#0a7a55";
  g.fillRect(0, 0, 24, H);
  g.fillStyle = "#14201b";
  let titleSize = 60;
  do g.font = `800 ${titleSize}px ${FONT}`;
  while (g.measureText(`${c.teamName} 팀원 활동 정리`).width > W - 2 * X && --titleSize > 24);
  g.fillText(`${c.teamName} 팀원 활동 정리`, X, 90);
  const p = reportPeriod(c);
  if (p) {
    g.font = `400 28px ${FONT}`;
    g.fillStyle = "#5d6b65";
    g.fillText(`${shortDate(p[0])}${p[0] === p[1] ? "" : ` ~ ${shortDate(p[1])}`}`, X, 176);
  }

  let y = top;
  for (const { r, lines, role, h } of l.parts) {
    g.fillStyle = "#dfe6e2";
    g.fillRect(X, y, W - 2 * X, 2);
    let ty = y + l.size * 0.65;
    g.fillStyle = "#14201b";
    g.font = `800 ${l.size * 1.15}px ${FONT}`;
    g.fillText(r.name, X, ty, NAME - 40);
    g.fillStyle = "#0a7a55";
    g.font = `600 ${l.size * 0.8}px ${FONT}`;
    role.forEach((t, i) => g.fillText(t, X, ty + l.size * 1.7 + i * l.size * 1.15));
    g.font = `400 ${l.size}px ${FONT}`;
    for (const block of lines) {
      g.fillStyle = "#0a7a55";
      g.beginPath();
      g.arc(textX + l.size * 0.25, ty + l.size * 0.55, l.size * 0.13, 0, 7);
      g.fill();
      g.fillStyle = "#14201b";
      for (const line of block) {
        g.fillText(line, textX + l.size * 0.8, ty);
        ty += l.gap;
      }
    }
    y += h;
  }
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("그림을 만들지 못했어요."))), "image/png"));
}
