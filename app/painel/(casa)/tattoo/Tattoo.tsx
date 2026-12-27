/* eslint-disable @next/next/no-img-element -- foto do cliente, vem do banco */
"use client";

import Link from "next/link";
import { type DragEvent, useState } from "react";
import { ddmm, deAte, haQuanto, hora, horaCurta, numeroDia, semana } from "@/lib/formato";
import { diaLocal, somaDias } from "@/lib/horarios";
import { Erro, useAcao } from "../Janelas";
import Seta from "../Seta";
import JanelasTattoo, {
  type AbertaTattoo, ETAPAS, etiquetas, type Etapa, type Orcamento, type Semana, type Sessao, useMover,
} from "./JanelasTattoo";
import * as s from "../../ui";

type Coluna = { status: Etapa; pedidos: Orcamento[] };
type Props = Semana & { quadro: Coluna[]; agora: Date; hoje: string; sessao?: string | string[] };

const irPara = (dia: string) => `/painel/tattoo?dia=${dia}`;
const novos = (n: number) => (n === 1 ? "1 novo" : `${n} novos`);

export default function Tattoo(p: Props) {
  const { hoje, quadro } = p;
  const sessoes = p.dias.flatMap((d) => d.sessoes);
  // Vindo da Visão do mês, já abre a sessão tocada.
  const [aberta, abrir] = useState<AbertaTattoo | null>(() => {
    const x = sessoes.find((y) => y.id === p.sessao);
    return x ? { tipo: "sessao", x } : null;
  });
  const [aba, setAba] = useState<"semana" | "orcamentos">("semana");
  // Domingo só aparece se tiver sessão.
  const dias = p.dias.filter((d, i) => i < 6 || d.sessoes.length);
  const [de, ate] = [dias[0].dia, dias.at(-1)!.dia];
  const pedidosNovos = quadro[0].pedidos.length;
  const marcar = (dia?: string) => abrir({ tipo: "marcar", dia });
  const soNaAba = (a: typeof aba) => (aba === a ? "" : "max-lg:hidden");
  const botaoAba = "flex flex-1 items-center justify-center gap-1.5 py-2.5 text-sm font-semibold aria-pressed:bg-tinta aria-pressed:text-papel";

  return (
    <div className="flex flex-col gap-4 p-4 lg:gap-5 lg:px-8 lg:pt-0 lg:pb-10">
      <div className="flex border-[1.5px] border-tinta lg:hidden">
        <button className={botaoAba} aria-pressed={aba === "semana"} onClick={() => setAba("semana")}>Semana</button>
        <button className={botaoAba} aria-pressed={aba === "orcamentos"} onClick={() => setAba("orcamentos")}>
          Orçamentos
          {pedidosNovos > 0 && <span className="text-xs font-normal opacity-75">{novos(pedidosNovos)}</span>}
        </button>
      </div>

      <div className={`flex flex-col gap-4 lg:gap-5 ${soNaAba("semana")}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 max-lg:w-full max-lg:justify-between">
            <Seta href={irPara(somaDias(de, -7))} rotulo="Semana anterior">‹</Seta>
            <h2 className={`${s.placa} text-center text-[22px] lg:text-[26px]`}>{deAte(de, ate)}</h2>
            <Seta href={irPara(somaDias(de, 7))} rotulo="Próxima semana">›</Seta>
            <span className={s.soComputador}><Seta href={irPara(hoje)} rotulo="Esta semana">Esta semana</Seta></span>
          </div>
          <div className="flex items-center gap-6 max-lg:hidden">
            <Numero n={sessoes.length}>{sessoes.length === 1 ? "tattoo na semana" : "tattoos na semana"}</Numero>
            <Numero n={p.esperandoSinal} alerta>esperando sinal</Numero>
            <Numero n={pedidosNovos} alerta>{pedidosNovos === 1 ? "pedido novo" : "pedidos novos"}</Numero>
            <Link className={`${s.secundario} !w-auto`} href="/painel/bloqueios">Bloquear horário</Link>
            <button className={`${s.primario} !w-auto`} onClick={() => marcar()}>+ Nova sessão</button>
          </div>
        </div>
        <div
          className="flex flex-col gap-4 lg:grid lg:auto-cols-fr lg:grid-flow-col lg:gap-0 lg:divide-x lg:divide-[#1111112e] lg:border-[1.5px] lg:border-tinta lg:bg-papel-claro"
        >
          {dias.map((d) => (
            <Dia key={d.dia} d={d} bloqueios={p.bloqueios} hoje={hoje} marcar={() => marcar(d.dia)} ver={(x) => abrir({ tipo: "sessao", x })} />
          ))}
        </div>
      </div>

      <div className={soNaAba("orcamentos")}>
        <Quadro quadro={quadro} agora={p.agora} hoje={hoje} abrir={abrir} />
      </div>

      <button className={s.flutuante} onClick={() => marcar()}>+ SESSÃO</button>
      <JanelasTattoo
        aberta={aberta}
        abrir={abrir}
        agora={p.agora}
        hoje={hoje}
        tatuadores={p.tatuadores}
        sinalCentavos={p.sinalCentavos}
        sessoes={sessoes}
        orcamentos={quadro.flatMap((c) => c.pedidos)}
      />
    </div>
  );
}

function Numero({ n, alerta, children }: { n: number; alerta?: boolean; children: string }) {
  return (
    <p className="text-[13px] text-tinta-suave">
      <b className={`${s.placa} mr-1.5 text-2xl ${alerta && n ? "text-ambar-escuro" : "text-tinta"}`}>{n}</b>
      {children}
    </p>
  );
}

function Dia(p: { d: Semana["dias"][number]; bloqueios: Semana["bloqueios"]; hoje: string; marcar: () => void; ver: (x: Sessao) => void }) {
  const { d, hoje } = p;
  const ehHoje = d.dia === hoje;
  const feriado = d.feriado && !d.feriado.abre ? d.feriado : null;
  const bloqueios = p.bloqueios.filter((b) => diaLocal(b.inicio) <= d.dia && diaLocal(new Date(+b.fim - 1)) >= d.dia);
  const diaTodo = (b: (typeof bloqueios)[number]) =>
    (diaLocal(b.inicio) < d.dia || hora(b.inicio) === "00:00") && diaLocal(b.fim) > d.dia;
  const da = !feriado && d.dia >= hoje && !bloqueios.some(diaTodo);
  return (
    <section className={`flex min-w-0 flex-col gap-1.5 lg:min-h-[220px] lg:gap-2.5 lg:px-2.5 lg:pt-3 lg:pb-3.5 ${ehHoje ? "lg:bg-papel" : ""}`}>
      <h3 className={`text-[13px] font-bold ${ehHoje ? "text-tinta" : "text-tinta-suave"}`}>
        <span className="capitalize lg:hidden">{semana(d.dia)} {numeroDia(d.dia)}</span>
        <span className="font-medium max-lg:hidden">
          <b className={`${s.placa} mr-1.5 text-2xl text-tinta`}>{numeroDia(d.dia)}</b>
          {semana(d.dia)}
        </span>
        {ehHoje && " · hoje"}
      </h3>
      {d.sessoes.map((x) => <Cartao key={x.id} x={x} ver={() => p.ver(x)} />)}
      {feriado && <p className="bg-papel-escuro px-3 py-2.5 text-[13px]">Feriado: {feriado.nome}</p>}
      {bloqueios.map((b) => (
        <p key={b.id} className="bg-papel-escuro px-3 py-2.5 text-[13px]">
          {b.motivo ?? "Bloqueado"}{diaTodo(b) ? "" : ` · ${hora(b.inicio)}–${hora(b.fim)}`}
        </p>
      ))}
      {da ? (
        <button className="border border-dashed border-[#11111159] px-3.5 py-2.5 text-left text-sm font-medium text-cinza hover:border-tinta hover:text-tinta lg:px-1 lg:text-center lg:text-xs" onClick={p.marcar}>
          {d.sessoes.length ? "+ marcar outra" : "livre · + marcar sessão"}
        </button>
      ) : (
        !d.sessoes.length && !feriado && !bloqueios.length && <p className="text-[13px] text-cinza">sem tattoo</p>
      )}
    </section>
  );
}

function Cartao({ x, ver }: { x: Sessao; ver: () => void }) {
  const { pedido } = x;
  const borda = x.concluida
    ? "border border-cinza text-cinza border-l-verde!"
    : x.sinalPago
      ? "border border-tinta border-l-verde!"
      : "border-[1.5px] border-dashed border-ambar-escuro [border-left-style:solid]! border-l-ambar!";
  const extra = pedido.sessoesTotal > 1 ? `sessão ${x.numero} de ${pedido.sessoesTotal}` : pedido.primeiraTattoo ? "1ª tattoo" : null;
  return (
    <button className={`${borda} flex w-full items-center gap-3 !border-l-5 bg-papel-claro p-3 text-left lg:flex-col lg:items-start lg:gap-1 lg:py-2.5 lg:pr-2.5`} onClick={ver}>
      <span className={`${s.placa} min-w-10 text-2xl lg:text-lg`}><span className={s.soComputador}>às </span>{horaCurta(x.inicio)}</span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-[3px] text-[13px] lg:w-full">
        <b className="line-clamp-2 max-w-full text-[15px] font-semibold wrap-anywhere lg:text-sm">{pedido.ideia}</b>
        <span>{pedido.cliente.nome}</span>
        {extra && <span className="text-xs">{extra}</span>}
        <span className={s.etiqueta} data-tom={x.concluida ? "feito" : x.sinalPago ? "ok" : "espera"}>
          {x.concluida ? "concluída ✓" : x.sinalPago ? "sinal pago ✓" : "esperando sinal"}
        </span>
      </span>
    </button>
  );
}

const AJUDA: Record<Etapa, string> = {
  NOVO: "Pedidos que chegaram pelo site. Depois de responder, mova pra “Em conversa”.",
  EM_CONVERSA: "Quando fechar o dia, marca a sessão.",
  ESPERANDO_SINAL: "Sessão combinada, falta o sinal cair.",
  MARCADO: "Sinal pago e sessão na agenda. Some daqui na semana seguinte à última sessão.",
};
const QUADRADO: Record<Etapa, string> = { NOVO: "bg-ambar", EM_CONVERSA: "bg-tinta", ESPERANDO_SINAL: "bg-ambar", MARCADO: "bg-verde" };

function Quadro({ quadro, agora, hoje, abrir }: { quadro: Coluna[]; agora: Date; hoje: string; abrir: (x: AbertaTattoo) => void }) {
  const [etapa, setEtapa] = useState<Etapa>("NOVO");
  const [sobre, setSobre] = useState<Etapa | null>(null);
  const { rodar, rodando, erro } = useAcao();
  const mover = useMover(rodar, abrir);
  function solta(e: DragEvent, para: Etapa) {
    e.preventDefault();
    setSobre(null);
    const pedido = quadro.flatMap((c) => c.pedidos).find((x) => x.id === e.dataTransfer.getData("text/plain"));
    if (pedido && pedido.status !== para) mover(pedido, para);
  }
  return (
    <section className="flex flex-col gap-4 lg:gap-5">
      <div className="max-lg:hidden lg:pt-4">
        <h2 className="font-serifa text-[28px] leading-[0.95] font-black">Pedidos de orçamento</h2>
        <p className="mt-1 text-[13px] text-tinta-suave">
          Todo pedido feito no site cai em “Novos pedidos”. Conforme a conversa anda, é só arrastar o cartão pra próxima coluna.
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5 lg:hidden" role="group" aria-label="Etapa">
        {quadro.map((c) => (
          <button key={c.status} aria-pressed={c.status === etapa} onClick={() => setEtapa(c.status)} className={s.pilula}>
            {ETAPAS[c.status]} <span className="font-normal opacity-75">{c.pedidos.length}</span>
          </button>
        ))}
      </div>
      <p className="text-[13px] text-tinta-suave lg:hidden">{AJUDA[etapa]}</p>
      <Erro>{erro}</Erro>
      <div className={`grid items-start gap-4 lg:grid-cols-4 ${rodando ? "opacity-60" : ""}`}>
        {quadro.map((c) => (
          <div
            key={c.status}
            onDragOver={(e) => {
              e.preventDefault();
              setSobre(c.status);
            }}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setSobre(null)}
            onDrop={(e) => solta(e, c.status)}
            className={`flex min-w-0 flex-col gap-4 lg:min-h-32 lg:gap-2.5 lg:bg-papel-escuro lg:px-3 lg:pt-3 lg:pb-3.5 ${c.status === etapa ? "" : "max-lg:hidden"} ${sobre === c.status ? "outline-2 outline-verde" : ""}`}
          >
            <h3 className={`flex items-center gap-2 pb-1 max-lg:hidden ${s.placa} text-lg`}>
              <i className={`size-2.5 shrink-0 ${QUADRADO[c.status]}`} />
              {c.status === "NOVO" ? "Novos pedidos" : ETAPAS[c.status]}
              <span className="font-sans text-[13px] font-semibold tracking-normal text-tinta-suave">{c.pedidos.length}</span>
            </h3>
            {c.pedidos.map((x) => <Pedido key={x.id} x={x} agora={agora} hoje={hoje} abrir={abrir} />)}
            {c.pedidos.length === 0 && <p className="py-2 text-[13px] text-cinza">Nenhum por aqui.</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

function Pedido({ x, agora, hoje, abrir }: { x: Orcamento; agora: Date; hoje: string; abrir: (x: AbertaTattoo) => void }) {
  const sessao = x.semSinal ?? x.sessoes.find((y) => diaLocal(y.inicio) >= hoje) ?? x.sessoes.at(-1);
  const n = sessao ? x.sessoes.findIndex((y) => y.id === sessao.id) + 1 : 0;
  const dia = sessao && diaLocal(sessao.inicio);
  const ver = () => abrir({ tipo: "orcamento", x });
  return (
    <article
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", x.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      className={`flex flex-col gap-2 border border-tinta bg-papel-claro px-3.5 py-3 text-sm text-tinta-suave lg:cursor-grab lg:gap-1.5 lg:p-3 lg:text-[13px] ${x.status === "NOVO" ? "lg:shadow-[3px_3px_0_var(--color-ambar)]" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <b className="text-base font-semibold text-tinta lg:text-sm">{x.cliente.nome}</b>
        <span className="shrink-0 text-xs text-cinza lg:text-[11px]">{dia ? `${semana(dia)} ${ddmm(dia)}` : haQuanto(x.criadoEm, agora)}</span>
      </div>
      <p className="line-clamp-3 wrap-anywhere">{x.ideia}</p>
      {x.foto && x.status === "NOVO" && (
        <a href={x.foto} target="_blank" rel="noreferrer" draggable={false}>
          <img src={x.foto} alt={`Referência de ${x.cliente.nome}`} loading="lazy" draggable={false} className="h-[120px] w-full border border-dashed border-tinta bg-fita object-cover lg:h-16" />
        </a>
      )}
      <Etiquetas textos={[...etiquetas(x), ...(x.sessoesTotal > 1 && n ? [`sessão ${n}/${x.sessoesTotal}`] : [])]} />
      <div className="flex gap-2 pt-1 lg:hidden">
        <a className={`${s.primario} flex-1`} href={x.whatsapp} target="_blank" rel="noreferrer">
          {x.status === "ESPERANDO_SINAL" ? "Cobrar sinal" : "Chamar no WhatsApp"}
        </a>
        <button className={`${s.secundario} !w-auto shrink-0`} onClick={ver}>Mover →</button>
      </div>
      <div className="flex flex-col items-start text-xs font-semibold max-lg:hidden">
        {x.status !== "MARCADO" && (
          <a className="py-1 text-verde underline" href={x.whatsapp} target="_blank" rel="noreferrer" draggable={false}>
            {x.status === "ESPERANDO_SINAL" ? "cobrar sinal no WhatsApp →" : "abrir no WhatsApp →"}
          </a>
        )}
        <button className="py-1 underline" onClick={ver}>ver, mover ou marcar</button>
      </div>
    </article>
  );
}

function Etiquetas({ textos }: { textos: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1 text-xs lg:text-[11px] [&>li]:border [&>li]:border-[#11111159] [&>li]:px-1.5 [&>li]:py-0.5">
      {textos.map((t) => <li key={t} className={t === "1ª tattoo" ? "bg-fita" : ""}>{t}</li>)}
    </ul>
  );
}
