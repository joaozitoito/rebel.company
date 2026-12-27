"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";
import { zap } from "@/lib/casa";
import { ddmm, diaCurto, hora, mostraWhatsapp, nomeMes, reais } from "@/lib/formato";
import type { FormaPagamento } from "@/lib/generated/prisma/enums";
import { diaLocal } from "@/lib/horarios";
import type { lerCasa } from "@/lib/painel/dados";
import { desfazerVenda, venderPlano } from "../../acoes";
import Janelas, { type Aberta, Erro, Janela, Opcoes, PAGOU, STATUS, TOM, useAcao } from "../Janelas";
import Editar, { aniversarioDe, type Cliente } from "./Editar";
import * as s from "../../ui";

type Planos = Awaited<ReturnType<typeof lerCasa>>["planos"];
type Venda = Cliente["vendasPlano"][number];

const mesAno = (d: Date) => `${nomeMes(diaLocal(d)).slice(0, 3)}/${diaLocal(d).slice(0, 4)}`;

export default function Ficha(p: {
  c: Cliente;
  casa: Extract<Aberta, { tipo: "novo" }>["casa"];
  planos: Planos;
  faltasParaCobrar: number;
  agora: Date;
  hoje: string;
  voltar: string;
}) {
  const { c, hoje } = p;
  const [aberta, abrir] = useState<Aberta | null>(null);
  const [janela, setJanela] = useState<"editar" | "vender" | null>(null);
  const [tudo, setTudo] = useState(false);
  const fechar = () => setJanela(null);
  const valendo = c.vendasPlano.find((v) => v.usados < v.cortes);
  const editar = <button className="px-1 py-2 text-[13px] font-semibold underline" onClick={() => setJanela("editar")}>editar</button>;
  const cobrar = c.faltas >= p.faltasParaCobrar && c.faltas > 0;

  return (
    <article aria-label={`Ficha de ${c.nome}`} className="flex flex-col gap-4 max-lg:pb-[70px] xl:w-[340px] xl:shrink-0">
      <header className="flex flex-col gap-2">
        <Link href={p.voltar} className="w-fit py-2 text-sm font-semibold underline xl:text-[13px]">← <span className="xl:hidden">Clientes</span><span className="max-xl:hidden">fechar ficha</span></Link>
        <h2 className={`${s.placa} text-[28px] wrap-anywhere`}>{c.nome}</h2>
        <p className="text-[13px] text-tinta-suave">cliente desde {mesAno(c.criadoEm)} · {c.visitas === 1 ? "1 visita" : `${c.visitas} visitas`}</p>
        <div className="flex flex-wrap gap-1.5">
          {valendo && <span className={s.etiqueta} data-tom="ok">plano {valendo.plano.nome}</span>}
          {c.aniversario && <span className={s.etiqueta} data-tom="tinta">aniversário {diaCurto(c.aniversario)}</span>}
          {cobrar && <span className={s.etiqueta}>cobrar o próximo horário</span>}
          {c.costumaIrCom && <span className={s.etiqueta} data-tom="fita">costuma ir com {c.costumaIrCom}</span>}
        </div>
      </header>

      <Caixa titulo="Dados" acao={editar}>
        <dl className={`${s.ficha} [&>div:first-child]:border-t-0`}>
          <div><dt>WhatsApp</dt><dd>{mostraWhatsapp(c.whatsapp)}</dd></div>
          <div><dt>Aniversário</dt><dd>{aniversarioDe(c) || "—"}</dd></div>
          <div><dt>Faltas</dt><dd className={c.faltas ? "text-vermelho" : ""}>{c.faltas || "nenhuma"}</dd></div>
          {c.observacao && <div className="flex-col gap-1!"><dt>Observação</dt><dd className="text-left! font-normal! whitespace-pre-line wrap-anywhere">{c.observacao}</dd></div>}
        </dl>
      </Caixa>

      <Caixa titulo="Plano">
        {c.vendasPlano.length === 0 && <p className={s.nota}>Nenhum plano ainda.</p>}
        <ul className="divide-y divide-tinta/12">{c.vendasPlano.toReversed().map((v) => <Vendido key={v.id} v={v} />)}</ul>
        <button className={s.secundario} onClick={() => setJanela("vender")}>+ Vender plano</button>
      </Caixa>

      <Caixa titulo="Histórico">
        {c.historico.length === 0 && <p className={s.nota}>Nada marcado ainda.</p>}
        <ul className="divide-y divide-tinta/12">
          {c.historico.slice(0, tudo ? undefined : 6).map((x) => <NoHistorico key={x.id} x={x} hoje={hoje} />)}
        </ul>
        {!tudo && c.historico.length > 6 && (
          <button className="w-fit py-1.5 text-[13px] font-semibold underline" onClick={() => setTudo(true)}>ver os {c.historico.length} ↓</button>
        )}
      </Caixa>

      <div className="flex gap-2 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[calc(72px+var(--selo))] max-lg:z-10 max-lg:border-t max-lg:border-linha max-lg:bg-papel max-lg:px-4 max-lg:py-2.5">
        <button className={s.primario} onClick={() => abrir({ tipo: "novo", casa: p.casa, dia: hoje, cliente: c })}>Marcar horário</button>
        <a className={s.secundario} href={zap(c.whatsapp)} target="_blank" rel="noreferrer">WhatsApp</a>
      </div>

      <Janelas aberta={aberta} abrir={abrir} agora={p.agora} hoje={hoje} />
      {janela === "editar" && <Editar c={c} fechar={fechar} />}
      {janela === "vender" && <Vender c={c} planos={p.planos} fechar={fechar} />}
    </article>
  );
}

