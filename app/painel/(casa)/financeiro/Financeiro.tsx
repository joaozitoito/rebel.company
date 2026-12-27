"use client";

import type { CSSProperties, ReactNode } from "react";
import { nomeMes, numeroDia, reais } from "@/lib/formato";
import { somaDias } from "@/lib/horarios";
import type { lerFinanceiro } from "@/lib/painel/dados";
import { PAGOU } from "../Janelas";
import Seta from "../Seta";
import * as s from "../../ui";

type Dados = Awaited<ReturnType<typeof lerFinanceiro>>;

const caixa = "border border-tinta bg-papel-claro px-4 py-3.5 lg:border-[1.5px] lg:px-[18px] lg:py-4";
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export default function Financeiro({ mesAtual, ...f }: Dados & { mesAtual: string }) {
  const primeiro = `${f.mes}-01`;
  const anterior = somaDias(primeiro, -1);
  const atual = f.mes === mesAtual;
  const variacao = f.variacao === null ? null : Math.round(f.variacao * 100);
  const planilha = (texto: string, onde: string) => (
    <a className={`${s.secundario} ${onde}`} href={`/painel/financeiro/planilha?mes=${f.mes}`} download>{texto}</a>
  );
  return (
    <div className="flex flex-col gap-4 p-4 lg:gap-5 lg:px-8 lg:pt-0 lg:pb-10">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 max-lg:w-full max-lg:justify-between">
          <Seta href={`?mes=${anterior.slice(0, 7)}`} rotulo="Mês anterior">‹</Seta>
          <h2 className={`${s.placa} text-2xl lg:text-[26px]`}>{nomeMes(primeiro)} {f.mes.slice(0, 4)}</h2>
          <Seta href={`?mes=${somaDias(primeiro, 31).slice(0, 7)}`} rotulo="Próximo mês">›</Seta>
        </div>
        {planilha("Baixar planilha", "w-auto! max-lg:hidden")}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="flex flex-col gap-1 bg-verde p-[18px] text-papel lg:border-[1.5px] lg:border-tinta lg:bg-papel-claro lg:px-[18px] lg:py-4 lg:text-tinta">
          <h3 className="text-[13px] font-semibold lg:font-normal lg:text-tinta-suave">{atual ? "Faturado até hoje" : "Faturado no mês"}</h3>
          <p className={`${s.placa} text-[52px] lg:text-[30px] lg:text-verde`}>{reais(f.faturado)}</p>
          {variacao !== null && (
            <p className="text-[13px] lg:text-xs lg:text-cinza">
              <b className={variacao < 0 ? "lg:text-vermelho" : "lg:text-verde"}>{variacao > 0 && "+"}{variacao}%</b> que {nomeMes(anterior)}{atual && " no mesmo dia"}
            </p>
          )}
          {f.sinais > 0 && <p className="text-[13px] lg:text-xs lg:text-cinza">inclui {reais(f.sinais)} de sinal de tattoo desmarcada</p>}
        </section>
        <section className={`${caixa} flex flex-col gap-1`}>
          <h3 className="text-[13px] text-tinta-suave">Previsto no mês</h3>
          <p className={`${s.placa} text-[30px]`}>{reais(f.previsto)}</p>
          <p className="text-xs text-cinza">o faturado mais o que está marcado e ainda não foi concluído</p>
        </section>
        <section className={`${caixa} flex flex-col gap-1`}>
          <h3 className="text-[13px] text-tinta-suave">Atendimentos concluídos</h3>
          <p className={`${s.placa} py-1 text-[22px]`}>{f.cortes} de cabelo · {plural(f.tattoos, "tattoo", "tattoos")}</p>
          <p className="text-xs text-cinza">
            <span className={f.faltas ? "font-semibold text-vermelho" : ""}>{plural(f.faltas, "falta", "faltas")}</span>
            {f.planosVendidos > 0 && ` · ${plural(f.planosVendidos, "plano vendido", "planos vendidos")}`}
          </p>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
        <Semanas semanas={f.semanas} />
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-1">
          <Partes titulo="Por pessoa" partes={f.porPessoa} />
          <Partes titulo="Por forma de pagamento" partes={f.porPagamento.map((p) => ({ ...p, nome: PAGOU[p.nome] }))} />
        </div>
      </div>
      {planilha("Baixar planilha do mês", s.soCelular)}
    </div>
  );
}

