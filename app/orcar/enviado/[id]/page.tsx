/* eslint-disable @next/next/no-img-element -- SVGs do Figma (fita, seta) */
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Header from "@/components/Header";
import { zap } from "@/lib/casa";
import { db } from "@/lib/db";
import { mensagemOrcamento } from "@/lib/orcamento";
import Muro from "../../../agendar/Muro";
import s from "../../../agendar/agendar.module.css";
import o from "../../orcar.module.css";

export const metadata: Metadata = { title: "Pedido pronto · Rebel.co", robots: { index: false } };

// Ideia enviada (Figma 98:691 desktop, 99:574 celular)
export default function EnviadoPage({ params }: PageProps<"/orcar/enviado/[id]">) {
  return (
    <>
      <Header />
      <Muro palavra="Valeu" fundo="recibo">
        <Suspense fallback={<p className={s.carregandoPagina}>Montando a mensagem…</p>}>
          <Pronto params={params} />
        </Suspense>
      </Muro>
    </>
  );
}

async function Pronto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [pedido, tatuador] = await Promise.all([
    db.pedidoTattoo.findUnique({ where: { id } }),
    db.profissional.findFirstOrThrow({ where: { funcao: "TATUADOR", ativo: true, whatsapp: { not: null } } }),
  ]);
  if (!pedido) notFound();

  const h = await headers();
  const site = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const whatsapp = zap(
    tatuador.whatsapp!,
    mensagemOrcamento(pedido, pedido.fotoUrl ? `${site}/orcar/foto/${id}` : undefined),
  );

  return (
    <div className={o.pronto}>
      <h1>Pedido pronto.</h1>
      <section className={`${o.bilhete} ${o.papel} ${o.papelEnviada}`}>
        <img src="/rebel/fita.svg" alt="" className={o.fitaBilhete} />
        <p className={s.reciboTopo}>tattoo · orçamento</p>
        <p className={o.recado}>
          Tua mensagem já está pronta no WhatsApp do Emerson, com tudo que tu preencheu. É só enviar — valor, sinal e
          data são combinados direto com ele.
        </p>
      </section>
      <div className={s.acoes}>
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={`${s.botao} ${s.botaoTinta}`}>
          Abrir WhatsApp
          <img src="/rebel/seta.svg" alt="" width={26} height={26} />
        </a>
        <Link href="/" className={`${s.botao} ${s.botaoPapel}`}>
          Voltar ao início
          <img src="/rebel/seta-tinta.svg" alt="" width={26} height={26} />
        </Link>
      </div>
    </div>
  );
}
