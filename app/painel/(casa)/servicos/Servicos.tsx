"use client";

import { type ReactNode, useState } from "react";
import { diasDaSemana } from "@/lib/formato";
import { salvarCasa } from "../../acoes";
import { Erro, useAcao } from "../Janelas";
import { EditarPessoa, EditarPlano, EditarServico } from "./Editores";
import { type Casa, paraSalvar, paraTela, type Tela } from "./tela";
import * as s from "../../ui";

type Lista = "servicos" | "planos" | "equipe";
type Textos = { [K in keyof Tela["config"]]: Tela["config"][K] extends string ? K : never }[keyof Tela["config"]];

const NOVO: { [L in Lista]: Tela[L][number] } = {
  servicos: { id: undefined, nome: "", duracaoMin: "45", preco: "", ativoSite: true },
  planos: { id: undefined, nome: "", inclui: "", cortes: "4", preco: "", ativo: true },
  equipe: { id: undefined, nome: "", funcao: "BARBEIRO", whatsapp: "", diasTrabalho: [1, 2, 3, 4, 5, 6], ativo: true },
};
const caixinha = "border border-tinta/50 bg-papel text-base font-semibold focus-within:border-tinta lg:text-sm lg:font-medium";
const hora = `${caixinha} min-h-11 px-2 lg:min-h-9 max-lg:[&::-webkit-calendar-picker-indicator]:hidden`;
const linha = "flex min-h-[60px] items-center gap-2.5 border-t border-tinta/12 py-2 lg:min-h-0 lg:py-2.5";

