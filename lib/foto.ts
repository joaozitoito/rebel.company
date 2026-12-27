import { FOTO_MAX } from "@/lib/orcamento";

/** No navegador. Foto do celular (vários MB) -> JPEG de até 1280px. Fundo branco pra print com transparência. */
export async function encolher(arquivo: File) {
  const img = await createImageBitmap(arquivo);
  const escala = Math.min(1, 1280 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * escala));
  canvas.height = Math.max(1, Math.round(img.height * escala));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  for (const qualidade of [0.8, 0.5]) {
    const jpeg = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", qualidade));
    if (jpeg && jpeg.size <= FOTO_MAX) return jpeg;
  }
  throw new Error("foto grande demais");
}

/** No servidor: os bytes, se for mesmo um JPEG dentro do limite (as telas sempre mandam JPEG). */
export async function lerJpeg(foto: unknown) {
  if (!(foto instanceof File) || foto.size > FOTO_MAX) return null;
  const bytes = new Uint8Array(await foto.arrayBuffer());
  return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? bytes : null;
}
