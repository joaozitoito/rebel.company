"use client";
/* eslint-disable @next/next/no-img-element -- SVGs do Figma (papel, fita, pontilhado, seta) */

import { useEffect, useRef, useState, useTransition } from "react";
import { diaLocal, type DiaAgenda } from "@/lib/horarios";
import { ddmm, diaCurto, hora, nomeMes, numeroDia, reais, semana, semanaLonga } from "@/lib/formato";
import { carregarAgenda, pedirHorario } from "./actions";
import s from "./agendar.module.css";

type Servico = { id: string; nome: string; duracaoMin: number; precoCentavos: number };
type Barbeiro = { id: string; nome: string };

const estadoDia = (d: DiaAgenda) => (d.grade.length === 0 ? "fechado" : d.livres.length === 0 ? "lotado" : "livre");
const turno = (iso: string) => {
  const h = Number(hora(iso).slice(0, 2));
  return h < 12 ? "manhã" : h < 18 ? "tarde" : "noite";
};
const primeiroLivre = (agenda: DiaAgenda[]) => agenda.find((d) => d.livres.length > 0)?.dia ?? null;

export default function AgendarForm(props: {
  servicos: Servico[];
  barbeiros: Barbeiro[];
  agendaInicial: DiaAgenda[];
  toleranciaMin: number;
  faltasParaCobrar: number;
  janelaDias: number;
  antecedenciaMinDias: number;
}) {
  const { servicos, barbeiros } = props;
  const [servicoId, setServicoId] = useState(servicos[0]?.id);
  const [barbeiroId, setBarbeiroId] = useState(barbeiros[0]?.id);
  const [agenda, setAgenda] = useState(props.agendaInicial);
  const [dia, setDia] = useState(() => primeiroLivre(props.agendaInicial));
  const [inicio, setInicio] = useState<string | null>(null);
  const [calendario, setCalendario] = useState(false);
  const [dados, setDados] = useState({ nome: "", whatsapp: "", aniversario: "" });
  const [erro, setErro] = useState("");
  const [voou, setVoou] = useState<{ escolhido: string; sugestoes: string[] } | null>(null);
  const [carregando, startCarregar] = useTransition();
  const [enviando, startEnviar] = useTransition();

  const servico = servicos.find((x) => x.id === servicoId);
  const barbeiro = barbeiros.find((x) => x.id === barbeiroId);
  const diaAtual = agenda.find((d) => d.dia === dia);

  function trocar(novoServico = servicoId, novoBarbeiro = barbeiroId) {
    setServicoId(novoServico);
    setBarbeiroId(novoBarbeiro);
    if (!novoServico || !novoBarbeiro) return;
    startCarregar(async () => {
      const nova = await carregarAgenda(novoBarbeiro, novoServico);
      setAgenda(nova);
      // mantém dia e horário se continuam valendo pro serviço novo
      const mesmoDia = nova.find((d) => d.dia === dia && d.livres.length > 0);
      setDia(mesmoDia ? mesmoDia.dia : primeiroLivre(nova));
      setInicio((h) => (h && mesmoDia?.livres.includes(h) ? h : null));
    });
  }

  function enviar(horario = inicio) {
    setErro("");
    if (!servicoId || !barbeiroId || !horario) {
      setErro("Escolhe o serviço, o dia e o horário.");
      return;
    }
    startEnviar(async () => {
      const r = await pedirHorario({ servicoId, profissionalId: barbeiroId, inicio: horario, ...dados });
      // sucesso faz redirect no servidor; aqui só chegam erro e "voou"
      if ("erro" in r) setErro(r.erro);
      else {
        setVoou({ escolhido: horario, sugestoes: r.sugestoes });
        trocar(); // atualiza a grade com o horário que voou
      }
    });
  }

  const resumoQuando = dia && inicio ? `${diaCurto(dia)} · ${hora(inicio)}` : "escolhe o horário";

  return (
    <form
      className={s.grid}
      onSubmit={(e) => {
        e.preventDefault();
        enviar();
      }}
    >
      <section className={s.ficha} aria-label="Escolha do horário">
        <img src="/rebel/papel-ficha.svg" alt="" className={s.papelFicha} />
        <img src="/rebel/fita.svg" alt="" className={`${s.fita} ${s.fitaEsq}`} />
        <img src="/rebel/fita.svg" alt="" className={`${s.fita} ${s.fitaDir}`} />
        <div className={s.fichaConteudo}>
          <fieldset className={s.passo}>
            <legend className={s.passoTitulo}>
              <span className={s.passoNum}>1</span>
              <span className={s.passoNome}>Serviço</span>
            </legend>
            {servicos.map((sv) => (
              <button
                key={sv.id}
                type="button"
                className={s.servico}
                aria-pressed={sv.id === servicoId}
                onClick={() => sv.id !== servicoId && trocar(sv.id)}
              >
                <span className={s.marca}>{sv.id === servicoId && <img src="/rebel/check.svg" alt="" />}</span>
                <span className={s.servicoNome}>{sv.nome}</span>
                <img
                  src={sv.id === servicoId ? "/rebel/linha-clara.svg" : "/rebel/linha.svg"}
                  alt=""
                  className={s.pontilhado}
                />
                <span className={s.duracao}>{sv.duracaoMin} min</span>
                <span className={s.preco}>{reais(sv.precoCentavos)}</span>
              </button>
            ))}
          </fieldset>

          <fieldset className={s.passo}>
            <legend className={s.passoTitulo}>
              <span className={s.passoNum}>2</span>
              <span className={s.passoNome}>Com quem</span>
            </legend>
            <div className={s.chips}>
              {barbeiros.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={s.chip}
                  aria-pressed={b.id === barbeiroId}
                  onClick={() => b.id !== barbeiroId && trocar(servicoId, b.id)}
                >
                  {b.nome}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className={s.passo} aria-busy={carregando}>
            <legend className={s.passoTitulo}>
              <span className={s.passoNum}>3</span>
              <span className={s.passoNome}>Quando</span>
            </legend>
            <div className={s.topoDias}>
              <span>próximos dias</span>
              {agenda.length > 0 && <span className={s.arrasta}>arrasta → até {ddmm(agenda.at(-1)!.dia)}</span>}
            </div>
            <div className={s.faixaDias} role="group" aria-label="Dias">
              {agenda.map((d) => (
                <BotaoDia key={d.dia} d={d} selecionado={d.dia === dia} onEscolher={() => setDia(d.dia)} classe={s.dia} />
              ))}
            </div>
            <button type="button" className={s.linkCal} aria-expanded={calendario} onClick={() => setCalendario(!calendario)}>
              {calendario ? <span className={s.fecharCal}>– fechar calendário</span> : "+ precisa de mais tempo? ver calendário"}
            </button>
            {calendario && <Calendario agenda={agenda} dia={dia} onEscolher={setDia} janela={props.janelaDias} antes={props.antecedenciaMinDias} />}

            <Horarios diaAtual={diaAtual} inicio={inicio} onEscolher={setInicio} />
          </fieldset>
        </div>
      </section>

      <div className={s.lateral}>
        <aside className={s.comanda} aria-label="Comanda">
          <img src="/rebel/papel-comanda.svg" alt="" className={s.papelComanda} />
          <img src="/rebel/fita.svg" alt="" className={`${s.fita} ${s.fitaComanda}`} />
          <div className={s.comandaConteudo}>
            <div className={s.comandaTopo}>
              <span className={s.comandaTitulo}>Comanda</span>
              <span className={s.comandaNum}>nº ––––</span>
            </div>
            <dl className={s.linhas}>
              <Linha rotulo="serviço" valor={servico?.nome ?? "—"} />
              <Linha rotulo="com" valor={barbeiro?.nome ?? "—"} />
              <Linha rotulo="dia" valor={dia ? diaCurto(dia) : "—"} />
              <Linha rotulo="hora" valor={inicio ? hora(inicio) : "—"} />
              <Linha rotulo="duração" valor={servico ? `${servico.duracaoMin} min` : "—"} />
              <Linha rotulo="total" valor={servico ? reais(servico.precoCentavos) : "—"} total />
            </dl>

            <div className={s.passoDados}>
              <span className={s.passoNum}>4</span>
              <span className={s.passoNome}>Teus dados</span>
            </div>
            <Campo
              id="nome"
              rotulo="teu nome"
              placeholder="como a gente te chama"
              autoComplete="name"
              value={dados.nome}
              onChange={(v) => setDados({ ...dados, nome: v })}
            />
            <Campo
              id="whatsapp"
              rotulo="whatsapp"
              placeholder="(53) 9 ____-____"
              autoComplete="tel-national"
              inputMode="tel"
              type="tel"
              value={dados.whatsapp}
              onChange={(v) => setDados({ ...dados, whatsapp: v })}
            />
            <Campo
              id="aniversario"
              rotulo="aniversário"
              placeholder="dd/mm"
              inputMode="numeric"
              maxLength={5}
              value={dados.aniversario}
              onChange={(v) => {
                const n = v.replace(/\D/g, "").slice(0, 4);
                setDados({ ...dados, aniversario: n.length > 2 ? `${n.slice(0, 2)}/${n.slice(2)}` : n });
              }}
            />

            {erro && (
              <p className={s.erro} role="alert">
                {erro}
              </p>
            )}
            <button type="submit" className={`${s.confirmar} ${s.soDesktop}`} disabled={enviando}>
              {enviando ? "Enviando…" : "Confirmar"}
              <img src="/rebel/seta.svg" alt="" width={26} height={26} />
            </button>
            <p className={s.aviso}>
              Teu horário fica guardado enquanto a gente confirma pelo WhatsApp. Ao confirmar, você concorda com a{" "}
              <a href="/privacidade">política de privacidade</a>.
            </p>
          </div>
        </aside>

        <div className={s.bomSaber}>
          <p className={s.bomSaberTitulo}>bom saber antes de marcar</p>
          <ul>
            <li>Tolerância de {props.toleranciaMin} minutos de atraso.</li>
            <li>Não vai conseguir vir? Avisa no WhatsApp.</li>
            <li>
              {props.faltasParaCobrar === 2 ? "Duas" : props.faltasParaCobrar} faltas sem aviso: o próximo horário é cobrado.
            </li>
            <li>Pix, dinheiro, débito ou crédito.</li>
          </ul>
        </div>
        <p className={s.semCadastro}>
          sem cadastro,
          <br />
          sem senha
        </p>
      </div>

      {/* Celular: ação principal na zona do polegar */}
      <div className={s.barraFixa}>
        <div className={s.barraResumo}>
          <span className={s.barraQuando}>{resumoQuando}</span>
          <span className={s.barraTotal}>{servico ? reais(servico.precoCentavos) : ""}</span>
        </div>
        <button type="submit" className={s.confirmar} disabled={enviando}>
          {enviando ? "Enviando…" : "Confirmar"}
          <img src="/rebel/seta.svg" alt="" width={26} height={26} />
        </button>
      </div>

      {voou && (
        <Voou
          escolhido={voou.escolhido}
          sugestoes={voou.sugestoes}
          barbeiro={barbeiro?.nome ?? ""}
          enviando={enviando}
          onConfirmar={(h) => {
            setInicio(h);
            setVoou(null);
            enviar(h);
          }}
          onOutroDia={() => {
            setVoou(null);
            setInicio(null);
            setCalendario(true);
          }}
        />
      )}
    </form>
  );
}

function BotaoDia(p: { d: DiaAgenda; selecionado: boolean; onEscolher: () => void; classe: string; mes?: boolean }) {
  const estado = estadoDia(p.d);
  return (
    <button
      type="button"
      className={p.classe}
      data-estado={estado}
      aria-pressed={p.selecionado}
      disabled={estado !== "livre"}
      aria-label={`${semanaLonga(p.d.dia)}, ${ddmm(p.d.dia)}${estado === "livre" ? "" : `, ${estado}`}`}
      onClick={p.onEscolher}
    >
      {!p.mes && <span className={s.diaSemana}>{semana(p.d.dia)}</span>}
      <span className={s.diaNum}>{numeroDia(p.d.dia)}</span>
      {p.mes && numeroDia(p.d.dia) === 1 && <span className={s.diaMes}>{nomeMes(p.d.dia).slice(0, 3)}</span>}
    </button>
  );
}

function Calendario({ agenda, dia, onEscolher, ...regra }: { agenda: DiaAgenda[]; dia: string | null; onEscolher: (d: string) => void; janela: number; antes: number }) {
  if (agenda.length === 0) return null;
  // Começa na segunda da semana do 1º dia; buracos antes/depois da janela ficam apagados.
  const antes = (new Date(`${agenda[0].dia}T12:00:00Z`).getUTCDay() + 6) % 7;
  const depois = (7 - ((antes + agenda.length) % 7)) % 7;
  const meses = [...new Set(agenda.map((d) => nomeMes(d.dia)))];
  return (
    <div className={s.calendario}>
      <div className={s.calTopo}>
        <span className={s.calMeses}>{meses.join(" → ")}</span>
        <span className={s.calAte}>até {ddmm(agenda.at(-1)!.dia)}</span>
      </div>
      <div className={s.calGrade} role="group" aria-label="Calendário">
        {["seg", "ter", "qua", "qui", "sex", "sáb", "dom"].map((d) => (
          <span key={d} className={s.calSemana} aria-hidden>
            {d}
          </span>
        ))}
        {Array.from({ length: antes }, (_, i) => (
          <span key={`a${i}`} className={s.calVazio} />
        ))}
        {agenda.map((d) => (
          <BotaoDia key={d.dia} d={d} mes selecionado={d.dia === dia} onEscolher={() => onEscolher(d.dia)} classe={s.calDia} />
        ))}
        {Array.from({ length: depois }, (_, i) => (
          <span key={`d${i}`} className={s.calVazio} />
        ))}
      </div>
      <p className={s.calLegenda}>
        agenda abre até {regra.janela} dias · {regra.antes ? `marca com ${regra.antes} ${regra.antes === 1 ? "dia" : "dias"} de antecedência` : "dá pra marcar pro mesmo dia"} · domingo fechado · riscado = lotado
      </p>
    </div>
  );
}

function Horarios(p: { diaAtual?: DiaAgenda; inicio: string | null; onEscolher: (h: string) => void }) {
  if (!p.diaAtual) return <p className={s.semHorario}>Escolhe um dia ali em cima.</p>;
  if (p.diaAtual.grade.length === 0) return <p className={s.semHorario}>Fechado nesse dia.</p>;
  const turnos = ["manhã", "tarde", "noite"]
    .map((t) => [t, p.diaAtual!.grade.filter((h) => turno(h) === t)] as const)
    .filter(([, hs]) => hs.length > 0);
  return (
    <div className={s.turnos}>
      {p.diaAtual.livres.length === 0 && <p className={s.semHorario}>Esse dia lotou. Tenta outro?</p>}
      {turnos.map(([t, hs]) => (
        <div key={t} className={s.turno} role="group" aria-label={t}>
          <span className={s.turnoNome}>{t}</span>
          <div className={s.horarios}>
            {hs.map((h) => {
              const livre = p.diaAtual!.livres.includes(h);
              return (
                <button
                  key={h}
                  type="button"
                  className={s.horario}
                  data-ocupado={!livre || undefined}
                  disabled={!livre}
                  aria-pressed={h === p.inicio}
                  aria-label={livre ? hora(h) : `${hora(h)}, ocupado`}
                  onClick={() => p.onEscolher(h)}
                >
                  {hora(h)}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function Linha({ rotulo, valor, total }: { rotulo: string; valor: string; total?: boolean }) {
  return (
    <div className={s.linha}>
      <dt>{rotulo}</dt>
      <dd className={total ? s.total : undefined}>{valor}</dd>
    </div>
  );
}

function Campo(
  p: { id: string; rotulo: string; value: string; onChange: (v: string) => void } & Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "onChange" | "value" | "id"
  >,
) {
  const { id, rotulo, onChange, ...resto } = p;
  return (
    <div className={s.campo}>
      <label htmlFor={id}>{rotulo}</label>
      <input id={id} name={id} required onChange={(e) => onChange(e.target.value)} {...resto} />
    </div>
  );
}

function Voou(p: {
  escolhido: string;
  sugestoes: string[];
  barbeiro: string;
  enviando: boolean;
  onConfirmar: (h: string) => void;
  onOutroDia: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [escolha, setEscolha] = useState(p.sugestoes.find((h) => h > p.escolhido) ?? p.sugestoes.at(-1) ?? null);
  useEffect(() => ref.current?.showModal(), []);
  const diaIso = diaLocal(new Date(p.escolhido));
  return (
    <dialog ref={ref} className={s.voou} aria-labelledby="voou-titulo" onCancel={p.onOutroDia}>
      <img src="/rebel/fita.svg" alt="" className={`${s.fita} ${s.fitaEsq}`} />
      <img src="/rebel/fita.svg" alt="" className={`${s.fita} ${s.fitaDir}`} />
      <h2 id="voou-titulo" className={s.voouTitulo}>
        Opa, esse horário voou.
      </h2>
      <p className={s.voouTexto}>
        Alguém marcou {semanaLonga(diaIso)}, {hora(p.escolhido)} com o {p.barbeiro} enquanto você preenchia.{" "}
        {p.sugestoes.length > 0
          ? "Escolhe outro aqui pertinho que o resto continua igual:"
          : "Esse dia lotou, mas tem outros dias abertos."}
      </p>
      {p.sugestoes.length > 0 && (
        <div className={s.sugestoes} role="group" aria-label="Horários perto">
          {p.sugestoes.map((h) => (
            <button key={h} type="button" className={s.sugestao} aria-pressed={h === escolha} onClick={() => setEscolha(h)}>
              <span className={s.sugestaoHora}>{hora(h)}</span>
              <span className={s.sugestaoCom}>com {p.barbeiro}</span>
            </button>
          ))}
        </div>
      )}
      <div className={s.voouAcoes}>
        {escolha && (
          <button type="button" className={s.confirmar} disabled={p.enviando} onClick={() => p.onConfirmar(escolha)}>
            Confirmar {hora(escolha)}
            <img src="/rebel/seta.svg" alt="" width={26} height={26} />
          </button>
        )}
        <button type="button" className={s.outroDia} onClick={p.onOutroDia}>
          ver outro dia
        </button>
      </div>
    </dialog>
  );
}