export default function Servicos({ casa }: { casa: Casa }) {
  const [salvo, setSalvo] = useState(() => paraTela(casa));
  const [tela, setTela] = useState(salvo);
  const [editando, setEditando] = useState<{ lista: Lista; i: number } | null>(null);
  const { rodar, rodando, erro } = useAcao();
  const [deuCerto, setDeuCerto] = useState(false);
  const mudou = JSON.stringify(tela) !== JSON.stringify(salvo);

  const troca = (parte: Partial<Tela>) => {
    setDeuCerto(false);
    setTela({ ...tela, ...parte });
  };
  const muda = <L extends Lista>(lista: L, i: number, parte: Partial<Tela[L][number]>) =>
    troca({ [lista]: tela[lista].toSpliced(i, 1, { ...(tela[lista][i] ?? NOVO[lista]), ...parte } as never) });
  const c = tela.config;
  const config = (k: Textos) => ({ value: c[k], onChange: (e: { target: { value: string } }) => troca({ config: { ...c, [k]: e.target.value } }) });

  /** Tudo que a janela de uma linha precisa. Índice depois do fim = linha nova. */
  const janela = <L extends Lista>(lista: L) => {
    if (editando?.lista !== lista) return null;
    const { i } = editando;
    const x = (tela[lista][i] ?? NOVO[lista]) as Tela[L][number];
    const fechar = () => setEditando(null);
    return {
      x,
      fechar,
      guardar: (novo: Tela[L][number]) => { muda(lista, i, novo); fechar(); },
      tirar: !x.id && tela[lista][i] ? () => { troca({ [lista]: tela[lista].toSpliced(i, 1) }); fechar(); } : undefined,
    };
  };
  const [servico, plano, pessoa] = [janela("servicos"), janela("planos"), janela("equipe")];
  const abre = (lista: Lista, i = tela[lista].length) => () => setEditando({ lista, i });
  const recebe = tela.equipe.find((x) => x.ativo && x.funcao === "TATUADOR" && x.whatsapp);

  return (
    <>
      <form
        className="flex flex-col gap-4 p-4 pb-[90px] lg:gap-5 lg:px-8 lg:pt-0 lg:pb-0"
        onSubmit={(e) => {
          e.preventDefault();
          rodar(async () => {
            const r = await salvarCasa(paraSalvar(tela));
            if (r.ok) {
              const nova = paraTela(r.dados);
              setSalvo(nova);
              setTela(nova);
              setDeuCerto(true);
            }
            return r;
          });
        }}
      >
        <div className="flex flex-col gap-4 lg:gap-5 xl:grid xl:grid-cols-[minmax(0,1fr)_400px] xl:items-start">
          <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
            <Caixa titulo="Barbearia" sub="desligado sai do site, mas a casa ainda marca" novo="serviço" abrir={abre("servicos")}>
              {tela.servicos.map((x, i) => (
                <li key={x.id ?? i} className={linha}>
                  <Nome apagado={!x.ativoSite} nome={x.nome} sub={`${x.duracaoMin} min`} subSoCelular abrir={abre("servicos", i)} />
                  <span className={s.soComputador}>
                    <Numero rotulo={`Duração de ${x.nome}`} depois="min" min={5} max={480} value={x.duracaoMin} onChange={(e) => muda("servicos", i, { duracaoMin: e.target.value })} />
                  </span>
                  <Preco nome={x.nome} valor={x.preco} mudar={(preco) => muda("servicos", i, { preco })} />
                  <Liga rotulo={`${x.nome} no site`} ligado={x.ativoSite} mudar={(ativoSite) => muda("servicos", i, { ativoSite })} />
                </li>
              ))}
            </Caixa>
            <Caixa titulo="Planos do mês" sub="desligado sai do site e não dá mais pra vender" novo="plano" abrir={abre("planos")}>
              {tela.planos.map((x, i) => (
                <li key={x.id ?? i} className={linha}>
                  <Nome apagado={!x.ativo} nome={x.nome} sub={x.inclui} abrir={abre("planos", i)} />
                  <Preco nome={x.nome} valor={x.preco} mudar={(preco) => muda("planos", i, { preco })} />
                  <Liga rotulo={`${x.nome} no site`} ligado={x.ativo} mudar={(ativo) => muda("planos", i, { ativo })} />
                </li>
              ))}
            </Caixa>
            <Caixa titulo="Tatuagem" sub="o valor é combinado com o tatuador">
              <Regra rotulo="Sinal pra garantir a sessão">
                <Numero rotulo="Sinal em reais" antes="R$" opcional placeholder="a definir" min={0} max={100000} step="0.01" inputMode="decimal" {...config("sinal")} />
              </Regra>
              <Regra rotulo="Parcelamento no cartão">
                <Numero rotulo="Parcelas no cartão" antes="até" depois="x" min={2} max={12} {...config("parcelasMax")} />
              </Regra>
              <Regra rotulo="Orçamentos vão para">
                <b className="text-right text-sm font-semibold">{recebe ? `WhatsApp de ${recebe.nome}` : <span className="text-vermelho">ninguém</span>}</b>
              </Regra>
            </Caixa>
          </div>

          <div className="flex min-w-0 flex-col gap-4 lg:gap-5">
            <Caixa titulo="Horário da casa" sub="sem almoço? põe a mesma hora nos dois">
              {([["Seg a sex", "semanaAbre", "semanaFecha"], ["Sábado", "sabadoAbre", "sabadoFecha"], ["Almoço", "almocoInicio", "almocoFim"]] as const).map(([rotulo, de, ate]) => (
                <Regra key={rotulo} rotulo={rotulo}>
                  <input type="time" required aria-label={`${rotulo}: das`} className={hora} {...config(de)} />
                  –
                  <input type="time" required aria-label={`${rotulo}: até`} className={hora} {...config(ate)} />
                </Regra>
              ))}
              <Regra rotulo="Domingo e feriado"><span className="text-sm text-cinza">fechado</span></Regra>
            </Caixa>
            <Caixa titulo="Regras" sub="valem pra quem marca pelo site">
              <Regra rotulo="Antecedência mínima"><Numero rotulo="Antecedência mínima em dias" depois={c.antecedenciaMinDias === "1" ? "dia" : "dias"} min={0} max={30} {...config("antecedenciaMinDias")} /></Regra>
              <Regra rotulo="Agenda aberta até"><Numero rotulo="Agenda aberta até, em dias" depois="dias" min={1} max={180} {...config("janelaDias")} /></Regra>
              <Regra rotulo="Tolerância de atraso"><Numero rotulo="Tolerância de atraso em minutos" depois="min" min={0} max={60} {...config("toleranciaMin")} /></Regra>
              <Regra rotulo="Faltas antes de cobrar"><Numero rotulo="Faltas antes de cobrar" min={1} max={20} {...config("faltasParaCobrar")} /></Regra>
              <Regra rotulo="Pedido do site precisa de aprovação">
                <Liga rotulo="Pedido do site precisa de aprovação" ligado={c.precisaAprovacao} mudar={(precisaAprovacao) => troca({ config: { ...c, precisaAprovacao } })} />
              </Regra>
              <Regra rotulo="Pedido pendente segura o horário"><span className="text-sm text-cinza">sempre</span></Regra>
            </Caixa>
            <Caixa titulo="Equipe" novo="pessoa" abrir={abre("equipe")}>
              {tela.equipe.map((x, i) => (
                <li key={x.id ?? i} className={linha}>
                  <Nome apagado={!x.ativo} nome={x.nome} sub={`${x.funcao === "TATUADOR" ? "tatuador" : "barbeiro"} · ${x.ativo ? diasDaSemana(x.diasTrabalho) : "fora da equipe"}`} abrir={abre("equipe", i)} />
                </li>
              ))}
            </Caixa>
          </div>
        </div>

        {/* No computador a barra gruda embaixo: dá pra salvar de qualquer altura da página. */}
        <div className="fixed inset-x-0 bottom-[calc(72px+var(--selo))] z-10 flex flex-col gap-2 border-t border-linha bg-papel px-4 py-2.5 lg:sticky lg:bottom-0 lg:-mx-8 lg:flex-row lg:items-center lg:justify-end lg:gap-4 lg:px-8">
          <Erro>{erro}</Erro>
          <p role="status" className="text-[13px] font-semibold empty:hidden">
            {mudou ? <span className={s.etiqueta} data-tom="espera">tem mudança sem salvar</span> : deuCerto && <span className={s.etiqueta} data-tom="ok">salvo · já tá no site</span>}
          </p>
          <button className={`${mudou ? s.primario : s.secundario} lg:w-auto!`} disabled={rodando || !mudou}>{rodando ? "Salvando…" : "Salvar alterações"}</button>
        </div>
      </form>
      {servico && <EditarServico {...servico} />}
      {plano && <EditarPlano {...plano} />}
      {pessoa && <EditarPessoa {...pessoa} />}
    </>
  );
}

