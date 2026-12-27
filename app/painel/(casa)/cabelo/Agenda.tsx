"use client";

import Link from "next/link";
import { useState } from "react";
import { ddmm, duracao, hora, nomeMes, numeroDia, reais, semana, semanaLonga } from "@/lib/formato";
import { somaDias } from "@/lib/horarios";
import type { lerAgendaDoDia } from "@/lib/painel/dados";
import Janelas, { type Aberta } from "../Janelas";
import Pedidos, { type Pendente } from "../Pedidos";
import { caixa, juntaDia, type Linha } from "./dia";
import * as s from "../../ui";

type Dia = Awaited<ReturnType<typeof lerAgendaDoDia>>;
type Agendado = Dia["agendamentos"][number];
type Bloqueio = Dia["bloqueios"][number];

const ORIGEM: Record<string, string> = { WHATSAPP: "marcado no WhatsApp", LIGOU: "ligou", PRESENCIAL: "passou na frente" };
const PX_HORA = 80;

const irPara = (dia: string) => `/painel/cabelo?dia=${dia}`;
const oQue = (a: Agendado) => (a.plano ? `${a.servico.nome} · plano ${a.plano.numero}/${a.plano.total}` : a.servico.nome);

function etiqueta(a: Agendado) {
  if (a.status === "PENDENTE") return { texto: "pra aprovar" };
  if (a.status === "FALTOU") return { texto: "não veio", tom: "cinza" };
  if (a.status === "CONCLUIDO") return { texto: "concluído", tom: "cinza" };
  return ORIGEM[a.origem] ? { texto: ORIGEM[a.origem], tom: "tinta" } : null;
}

/** Cor do cartão: pedido tracejado em vermelho, marcado pela casa em papel mais escuro. */
function cartao(a: Agendado) {
  if (a.status === "PENDENTE") return "border-[1.5px] border-dashed border-vermelho bg-papel-claro [border-left-style:solid]";
  if (a.status === "FALTOU" || a.status === "CONCLUIDO") return "border border-cinza bg-papel-claro text-cinza";
  return a.origem === "SITE" ? "border border-tinta bg-papel-claro" : "border border-tinta-suave bg-fita";
}

