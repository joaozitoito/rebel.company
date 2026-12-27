/* eslint-disable @next/next/no-img-element -- foto do cliente, vem do banco */
"use client";

import { useState } from "react";
import { zap } from "@/lib/casa";
import { diaCurto, diaFalado, duracao, hora, mostraWhatsapp, reais } from "@/lib/formato";
import type { FormaPagamento } from "@/lib/generated/prisma/enums";
import { diaLocal } from "@/lib/horarios";
import { CORES, LOCAIS, TAMANHOS, VEZES } from "@/lib/orcamento";
import type { lerOrcamentos, lerSemanaDeTattoo } from "@/lib/painel/dados";
import { encolher } from "@/lib/foto";
import { anexarImagem, cancelarSessao, concluirSessao, marcarSessao, moverPedido, remarcarSessao, sinalPago, tirarImagem } from "../../acoes";
import { CampoCliente, Erro, FALTA_CLIENTE, Janela, NINGUEM, Opcoes, PAGOU, quemE, useAcao } from "../Janelas";
import * as s from "../../ui";

export type Semana = Awaited<ReturnType<typeof lerSemanaDeTattoo>>;
export type Sessao = Semana["dias"][number]["sessoes"][number];
type Coluna = Awaited<ReturnType<typeof lerOrcamentos>>[number];
export type Etapa = Coluna["status"];
export type Orcamento = Coluna["pedidos"][number];
/** O que "Nova sessão" precisa saber do orçamento: serve o do quadro e o de uma sessão da semana. */
type Trabalho = Pick<Orcamento, "id" | "ideia" | "sessoesTotal"> & { cliente: { nome: string }; sessoes: unknown[] };

export const ETAPAS: Record<Etapa, string> = {
  NOVO: "Novos",
  EM_CONVERSA: "Em conversa",
  ESPERANDO_SINAL: "Esperando sinal",
  MARCADO: "Marcados",
};

export type AbertaTattoo =
  | { tipo: "marcar"; dia?: string; trabalho?: Trabalho }
  | { tipo: "sessao" | "remarcar"; x: Sessao }
  | { tipo: "orcamento"; x: Orcamento };

export const etiquetas = (x: Pick<Orcamento, "localCorpo" | "tamanho" | "colorida" | "primeiraTattoo">) => [
  x.localCorpo,
  x.tamanho,
  x.colorida ? "Colorida" : "P&B",
  ...(x.primeiraTattoo ? ["1ª tattoo"] : []),
];

/** Muda de etapa. "Marcados" quer dizer sinal pago e sessão na agenda: sem sessão, abre pra marcar uma. */
export function useMover(rodar: ReturnType<typeof useAcao>["rodar"], abrir: (x: AbertaTattoo) => void) {
  return (x: Orcamento, para: Etapa) => {
    const { semSinal } = x;
    if (para !== "MARCADO") return rodar(() => moverPedido(x.id, para));
    if (!x.sessoes.length) return abrir({ tipo: "marcar", trabalho: x });
    if (!semSinal) return rodar(() => moverPedido(x.id, para));
    if (confirm(`O sinal de ${x.cliente.nome} já caiu?`)) rodar(() => sinalPago(semSinal.id));
  };
}

type Props = {
  aberta: AbertaTattoo | null;
  abrir: (x: AbertaTattoo | null) => void;
  agora: Date;
  hoje: string;
  tatuadores: { id: string; nome: string }[];
  sessoes: Sessao[];
  orcamentos: Orcamento[];
  sinalCentavos: number | null;
};

