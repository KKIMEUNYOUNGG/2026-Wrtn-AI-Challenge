import { decodeText, looksBroken, tidyText } from "@/lib/document";

const MAX_BYTES = 30_000_000;
const MAX_PAGES = 100;

/** 파일은 이 기기 안에서만 읽고, 꺼낸 글만 입력칸에 넣는다. */
export async function readDocument(file: File): Promise<{ text: string; emptyPages: number }> {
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

async function readPdf(file: File) {
  // PDF를 고를 때만 내려받는다.
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs").catch(() => {
    throw new Error("PDF를 읽는 기능을 불러오지 못했어요. 새로고침한 뒤 다시 해 주세요.");
  });
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 });
  try {
    const pdf = await task.promise.catch((e: Error) => {
      throw new Error(
        e.name === "PasswordException"
          ? "비밀번호가 걸린 PDF예요. 비밀번호를 푼 파일을 골라 주세요."
          : "PDF를 열지 못했어요. 파일이 손상되지 않았는지 확인해 주세요.",
      );
    });
    if (pdf.numPages > MAX_PAGES) throw new Error(`PDF가 ${MAX_PAGES}쪽을 넘어요. 필요한 쪽만 저장해서 넣어 주세요.`);
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const { items } = await (await pdf.getPage(i)).getTextContent();
      pages.push(items.map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : "") : "")).join("").trim());
    }
    const text = tidyText(pages.filter(Boolean).join("\n\n"));
    if (!text) throw new Error("PDF에서 글자를 찾지 못했어요. 사진이나 스캔으로 만든 PDF는 읽을 수 없으니 내용을 직접 적어 주세요.");
    if (looksBroken(text)) throw new Error("PDF의 글자가 깨져서 읽혀요. 내용을 복사해서 붙여 넣어 주세요.");
    return { text, emptyPages: pages.filter((p) => !p).length };
  } finally {
    void task.destroy();
  }
}
