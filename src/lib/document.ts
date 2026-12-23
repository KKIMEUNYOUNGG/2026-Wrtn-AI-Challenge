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
    .replace(/\u0000/g, "")
    .replace(/[^\S\n]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** 글꼴 정보가 없는 PDF에서 나오는 깨진 글자가 많은지 */
export function looksBroken(text: string): boolean {
  const chars = [...text.replace(/\s/g, "")];
  const bad = chars.filter((c) => /[\uFFFD\p{Co}\p{Cn}\p{Cc}]/u.test(c)).length;
  return bad > 0 && bad / chars.length > 0.05;
}