export default function JanelasTattoo(p: Props) {
  const { aberta, hoje, agora, abrir } = p;
  if (!aberta) return null;
  const fechar = () => abrir(null);
  if (aberta.tipo === "marcar")
    return <Marcar {...aberta} hoje={hoje} tatuadores={p.tatuadores} orcamentos={p.orcamentos} fechar={fechar} />;
  // Pega sempre a versão mais nova: ao anexar uma foto, ela aparece com a janela aberta.
  if (aberta.tipo === "orcamento") return <VerOrcamento x={p.orcamentos.find((x) => x.id === aberta.x.id) ?? aberta.x} abrir={abrir} fechar={fechar} />;
  if (aberta.tipo === "remarcar") return <Remarcar x={aberta.x} hoje={hoje} fechar={fechar} />;
  return <VerSessao x={p.sessoes.find((x) => x.id === aberta.x.id) ?? aberta.x} sinalCentavos={p.sinalCentavos} agora={agora} hoje={hoje} abrir={abrir} fechar={fechar} />;
}

function DiaEHora(p: { dia: string; hora: string; hoje: string; mudar: (dia: string, hora: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-[230px_120px]">
      <label className={s.campo}>
        <span className={s.rotulo}>Dia</span>
        <input type="date" required min={p.hoje} value={p.dia} onChange={(e) => p.mudar(e.target.value, p.hora)} className={s.entrada} />
      </label>
      <label className={s.campo}>
        <span className={s.rotulo}>Começa às</span>
        <input type="time" required value={p.hora} onChange={(e) => p.mudar(p.dia, e.target.value)} className={s.entrada} />
      </label>
    </div>
  );
}

function Valor({ rotulo, ...p }: { rotulo: string; valor: string; mudar: (v: string) => void; obrigatorio?: boolean; foco?: boolean }) {
  return (
    <label className={s.campo}>
      <span className={s.rotulo}>{rotulo}</span>
      <input type="number" inputMode="decimal" min="0" max="100000" step="0.01" required={p.obrigatorio} autoFocus={p.foco} value={p.valor} onChange={(e) => p.mudar(e.target.value)} className={s.entrada} />
    </label>
  );
}
export const centavos = (v: string) => Math.round(Number(v) * 100);

const DURACOES = [60, 120, 180, 240, 300, 360, 480].map((m) => [String(m), duracao(m)] as const);
const opcoes = (xs: string[]) => xs.map((x) => [x, x] as const);

function Marcar(p: {
  dia?: string;
  trabalho?: Trabalho;
  hoje: string;
  tatuadores: Props["tatuadores"];
  orcamentos: Orcamento[];
  fechar: () => void;
}) {
  const [pedidoId, setPedidoId] = useState(p.trabalho?.id ?? "");
  const trabalho = p.trabalho ?? p.orcamentos.find((x) => x.id === pedidoId);
  const [quem, setQuem] = useState(NINGUEM);
  const [ideia, setIdeia] = useState("");
  const [local, setLocal] = useState<string | null>(null);
  const [tamanho, setTamanho] = useState(TAMANHOS[0]);
  const [cor, setCor] = useState(CORES[0]);
  const [vez, setVez] = useState(VEZES[1]);
  const [quando, setQuando] = useState({ dia: p.dia ?? p.hoje, hora: "" });
  const [duracaoMin, setDuracao] = useState("120");
  const [profissionalId, setProfissionalId] = useState(p.tatuadores[0]?.id);
  const [valor, setValor] = useState("");
  const [total, setTotal] = useState<string | null>(null);
  const [pago, setPago] = useState(false);
  const [avisar, setAvisar] = useState(true);
  const [falta, setFalta] = useState("");
  const { rodar, rodando, erro } = useAcao(p.fechar);

  const numero = (trabalho?.sessoes.length ?? 0) + 1;
  const sessoes = total ?? String(Math.max(trabalho?.sessoesTotal ?? 1, numero));

  function envia() {
    const cliente = quemE(quem);
    if (!trabalho && !cliente) return setFalta(FALTA_CLIENTE);
    if (!trabalho && !local) return setFalta("Escolhe o lugar do corpo.");
    setFalta("");
    rodar(
      () =>
        marcarSessao({
          ...(trabalho
            ? { pedidoId: trabalho.id }
            : { pedido: { cliente: cliente!, ideia, localCorpo: local!, tamanho, colorida: cor === CORES[1], primeiraTattoo: vez === VEZES[0] } }),
          profissionalId,
          ...quando,
          duracaoMin: Number(duracaoMin),
          valorCentavos: valor ? centavos(valor) : undefined,
          sinalPago: pago,
          sessoesTotal: Number(sessoes),
        }),
      avisar ? (d) => d.whatsapp : undefined,
    );
  }

  return (
    <Janela
      titulo="Nova sessão"
      sub={trabalho ? `${trabalho.cliente.nome} · ${trabalho.ideia.slice(0, 80)}` : "de um orçamento do site ou de um trabalho combinado por fora"}
      fechar={p.fechar}
    >
      <form
        className={s.janelaCorpo}
        onSubmit={(e) => {
          e.preventDefault();
          envia();
        }}
      >
        {!p.trabalho && p.orcamentos.length > 0 && (
          <label className={s.campo}>
            <span className={s.rotulo}>Orçamento</span>
            <select
              className={s.entrada}
              value={pedidoId}
              onChange={(e) => {
                setPedidoId(e.target.value);
                setTotal(null);
              }}
            >
              <option value="">Trabalho novo, combinado por fora</option>
              {p.orcamentos.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.cliente.nome} · {x.ideia.slice(0, 50)}
                </option>
              ))}
            </select>
          </label>
        )}
        {!trabalho && (
          <>
            <CampoCliente quem={quem} mudar={setQuem} />
            <label className={s.campo}>
              <span className={s.rotulo}>O que vai tatuar</span>
              <input required minLength={3} maxLength={1000} autoComplete="off" placeholder="Fine line na costela" className={s.entrada} value={ideia} onChange={(e) => setIdeia(e.target.value)} />
            </label>
            <Opcoes rotulo="Onde" opcoes={opcoes(LOCAIS)} valor={local} escolher={setLocal} />
            <Opcoes rotulo="Tamanho" opcoes={opcoes(TAMANHOS)} valor={tamanho} escolher={setTamanho} />
            <Opcoes rotulo="Cor" opcoes={opcoes(CORES)} valor={cor} escolher={setCor} />
            <Opcoes rotulo="É a primeira?" opcoes={opcoes(VEZES)} valor={vez} escolher={setVez} />
          </>
        )}
        {p.tatuadores.length > 1 && (
          <Opcoes rotulo="Com quem" opcoes={p.tatuadores.map((t) => [t.id, t.nome] as const)} valor={profissionalId} escolher={setProfissionalId} />
        )}
        <DiaEHora {...quando} hoje={p.hoje} mudar={(dia, h) => setQuando({ dia, hora: h })} />
        <Opcoes rotulo="Quanto tempo" opcoes={DURACOES} valor={duracaoMin} escolher={setDuracao} />
        <div className="grid grid-cols-2 gap-3">
          <Valor rotulo="Valor da sessão (R$)" valor={valor} mudar={setValor} />
          <label className={s.campo}>
            <span className={s.rotulo}>Total de sessões</span>
            <input type="number" inputMode="numeric" required min={numero} max={50} value={sessoes} onChange={(e) => setTotal(e.target.value)} className={s.entrada} />
          </label>
        </div>
        {numero > 1 && <p className={s.nota}>Essa vai ser a sessão {numero}.</p>}
        <label className={s.check}>
          <input type="checkbox" checked={pago} onChange={(e) => setPago(e.target.checked)} />
          O sinal já foi pago
        </label>
        <label className={s.check}>
          <input type="checkbox" checked={avisar} onChange={(e) => setAvisar(e.target.checked)} />
          Abrir o WhatsApp com a confirmação pronta pra enviar
        </label>
        <Erro>{falta || erro}</Erro>
        <div className={s.rodape}>
          <button type="button" className={`${s.secundario} ${s.soComputador}`} onClick={p.fechar}>
            Cancelar
          </button>
          <button className={s.primario} disabled={rodando}>
            {rodando ? "Marcando…" : avisar ? "Marcar e abrir WhatsApp" : "Marcar sessão"}
          </button>
        </div>
      </form>
    </Janela>
  );
}

