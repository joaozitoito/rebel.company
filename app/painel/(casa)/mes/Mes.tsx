"use client";

import Link from "next/link";
import { useState } from "react";
import { ddmm, horaCurta, nomeMes, numeroDia, reais, semana, semanaLonga } from "@/lib/formato";
import { somaDias } from "@/lib/horarios";
import type { lerAgendaDoMes } from "@/lib/painel/dados";
import Janelas, { type Aberta } from "../Janelas";
import Seta from "../Seta";
import { nivel, resumoDoMes } from "./resumo";
import * as s from "../../ui";

type DoMes = Awaited<ReturnType<typeof lerAgendaDoMes>>;
type Dia = DoMes["dias"][number];

const irPara = (dia: string) => `/painel/cabelo?dia=${dia}`;
const sessao = (d: Dia, id: string) => `/painel/tattoo?dia=${d.dia}&sessao=${id}`;
const livresTexto = (n: number) => (n === 1 ? "1 livre" : `${n} livres`);
// O tamanho muda junto com a cor, pra quem não distingue verde de vermelho.
const COR = { bastante: "w-[25%] bg-verde", poucos: "w-[50%] bg-ambar", lotado: "w-[75%] bg-vermelho", fechado: "" };

export default function Mes(p: DoMes & { faturado: number; previsto: number; agora: Date; hoje: string }) {
  const { mes, dias, hoje } = p;
  const [aberta, abrir] = useState<Aberta | null>(null);
  const [escolhido, setEscolhido] = useState(() => (dias.some((d) => d.dia === hoje) ? hoje : `${mes}-01`));
  const r = resumoDoMes(dias, mes, hoje);
  const primeiro = `${mes}-01`;
  const titulo = `${nomeMes(primeiro)} ${mes.slice(0, 4)}`;
  const setas = [
    <Seta key="antes" href={`?mes=${somaDias(primeiro, -1).slice(0, 7)}`} rotulo="Mês anterior">‹</Seta>,
    <Seta key="depois" href={`?mes=${somaDias(primeiro, 31).slice(0, 7)}`} rotulo="Próximo mês">›</Seta>,
  ];
  const olho = dias.filter((d) => d.dia >= hoje && (d.feriado || ["lotado", "poucos"].includes(nivel(d))));

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-4 p-4 lg:gap-5 lg:px-8 lg:pt-0 lg:pb-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 max-lg:w-full max-lg:justify-between">
            {setas[0]}
            <h2 className={`${s.placa} text-2xl lg:text-[26px]`}>{titulo}</h2>
            {setas[1]}
          </div>
          <div className={`flex gap-2.5 ${s.soComputador}`}>
            <Link className={s.secundario} href="/painel/bloqueios">Bloquear horário</Link>
            <button className={s.primario} onClick={() => abrir({ tipo: "novo", casa: p, dia: escolhido })}>+ Novo horário</button>
          </div>
        </div>

        <Celular {...{ dias, mes, hoje, escolhido }} escolher={setEscolhido} />
        <Detalhes d={dias.find((d) => d.dia === escolhido) ?? dias[0]} hoje={hoje} tatuadores={p.tatuadores} />
        <Computador {...{ dias, mes, hoje }} />
      </div>

      <aside className={s.lateral}>
        <h2 className={`${s.placa} text-xl`}>{nomeMes(primeiro)} em números</h2>
        <dl className={s.numeros}>
          <div><dt>atendimentos de cabelo</dt><dd>{r.atendimentos}</dd></div>
          <div><dt>tatuagens</dt><dd>{r.tattoos}</dd></div>
          <div><dt>pendentes pra aprovar</dt><dd className={r.pendentes ? "!text-ambar-escuro" : ""}>{r.pendentes}</dd></div>
          <div><dt>{hoje.startsWith(mes) ? "faturamento até hoje" : "faturamento"}</dt><dd className="!text-verde">{reais(p.faturado)}</dd></div>
          <div><dt>previsto no mês</dt><dd>{reais(p.previsto)}</dd></div>
        </dl>
        <h2 className={`${s.placa} text-xl`}>Ocupação</h2>
        <dl className={s.numeros}>
          {r.ocupacao.map((b) => (
            <div key={b.id}><dt>{b.nome}</dt><dd>{b.ocupacao === null ? "fechado" : `${Math.round(b.ocupacao * 100)}%`}</dd></div>
          ))}
          <div>
            <dt>{p.tatuadores.map((t) => t.nome).join(" e ") || "Tattoo"}</dt>
            <dd>{r.tattoos === 1 ? "1 tattoo" : `${r.tattoos} tattoos`}</dd>
          </div>
        </dl>
        <h2 className={`${s.placa} text-xl`}>Fique de olho</h2>
        {olho.length === 0 && <p className="-mt-3 text-[13px] text-tinta-suave">Nenhum dia cheio nem feriado pela frente.</p>}
        <dl className={s.numeros}>
          {olho.slice(0, 6).map((d) => (
            <div key={d.dia}>
              <dt>{semana(d.dia)} {ddmm(d.dia)}</dt>
              <Olho d={d} hoje={hoje} />
            </div>
          ))}
        </dl>
        <p className="text-xs text-tinta-suave">
          Agenda do site aberta até {ddmm(p.abertaAte)}. Clientes podem marcar com até {p.janelaDias} dias de antecedência.
        </p>
      </aside>
      <Janelas aberta={aberta} abrir={abrir} agora={p.agora} hoje={hoje} />
    </div>
  );
}