const FEITO = "bg-verde";
const PREVISTO = "border border-ambar-escuro bg-ambar";

/** Barras deitadas no celular, em pé no computador. O tamanho vai de 0 a 100 em --t. */
function Semanas({ semanas }: Pick<Dados, "semanas">) {
  const maior = Math.max(1, ...semanas.map((x) => x.faturado + x.previsto));
  const tamanho = (n: number) => ({ "--t": (n / maior) * 100 }) as CSSProperties;
  const barra = "w-[calc(var(--t)*1%)] lg:h-[calc(var(--t)*1.8px)] lg:w-14";
  return (
    <section className={`${caixa} flex flex-col gap-3`}>
      <h3 className={`${s.placa} text-xl`}>Faturamento por semana</h3>
      <ul className="flex flex-col gap-2.5 lg:flex-row lg:items-end lg:pt-2.5">
        {semanas.map((x) => (
          <li key={x.de} className="flex flex-wrap items-end justify-between gap-1 lg:min-w-0 lg:flex-1 lg:flex-col lg:flex-nowrap lg:items-center lg:gap-1.5">
            <span className="text-[13px] text-tinta-suave lg:order-3 lg:text-xs">
              <span className="sr-only">Dia </span>{numeroDia(x.de)}{x.ate !== x.de && ` a ${numeroDia(x.ate)}`}
            </span>
            <span className="text-right text-[13px] font-semibold lg:text-center lg:text-xs">
              {(x.faturado > 0 || !x.previsto) && reais(x.faturado)}
              {x.previsto > 0 && <span className="text-ambar-escuro lg:block">{x.faturado > 0 && " + "}{reais(x.previsto)} previsto</span>}
            </span>
            <div aria-hidden className="flex h-2.5 w-full gap-0.5 bg-tinta/8 lg:h-auto lg:min-h-0.5 lg:w-14 lg:flex-col-reverse">
              {x.faturado > 0 && <div className={`${barra} ${FEITO}`} style={tamanho(x.faturado)} />}
              {x.previsto > 0 && <div className={`${barra} ${PREVISTO}`} style={tamanho(x.previsto)} />}
            </div>
          </li>
        ))}
      </ul>
      <p className="flex gap-4 text-xs text-tinta-suave">
        <Legenda cor={FEITO}>já faturado</Legenda>
        <Legenda cor={PREVISTO}>previsto (marcado)</Legenda>
      </p>
    </section>
  );
}

const Legenda = ({ cor, children }: { cor: string; children: ReactNode }) => (
  <span className="flex items-center gap-1.5"><i aria-hidden className={`h-2.5 w-3.5 ${cor}`} />{children}</span>
);

function Partes({ titulo, partes }: { titulo: string; partes: { nome: string; centavos: number }[] }) {
  return (
    <section className={`${caixa} flex flex-col gap-2.5`}>
      <h3 className={`${s.placa} text-xl`}>{titulo}</h3>
      {partes.length === 0 && <p className="text-sm text-tinta-suave">Nada concluído ainda.</p>}
      <ul className="flex flex-col gap-2.5">
        {partes.map((p) => (
          <li key={p.nome} className="flex flex-col gap-1 text-sm">
            <span className="flex justify-between gap-3"><span className="font-medium">{p.nome}</span><b>{reais(p.centavos)}</b></span>
            <span aria-hidden className="h-1.5 bg-tinta/10">
              <span className="block h-full bg-tinta" style={{ width: `${(p.centavos / Math.max(1, partes[0].centavos)) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