export default function Agenda(p: Dia & { pendentes: Pendente[]; agora: Date; hoje: string }) {
  const { dia, hoje, agora, config, resumo } = p;
  const [aberta, abrir] = useState<Aberta | null>(null);
  const n = p.pendentes.length;
  const novo = (profissionalId?: string, h?: string) =>
    abrir({ tipo: "novo", casa: { barbeiros: p.barbeiros, servicos: p.servicos }, dia, profissionalId, hora: h });
  const ver = (a: Agendado) =>
    abrir({
      tipo: "detalhe",
      a,
      aniversario: p.aniversariantes.find((c) => c.id === a.clienteId)?.dia,
      faltasParaCobrar: config.faltasParaCobrar,
    });

  const expediente = config.horarios[new Date(`${dia}T12:00:00Z`).getUTCDay()];
  const fechado = p.feriado ? "Feriado: a casa não abre." : expediente ? null : `Fechado ${dia === hoje ? "hoje" : "nesse dia"}.`;
  const colunas = p.barbeiros.map((b) => ({
    ...b,
    linhas: juntaDia({
      dia,
      agendamentos: p.agendamentos.filter((a) => a.profissionalId === b.id),
      bloqueios: p.bloqueios.filter((x) => !x.profissionalId || x.profissionalId === b.id),
      livres: b.livres,
      almoco: fechado ? null : [config.almocoInicio, config.almocoFim],
    }),
  }));

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-4 p-4 lg:gap-5 lg:px-8 lg:pt-0 lg:pb-8">
        <Semana dia={dia} hoje={hoje} domingo={!!config.horarios[0]} />
        <div className="flex flex-wrap items-center justify-between gap-3 max-lg:hidden">
          <div className="flex items-center gap-3">
            <Seta para={somaDias(dia, -1)} rotulo="Dia anterior">‹</Seta>
            <h2 className="font-placa text-[26px] leading-none font-black tracking-[0.02em] uppercase">
              {semanaLonga(dia)}, {numeroDia(dia)} de {nomeMes(dia)}
            </h2>
            <Seta para={somaDias(dia, 1)} rotulo="Próximo dia">›</Seta>
            <Seta para={hoje} rotulo="Hoje">Hoje</Seta>
          </div>
          <button className={`${s.primario} !w-auto`} onClick={() => novo()}>
            + Novo horário
          </button>
        </div>

        {n > 0 && (
          <Link href="/painel/pedidos" className="flex justify-between bg-vermelho px-3 py-2.5 text-sm font-semibold text-papel xl:hidden">
            <span>{n === 1 ? "1 pedido pra aprovar" : `${n} pedidos pra aprovar`}</span>
            <span>ver →</span>
          </Link>
        )}
        {fechado && <p className="bg-papel-escuro px-3.5 py-2.5 text-sm">{fechado}</p>}

        {/* Celular: lista de horários */}
        {colunas.map((b) => (
          <section key={b.id} className="flex flex-col gap-4 lg:hidden" aria-label={`Agenda: ${b.nome}`}>
            <h2 className="flex items-center justify-center gap-1.5 bg-tinta p-2.5 text-sm font-semibold text-papel">
              Agenda · {b.nome}
              <span className="text-xs font-normal text-fita">{b.livres.length === 1 ? "1 livre" : `${b.livres.length} livres`}</span>
            </h2>
            {b.linhas.length === 0 && <p className={s.vazio}>Nada marcado.</p>}
            <ul className="flex flex-col gap-2">
              {b.linhas.map((l) => (
                <li key={l.id} className="flex gap-2.5">
                  <span className="w-11 shrink-0 text-[13px] font-semibold text-tinta-suave">{hora(l.inicio)}</span>
                  <NaLista l={l} marcar={() => novo(b.id, hora(l.inicio))} ver={ver} />
                </li>
              ))}
            </ul>
          </section>
        ))}

        <Grade {...{ dia, colunas, agora, expediente, ver, novo }} hoje={hoje} />
      </div>

      <aside className="hidden flex-col gap-[22px] border-l border-tinta bg-papel-escuro px-6 py-7 xl:-mt-[106px] xl:flex">
        <h2 className="flex items-center gap-2 font-placa text-[22px] leading-none font-black tracking-[0.02em] uppercase">
          Esperando aprovação
          {n > 0 && <span className="rounded-full bg-vermelho px-[7px] py-1 font-sans text-xs text-papel">{n}</span>}
        </h2>
        <p className="text-xs text-tinta-suave">
          Pedidos do site seguram o horário até alguém aprovar ou recusar. A confirmação abre pronta no WhatsApp.
        </p>
        <Pedidos pendentes={p.pendentes} agora={agora} hoje={hoje} />
        <h2 className="pt-2 font-placa text-[22px] leading-none font-black tracking-[0.02em] uppercase">Resumo do dia</h2>
        <dl className="-mt-3 text-[13px] text-tinta-suave [&_dd]:text-[15px] [&_dd]:font-bold [&_dd]:text-tinta [&>div]:flex [&>div]:justify-between [&>div]:border-t [&>div]:border-tinta [&>div]:pt-2 [&>div]:pb-4">
          <div><dt>horários marcados</dt><dd>{resumo.marcados}</dd></div>
          <div><dt>pendentes</dt><dd>{resumo.pendentes}</dd></div>
          <div><dt>livres</dt><dd>{resumo.livres}</dd></div>
          <div><dt>faturamento previsto</dt><dd>{reais(resumo.previstoCentavos)}</dd></div>
        </dl>
        <h2 className="font-placa text-lg leading-none font-black tracking-[0.02em] uppercase">Aniversariantes da semana</h2>
        <ul className="-mt-3 flex flex-col gap-1.5 text-[13px] text-tinta-suave">
          {p.aniversariantes.map((c) => (
            <li key={c.id}>{c.nome} · {semana(c.dia)} {ddmm(c.dia)}</li>
          ))}
          {p.aniversariantes.length === 0 && <li>Ninguém nos próximos 7 dias.</li>}
        </ul>
      </aside>

      <button
        className="fixed right-4 bottom-[88px] z-10 rounded-full bg-vermelho px-[22px] py-4 font-placa text-lg leading-none font-black tracking-[0.04em] text-papel shadow-[0_6px_16px_#330d0d59] lg:hidden"
        onClick={() => novo()}
      >
        + MARCAR
      </button>
      <Janelas aberta={aberta} abrir={abrir} agora={agora} hoje={hoje} />
    </div>
  );
}