function Olho({ d, hoje }: { d: Dia; hoje: string }) {
  if (d.feriado) return <dd>{d.feriado.nome}{d.feriado.abre === null && ": abre?"}</dd>;
  const livres = d.barbeiros.reduce((n, b) => n + b.livres, 0);
  return livres ? <dd className="!text-ambar-escuro">só {livresTexto(livres)}</dd> : <dd className="!text-vermelho">{d.dia === hoje ? "sem vaga" : "lotado"}</dd>;
}

/** Celular: calendário pequeno; o dia tocado abre logo abaixo. */
function Celular(p: { dias: Dia[]; mes: string; hoje: string; escolhido: string; escolher: (dia: string) => void }) {
  return (
    <div className="lg:hidden">
      <div className="border-[1.5px] border-tinta bg-papel-claro">
        <div className="grid grid-cols-7 bg-tinta py-1.5 text-center text-xs font-bold text-papel" aria-hidden>
          {["S", "T", "Q", "Q", "S", "S", "D"].map((d, i) => <span key={i} className={i === 6 ? "opacity-50" : ""}>{d}</span>)}
        </div>
        <div className="grid grid-cols-7">
          {p.dias.map((d) => {
            const n = nivel(d);
            const passou = d.dia < p.hoje;
            const aqui = d.dia === p.escolhido;
            const aprovar = !passou && d.pendentes > 0;
            return (
              <button
                key={d.dia}
                aria-pressed={aqui}
                aria-label={`${semanaLonga(d.dia)}, ${ddmm(d.dia)}${passou ? "" : `, ${n === "bastante" || n === "poucos" ? `${n} horários livres` : n}`}${aprovar ? ", tem pedido" : ""}`}
                onClick={() => p.escolher(d.dia)}
                className={`relative flex h-[54px] flex-col items-center gap-2.5 border border-[#1111111f] pt-[7px] aria-pressed:bg-tinta aria-pressed:text-papel ${n === "fechado" ? "bg-papel-escuro" : ""} ${d.dia === p.hoje && !aqui ? "outline-2 -outline-offset-2 outline-tinta" : ""}`}
              >
                <span className={`${s.placa} text-[17px] ${aqui ? "" : passou ? "opacity-30" : d.dia.startsWith(p.mes) ? "" : "opacity-60"}`}>{numeroDia(d.dia)}</span>
                {!passou && n !== "fechado" && <span className={`h-1 ${COR[n]} ${aqui && n === "bastante" ? "bg-verde-claro!" : ""}`} />}
                {aprovar && <span className="absolute top-1 right-1 size-2 rounded-full bg-ambar" />}
              </button>
            );
          })}
        </div>
      </div>
      <ul className="mt-4 flex flex-col gap-1.5 text-[13px] text-tinta-suave [&>li]:flex [&>li]:items-center [&>li]:gap-2">
        <li><i className="h-1 w-[10px] bg-verde" /> bastante horário livre</li>
        <li><i className="h-1 w-5 bg-ambar" /> poucos horários livres</li>
        <li><i className="h-1 w-[30px] bg-vermelho" /> lotado</li>
        <li><i className="size-2 rounded-full bg-ambar" /> tem pedido esperando aprovação</li>
      </ul>
    </div>
  );
}

