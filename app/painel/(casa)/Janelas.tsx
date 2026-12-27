"use client";

import { unstable_rethrow } from "next/navigation";
import { type ReactNode, useEffect, useId, useRef, useState, useTransition } from "react";
import { zap } from "@/lib/casa";
import { ddmm, diaCurto, diaFalado, hora, mostraWhatsapp, reais, semana } from "@/lib/formato";
import type { FormaPagamento } from "@/lib/generated/prisma/enums";
import { diaLocal } from "@/lib/horarios";
import { type Motivo, textoDeRecusa } from "@/lib/mensagem";
import type { lerAgendaDoDia } from "@/lib/painel/dados";
import {
  aprovar, buscarClientes, cancelar, concluir, horariosPraMarcar, marcar, naoVeio, recusar, remarcar, sugestoesPraRecusar,
} from "../acoes";
import * as s from "../ui";

type Dia = Awaited<ReturnType<typeof lerAgendaDoDia>>;
type NoDia = Dia["agendamentos"][number];
export type Agendado = Omit<NoDia, "plano"> & { plano?: NoDia["plano"] };
/** O que "Novo horário" precisa saber da casa. */
type Casa = Record<"barbeiros" | "servicos", { id: string; nome: string }[]>;

export type Aberta =
  | { tipo: "novo"; casa: Casa; dia: string; cliente?: { id: string; nome: string }; profissionalId?: string; hora?: string }
  | { tipo: "detalhe"; a: Agendado; aniversario?: string; faltasParaCobrar?: number }
  | { tipo: "remarcar" | "recusar"; a: Agendado };

type Resultado<R> = { ok: true; dados: R } | { ok: false; erro: string };

/**
 * Roda uma ação do painel. Se `link` devolver um endereço, abre o WhatsApp: a aba nasce no clique
 * (depois da resposta o navegador bloquearia) e, se nem assim der, abre nesta mesma.
 */
export function useAcao(feito?: () => void) {
  const [erro, setErro] = useState("");
  const [rodando, start] = useTransition();
  function rodar<R>(fn: () => Promise<Resultado<R>>, link?: (dados: R) => string) {
    setErro("");
    const aba = link ? window.open("", "_blank") : null;
    start(async () => {
      try {
        const r = await fn();
        if (!r.ok) {
          aba?.close();
          return setErro(r.erro);
        }
        if (link) (aba ?? window).location.href = link(r.dados);
        feito?.();
      } catch (e) {
        aba?.close();
        unstable_rethrow(e); // login vencido: deixa o Next mandar pro Entrar
        setErro("Não deu certo agora. Confere a internet e tenta de novo.");
      }
    });
  }
  return { rodar, rodando, erro };
}

export const Erro = ({ children }: { children: string }) =>
  children && (
    <p className={s.erro} role="alert">
      {children}
    </p>
  );

export default function Janelas(p: { aberta: Aberta | null; abrir: (a: Aberta | null) => void; agora: Date; hoje: string }) {
  const { aberta: x, hoje } = p;
  if (!x) return null;
  const base = { hoje, fechar: () => p.abrir(null) };
  if (x.tipo === "novo") return <Novo {...base} {...x} />;
  if (x.tipo === "recusar") return <Recusar {...base} a={x.a} />;
  if (x.tipo === "remarcar") return <Remarcar {...base} a={x.a} />;
  return <Detalhe {...base} {...x} agora={p.agora} abrir={p.abrir} />;
}

