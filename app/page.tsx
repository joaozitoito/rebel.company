/* eslint-disable @next/next/no-img-element -- SVGs do Figma e fotos pequenas com filtro P&B */
import Link from "next/link";
import { connection } from "next/server";
import { cache, type CSSProperties, Fragment, type ReactNode, Suspense } from "react";
import Header from "@/components/Header";
import { INSTAGRAM, MAPA, WHATSAPP_CASA } from "@/lib/casa";
import { db } from "@/lib/db";
import { reais, relogio } from "@/lib/formato";
import Fundo from "./Fundo";
import s from "./home.module.css";

// Home (Figma 37:111 desktop, 42:111 celular)
export default function Home() {
  return (
    <>
      <Header home />
      <main>
        <Hero />
        <Faixas />
        <Servicos />
        <Equipe />
        <Flash />
        <Trabalhos />
        <Casa />
        <Agenda />
      </main>
      <Rodape />
      <div className={s.barraFixa}>
        <Botao href="/agendar" cor="vermelho">Corte</Botao>
        <Botao href="/orcar" cor="papel">Tattoo</Botao>
      </div>
    </>
  );
}

/* ---------- Peças ---------- */

const externo = { target: "_blank", rel: "noopener noreferrer" };
const vars = (v: Record<`--${string}`, string>) => v as CSSProperties;

function Botao(p: { href: string; cor: "vermelho" | "tinta" | "papel"; children: ReactNode }) {
  return (
    <Link href={p.href} className={`${s.botao} ${s[p.cor]}`}>
      {p.children}
      <img src={p.cor === "papel" ? "/rebel/seta-tinta.svg" : "/rebel/seta.svg"} alt="" width={26} height={26} />
    </Link>
  );
}

const Fita = ({ em }: { em: "topo" | "supEsq" | "supDir" | "infEsq" | "infDir" }) => (
  <img src="/rebel/fita.svg" alt="" className={`${s.fita} ${s[em]}`} />
);

const Papel = ({ nome }: { nome: string }) => (
  <i
    className={s.papelRasgado}
    style={vars({ "--d": `url(/rebel/home/papel-${nome}.svg)`, "--m": `url(/rebel/home/papel-${nome}-m.svg)` })}
  />
);

/** Texto que o design encurta no celular. */
const Texto = ({ desktop, celular }: { desktop: ReactNode; celular: ReactNode }) => (
  <>
    <span className={s.soDesktop}>{desktop}</span>
    <span className={s.soCelular}>{celular}</span>
  </>
);

/* ---------- Hero ---------- */

const lerConfig = cache(async () => {
  await connection(); // horário e parcela mudam no painel: sempre os do banco
  return db.configCasa.findUniqueOrThrow({ where: { id: 1 } });
});

/** "9h–19h" do painel (segunda vale pra semana toda); na placa, "09H – 19H". */
const Horario = (p: { dia: 1 | 6; placa?: boolean }) => (
  <Suspense fallback={"\u00a0"}>
    <HorarioDoBanco {...p} />
  </Suspense>
);
async function HorarioDoBanco({ dia, placa }: { dia: 1 | 6; placa?: boolean }) {
  const [abre, fecha] = ((await lerConfig()).horarios as Record<string, [string, string]>)[dia];
  return placa ? `${abre} – ${fecha}`.replace(/:00/g, "H").replace(/:/g, "H") : `${relogio(abre)}–${relogio(fecha)}`;
}

const HORARIOS = [
  [<Horario key="semana" dia={1} placa />, "segunda a sexta", true],
  [<Horario key="sabado" dia={6} placa />, "sábado · dia de flash", true],
  ["Fechado", "domingo e feriado", false],
] as const;

