import { db } from "@/lib/db";

/** Foto de referência do pedido: o link vai na mensagem do WhatsApp. */
export async function GET(_: Request, { params }: RouteContext<"/orcar/foto/[id]">) {
  const { id } = await params;
  const pedido = await db.pedidoTattoo.findUnique({ where: { id }, select: { fotoUrl: true } });
  if (!pedido?.fotoUrl) return new Response("Foto não encontrada", { status: 404 });
  return new Response(Buffer.from(pedido.fotoUrl.split(",")[1], "base64"), {
    headers: {
      "Content-Type": "image/jpeg",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