export function Janela(p: { titulo: string; sub: string; fechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} className="m-0 mt-auto max-h-[92dvh] w-full max-w-full overflow-y-auto overscroll-contain rounded-t-[22px] bg-papel px-5 pt-7 pb-7 text-tinta backdrop:bg-black/60 lg:m-auto lg:w-[560px] lg:rounded-none lg:border-2 lg:border-tinta lg:bg-papel-claro lg:px-7 lg:py-6 lg:shadow-[6px_6px_0_#111]" aria-labelledby={id} onClose={p.fechar}>
      <div className="mb-4 flex items-start justify-between gap-2 [&_h2]:font-serifa [&_h2]:text-[26px] [&_h2]:leading-tight [&_h2]:font-black lg:[&_h2]:font-placa lg:[&_h2]:text-[28px] lg:[&_h2]:leading-none lg:[&_h2]:tracking-[0.02em] lg:[&_h2]:uppercase [&_p]:mt-0.5 [&_p]:text-[13px] [&_p]:text-tinta-suave">
        <div>
          <h2 id={id}>{p.titulo}</h2>
          <p>{p.sub}</p>
        </div>
        <button type="button" className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center text-xl font-semibold" aria-label="Fechar" onClick={p.fechar}>
          ✕
        </button>
      </div>
      {p.children}
    </dialog>
  );
}

export function Opcoes<T extends string>(p: {
  rotulo: string;
  opcoes: readonly (readonly [valor: T, texto: string])[];
  valor: T | null | undefined;
  escolher: (v: T) => void;
  horas?: boolean;
}) {
  return (
    <div className={s.campo} role="group" aria-label={p.rotulo}>
      <span className={s.rotulo}>{p.rotulo}</span>
      <div className="group flex flex-wrap gap-1.5" data-horas={p.horas}>
        {p.opcoes.map(([valor, texto]) => (
          <button key={valor} type="button" className="min-h-[45px] border-[1.5px] border-tinta px-3 font-placa text-[15px] font-bold tracking-[0.03em] uppercase aria-pressed:bg-tinta aria-pressed:text-papel lg:min-h-9 lg:font-[inherit] lg:text-[13px] lg:font-semibold lg:tracking-normal lg:normal-case lg:group-data-[horas=true]:aria-pressed:border-vermelho lg:group-data-[horas=true]:aria-pressed:bg-vermelho" aria-pressed={valor === p.valor} onClick={() => p.escolher(valor)}>
            {texto}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Dia, horário e as vagas desse dia. O horário também pode ser digitado: a casa encaixa quem quiser. */
function Quando(p: {
  profissional: { id: string; nome: string };
  servicoId: string;
  menosId?: string;
  hoje: string;
  dia: string;
  hora: string;
  mudar: (dia: string, hora: string) => void;
}) {
  const { profissional, servicoId, menosId, dia } = p;
  const chave = [profissional.id, servicoId, dia].join();
  const [vagas, setVagas] = useState<{ chave: string; horas: string[] } | null>(null);
  useEffect(() => {
    if (!dia) return;
    let vale = true;
    horariosPraMarcar(profissional.id, servicoId, dia, menosId).then(
      (r) => vale && setVagas({ chave, horas: r.ok ? r.dados.map((d) => hora(d)) : [] }),
      () => vale && setVagas({ chave, horas: [] }),
    );
    return () => {
      vale = false;
    };
  }, [chave, profissional.id, servicoId, dia, menosId]);
  const horas = vagas?.chave === chave ? vagas.horas : null;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[230px_120px]">
        <label className={s.campo}>
          <span className={s.rotulo}>Dia</span>
          <input type="date" required min={p.hoje} value={dia} onChange={(e) => p.mudar(e.target.value, "")} className={s.entrada} />
        </label>
        <label className={s.campo}>
          <span className={s.rotulo}>Horário</span>
          <input type="time" required value={p.hora} onChange={(e) => p.mudar(dia, e.target.value)} className={s.entrada} />
        </label>
      </div>
      {dia && (
        <div aria-busy={!horas}>
          {horas?.length ? (
            <Opcoes
              horas
              rotulo={`Horários livres com ${profissional.nome} ${diaFalado(dia, p.hoje)}`}
              opcoes={horas.map((h) => [h, h] as const)}
              valor={p.hora}
              escolher={(h) => p.mudar(dia, h)}
            />
          ) : (
            <p className={s.nota}>{horas ? "Nenhum horário livre nesse dia." : "Vendo os horários livres…"}</p>
          )}
        </div>
      )}
    </>
  );
}

type Achado = { id: string; nome: string; whatsapp: string; visitas: number };
const visitas = (n: number) => (n === 1 ? "1 visita" : `${n} visitas`);

/** Cliente da lista ou um novo, do jeito que a pessoa vai preenchendo. */
type Quem = { busca: string; cliente: { id: string } | "novo" | null; whatsapp: string };
export const NINGUEM: Quem = { busca: "", cliente: null, whatsapp: "" };
export const FALTA_CLIENTE = "Escolhe o cliente na lista ou cadastra um novo.";
export const quemE = ({ busca, cliente, whatsapp }: Quem) => (cliente === "novo" ? { nome: busca.trim(), whatsapp } : cliente);

export function CampoCliente({ quem, mudar }: { quem: Quem; mudar: (q: Quem) => void }) {
  const { busca, cliente, whatsapp } = quem;
  const [achados, setAchados] = useState<Achado[]>([]);
  const nome = busca.trim();
  const procurando = !cliente && nome.length >= 2;
  useEffect(() => {
    if (!procurando) return;
    let vale = true;
    const t = setTimeout(
      () => buscarClientes({ busca: nome }).then((r) => vale && setAchados(r.ok ? r.dados.clientes.slice(0, 4) : []), () => {}),
      250,
    );
    return () => {
      vale = false;
      clearTimeout(t);
    };
  }, [procurando, nome]);

  return (
    <>
      <div className={s.campo}>
        <label htmlFor="cliente" className={s.rotulo}>
          Cliente
        </label>
        <input
          id="cliente"
          autoFocus
          autoComplete="off"
          required
          placeholder="nome ou WhatsApp"
          className={s.entrada}
          value={busca}
          onChange={(e) => {
            mudar({ ...quem, busca: e.target.value, cliente: null });
          }}
        />
        {procurando && (
          <div className="flex flex-col bg-fita text-[13px] text-tinta-suave lg:border lg:border-tinta lg:bg-papel [&>button]:min-h-11 [&>button]:px-3.5 [&>button]:py-2 [&>button]:text-left [&>button:hover]:bg-fita [&_b]:mr-1.5 [&_b]:text-sm [&_b]:font-semibold [&_b]:text-tinta">
            {achados.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  mudar({ ...quem, busca: c.nome, cliente: { id: c.id } });
                }}
              >
                <b>{c.nome}</b> {mostraWhatsapp(c.whatsapp)} · {visitas(c.visitas)}
              </button>
            ))}
            <button type="button" className="text-sm font-semibold text-verde" onClick={() => mudar({ ...quem, cliente: "novo" })}>
              + Cadastrar “{nome}” como cliente novo
            </button>
          </div>
        )}
      </div>
      {cliente === "novo" && (
        <label className={s.campo}>
          <span className={s.rotulo}>WhatsApp do cliente novo</span>
          <input
            type="tel"
            autoFocus
            required
            autoComplete="off"
            placeholder="(53) 9 ____-____"
            className={s.entrada}
            value={whatsapp}
            onChange={(e) => mudar({ ...quem, whatsapp: e.target.value })}
          />
        </label>
      )}
    </>
  );
}