function Caixa({ titulo, acao, children }: { titulo: string; acao?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border border-tinta bg-papel-claro px-4 py-3.5">
      <div className="flex min-h-9 items-center justify-between">
        <h3 className={`${s.placa} text-xl`}>{titulo}</h3>
        {acao}
      </div>
      {children}
    </section>
  );
}

/** Verde com saldo, amarelo no último corte, neutro quando acabou. */
function Vendido({ v }: { v: Venda }) {
  const { rodar, rodando, erro } = useAcao();
  const sobra = v.cortes - v.usados;
  return (
    <li className="flex flex-col gap-1 py-2.5 text-[13px] text-tinta-suave">
      <div className="flex items-center justify-between gap-2">
        <b className="text-sm font-semibold text-tinta">{v.plano.nome}</b>
        <span className={s.etiqueta} data-tom={sobra > 1 ? "ok" : sobra === 1 ? "espera" : "cinza"}>
          {sobra > 0 ? `${v.usados} de ${v.cortes} usados` : "acabou"}
        </span>
      </div>
      <span>{reais(v.valorCentavos)} · {PAGOU[v.formaPagamento]} · vendido {ddmm(diaLocal(v.vendidoEm))}/{diaLocal(v.vendidoEm).slice(0, 4)}</span>
      {v.usados === 0 && (
        <button className="w-fit py-1.5 text-[13px] font-semibold text-vermelho underline" disabled={rodando} onClick={() => confirm(`Desfazer a venda do plano ${v.plano.nome}? O valor sai do financeiro.`) && rodar(() => desfazerVenda(v.id))}>
          desfazer venda
        </button>
      )}
      <Erro>{erro}</Erro>
    </li>
  );
}

function NoHistorico({ x, hoje }: { x: Cliente["historico"][number]; hoje: string }) {
  const dia = diaLocal(x.inicio);
  const negativo = !TOM[x.status];
  return (
    <li>
      <Link
        href={x.tattoo ? `/painel/tattoo?dia=${dia}&sessao=${x.id}` : `/painel/cabelo?dia=${dia}`}
        className="flex items-start gap-3 py-2.5 text-[13px] text-tinta-suave hover:bg-fita"
      >
        <span className="w-[52px] shrink-0">
          <b className={`${s.placa} block text-[17px] text-tinta`}>{ddmm(dia)}</b>
          <span className="text-xs">{dia.slice(0, 4) === hoje.slice(0, 4) ? hora(x.inicio) : dia.slice(0, 4)}</span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
          <span className="line-clamp-2 wrap-anywhere">{x.tattoo && "Tattoo: "}{x.oQue} · {x.com}</span>
          <span className={s.etiqueta} data-tom={TOM[x.status]}>{STATUS[x.status]}</span>
        </span>
        <b className={`shrink-0 font-semibold ${x.status === "CONCLUIDO" ? "text-verde" : negativo ? "text-cinza line-through" : ""}`}>
          {x.plano ? `plano ${x.plano.numero}/${x.plano.total}` : x.valorCentavos === null ? "" : reais(x.valorCentavos)}
        </b>
      </Link>
    </li>
  );
}

const FORMAS = Object.entries(PAGOU).filter(([f]) => f !== "PLANO") as [FormaPagamento, string][];

function Vender({ c, planos, fechar }: { c: Cliente; planos: Planos; fechar: () => void }) {
  const [planoId, setPlanoId] = useState(planos[0]?.id);
  const [pagamento, setPagamento] = useState<FormaPagamento>("PIX");
  const { rodar, rodando, erro } = useAcao(fechar);
  const plano = planos.find((x) => x.id === planoId);
  return (
    <Janela titulo="Vender plano" sub={`pra ${c.nome}`} fechar={fechar}>
      <div className={s.janelaCorpo}>
        {plano ? (
          <>
            <Opcoes rotulo="Plano" opcoes={planos.map((x) => [x.id, `${x.nome} · ${reais(x.precoCentavos)}`] as const)} valor={planoId} escolher={setPlanoId} />
            <Opcoes rotulo="Como pagou" opcoes={FORMAS} valor={pagamento} escolher={setPagamento} />
            <p className={s.nota}>
              Entra no faturamento de hoje. Cada corte concluído como “Plano” gasta um dos {plano.cortes}.
              {c.vendasPlano.some((v) => v.usados < v.cortes) && " O plano que já está valendo é gasto primeiro."}
            </p>
            <Erro>{erro}</Erro>
            <button className={s.positivo} disabled={rodando} onClick={() => rodar(() => venderPlano(c.id, plano.id, pagamento))}>
              {rodando ? "Vendendo…" : `Vender · ${reais(plano.precoCentavos)}`}
            </button>
          </>
        ) : (
          <p className="text-sm">Nenhum plano à venda agora.</p>
        )}
      </div>
    </Janela>
  );
}
