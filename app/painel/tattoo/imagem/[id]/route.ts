import { lerImagemTattoo } from "@/lib/painel/dados";

/** Referência ou arte de um trabalho: só abre com login. */
export async function GET(_: Request, { params }: RouteContext<"/painel/tattoo/imagem/[id]">) {
  const jpeg = await lerImagemTattoo((await params).id);
  if (!jpeg) return new Response("Imagem não encontrada", { status: 404 });
  return new Response(jpeg, {
    headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=3600" },
  });
}