function Novo(p: { casa: Casa; dia: string; cliente?: { id: string; nome: string }; hoje: string; profissionalId?: string; hora?: string; fechar: () => void }) {
  const { barbeiros, servicos } = p.casa;
  const [quem, setQuem] = useState<Quem>(p.cliente ? { ...NINGUEM, busca: p.cliente.nome, cliente: p.cliente } : NINGUEM);
  const [servicoId, setServicoId] = useState(servicos[0]?.id);
  const [profissionalId, setProfissionalId] = useState(p.profissionalId ?? barbeiros[0]?.id);
  const [quando, setQuando] = useState({ dia: p.dia < p.hoje ? p.hoje : p.dia, hora: p.hora ?? "" });
  const [origem, setOrigem] = useState<"WHATSAPP" | "LIGOU" | "PRESENCIAL">("WHATSAPP");
  const [avisar, setAvisar] = useState(true);
  const [falta, setFalta] = useState("");
  const { rodar, rodando, erro } = useAcao(p.fechar);

  const profissional = barbeiros.find((b) => b.id === profissionalId);
  return (
    <Janela titulo="Novo horário" sub="pra quem chamou no WhatsApp, ligou ou passou na frente" fechar={p.fechar}>
      <form
        className={s.janelaCorpo}
        onSubmit={(e) => {
          e.preventDefault();
          const cliente = quemE(quem);
          if (!cliente) return setFalta(FALTA_CLIENTE);
          setFalta("");
          rodar(
            () =>
              marcar({
                cliente,
                servicoId,
                profissionalId,
                ...quando,
                origem,
              }),
            avisar ? (d) => d.whatsapp : undefined,
          );
        }}
      >
        <CampoCliente quem={quem} mudar={setQuem} />
        <Opcoes rotulo="Serviço" opcoes={servicos.map((x) => [x.id, x.nome] as const)} valor={servicoId} escolher={setServicoId} />
        {barbeiros.length > 1 && (
          <Opcoes rotulo="Com quem" opcoes={barbeiros.map((b) => [b.id, b.nome] as const)} valor={profissionalId} escolher={setProfissionalId} />
        )}
        {profissional && servicoId && (
          <Quando {...quando} profissional={profissional} servicoId={servicoId} hoje={p.hoje} mudar={(dia, h) => setQuando({ dia, hora: h })} />
        )}
        <Opcoes
          rotulo="Como marcou"
          opcoes={[["WHATSAPP", "WhatsApp"], ["LIGOU", "Ligou"], ["PRESENCIAL", "Passou na frente"]] as const}
          valor={origem}
          escolher={setOrigem}
        />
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
            {rodando ? "Marcando…" : avisar ? "Marcar e abrir WhatsApp" : "Marcar horário"}
          </button>
        </div>
      </form>
    </Janela>
  );
}

