/** 요즘 파일은 UTF-8, 오래된 윈도우 메모장 파일은 EUC-KR(CP949)로 읽는다. */
export function decodeText(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("euc-kr").decode(bytes);
  }
}

/** 자음과 모음이 나뉜 한글을 합치고, 불필요한 빈 줄을 줄인다. */
export const tidyText = (text: string) =>
  text
    .normalize("NFC")
    .replace(/\u0000/g, " ") // 일부 PDF는 띄어쓰기를 이 글자로 적는다
    .replace(/[^\S\n]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** 글꼴 정보가 없는 PDF에서 나오는 깨진 글자가 많은지 */
export function looksBroken(text: string): boolean {
  const chars = [...text.replace(/\s/g, "")];
  const bad = chars.filter((c) => /[\uFFFD\p{Co}\p{Cn}\p{Cc}]/u.test(c)).length;
  return bad > 0 && bad / chars.length > 0.05;
}

/** AI가 그림에서 옮긴 글은 원래 글과 구분되게 표시해 둔다. */
export const pictureNote = (page: number, text: string) => `[${page}쪽 그림: AI가 옮긴 글]\n${text}`;

export type PageItem = { text: string; y: number };

/**
 * 여러 쪽의 맨 위나 맨 아래에 되풀이되는 글(제목, 쪽 번호)을 찾는다.
 * 쪽마다 숫자만 다르고 위치가 같은 줄만 해당한다. 쪽별로 지울 항목의 번호를 돌려준다.
 */
export function repeatedEdges(pages: { height: number; items: PageItem[] }[]): Set<number>[] {
  const lines = pages.map(({ height, items }) => {
    const byY = new Map<number, { text: string; at: number[] }>();
    items.forEach(({ text, y }, i) => {
      if (!text.trim() || (y > height * 0.07 && y < height * 0.93)) return;
      const line = byY.get(Math.round(y)) ?? { text: "", at: [] };
      line.text += text;
      line.at.push(i);
      byY.set(Math.round(y), line);
    });
    return [...byY].map(([y, l]) => ({ key: `${y}|${l.text.replace(/\s/g, "").replace(/\d+/g, "#")}`, at: l.at }));
  });
  const count = new Map<string, number>();
  for (const page of lines) for (const { key } of page) count.set(key, (count.get(key) ?? 0) + 1);
  const need = Math.max(2, Math.ceil(pages.length * 0.6));
  return lines.map((page) => new Set(page.filter((l) => count.get(l.key)! >= need).flatMap((l) => l.at)));
}