function Hero() {
  return (
    <section className={`${s.secao} ${s.vermelha}`}>
      <Fundo secao="hero" />
      <div className={`${s.palco} ${s.hero}`}>
        <p className={s.heroTopo}>
          <span>
            Barbearia &amp; tattoo · Pelotas — RS<span className={s.soDesktop}> · desde a Padre Anchieta, 2144</span>
          </span>
          <span className={s.soDesktop}>nº 2144</span>
        </p>
        <h1 className={s.assinatura}>
          <span>Rebel</span> <span>Company</span>
        </h1>
        <p className={s.heroTitulo}>
          Corte atemporal.
          <br />
          Arte que marca.
        </p>
        <p className={s.manifesto}>
          Acolhendo o design consciente, movimento e corte atemporal que transforma gestos simples em obras expressivas,
          com personalidade e estilo.
        </p>
        <div className={s.botoes}>
          <Botao href="/agendar" cor="papel">Agendar corte</Botao>
          <Botao href="/orcar" cor="tinta">Orçar tattoo</Botao>
        </div>
        <div className={s.horarios}>
          <div className={s.horariosCard}>
            <h2>
              Horários <small>de atendimento</small>
            </h2>
            <dl>
              {HORARIOS.map(([hora, dia, aberto]) => (
                <div key={dia} data-aberto={aberto}>
                  <dt>{dia}</dt>
                  <dd>{hora}</dd>
                  <span className={s.toggle}>
                    <img src="/rebel/home/toggle-off.svg" alt="" />
                    {aberto && <img src="/rebel/home/toggle-on.svg" alt="" />}
                  </span>
                </div>
              ))}
            </dl>
          </div>
          <svg className={s.relogio} viewBox="-39 -39 78 78" aria-hidden>
            <circle r="36.5" />
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} d="M0-31v7" transform={`rotate(${i * 30})`} />
            ))}
            <path className={s.ponteiroHora} d="M0 1v-18" />
            <path className={s.ponteiroMinuto} d="M1 2l-18-18" />
          </svg>
        </div>
        <p className={s.endereco}>Rua Padre Anchieta, 2144 · em frente à Cafeteria Orion · é só chegar</p>
      </div>
    </section>
  );
}

/* ---------- Faixas ---------- */

const PALAVRAS = ["Corte", "Barba", "Texturas", "Moicano", "Shaggy", "Mullet", "Sobrancelha", "Tatuagem", "Flash", "Café & vinil", "Seg a sáb"];