function Remarcar({ a, hoje, fechar }: { a: Agendado; hoje: string; fechar: () => void }) {
  const antes = diaLocal(a.inicio);
  const [quando, setQuando] = useState({ dia: antes < hoje ? hoje : antes, hora: "" });
  const { rodar, rodando, erro } = useAcao(fechar);
  return (
    <Janela titulo="Remarcar" sub={`${a.cliente.nome} · ${a.servico.nome} · era ${diaFalado(antes, hoje)} às ${hora(a.inicio)}`} fechar={fechar}>
      <form
        className={s.janelaCorpo}
        onSubmit={(e) => {
          e.preventDefault();
          rodar(() => remarcar(a.id, quando.dia, quando.hora), (d) => d.whatsapp);
        }}
      >
        <Quando
          {...quando}
          profissional={a.profissional}
          servicoId={a.servicoId}
          menosId={a.id}
          hoje={hoje}
          mudar={(dia, h) => setQuando({ dia, hora: h })}
        />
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

function Recusar({ a, hoje, fechar }: { a: Agendado; hoje: string; fechar: () => void }) {
  const [motivo, setMotivo] = useState<Motivo>("horario");
  const [vagas, setVagas] = useState<string[]>([]);
  const [sugestao, setSugestao] = useState<string | null>(null);
  const [editado, setEditado] = useState<string | null>(null);
  const { rodar, rodando, erro } = useAcao(fechar);
  useEffect(() => {
    let vale = true;
    sugestoesPraRecusar(a.id).then((r) => vale && r.ok && setVagas(r.dados.map((d) => d.toISOString())), () => {});
    return () => {
      vale = false;
    };
  }, [a.id]);
  const texto = editado ?? textoDeRecusa(a, motivo, sugestao ? new Date(sugestao) : null, hoje);
  const doDia = (d: string | Date) => `${diaFalado(diaLocal(new Date(d)), hoje)} ${hora(d)}`;
  return (
    <Janela titulo="Recusar pedido" sub={`${a.cliente.nome} · ${a.servico.nome} · ${doDia(a.inicio)} com ${a.profissional.nome}`} fechar={fechar}>
      <div className={s.janelaCorpo}>
        <Opcoes
          rotulo="Por quê?"
          opcoes={[["horario", "Horário não dá mais"], ["barbeiro", `${a.profissional.nome} não pode`], ["outro", "Outro motivo"]] as const}
          valor={motivo}
          escolher={(m) => {
            setMotivo(m);
            setEditado(null);
          }}
        />
        {vagas.length > 0 && (
          <Opcoes
            horas
            rotulo="Sugerir outro horário (opcional)"
            opcoes={vagas.map((v) => [v, doDia(v)] as const)}
            valor={sugestao}
            escolher={(v) => {
              setSugestao(v === sugestao ? null : v);
              setEditado(null);
            }}
          />
        )}
        <label className={s.campo}>
          <span className={s.rotulo}>Mensagem que vai no WhatsApp (dá pra editar)</span>
          <textarea rows={4} className="border-[1.5px] border-transparent bg-fita p-3.5 text-base leading-normal lg:border-tinta lg:text-sm" value={texto} onChange={(e) => setEditado(e.target.value)} />
        </label>
        <Erro>{erro}</Erro>
        <div className={s.rodape}>
          <button type="button" className={`${s.secundario} ${s.soComputador}`} onClick={fechar}>
            Voltar
          </button>
          <button
            type="button"
            className={`${s.secundario} ${s.perigo}`}
            disabled={rodando}
            onClick={() => rodar(() => recusar(a.id), () => zap(a.cliente.whatsapp, texto))}
          >
            {rodando ? "Recusando…" : "Recusar e abrir WhatsApp"}
          </button>
        </div>
      </div>
    </Janela>
  );
}

export const PAGOU = { PIX: "Pix", DINHEIRO: "Dinheiro", DEBITO: "Débito", CREDITO: "Crédito", PLANO: "Plano" } as const;
/** Sem tom = vermelho: não veio, cancelado, recusado. */
export const TOM: Record<string, string> = { PENDENTE: "espera", ESPERANDO_SINAL: "espera", CONFIRMADO: "ok", CONCLUIDO: "feito" };
export const STATUS: Record<string, string> = {
  PENDENTE: "pra aprovar",
  CONFIRMADO: "confirmado",
  CONCLUIDO: "concluído",
  FALTOU: "não veio",
  CANCELADO: "cancelado",
  CANCELADO_COM_SINAL: "cancelado · sinal pago",
  RECUSADO: "recusado",
  ESPERANDO_SINAL: "esperando sinal",
};

function Detalhe(p: {
  a: Agendado;
  agora: Date;
  hoje: string;
  aniversario?: string;
  faltasParaCobrar?: number;
  abrir: (x: Aberta) => void;
  fechar: () => void;
}) {
  const { a, hoje } = p;
  const { rodar, rodando, erro } = useAcao(p.fechar);
  const [pagamento, setPagamento] = useState<FormaPagamento>(a.formaPagamento ?? (a.plano ? "PLANO" : "PIX"));
  const valor = reais(a.valorCentavos ?? a.servico.precoCentavos);
  const pendente = a.status === "PENDENTE";
  const ativo = pendente || a.status === "CONFIRMADO";
  const comecou = a.inicio <= p.agora;
  const feito = a.status === "CONCLUIDO";
  const formas = Object.entries(PAGOU).filter(([f]) => f !== "PLANO" || a.plano) as [FormaPagamento, string][];
  return (
    <Janela
      titulo={a.cliente.nome}
      sub={`${diaFalado(diaLocal(a.inicio), hoje)} · ${hora(a.inicio)} às ${hora(a.fim)} · com ${a.profissional.nome}`}
      fechar={p.fechar}
    >
      <div className={s.janelaCorpo}>
        <div className="flex flex-wrap gap-1.5">
          <span className={s.etiqueta} data-tom={TOM[a.status]}>
            {STATUS[a.status]}
          </span>
          {a.plano && (
            <span className={s.etiqueta} data-tom="fita">
              plano {a.plano.plano} · corte {a.plano.numero}/{a.plano.total}
            </span>
          )}
          {p.aniversario && (
            <span className={s.etiqueta} data-tom="fita">
              aniversário {semana(p.aniversario)} {ddmm(p.aniversario)}
            </span>
          )}
          {a.cliente.faltas > 0 && <span className={s.etiqueta}>{a.cliente.faltas === 1 ? "1 falta" : `${a.cliente.faltas} faltas`}</span>}
        </div>
        <dl className={s.ficha}>
          <div>
            <dt>Serviço</dt>
            <dd>
              {a.servico.nome} · {valor}
            </dd>
          </div>
          <div>
            <dt>Forma de pagamento</dt>
            <dd className={a.formaPagamento ? "text-verde" : ""}>{a.formaPagamento ? PAGOU[a.formaPagamento] : a.plano ? "corte do plano" : "a definir quando concluir"}</dd>
          </div>
          <div>
            <dt>WhatsApp</dt>
            <dd>{mostraWhatsapp(a.cliente.whatsapp)}</dd>
          </div>
          {a.cliente.observacao && (
            <div>
              <dt>Observação</dt>
              <dd>{a.cliente.observacao}</dd>
            </div>
          )}
        </dl>

        {((a.status === "CONFIRMADO" && comecou) || feito) && (
          <div className={s.terminou}>
            <h3>{feito ? "Concluído. Mudar o pagamento?" : "Terminou? Marque como concluído"}</h3>
            <Opcoes rotulo="Como pagou" opcoes={formas} valor={pagamento} escolher={setPagamento} />
            <button type="button" className={s.positivo} disabled={rodando} onClick={() => rodar(() => concluir(a.id, pagamento))}>
              {feito ? "Salvar pagamento" : `Concluir · ${pagamento === "PLANO" ? "corte do plano" : valor}`}
            </button>
          </div>
        )}
        {pendente && (
          <div className={s.dupla}>
            <button type="button" className={s.positivo} disabled={rodando} onClick={() => rodar(() => aprovar(a.id), (d) => d.whatsapp)}>
              Aprovar
            </button>
            <button type="button" className={`${s.secundario} ${s.perigo}`} onClick={() => p.abrir({ tipo: "recusar", a })}>
              Recusar
            </button>
          </div>
        )}
        <Erro>{erro}</Erro>
        <div className={s.dupla}>
          {ativo && (
            <button type="button" className={s.secundario} onClick={() => p.abrir({ tipo: "remarcar", a })}>
              Remarcar
            </button>
          )}
          <a className={s.secundario} href={zap(a.cliente.whatsapp)} target="_blank" rel="noreferrer">
            WhatsApp
          </a>
          {a.status === "CONFIRMADO" && comecou && (
            <button
              type="button"
              className={`${s.secundario} ${s.perigo}`}
              disabled={rodando}
              onClick={() => confirm(`Marcar que ${a.cliente.nome} não veio? Conta uma falta.`) && rodar(() => naoVeio(a.id))}
            >
              Não veio
            </button>
          )}
        </div>
        {a.status === "CONFIRMADO" && (
          <button
            type="button"
            className={s.linkVermelho}
            disabled={rodando}
            onClick={() => confirm(`Cancelar o horário de ${a.cliente.nome}, ${diaCurto(diaLocal(a.inicio))} às ${hora(a.inicio)}?`) && rodar(() => cancelar(a.id))}
          >
            Cancelar horário
          </button>
        )}
        {a.status === "CONFIRMADO" && comecou && p.faltasParaCobrar && (
          <p className={s.nota}>
            “Não veio” conta uma falta. Com {p.faltasParaCobrar} {p.faltasParaCobrar === 1 ? "falta" : "faltas"}, o próximo horário desse
            cliente é cobrado.
          </p>
        )}
      </div>
    </Janela>
  );
}