function Remarcar({ x, hoje, fechar }: { x: Sessao; hoje: string; fechar: () => void }) {
  const antes = diaLocal(x.inicio);
  const [quando, setQuando] = useState({ dia: antes < hoje ? hoje : antes, hora: hora(x.inicio) });
  const { rodar, rodando, erro } = useAcao(fechar);
  return (
    <Janela titulo="Remarcar sessão" sub={`${x.pedido.cliente.nome} · era ${diaFalado(antes, hoje)} às ${hora(x.inicio)}`} fechar={fechar}>
      <form
        className={s.janelaCorpo}
        onSubmit={(e) => {
          e.preventDefault();
          rodar(() => remarcarSessao(x.id, quando.dia, quando.hora), (d) => d.whatsapp);
        }}
      >
        <DiaEHora {...quando} hoje={hoje} mudar={(dia, h) => setQuando({ dia, hora: h })} />
        <Erro>{erro}</Erro>
        <div className={s.rodape}>
          <button type="button" className={s.secundario} onClick={fechar}>
            Voltar
          </button>
          <button className={s.primario} disabled={rodando}>
            {rodando ? "Remarcando…" : "Remarcar e abrir WhatsApp"}
          </button>
        </div>
      </form>
    </Janela>
  );
}

type Tipo = Orcamento["imagens"][number]["tipo"];
const GRUPOS = [
  { tipo: "REFERENCIA", titulo: "Referências", botao: "+ referência" },
  { tipo: "ARTE", titulo: "Arte final", botao: "+ arte que vai usar" },
] as const;