function Faixas() {
  return (
    <div className={s.faixas} aria-hidden>
      {(["papel", "vermelha"] as const).map((estrela) => (
        <div key={estrela} className={s.faixa} data-estrela={estrela}>
          <div className={s.trilho}>
            {/* conteúdo 2x: o trilho anda meia largura e recomeça sem emenda */}
            {[...PALAVRAS, ...PALAVRAS].map((p, i) => (
              <Fragment key={i}>
                {p}
                <img src={`/rebel/home/estrela-${estrela}.svg`} alt="" />
              </Fragment>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Serviços ---------- */

function Servicos() {
  return (
    <section id="servicos" className={`${s.secao} ${s.creme}`}>
      <Fundo secao="servicos" />
      <div className={`${s.palco} ${s.servicos}`}>
        <div className={s.servicosTexto}>
          <p className={s.chamada}>Tabela da casa</p>
          <h2 className={s.titulo}>O que tem aqui dentro.</h2>
          <p className={s.corpo}>
            <Texto
              desktop="Corte, barba e tattoo debaixo do mesmo teto. Preço na parede, sem surpresa no caixa — e tempo de cadeira de verdade, que corte bom não se faz correndo."
              celular="Preço na parede, sem surpresa no caixa."
            />
          </p>
          <p className={`${s.rabisco} ${s.soDesktop}`}>sem cadastro, sem complicação</p>
        </div>
        <div className={s.placa}>
          <div className={s.placaConteudo}>
            <Suspense fallback={<div className={s.precosCarregando} />}>
              <Precos />
            </Suspense>
            <h3>
              Tatuagem <small>Emerson</small>
            </h3>
            <dl>
              <Linha nome="Orçamento" valor="pelo WhatsApp" />
              <Linha nome="Parcela" valor={<Suspense fallback="no cartão"><Parcelas /></Suspense>} />
            </dl>
            <p className={`${s.placaNota} ${s.soDesktop}`}>* pix, dinheiro, débito ou crédito · tattoo parcela no cartão</p>
          </div>
          <Fita em="supEsq" />
          <Fita em="supDir" />
        </div>
        <div className={s.servicosBotao}>
          <Botao href="/agendar" cor="vermelho">Agendar corte</Botao>
        </div>
      </div>
    </section>
  );
}

const Linha = ({ nome, valor }: { nome: string; valor: ReactNode }) => (
  <div className={s.linha}>
    <dt>{nome}</dt>
    <i />
    <dd>{valor}</dd>
  </div>
);

const Parcelas = async () => `até ${(await lerConfig()).parcelasMax}x no cartão`;

async function Precos() {
  await connection(); // preço muda no painel: sempre o do banco
  const [servicos, planos] = await Promise.all([
    db.servico.findMany({ where: { ativoSite: true }, orderBy: { id: "asc" } }),
    db.plano.findMany({ where: { ativo: true }, orderBy: { id: "asc" } }),
  ]);
  return (
    <>
      <h3>
        Barbearia <small>com o Guizzy</small>
      </h3>
      <dl>
        {servicos.map((x) => (
          <Linha key={x.id} nome={x.nome} valor={reais(x.precoCentavos)} />
        ))}
      </dl>
      <h3>
        Planos do mês <small className={s.soDesktop}>cabelo sempre em dia</small>
      </h3>
      <dl>
        {planos.map((x) => (
          <Linha key={x.id} nome={x.nome} valor={reais(x.precoCentavos)} />
        ))}
      </dl>
    </>
  );
}

/* ---------- Equipe ---------- */

function Equipe() {
  return (
    <section id="equipe" className={`${s.secao} ${s.vermelha}`}>
      <Fundo secao="equipe" />
      <div className={`${s.palco} ${s.equipe}`}>
        <div className={s.equipeTopo}>
          <h2>
            Quem faz <em>a equipe</em>
          </h2>
          <p className={`${s.corpo} ${s.soDesktop}`}>
            Um barbeiro e um tatuador. Cada um com seu traço, cada um com sua agenda.
          </p>
        </div>
        <div className={s.lambes}>
          <Link href="/agendar" className={s.lambe} style={vars({ "--r": "2.2deg" })}>
            <Papel nome="guizzy" />
            <Foto />
            <div>
              <span className={s.funcao}>Barbeiro</span>
              <h3>Guizzy</h3>
              <p>
                <Texto
                  desktop="Cortes com textura. Se tu chegar com uma foto, ele chega mais perto ainda. @guizzybarber"
                  celular="Cortes com textura · @guizzybarber"
                />
              </p>
              <b>
                <Texto desktop="Agenda com o Guizzy →" celular="Agendar →" />
              </b>
            </div>
            <Fita em="topo" />
          </Link>
          <Link href="/orcar" className={s.lambe} style={vars({ "--r": "1.3deg" })}>
            <Papel nome="emerson" />
            <Foto />
            <div>
              <span className={`${s.funcao} ${s.tinta}`}>Tatuador</span>
              <h3>Emerson</h3>
              <p>
                <Texto desktop="Tatuagem a partir da tua ideia. Orçamento pelo WhatsApp." celular="Orçamento pelo WhatsApp." />
              </p>
              <b>Falar no WhatsApp →</b>
            </div>
            <Fita em="topo" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Lugar de foto que a casa ainda não mandou (HANDOFF seção 7). */
const Foto = () => <span className={s.semFoto}>cole a foto aqui</span>;

/* ---------- Flash ---------- */

// shortcut: folha de exemplo do Figma; quando o Emerson mandar os desenhos, vira tabela com imagem e reservado.
const RESERVADOS = [2, 6];

function Flash() {
  return (
    <section id="flash" className={`${s.secao} ${s.creme}`}>
      <Fundo secao="flash" />
      <div className={`${s.palco} ${s.flash}`}>
        <div className={s.folha} style={vars({ "--r": "0deg" })}>
          <Papel nome="flash" />
          <div className={s.folhaTopo}>
            <div>
              <p className={s.rotulo}>Folha de flash · nº 01</p>
              <h2 className={s.titulo}>Flash do Emerson</h2>
            </div>
            <p className={s.recado}>
              sábado é dia
              <br />
              de flash tattoo
              <span className={s.soDesktop}>traz tua ideia</span>
            </p>
          </div>
          <ul className={s.desenhos}>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
              const reservado = RESERVADOS.includes(n);
              return (
                <li key={n} data-reservado={reservado}>
                  <div>{reservado ? <span className={s.carimbo}>já foi</span> : `flash 0${n}`}</div>
                  <span>nº 0{n}</span>
                  <b>{reservado ? "reservado" : "livre"}</b>
                </li>
              );
            })}
          </ul>
          <div className={s.folhaBase}>
            <Botao href="/orcar" cor="tinta">Quero um flash</Botao>
            <p className={`${s.rotulo} ${s.soDesktop}`}>valor e tamanho direto com o Emerson · parcela no cartão</p>
          </div>
          <Fita em="supEsq" />
          <Fita em="supDir" />
          <Fita em="infEsq" />
          <Fita em="infDir" />
        </div>
      </div>
    </section>
  );
}

/* ---------- Trabalhos ---------- */

function Xerox(p: { legenda: string; foto?: string; gira: number; fita?: number; classe: string }) {
  return (
    <figure className={`${s.xerox} ${s[p.classe]}`} style={vars({ "--r": `${p.gira}deg`, "--fita": `${p.fita ?? -4}deg` })}>
      {p.foto ? <img src={`/rebel/home/foto-${p.foto}.jpg`} alt="" loading="lazy" className={s.foto} /> : <Foto />}
      <figcaption>{p.legenda}</figcaption>
      <Fita em="topo" />
    </figure>
  );
}

function Trabalhos() {
  return (
    <section id="trabalhos" className={`${s.secao} ${s.vermelha}`}>
      <Fundo secao="trabalhos" />
      <div className={`${s.palco} ${s.trabalhos}`}>
        <h2>Direto da cadeira</h2>
        <a href={INSTAGRAM} {...externo} className={s.insta}>
          mais no @r3bel.company →
        </a>
        <div className={s.varal}>
          <Xerox classe="x1" foto="moicano" legenda="Moicano" gira={3} fita={4} />
          <Xerox classe="x2" legenda="Tattoo · Emerson" gira={-2.4} />
          <Xerox classe="x3" foto="taper" legenda="Taper com volume" gira={1.6} />
          <Xerox classe="x4" foto="social" legenda="Corte social" gira={-3} />
          <Xerox classe="x5" legenda="Fine line · Emerson" gira={-1.8} fita={4} />
          <Xerox classe="x6" legenda="Flash · Emerson" gira={2.6} />
          <p className={s.marca}>
            <img src="/rebel/home/seta-mao.svg" alt="" />
            cortou ou tatuou aqui?
            <small>marca @r3bel.company</small>
          </p>
        </div>
      </div>
    </section>
  );
}

/* ---------- A casa ---------- */

function Casa() {
  return (
    <section className={`${s.secao} ${s.creme}`}>
      <Fundo secao="casa" />
      <div className={`${s.palco} ${s.casa}`}>
        <div className={s.historia} style={vars({ "--r": "1.2deg" })}>
          <Papel nome="historia" />
          <p className={s.rotulo}>Por que Rebel</p>
          <h2 className={s.titulo}>Design consciente.</h2>
          <p className={s.corpo}>
            Acolhendo o design consciente, movimento e corte atemporal que transforma gestos simples em obras
            expressivas, com personalidade e estilo.
          </p>
          <p className={s.recado}>
            personalidade e estilo — <br className={s.soDesktop} />é isso que sai daqui junto com o corte.
          </p>
          <Fita em="supEsq" />
          <Fita em="supDir" />
        </div>
        <div className={s.casaLado}>
          <h2>a casa</h2>
          <ul>
            {["café", "wi-fi", "som no vinil", "chocolate", "estacionamento fácil na rua"].map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <div className={s.achar} style={vars({ "--r": "-2.5deg" })}>
            <Papel nome="endereco" />
            <p className={s.rotulo}>como achar</p>
            <p>
              Rua Padre Anchieta, 2144 — <span className={s.soDesktop}>bem </span>em frente à Cafeteria Orion.
            </p>
            <Fita em="topo" />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Agenda aberta ---------- */

function Agenda() {
  return (
    <section className={`${s.secao} ${s.vermelha}`}>
      <Fundo secao="agenda" />
      <div className={`${s.palco} ${s.agenda}`}>
        <h2>
          Agenda
          <br />
          aberta
        </h2>
        <p className={s.corpo}>
          <span className={s.soDesktop}>Corte com hora marcada, tattoo com conversa antes. </span>
          Seg a sex <Horario dia={1} /><Texto desktop=", " celular=" · " />
          sáb <Horario dia={6} />. Domingo e feriado, fechado.
        </p>
        <div className={s.botoes}>
          <Botao href="/agendar" cor="tinta">Agendar corte</Botao>
          <Botao href="/orcar" cor="papel">Orçar tattoo</Botao>
        </div>
      </div>
    </section>
  );
}

/* ---------- Rodapé ---------- */

function Rodape() {
  return (
    <footer id="onde" className={`${s.secao} ${s.escura}`}>
      <Fundo secao="rodape" />
      <div className={`${s.palco} ${s.rodape}`}>
        <p className={`${s.soChegar} ${s.soDesktop}`}>É só chegar.</p>
        <div className={s.colunas}>
          <img src="/rebel/home/logo-papel.svg" alt="Rebel" className={s.rodapeLogo} />
          <div>
            <h2>Onde</h2>
            <a href={MAPA} {...externo}>
              <Texto desktop="Rua Padre Anchieta, 2144" celular="Padre Anchieta, 2144 · frente à Orion" />
              <span className={s.soDesktop}>
                <small>frente à Cafeteria Orion</small>
                <small>como chegar →</small>
              </span>
            </a>
          </div>
          <div>
            <h2>Quando</h2>
            <p>
              Seg a sex · <Horario dia={1} />
              <br />
              Sáb · <Horario dia={6} />
            </p>
          </div>
          <div>
            <h2>Fala com a gente</h2>
            <a href={INSTAGRAM} {...externo}>
              @r3bel.company
            </a>
            <a href={WHATSAPP_CASA} {...externo}>
              (53) 98102-8496
              <small className={s.soDesktop}>falar no WhatsApp →</small>
            </a>
          </div>
        </div>
        <div className={s.rodapeBase}>
          <span>© 2026 Rebel · Pelotas — RS</span>
          <Link href="/privacidade">Privacidade</Link>
          <span>Movimento ✦ Personalidade ✦ Estilo</span>
        </div>
      </div>
    </footer>
  );
}
