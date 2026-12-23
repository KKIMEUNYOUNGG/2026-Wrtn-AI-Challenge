import { decodeText, looksBroken, repeatedEdges, tidyText } from "@/lib/document";

const MAX_BYTES = 30_000_000;
const MAX_PAGES = 100;
const MAX_PREVIEW = 30;

export type PdfPages = {
  count: number;
  /** 그림이 있어 보이는 쪽 */
  pictures: number[];
  draw: (page: number, maxSize: number) => Promise<HTMLCanvasElement>;
  close: () => void;
};
export type DocumentText = { text: string; emptyPages: number; pdf?: PdfPages };

/** 파일은 이 기기 안에서만 읽고, 꺼낸 글만 입력칸에 넣는다. */
export async function readDocument(file: File): Promise<DocumentText> {
  if (file.size > MAX_BYTES) throw new Error("파일이 너무 커요. 필요한 부분만 복사해서 붙여 넣어 주세요.");
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || file.type === "application/pdf") return readPdf(file);
  if (!/\.(txt|md|markdown)$/.test(name) && !file.type.startsWith("text/")) {
    throw new Error("PDF, 텍스트(.txt), 마크다운(.md) 파일만 읽을 수 있어요.");
  }
  const text = tidyText(decodeText(await file.arrayBuffer()));
  if (!text) throw new Error("파일이 비어 있어요.");
  if (looksBroken(text)) throw new Error("파일의 글자가 깨져 있어요. 내용을 복사해서 붙여 넣어 주세요.");
  return { text, emptyPages: 0 };
}

async function readPdf(file: File): Promise<DocumentText> {
  // PDF를 고를 때만 내려받는다.
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs").catch(() => {
    throw new Error("PDF를 읽는 기능을 불러오지 못했어요. 새로고침한 뒤 다시 해 주세요.");
  });
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 });
  let keep = false;
  try {
    const pdf = await task.promise.catch((e: Error) => {
      throw new Error(
        e.name === "PasswordException"
          ? "비밀번호가 걸린 PDF예요. 비밀번호를 푼 파일을 골라 주세요."
          : "PDF를 열지 못했어요. 파일이 손상되지 않았는지 확인해 주세요.",
      );
    });
    if (pdf.numPages > MAX_PAGES) throw new Error(`PDF가 ${MAX_PAGES}쪽을 넘어요. 필요한 쪽만 저장해서 넣어 주세요.`);
    const pages = [];
    const pictures: number[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const { items } = await page.getTextContent();
      pages.push({
        height: page.getViewport({ scale: 1 }).height,
        items: items.flatMap((it) => ("str" in it ? [{ text: it.str + (it.hasEOL ? "\n" : ""), y: it.transform[5] as number }] : [])),
      });
      if (i > MAX_PREVIEW) continue;
      // 어느 정도 큰 사진이 있거나 선과 도형이 아주 많으면 그림이 있는 쪽으로 본다.
      const { fnArray, argsArray } = await page.getOperatorList();
      const { OPS } = pdfjs;
      const photo = fnArray.some(
        (fn, k) =>
          (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject) &&
          (argsArray[k]?.[1] ?? 999) * (argsArray[k]?.[2] ?? 999) >= 150 * 150,
      );
      if (photo || fnArray.filter((fn) => fn === OPS.constructPath).length >= 200) pictures.push(i);
    }
    const edges = repeatedEdges(pages);
    const texts = pages.map((p, i) => p.items.filter((_, k) => !edges[i].has(k)).map((it) => it.text).join("").trim());
    const text = tidyText(texts.filter(Boolean).join("\n\n"));
    const broken = looksBroken(text);
    if (broken && pdf.numPages > MAX_PREVIEW) throw new Error("PDF의 글자가 깨져서 읽혀요. 내용을 복사해서 붙여 넣어 주세요.");
    keep = true;
    return {
      text: broken ? "" : text,
      emptyPages: texts.filter((t) => !t).length,
      pdf: {
        count: Math.min(pdf.numPages, MAX_PREVIEW),
        pictures: text && !broken ? pictures : Array.from({ length: Math.min(pdf.numPages, MAX_PREVIEW) }, (_, i) => i + 1),
        draw: async (n, maxSize) => {
          const page = await pdf.getPage(n);
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: maxSize / Math.max(base.width, base.height) });
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(viewport.width);
          canvas.height = Math.round(viewport.height);
          await page.render({ canvas, viewport, background: "#fff" }).promise;
          return canvas;
        },
        close: () => void task.destroy(),
      },
    };
  } finally {
    if (!keep) void task.destroy();
  }
}