const FORMAS = Object.entries(PAGOU).filter(([f]) => f !== "PLANO") as [FormaPagamento, string][];

function VerSessao(p: { x: Sessao; sinalCentavos: number | null; agora: Date; hoje: string; abrir: (x: AbertaTattoo) => void; fechar: () => void }) {
  const { x, hoje } = p;
  const { pedido } = x;
  const { rodar, rodando, erro } = useAcao(p.fechar);
  const [pagamento, setPagamento] = useState<FormaPagamento>(x.formaPagamento ?? "PIX");
  const [valor, setValor] = useState(x.valorCentavos === null ? "" : String(x.valorCentavos / 100));
  const [sinal, setSinal] = useState(p.sinalCentavos === null ? "" : String(p.sinalCentavos / 100));
  const [desmarcando, setDesmarcando] = useState(false);
  const quando = `${diaFalado(diaLocal(x.inicio), hoje)} · ${hora(x.inicio)} às ${hora(x.fim)}`;
  return (
    <Janela titulo={pedido.cliente.nome} sub={`${quando} · com ${x.profissional.nome}`} fechar={p.fechar}>
      <div className={s.janelaCorpo}>
        <div className="flex flex-wrap gap-1.5">
          <span className={s.etiqueta} data-tom={x.concluida ? "feito" : x.sinalPago ? "ok" : "espera"}>
            {x.concluida ? "concluída" : x.sinalPago ? "sinal pago" : "esperando sinal"}
          </span>
          {pedido.sessoesTotal > 1 && (
            <span className={s.etiqueta} data-tom="tinta">
              sessão {x.numero} de {pedido.sessoesTotal}
            </span>
          )}
        </div>
        <dl className={s.ficha}>
          <div><dt>Tattoo</dt><dd className="wrap-anywhere">{pedido.ideia}</dd></div>
          <div><dt>Detalhes</dt><dd>{etiquetas(pedido).join(" · ")}</dd></div>
          <div><dt>Valor</dt><dd>{x.valorCentavos === null ? "a combinar" : reais(x.valorCentavos)}</dd></div>
          <div><dt>Sinal</dt><dd className={x.sinalPago ? "text-verde" : "text-ambar-escuro"}>{x.sinalPago ? "pago" : "ainda não caiu"}</dd></div>
          <div><dt>Forma de pagamento</dt><dd className={x.formaPagamento ? "text-verde" : ""}>{x.formaPagamento ? PAGOU[x.formaPagamento] : "a definir quando concluir"}</dd></div>
          <div><dt>WhatsApp</dt><dd>{mostraWhatsapp(pedido.cliente.whatsapp)}</dd></div>
        </dl>
        <Imagens pedido={pedido} />
        {!x.sinalPago && !x.concluida && (
          <button type="button" className={s.positivo} disabled={rodando} onClick={() => rodar(() => sinalPago(x.id))}>
            O sinal foi pago
          </button>
        )}
        {x.inicio <= p.agora && (
          <form
            className={s.terminou}
            onSubmit={(e) => {
              e.preventDefault();
              rodar(() => concluirSessao(x.id, centavos(valor), pagamento));
            }}
          >
            <h3>{x.concluida ? "Concluída. Mudar valor ou pagamento?" : "Terminou? Marque como concluída"}</h3>
            <Valor rotulo="Valor cheio, com o sinal junto (R$)" valor={valor} mudar={setValor} obrigatorio />
            <Opcoes rotulo="Como pagou" opcoes={FORMAS} valor={pagamento} escolher={setPagamento} />
            <button className={s.positivo} disabled={rodando}>
              {x.concluida ? "Salvar" : "Concluir sessão"}
            </button>
          </form>
        )}
        <Erro>{erro}</Erro>
        <div className={s.dupla}>
          {!x.concluida && (
            <button type="button" className={s.secundario} onClick={() => p.abrir({ tipo: "remarcar", x })}>
              Remarcar
            </button>
          )}
          <a className={s.secundario} href={zap(pedido.cliente.whatsapp)} target="_blank" rel="noreferrer">
            WhatsApp
          </a>
          <button type="button" className={s.secundario} onClick={() => p.abrir({ tipo: "marcar", trabalho: pedido })}>
            + Outra sessão
          </button>
        </div>
        {desmarcando && !x.concluida && (
          <form
            className={s.terminou}
            onSubmit={(e) => {
              e.preventDefault();
              rodar(() => cancelarSessao(x.id, { centavos: centavos(sinal), pagamento }));
            }}
          >
            <h3>Desmarcar e ficar com o sinal</h3>
            <p className="text-[13px] text-tinta-suave">O sinal entra no financeiro de hoje. Se é só trocar o dia, usa “Remarcar”: o sinal segue valendo.</p>
            <Valor rotulo="Sinal que fica com a casa (R$, 0 se devolveu)" valor={sinal} mudar={setSinal} obrigatorio foco />
            <Opcoes rotulo="Como pagou o sinal" opcoes={FORMAS} valor={pagamento} escolher={setPagamento} />
            <button className={s.primario} disabled={rodando}>{rodando ? "Desmarcando…" : "Desmarcar sessão"}</button>
          </form>
        )}
        {!x.concluida && !desmarcando && (
          <button
            type="button"
            className={s.linkVermelho}
            disabled={rodando}
            onClick={() => {
              if (x.sinalPago) setDesmarcando(true);
              else if (confirm(`Desmarcar a sessão de ${pedido.cliente.nome}, ${diaCurto(diaLocal(x.inicio))} às ${hora(x.inicio)}?`)) rodar(() => cancelarSessao(x.id));
            }}
          >
            Desmarcar sessão
          </button>
        )}
      </div>
    </Janela>
  );
}

