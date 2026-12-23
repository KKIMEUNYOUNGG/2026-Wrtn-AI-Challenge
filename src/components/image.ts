export type SentImage = { mime: string; data: string };

export async function openImage(file: File): Promise<ImageBitmap> {
  return createImageBitmap(file).catch(() => {
    throw new Error("사진을 열지 못했어요. 캡처 화면(PNG, JPG)을 골라 주세요.");
  });
}

/** 긴 쪽이 limit를 넘지 않게 줄여 그린다. */
export function drawImage(bitmap: ImageBitmap, limit: number) {
  const scale = Math.min(1, limit / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#fff"; // 투명 배경이 검게 바뀌지 않도록
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return { canvas, g };
}

const encode = (canvas: HTMLCanvasElement, quality: number): SentImage => ({
  mime: "image/jpeg",
  data: canvas.toDataURL("image/jpeg", quality).split(",")[1],
});

export const toJpeg = (canvas: HTMLCanvasElement) => encode(canvas, 0.9);

/** 글자를 읽기 위한 사진. 긴 캡처도 글자가 뭉개지지 않게 크게 보내되, 서버가 받을 수 있는 크기로 맞춘다. */
export async function textImage(file: File): Promise<SentImage> {
  const bitmap = await openImage(file);
  try {
    for (const [limit, quality] of [[4000, 0.85], [3000, 0.8], [2200, 0.75]] as const) {
      const image = encode(drawImage(bitmap, limit).canvas, quality);
      if (image.data.length < 3_800_000) return image;
    }
  } finally {
    bitmap.close();
  }
  throw new Error("사진이 너무 커요. 공지 부분만 잘라서 넣어 주세요.");
}