function Detalhes({ d, hoje, tatuadores }: { d: Dia; hoje: string; tatuadores: { nome: string }[] }) {
  const passou = d.dia < hoje;
  return (
    <section className="flex flex-col gap-4 lg:hidden" aria-live="polite">
      <h2 className={`${s.placa} pt-1.5 text-2xl`}>
        {semanaLonga(d.dia)}, {numeroDia(d.dia)}
        {d.dia === hoje && <span className="ml-2 font-sans text-[13px] font-bold tracking-normal text-tinta-suave normal-case">hoje</span>}
      </h2>
      <dl className="flex flex-col gap-2.5 border border-tinta bg-papel-claro px-3.5 py-3 text-sm text-tinta-suave [&_dd]:font-semibold [&_dd]:text-tinta [&>div]:flex [&>div]:justify-between [&>div]:gap-4">
        {d.feriado && <div><dt>Feriado</dt><dd>{d.feriado.nome}</dd></div>}
        {passou ? (
          <div><dt>Cabelo</dt><dd>{atendimentos(d.atendimentos)}</dd></div>
        ) : (
          d.barbeiros.map((b) => (
            <div key={b.id}><dt>{b.nome}</dt><dd>{b.ocupacao === null ? "fechado" : livresTexto(b.livres)}</dd></div>
          ))
        )}
        <div>
          <dt>{tatuadores.map((t) => t.nome).join(" e ") || "Tattoo"}</dt>
          {d.tattoos.length ? (
            <dd className="flex flex-wrap justify-end gap-x-3">
              {d.tattoos.map((t) => <Link key={t.id} href={sessao(d, t.id)} className="underline">tattoo às {horaCurta(t.inicio)}</Link>)}
            </dd>
          ) : <dd className="!font-normal !text-tinta-suave">sem tattoo</dd>}
        </div>
      </dl>
      {!passou && d.pendentes > 0 && (
        <Link href="/painel/pedidos" className={s.aviso}>
          <span>{d.pendentes === 1 ? "1 pedido esperando aprovação" : `${d.pendentes} pedidos esperando aprovação`}</span>
          <span>ver →</span>
        </Link>
      )}
      <Link href={irPara(d.dia)} className={s.primario}>Abrir a agenda do dia</Link>
      {d.tattoos.length > 0 && <Link href={`/painel/tattoo?dia=${d.dia}`} className={s.secundario}>Abrir as tattoos da semana</Link>}
    </section>
  );
}

const atendimentos = (n: number) => (n === 1 ? "1 atendimento" : `${n} atendimentos`);