/** Foto que o cliente mandou, referências da casa e a arte que vai pra pele. */
function Imagens({ pedido }: { pedido: Pick<Orcamento, "id" | "foto" | "imagens"> }) {
  const { rodar, rodando, erro } = useAcao();
  const [falta, setFalta] = useState("");
  const [abrindo, setAbrindo] = useState(false);
  const ocupado = rodando || abrindo;
  async function anexar(tipo: Tipo, arquivo?: File) {
    if (!arquivo) return;
    setFalta("");
    setAbrindo(true);
    try {
      const fd = new FormData();
      fd.set("foto", await encolher(arquivo), "imagem.jpg");
      rodar(() => anexarImagem(pedido.id, tipo, fd));
    } catch {
      setFalta("Não deu pra abrir essa imagem. Tenta outra foto ou um print?");
    } finally {
      setAbrindo(false);
    }
  }
  const quadro = "size-24 border border-tinta bg-fita object-cover";
  return (
    <div className="flex flex-col gap-4" aria-busy={ocupado}>
      {GRUPOS.map(({ tipo, titulo, botao }) => (
        <section key={tipo} className={s.campo} aria-label={titulo}>
          <h3 className={s.rotulo}>{titulo}</h3>
          <div className="flex flex-wrap gap-2">
            {tipo === "REFERENCIA" && pedido.foto && (
              <a href={pedido.foto} target="_blank" rel="noreferrer" className="relative">
                <img src={pedido.foto} alt="Foto que o cliente mandou" className={quadro} />
                <span className="absolute inset-x-0 bottom-0 bg-tinta/80 py-0.5 text-center text-[11px] text-papel">do cliente</span>
              </a>
            )}
            {pedido.imagens.filter((i) => i.tipo === tipo).map((i, n) => (
              <div key={i.id} className="relative">
                <a href={`/painel/tattoo/imagem/${i.id}`} target="_blank" rel="noreferrer">
                  <img src={`/painel/tattoo/imagem/${i.id}`} alt={`${titulo} ${n + 1}`} className={quadro} />
                </a>
                <button
                  type="button"
                  aria-label={`Tirar ${titulo} ${n + 1}`}
                  disabled={ocupado}
                  className="absolute top-0 right-0 grid size-9 place-items-center bg-tinta text-sm text-papel"
                  onClick={() => confirm("Tirar essa imagem?") && rodar(() => tirarImagem(i.id))}
                >
                  ✕
                </button>
              </div>
            ))}
            <label className="grid size-24 cursor-pointer place-items-center border-[1.5px] border-dashed border-tinta p-2 text-center text-xs font-semibold has-focus-visible:outline-2 has-disabled:opacity-60">
              {ocupado ? "aguarde…" : botao}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={ocupado}
                onChange={(e) => {
                  anexar(tipo, e.target.files?.[0]);
                  e.target.value = ""; // a mesma foto pode ser escolhida de novo
                }}
              />
            </label>
          </div>
        </section>
      ))}
      <Erro>{falta || erro}</Erro>
    </div>
  );
}