function Caixa(p: { titulo: string; sub?: string; novo?: string; abrir?: () => void; children: ReactNode }) {
  return (
    <section className="border border-tinta bg-papel-claro px-4 pt-3.5 pb-1.5 lg:border-[1.5px]">
      <div className="flex min-h-11 items-center justify-between gap-2 pb-2">
        <div>
          <h2 className={`${s.placa} text-xl lg:text-[22px]`}>{p.titulo}</h2>
          {p.sub && <p className="mt-0.5 text-xs text-cinza">{p.sub}</p>}
        </div>
        {p.abrir && <button type="button" className="min-h-11 shrink-0 border-tinta text-[13px] font-semibold underline lg:min-h-10 lg:border-[1.5px] lg:px-3.5 lg:no-underline" onClick={p.abrir}>+ {p.novo}</button>}
      </div>
      <ul>{p.children}</ul>
    </section>
  );
}

function Nome(p: { nome: string; sub: string; subSoCelular?: boolean; apagado: boolean; abrir: () => void }) {
  return (
    <button type="button" className="group min-h-11 min-w-0 flex-1 text-left lg:min-h-9" aria-label={`Editar ${p.nome}`} onClick={p.abrir}>
      <b className={`block text-[15px] leading-tight font-semibold wrap-anywhere group-hover:underline lg:text-sm ${p.apagado ? "text-cinza" : ""}`}>
        {p.nome} <span className="font-normal text-cinza" aria-hidden>✎</span>
      </b>
      <span className={`text-xs text-tinta-suave ${p.subSoCelular ? s.soCelular : ""}`}>{p.sub}</span>
    </button>
  );
}

const Regra = ({ rotulo, children }: { rotulo: string; children: ReactNode }) => (
  <li className={linha}>
    <span className="min-w-0 flex-1 text-sm">{rotulo}</span>
    {children}
  </li>
);

function Numero({ rotulo, antes, depois, opcional, ...input }: { rotulo: string; antes?: string; depois?: string; opcional?: boolean } & React.ComponentProps<"input">) {
  return (
    <label className={`${caixinha} flex min-h-11 w-[108px] shrink-0 items-center gap-1 px-2.5 lg:min-h-9`}>
      {antes && <span aria-hidden>{antes}</span>}
      <input type="number" inputMode="numeric" required={!opcional} aria-label={rotulo} className="w-full min-w-0 [appearance:textfield] bg-transparent outline-none placeholder:font-normal placeholder:text-cinza [&::-webkit-inner-spin-button]:appearance-none" {...input} />
      {depois && <span className="font-normal text-tinta-suave" aria-hidden>{depois}</span>}
    </label>
  );
}

const Preco = (p: { nome: string; valor: string; mudar: (v: string) => void }) => (
  <Numero rotulo={`Preço de ${p.nome}`} antes="R$" min={0} max={100000} step="0.01" inputMode="decimal" value={p.valor} onChange={(e) => p.mudar(e.target.value)} />
);

const Liga = (p: { rotulo: string; ligado: boolean; mudar: (v: boolean) => void }) => (
  <button
    type="button"
    role="switch"
    aria-checked={p.ligado}
    aria-label={p.rotulo}
    className="group grid min-h-11 shrink-0 place-items-center lg:min-h-9"
    onClick={() => p.mudar(!p.ligado)}
  >
    <span className="flex h-6 w-11 rounded-full bg-cinza/40 p-[3px] transition-colors group-aria-checked:bg-verde">
      <span className="size-[18px] rounded-full bg-papel-claro transition-transform group-aria-checked:translate-x-5" />
    </span>
  </button>
);