/** Computador: cada dia mostra as vagas de cada barbeiro, as tattoos e os pedidos. */
function Computador({ dias, mes, hoje }: { dias: Dia[]; mes: string; hoje: string }) {
  return (
    <div className="hidden lg:block">
      <div className="border-[1.5px] border-tinta bg-papel-claro">
        <div className={`grid grid-cols-7 bg-tinta text-[15px] text-papel ${s.placa}`} aria-hidden>
          {dias.slice(0, 7).map((d, i) => <span key={d.dia} className={`px-2.5 py-[9px] ${i === 6 ? "opacity-50" : ""}`}>{semana(d.dia)}</span>)}
        </div>
        <div className="grid grid-cols-7">
          {dias.map((d) => <Casa key={d.dia} d={d} hoje={hoje} fora={!d.dia.startsWith(mes)} />)}
        </div>
      </div>
      <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-tinta-suave">
        <span>a barra mostra quanto do dia já está ocupado:</span>
        <span className="flex items-center gap-1.5"><i className="h-1 w-3 bg-verde" /> bastante vaga</span>
        <span className="flex items-center gap-1.5"><i className="h-1 w-5 bg-ambar" /> poucas</span>
        <span className="flex items-center gap-1.5"><i className="h-1 w-7 bg-vermelho" /> lotado</span>
        <span className={s.etiqueta} data-tom="tinta">Tattoo · 14h</span>
        <span className={s.etiqueta} data-tom="espera">2 pra aprovar</span>
        <span className="text-cinza">toque num dia pra abrir a agenda dele</span>
      </p>
    </div>
  );
}

function Casa({ d, hoje, fora }: { d: Dia; hoje: string; fora: boolean }) {
  const fechado = nivel(d) === "fechado";
  const ehHoje = d.dia === hoje;
  const passou = d.dia < hoje;
  return (
    <div
      className={`relative min-h-[132px] min-w-0 border p-[7px] text-xs has-[>a:focus-visible]:outline-2 hover:outline-2 hover:-outline-offset-2 hover:outline-tinta ${ehHoje ? "border-2 border-tinta bg-papel" : `border-[#1111112e] ${fechado ? "bg-papel-escuro" : ""}`}`}
    >
      <Link
        href={irPara(d.dia)}
        aria-label={`${semanaLonga(d.dia)}, ${ddmm(d.dia)}`}
        aria-describedby={`dia-${d.dia}`}
        className="absolute inset-0"
      />
      <span className={`${s.placa} text-xl ${ehHoje ? "" : fora ? "opacity-35" : ""}`}>{numeroDia(d.dia)}</span>
      {ehHoje && <b className="ml-2 text-[11px]">hoje</b>}
      <div id={`dia-${d.dia}`} className="mt-2 flex flex-col items-start gap-1">
        {d.feriado && <p><b className="block">Feriado</b><span className="text-tinta-suave">{d.feriado.nome}</span></p>}
        {fechado && !d.feriado && !(passou && d.atendimentos) && <span className="text-cinza">fechado</span>}
        {passou && d.atendimentos > 0 && <span className="text-cinza">{atendimentos(d.atendimentos)}</span>}
        {!passou && !fechado && d.barbeiros.map((b) => <Barra key={b.id} b={b} hoje={ehHoje} />)}
        {d.tattoos.map((t) => (
          <Link key={t.id} href={sessao(d, t.id)} className={`${s.etiqueta} relative hover:underline`} data-tom={passou ? "cinza" : "tinta"}>
            Tattoo · {horaCurta(t.inicio)}
          </Link>
        ))}
        {!passou && d.pendentes > 0 && <span className={s.etiqueta} data-tom="espera">{d.pendentes} pra aprovar</span>}
      </div>
    </div>
  );
}

function Barra({ b, hoje }: { b: Dia["barbeiros"][number]; hoje: boolean }) {
  if (b.ocupacao === null) return <span className="text-cinza">{b.nome}: folga</span>;
  const n = nivel({ barbeiros: [b] });
  return (
    <span className="w-full">
      <span className="flex justify-between gap-1">
        <b className="truncate font-semibold">{b.nome}</b>
        <span className={`shrink-0 ${{ lotado: "font-bold text-vermelho", poucos: "font-bold text-ambar-escuro", bastante: "text-verde", fechado: "" }[n]}`}>{b.livres ? livresTexto(b.livres) : hoje ? "sem vaga" : "lotado"}</span>
      </span>
      <span className="block h-1 bg-[#1111111a]">
        <span className={`block h-full ${COR[n]}`} style={{ width: `${b.ocupacao * 100}%` }} />
      </span>
    </span>
  );
}
