/* eslint-disable @next/next/no-img-element -- SVGs do Figma (papel, fita, seta) */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Header from "@/components/Header";
import { db } from "@/lib/db";
import { ddmm, hora, reais, semana } from "@/lib/formato";
import { diaLocal } from "@/lib/horarios";
import Muro from "../../Muro";
import s from "../../agendar.module.css";

export const metadata: Metadata = { title: "Quase lá · Rebel.co", robots: { index: false } };

const STATUS: Record<string, string> = {
  PENDENTE: "pendente",
  CONFIRMADO: "confirmado",
  CONCLUIDO: "concluído",
  CANCELADO: "cancelado",
  RECUSADO: "recusado",
  FALTOU: "não veio",
};

export default function ConfirmadoPage({ params }: PageProps<"/agendar/confirmado/[id]">) {
  return (
    <>
      <Header />
      <Muro palavra="Valeu" fundo="recibo">
        <Suspense fallback={<p className={s.carregandoPagina}>Buscando tua comanda…</p>}>
          <Comanda params={params} />
        </Suspense>
      </Muro>
    </>
  );
}

async function Comanda({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [ag, config] = await Promise.all([
    db.agendamento.findUnique({ where: { id }, include: { servico: true, profissional: true } }),
    db.configCasa.findUniqueOrThrow({ where: { id: 1 } }),
  ]);
  if (!ag) notFound();

  const dia = diaLocal(ag.inicio);
  const quando = `${semana(dia)} ${ddmm(dia)} · ${hora(ag.inicio)}`;
  const comanda = String(ag.numero).padStart(4, "0");
  // Sem o nome: quem agenda com o número de outra pessoa não pode descobrir como ela se chama.
  const mensagem =
    `Oi! Pedi um horário pelo site: ${ag.servico.nome} com ${ag.profissional.nome}, ` +
    `${quando.replace(" · ", " às ")}. Comanda nº ${comanda}.`;
  const whatsapp = `https://wa.me/${config.whatsappCasa}?text=${encodeURIComponent(mensagem)}`;

  return (
    <div className={s.quaseLa}>
      <div>
        <h1 className={s.quaseTitulo}>
          Quase
          <br />
          lá.
        </h1>
        <div className={s.acoes}>
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={`${s.botao} ${s.botaoTinta}`}>
            Falar no WhatsApp
            <img src="/rebel/seta.svg" alt="" width={26} height={26} />
          </a>
          <Link href="/" className={`${s.botao} ${s.botaoPapel}`}>
            Voltar ao início
            <img src="/rebel/seta-tinta.svg" alt="" width={26} height={26} />
          </Link>
        </div>
      </div>

      <section className={s.recibo} aria-label="Comanda">
        <img src="/rebel/papel-recibo.svg" alt="" className={s.papelRecibo} />
        <img src="/rebel/fita.svg" alt="" className={`${s.fita} ${s.fitaComanda}`} />
        <div className={s.reciboConteudo}>
          <p className={s.reciboTopo}>
            Comanda nº {comanda} · {STATUS[ag.status]}
          </p>
          <p className={s.reciboQuando}>{quando}</p>
          <dl className={s.linhas} style={{ gap: 10 }}>
            <div className={s.linha}>
              <dt>serviço</dt>
              <dd>{ag.servico.nome}</dd>
            </div>
            <div className={s.linha}>
              <dt>com</dt>
              <dd>{ag.profissional.nome}</dd>
            </div>
            <div className={s.linha}>
              <dt>onde</dt>
              <dd>Padre Anchieta, 2144</dd>
            </div>
            <div className={s.linha}>
              <dt>total</dt>
              <dd className={s.total}>{reais(ag.valorCentavos ?? ag.servico.precoCentavos)}</dd>
            </div>
          </dl>
          <p className={s.aviso}>
            {ag.status === "PENDENTE" && "Horário guardado até a gente confirmar pelo WhatsApp · "}tolerância de {config.toleranciaMin} min · a partir
            da {config.faltasParaCobrar}ª falta, o horário é cobrado.
          </p>
        </div>
      </section>
    </div>
  );
}