function Seta({ para, rotulo, children }: { para: string; rotulo: string; children: string }) {
  return (
    <Link href={irPara(para)} aria-label={rotulo} className={`${s.secundario} !w-auto`}>
      {children}
    </Link>
  );
}

/** Celular: seg a sáb da semana do dia aberto, com setas pra trocar de semana. */
function Semana({ dia, hoje, domingo }: { dia: string; hoje: string; domingo: boolean }) {
  const doDia = (new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = segunda
  const segunda = somaDias(dia, -doDia);
  const dias = Array.from({ length: domingo || doDia === 6 ? 7 : 6 }, (_, i) => somaDias(segunda, i));
  const seta = "grid w-7 shrink-0 place-items-center text-2xl";
  return (
    <nav aria-label="Dias" className="-mx-2 flex gap-1 lg:hidden">
      <Link href={irPara(somaDias(dia, -7))} aria-label="Semana anterior" className={seta}>‹</Link>
      {dias.map((d) => (
        <Link
          key={d}
          href={irPara(d)}
          aria-label={`${semanaLonga(d)}, ${ddmm(d)}`}
          aria-current={d === dia ? "date" : undefined}
          className={`flex min-w-0 flex-1 flex-col items-center border py-2 text-xs text-tinta-suave aria-[current=date]:bg-tinta aria-[current=date]:text-papel ${d === hoje ? "border-vermelho outline outline-vermelho" : "border-tinta"} bg-papel-claro`}
        >
          {semana(d)}
          <b className="font-placa text-xl leading-none font-black">{numeroDia(d)}</b>
        </Link>
      ))}
      <Link href={irPara(somaDias(dia, 7))} aria-label="Próxima semana" className={seta}>›</Link>
    </nav>
  );
}

type L = Linha<Agendado, Bloqueio>;

function NaLista({ l, marcar, ver }: { l: L; marcar: () => void; ver: (a: Agendado) => void }) {
  if (l.tipo === "almoco")
    return <p className="flex-1 bg-papel-escuro px-3.5 py-2 text-[13px] text-tinta-suave">almoço · até {hora(l.fim)}</p>;
  if (l.tipo === "livre")
    return (
      <button className="flex-1 border border-dashed border-[#11111159] px-3.5 py-3 text-left text-sm font-medium text-cinza" onClick={marcar}>
        livre · + marcar cliente
      </button>
    );
  const base = "flex min-w-0 flex-1 flex-col items-start gap-[3px] !border-l-5 px-3 py-2.5 text-left text-[13px]";
  if (l.tipo === "bloqueio")
    return (
      <div className={`${base} border border-cinza bg-papel-escuro text-tinta-suave`}>
        <span className={s.etiqueta} data-tom="cinza">bloqueado</span>
        <b className="text-[15px] font-semibold">{l.b.motivo ?? "Bloqueado"} até {hora(l.fim)}</b>
        {l.b.criadoPor && `bloqueado por ${l.b.criadoPor}`}
      </div>
    );
  const e = etiqueta(l.a);
  return (
    <button className={`${base} ${cartao(l.a)}`} onClick={() => ver(l.a)}>
      {e && <span className={s.etiqueta} data-tom={e.tom}>{e.texto}</span>}
      <b className="text-[15px] font-semibold">{l.a.cliente.nome}</b>
      {oQue(l.a)} · {duracao((+l.fim - +l.inicio) / 60_000)}
    </button>
  );
}

/** Computador: o dia em colunas, uma por barbeiro. */
function Grade(p: {
  dia: string;
  hoje: string;
  agora: Date;
  expediente?: [string, string];
  colunas: { id: string; nome: string; linhas: L[] }[];
  ver: (a: Agendado) => void;
  novo: (profissionalId: string, hora: string) => void;
}) {
  const { dia, expediente } = p;
  // Vai até uma hora depois de fechar, e estica se alguém foi encaixado fora do expediente.
  const marcados = p.colunas.flatMap((c) => c.linhas.filter((l) => l.tipo === "agendado"));
  const abre = Math.min(Number((expediente?.[0] ?? "09:00").slice(0, 2)), ...marcados.map((l) => Number(hora(l.inicio).slice(0, 2))));
  const fecha = Math.min(24, Math.max(Number((expediente?.[1] ?? "18:00").slice(0, 2)) + 1, ...marcados.map((l) => Number(hora(l.inicio).slice(0, 2)) + 2)));
  const horas = Array.from({ length: fecha - abre }, (_, i) => abre + i);
  const pos = (l: { inicio: Date; fim: Date }) => caixa(l, dia, abre, fecha, PX_HORA);
  const agora = pos({ inicio: p.agora, fim: p.agora });
  return (
    <div className="max-lg:hidden">
      <div className="border-[1.5px] border-tinta bg-papel-claro">
        <div className="flex bg-tinta pl-[51px] text-papel">
          {p.colunas.map((c) => {
            const n = c.linhas.filter((l) => l.tipo === "agendado" && l.a.status !== "FALTOU").length;
            return (
              <h3 key={c.id} className="flex-1 px-4 py-2.5 font-placa text-xl leading-none font-black tracking-[0.02em] uppercase">
                {c.nome}{" "}
                <span className="font-sans text-[11px] font-normal tracking-normal text-fita normal-case">
                  barbeiro · {n === 1 ? "1 horário" : `${n} horários`}
                </span>
              </h3>
            );
          })}
        </div>
        <div className="relative flex" style={{ height: horas.length * PX_HORA }}>
          <div className="w-[51px] shrink-0 border-r border-tinta">
            {horas.map((h) => (
              <div key={h} className="px-1.5 pt-1 text-[11px] font-medium text-tinta-suave" style={{ height: PX_HORA }}>
                {String(h).padStart(2, "0")}:00
              </div>
            ))}
          </div>
          {horas.map((h, i) => (
            <i key={h} aria-hidden>
              {i > 0 && <i className="pointer-events-none absolute inset-x-0 border-t border-tinta" style={{ top: i * PX_HORA }} />}
              <i className="pointer-events-none absolute right-0 left-[51px] border-t border-dashed border-tinta/25" style={{ top: (i + 0.5) * PX_HORA }} />
            </i>
          ))}
          {p.colunas.map((c) => (
            // Clique no vazio é atalho de mouse; pelo teclado, "+ Novo horário".
            <div
              key={c.id}
              className="relative flex-1 cursor-pointer not-last:border-r not-last:border-tinta"
              onClick={(e) => {
                if (e.target !== e.currentTarget) return;
                const min = abre * 60 + Math.floor(((e.clientY - e.currentTarget.getBoundingClientRect().top) / PX_HORA) * 4) * 15;
                p.novo(c.id, [min / 60, min % 60].map((x) => String(Math.trunc(x)).padStart(2, "0")).join(":"));
              }}
            >
              {c.linhas.map((l) => {
                const { top, height } = pos(l);
                if (l.tipo === "livre" || height <= 0) return null;
                // 10 min de sobrancelha dá 13px: ganha altura pra ler e vai pra direita, sem tapar quem vem depois.
                const style = height < 23 ? { top: top + 1, height: 20, left: "50%" } : { top: top + 1, height: height - 3 };
                return <NaGrade key={l.id} l={l} style={style} curto={height < 50} ver={p.ver} />;
              })}
            </div>
          ))}
          {dia === p.hoje && agora.top > 0 && agora.top < horas.length * PX_HORA && (
            <div aria-hidden className="pointer-events-none absolute right-0 left-[46px] flex items-center" style={{ top: agora.top - 5 }}>
              <b className="absolute right-full mr-0.5 bg-papel-claro text-[10px] text-vermelho">{hora(p.agora)}</b>
              <i className="size-2.5 rounded-full bg-vermelho" />
              <i className="h-0.5 flex-1 bg-vermelho/60" />
            </div>
          )}
        </div>
      </div>
      <ul className="mt-5 flex flex-wrap gap-x-[18px] gap-y-1 text-xs text-tinta-suave">
        {[["bg-tinta", "confirmado"], ["bg-vermelho", "pra aprovar (pedido do site)"], ["bg-tinta-suave", "marcado pela casa"], ["bg-cinza", "bloqueado, folga ou já passou"]].map(([cor, texto]) => (
          <li key={cor} className="flex items-center gap-1.5">
            <i className={`size-3 ${cor}`} /> {texto}
          </li>
        ))}
      </ul>
    </div>
  );
}

function NaGrade({ l, style, curto, ver }: { l: Exclude<L, { tipo: "livre" }>; style: { top: number; height: number; left?: string }; curto: boolean; ver: (a: Agendado) => void }) {
  if (l.tipo === "almoco")
    return (
      <div className="riscado absolute inset-x-[5px] grid cursor-default place-items-center" style={style}>
        <span className="border border-[#1111114d] bg-[#f4eee3] px-2 py-[3px] text-[10px] font-semibold tracking-[0.02em] uppercase">
          almoço · {hora(l.inicio)}–{hora(l.fim)}
        </span>
      </div>
    );
  // horário curto (sobrancelha) cabe numa linha só
  const base = `absolute inset-x-[5px] flex overflow-hidden !border-l-5 pl-3 text-left text-xs leading-[1.2] ${curto ? "items-center gap-2 whitespace-nowrap" : "flex-col items-start gap-px pt-[5px]"}`;
  const quando = `${hora(l.inicio)}–${hora(l.fim)}`;
  if (l.tipo === "bloqueio")
    return (
      <div className={`${base} cursor-default border border-cinza bg-papel-escuro text-cinza`} style={style}>
        <span className="flex gap-2">
          {quando} <span className={`${s.etiqueta} !py-0`} data-tom="cinza">bloqueado</span>
        </span>
        <b className="text-sm font-semibold">{l.b.motivo ?? "Bloqueado"}</b>
        {l.b.criadoPor && <span>por {l.b.criadoPor}</span>}
      </div>
    );
  const e = etiqueta(l.a);
  return (
    <button className={`${base} ${cartao(l.a)}`} style={style} onClick={() => ver(l.a)}>
      <span className="flex gap-2">
        {quando}
        {e && <span className={`${s.etiqueta} !py-0`} data-tom={e.tom}>{e.texto}</span>}
      </span>
      <b className="text-sm font-semibold">{l.a.cliente.nome}</b>
      <span>
        {oQue(l.a)}
        {!l.a.plano && ` · ${reais(l.a.valorCentavos ?? l.a.servico.precoCentavos)}`}
      </span>
    </button>
  );
}
