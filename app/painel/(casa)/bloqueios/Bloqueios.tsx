"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { diaCurto, hora, periodoFalado } from "@/lib/formato";
import { diaLocal } from "@/lib/horarios";
import type { lerBloqueiosEFeriados } from "@/lib/painel/dados";
import { bloquear, decidirFeriado, desbloquear, quemPega } from "../../acoes";
import { Erro, Opcoes, useAcao } from "../Janelas";
import * as s from "../../ui";

type Tudo = Awaited<ReturnType<typeof lerBloqueiosEFeriados>>;
type Bloqueio = Tudo["bloqueios"][number];
type Feriado = Tudo["feriados"][number];

const CASA = "casa";
const TEMPOS = [["horas", "Só umas horas"], ["dia", "Dia inteiro"], ["dias", "Vários dias"]] as const;
const caixa = "border border-tinta bg-papel-claro px-4 lg:border-[1.5px] lg:px-[18px]";
const linha = "flex flex-col gap-2.5 border-t border-tinta/12 py-3";

export default function Bloqueios({ equipe, bloqueios, feriados, hoje }: Tudo & { hoje: string }) {
  return (
    <div className="flex flex-col gap-4 p-4 lg:gap-5 lg:px-8 lg:pt-0 lg:pb-10 xl:grid xl:grid-cols-[420px_minmax(0,1fr)] xl:items-start">
      <Novo equipe={equipe} hoje={hoje} />
      <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
        <section id="proximos" className={`${caixa} scroll-mt-4`}>
          <h2 className={`${s.placa} py-3.5 text-xl lg:text-[22px]`}>Próximos bloqueios</h2>
          <ul>
            {bloqueios.map((b) => <Bloqueado key={b.id} b={b} />)}
            {bloqueios.length === 0 && <li className={`${linha} text-sm text-tinta-suave`}>Nada bloqueado. A agenda está toda aberta.</li>}
          </ul>
        </section>
        <section className={caixa}>
          <h2 className={`${s.placa} pt-3.5 text-xl lg:text-[22px]`}>Feriados</h2>
          <p className="mt-0.5 pb-3 text-xs text-cinza">A casa abre? Enquanto ninguém decidir, o dia fica fechado no site.</p>
          <ul>
            {feriados.map((f) => <DiaDeFeriado key={f.dia} f={f} />)}
            {feriados.length === 0 && <li className={`${linha} text-sm text-tinta-suave`}>Nenhum feriado nos próximos 90 dias.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Novo({ equipe, hoje }: { equipe: Tudo["equipe"]; hoje: string }) {
  const [quem, setQuem] = useState(equipe[0]?.id ?? CASA);
  const [tempo, setTempo] = useState<(typeof TEMPOS)[number][0]>("horas");
  const [x, setX] = useState({ dia: hoje, ateDia: "", das: "", ate: "", motivo: "" });
  const [marcados, setMarcados] = useState(0);
  const [feito, setFeito] = useState<number | null>(null);
  const { rodar, rodando, erro } = useAcao();
  const campo = (k: keyof typeof x) => ({
    value: x[k],
    onChange: (e: { target: { value: string } }) => { setFeito(null); setX({ ...x, [k]: e.target.value }); },
    className: s.entrada,
  });

  const completo = x.dia && (tempo === "dia" || (tempo === "dias" ? x.ateDia >= x.dia : x.das && x.ate > x.das));
  const { dia, ateDia, das, ate } = x;
  const pedido = () => ({
    profissionalId: quem === CASA ? null : quem,
    dia,
    ...(tempo === "dias" && { ateDia }),
    ...(tempo === "horas" && { das, ate }),
  });

  // Conta quem já está marcado enquanto a pessoa preenche; resposta atrasada é ignorada.
  useEffect(() => {
    let vale = true;
    const espera = setTimeout(async () => {
      const r = completo ? await quemPega(pedido()).catch(() => null) : null;
      if (vale) setMarcados(r?.ok ? r.dados.length : 0);
    }, 300);
    return () => {
      vale = false;
      clearTimeout(espera);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `pedido` sai destes valores
  }, [quem, tempo, dia, ateDia, das, ate]);

  return (
    <form
      className="flex flex-col gap-4 lg:border-[1.5px] lg:border-tinta lg:bg-papel-claro lg:px-[22px] lg:py-5"
      onSubmit={(e) => {
        e.preventDefault();
        rodar(async () => {
          const r = await bloquear({ ...pedido(), motivo: x.motivo });
          if (r.ok) {
            setFeito(r.dados.marcados.length);
            setMarcados(0);
            setX({ dia: hoje, ateDia: "", das: "", ate: "", motivo: "" });
          }
          return r;
        });
      }}
    >
      <h2 className={`${s.placa} ${s.soComputador} text-2xl`}>Novo bloqueio</h2>
      <Opcoes rotulo="De quem?" opcoes={[...equipe.map((p) => [p.id, p.nome] as const), [CASA, "A casa toda"]]} valor={quem} escolher={setQuem} />
      <Opcoes rotulo="Quanto tempo?" opcoes={TEMPOS} valor={tempo} escolher={setTempo} />
      <div className="grid grid-cols-2 gap-2.5">
        <Campo rotulo={tempo === "dias" ? "Do dia" : "Dia"} largo={tempo !== "dias"}><input type="date" required min={hoje} {...campo("dia")} /></Campo>
        {tempo === "dias" && <Campo rotulo="Até o dia"><input type="date" required min={x.dia || hoje} {...campo("ateDia")} /></Campo>}
        {tempo === "horas" && (
          <>
            <Campo rotulo="Das"><input type="time" required {...campo("das")} /></Campo>
            <Campo rotulo="Até"><input type="time" required {...campo("ate")} /></Campo>
          </>
        )}
      </div>
      <Campo rotulo="Motivo (só a equipe vê)"><input maxLength={120} autoComplete="off" placeholder="médico, curso, viagem…" {...campo("motivo")} /></Campo>
      <div role="status" className="empty:hidden">
        {marcados > 0 && (
          <p className="bg-ambar px-3 py-2.5 text-sm">
            <b>Já tem {marcados === 1 ? "1 cliente marcado" : `${marcados} clientes marcados`} aí.</b> Depois de bloquear, o painel mostra quem é pra tu remarcar pelo WhatsApp.
          </p>
        )}
        {feito !== null && marcados === 0 && (
          <p className="border-l-4 border-verde bg-verde-claro px-3 py-2.5 text-sm">
            <b className="text-verde">Bloqueado.</b> {feito > 0 && <a href="#proximos" className="font-semibold underline">Falta remarcar {feito === 1 ? "1 cliente" : `${feito} clientes`} ↓</a>}
          </p>
        )}
      </div>
      <Erro>{erro}</Erro>
      <button className={s.primario} disabled={rodando}>{rodando ? "Bloqueando…" : "Bloquear horário"}</button>
    </form>
  );
}

const Campo = ({ rotulo, largo, children }: { rotulo: string; largo?: boolean; children: ReactNode }) => (
  <label className={`${s.campo} ${largo ? "col-span-2" : ""}`}>
    <span className={s.rotulo}>{rotulo}</span>
    {children}
  </label>
);

function Bloqueado({ b }: { b: Bloqueio }) {
  const { rodar, rodando, erro } = useAcao();
  const quem = b.profissional?.nome ?? "A casa toda";
  const quando = periodoFalado(b);
  return (
    <li className={linha}>
      <div className="flex items-center gap-3.5">
        <div className="min-w-0 flex-1 lg:flex lg:gap-3.5">
          <b className="text-sm font-semibold lg:w-[110px] lg:shrink-0">{quem}</b>
          <div className="min-w-0">
            <p className="text-sm">{quando}</p>
            <p className="text-xs wrap-anywhere text-cinza">{[b.motivo, b.criadoPor && `por ${b.criadoPor}`].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <button
          className={`${s.secundario} w-auto! shrink-0 text-vermelho`}
          disabled={rodando}
          aria-label={`Remover bloqueio: ${quem}, ${quando}`}
          onClick={() => confirm(`Remover o bloqueio de ${quem} (${quando})? O horário volta a abrir no site.`) && rodar(() => desbloquear(b.id))}
        >
          Remover
        </button>
      </div>
      <Remarcar marcados={b.marcados} />
      <Erro>{erro}</Erro>
    </li>
  );
}

function DiaDeFeriado({ f }: { f: Feriado }) {
  const { rodar, rodando, erro } = useAcao();
  return (
    <li className={linha}>
      <div className="flex items-center gap-3.5">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3.5 gap-y-1 text-sm">
          <b className="font-semibold lg:w-[110px]">{diaCurto(f.dia)}</b>
          <span className="text-tinta-suave">{f.nome}</span>
          {f.abre === null && <span className={s.etiqueta} data-tom="espera">decidir</span>}
        </div>
        <div role="group" aria-label={`${f.nome}: a casa abre?`} className="flex shrink-0 border-[1.5px] border-tinta [&>button]:min-h-11 [&>button]:px-3 [&>button]:text-[13px] [&>button]:font-semibold lg:[&>button]:min-h-8">
          <button className="aria-pressed:bg-verde aria-pressed:text-papel" aria-pressed={f.abre === true} disabled={rodando} onClick={() => rodar(() => decidirFeriado(f.dia, true))}>Abre</button>
          <button className="aria-pressed:bg-tinta aria-pressed:text-papel" aria-pressed={f.abre === false} disabled={rodando} onClick={() => rodar(() => decidirFeriado(f.dia, false))}>Fecha</button>
        </div>
      </div>
      <Remarcar marcados={f.marcados} />
      <Erro>{erro}</Erro>
    </li>
  );
}

/** Quem continua marcado num horário fechado. Some da lista quando for remarcado ou desmarcado na agenda. */
function Remarcar({ marcados }: { marcados: Bloqueio["marcados"] }) {
  if (!marcados.length) return null;
  return (
    <div className="border-l-4 border-ambar bg-papel px-3 py-2">
      <p className="text-[13px] font-semibold text-ambar-escuro">Falta remarcar {marcados.length === 1 ? "1 cliente" : `${marcados.length} clientes`}</p>
      <ul className="divide-y divide-tinta/12">
        {marcados.map((m) => {
          const dia = diaLocal(m.inicio);
          return (
            <li key={m.id} className="flex items-center gap-3 py-1.5 text-[13px]">
              <Link className="min-w-0 flex-1 py-1 hover:underline" href={m.tipo === "tattoo" ? `/painel/tattoo?dia=${dia}&sessao=${m.id}` : `/painel/cabelo?dia=${dia}`}>
                <b className="block font-semibold">{m.nome}</b>
                <span className="line-clamp-1 text-tinta-suave">{diaCurto(dia)} às {hora(m.inicio)} · {m.oQue}</span>
              </Link>
              <a className="shrink-0 py-3 font-semibold text-verde underline" href={m.whatsapp} target="_blank" rel="noreferrer">WhatsApp</a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
