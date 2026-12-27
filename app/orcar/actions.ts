"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { FOTO_MAX, lerOrcamento } from "@/lib/orcamento";

export async function pedirOrcamento(fd: FormData): Promise<{ erro: string }> {
  const lido = lerOrcamento(fd);
  if ("erro" in lido) return { erro: lido.erro! };

  // shortcut: a foto fica no próprio banco (data URL, até 800 KB); se o banco pesar, mudar pra um storage de arquivos.
  let fotoUrl: string | undefined;
  const foto = fd.get("foto");
  if (foto instanceof File && foto.size > 0) {
    const bytes = Buffer.from(await foto.arrayBuffer());
    const ehJpeg = bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])); // o formulário sempre manda JPEG
    if (!ehJpeg || bytes.length > FOTO_MAX) return { erro: "Não deu pra ler essa foto. Tenta outra?" };
    fotoUrl = `data:image/jpeg;base64,${bytes.toString("base64")}`;
  }

  const { id } = await db.pedidoTattoo.create({
    data: {
      ...lido.pedido,
      fotoUrl,
      cliente: { connectOrCreate: { where: { whatsapp: lido.cliente.whatsapp }, create: lido.cliente } },
    },
  });
  redirect(`/orcar/enviado/${id}`);
}
