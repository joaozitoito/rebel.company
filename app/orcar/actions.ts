"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { lerJpeg } from "@/lib/foto";
import { lerOrcamento } from "@/lib/orcamento";

export async function pedirOrcamento(fd: FormData): Promise<{ erro: string }> {
  const lido = lerOrcamento(fd);
  if ("erro" in lido) return { erro: lido.erro! };

  // shortcut: a foto fica no próprio banco (data URL, até 800 KB); se o banco pesar, mudar pra um storage de arquivos.
  let fotoUrl: string | undefined;
  const foto = fd.get("foto");
  if (foto instanceof File && foto.size > 0) {
    const bytes = await lerJpeg(foto);
    if (!bytes) return { erro: "Não deu pra ler essa foto. Tenta outra?" };
    fotoUrl = `data:image/jpeg;base64,${Buffer.from(bytes).toString("base64")}`;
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