function VerOrcamento({ x, abrir, fechar }: { x: Orcamento; abrir: (x: AbertaTattoo) => void; fechar: () => void }) {
  const { rodar, rodando, erro } = useAcao(fechar);
  const mover = useMover(rodar, abrir);
  return (
    <Janela titulo={x.cliente.nome} sub={mostraWhatsapp(x.cliente.whatsapp)} fechar={fechar}>
      <div className={s.janelaCorpo} aria-busy={rodando}>
        <p className="text-sm whitespace-pre-line wrap-anywhere">{x.ideia}</p>
        <p className="text-[13px] text-tinta-suave">{etiquetas(x).join(" · ")}</p>
        <Imagens pedido={x} />
        <Opcoes
          rotulo="Mover pra"
          opcoes={Object.entries(ETAPAS) as [Etapa, string][]}
          valor={x.status}
          escolher={(para) => !rodando && para !== x.status && mover(x, para)}
        />
        <Erro>{erro}</Erro>
        <div className={s.dupla}>
          <button type="button" className={s.primario} onClick={() => abrir({ tipo: "marcar", trabalho: x })}>
            {x.sessoes.length ? "Marcar outra sessão" : "Marcar sessão"}
          </button>
          <a className={s.secundario} href={x.whatsapp} target="_blank" rel="noreferrer">
            WhatsApp
          </a>
        </div>
      </div>
    </Janela>
  );
}
