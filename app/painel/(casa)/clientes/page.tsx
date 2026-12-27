import Link from "next/link";
import { Suspense } from "react";
import { ddmm, diaFalado, mostraWhatsapp, semana } from "@/lib/formato";
import { diaLocal } from "@/lib/horarios";
import type { Filtro } from "@/lib/painel/clientes";
import { lerCasa, lerClientes, lerFicha } from "@/lib/painel/dados";
import { exigeUsuario } from "@/lib/sessao";
import Topo from "../Topo";
import Busca from "./Busca";
import { type Endereco, paraClientes } from "./endereco";
import Ficha from "./Ficha";
import NovoCliente from "./NovoCliente";
import * as s from "../../ui";

const FILTROS: [Filtro, string][] = [["todos", "Todos"], ["aniversario", "Aniversário no mês"], ["sumidos", "Sumidos +60 dias"], ["falta", "Com falta"]];
const COLUNAS = "lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.1fr)_52px_104px] lg:gap-3";

export default function ClientesPage({ searchParams }: PageProps<"/painel/clientes">) {
  return (
    <>
      <Topo titulo="Clientes">Todo mundo que já marcou, pelo site ou pela casa</Topo>
      <Suspense fallback={<p className={`${s.vazio} px-4 lg:px-8`}>Abrindo os clientes…</p>}>
        <Clientes searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Clientes({ searchParams }: Pick<PageProps<"/painel/clientes">, "searchParams">) {
  await exigeUsuario();
  const bruto = await searchParams;
  const um = (k: string) => (typeof bruto[k] === "string" ? bruto[k] : undefined);
  const aqui: Endereco = {
    busca: um("busca"),
    filtro: FILTROS.find(([f]) => f === um("filtro"))?.[0],
    pagina: Number(um("pagina")) || undefined,
    cliente: um("cliente"),
  };
  const [{ clientes, total, contagens }, casa, ficha] = await Promise.all([
    lerClientes(aqui),
    lerCasa(),
    aqui.cliente ? lerFicha(aqui.cliente) : null,
  ]);
  const agora = new Date();
  const hoje = diaLocal(agora);
  const cobrar = casa.config.faltasParaCobrar;

  return (
    <div className="p-4 lg:px-8 lg:pt-0 lg:pb-10 xl:flex xl:items-start xl:gap-5">
      {/* Com a ficha aberta, a lista só continua à vista na tela larga. */}
      <div className={`flex min-w-0 flex-1 flex-col gap-4 lg:gap-5 ${ficha ? "max-xl:hidden" : ""}`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:justify-between">
          <Busca aqui={aqui} />
          <NovoCliente />
        </div>
        <nav aria-label="Filtros" className="flex flex-wrap gap-1.5">
          {FILTROS.map(([f, texto]) => (
            <Link key={f} className={s.pilula} aria-current={f === (aqui.filtro ?? "todos")} href={paraClientes({ busca: aqui.busca, filtro: f === "todos" ? undefined : f })}>
              {texto} <span className="font-normal opacity-75">{contagens[f]}</span>
            </Link>
          ))}
        </nav>
        {aqui.cliente && !ficha && <p className={s.erro} role="alert">Não achei esse cliente. Procura na lista.</p>}
        <div className="border border-tinta bg-papel-claro lg:border-[1.5px]">
          <div className={`hidden bg-tinta px-4 py-2.5 text-xs font-semibold text-papel ${COLUNAS}`} aria-hidden>
            {["Nome", "WhatsApp", "Aniversário", "Última visita", "Visitas", "Faltas"].map((x) => <span key={x}>{x}</span>)}
          </div>
          <ul className="divide-y divide-tinta/12">
            {clientes.map((c) => {
              const { ultimaVisita: corte, ultimaTattoo: tattoo } = c;
              const foiTattoo = tattoo && (!corte || tattoo.inicio > corte.inicio);
              const ultima = foiTattoo ? tattoo : corte;
              const quando = ultima ? `${foiTattoo ? "tattoo " : ""}${dia(ultima.inicio, hoje)}` : "ainda não veio";
              const faltas = c.faltas > 0 && (
                <span className={s.etiqueta} data-tom={c.faltas >= cobrar ? undefined : "fita"}>
                  {c.faltas === 1 ? "1 falta" : `${c.faltas} faltas`}{c.faltas >= cobrar && " · cobrar"}
                </span>
              );
              return (
                <li key={c.id}>
                  <Link
                    href={paraClientes({ ...aqui, cliente: c.id })}
                    aria-current={c.id === ficha?.id}
                    className={`flex items-center gap-3 px-3.5 py-3 text-[13px] text-tinta-suave hover:bg-fita aria-[current=true]:bg-fita lg:px-4 lg:text-sm ${COLUNAS}`}
                  >
                    <span className={`${s.avatar} size-[38px]! ${s.soCelular}`} aria-hidden>{c.nome[0]}</span>
                    <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                      <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                        <b className="min-w-0 text-[15px] font-semibold wrap-anywhere text-tinta lg:text-sm">{c.nome}</b>
                        <span className="contents lg:hidden">
                          {c.aniversario && <span className={s.etiqueta} data-tom="tinta">aniversário {semana(c.aniversario)}</span>}
                          {faltas}
                        </span>
                      </span>
                      <span className={s.soCelular}>{quando}{!foiTattoo && corte && ` · ${corte.servico.nome.toLowerCase()}`}</span>
                    </span>
                    <span className={s.soComputador}>{mostraWhatsapp(c.whatsapp)}</span>
                    <span className={s.soComputador}>
                      {c.aniversarioDia ? [c.aniversarioDia, c.aniversarioMes].map((n) => String(n).padStart(2, "0")).join("/") : "—"}
                      {c.aniversario && <b className="block text-xs font-semibold text-tinta">{c.aniversario === hoje ? "hoje" : semana(c.aniversario)}</b>}
                    </span>
                    <span className={s.soComputador}>{quando}{ultima && ` · ${ultima.profissional.nome}`}</span>
                    <span className={s.soComputador}>{c.visitas}</span>
                    <span className={s.soComputador}>{faltas || "—"}</span>
                    <span className={`text-[22px] text-cinza ${s.soCelular}`} aria-hidden>›</span>
                  </Link>
                </li>
              );
            })}
            {clientes.length === 0 && <li className="px-4 py-6 text-sm text-tinta-suave">Ninguém por aqui.</li>}
          </ul>
        </div>
        {total > 0 && (
          <p className="flex justify-between text-[13px] text-cinza">
            mostrando {clientes.length} de {total}
            {clientes.length < total && (
              <Link scroll={false} className="font-semibold text-tinta underline" href={paraClientes({ ...aqui, pagina: (aqui.pagina ?? 1) + 1 })}>ver mais ↓</Link>
            )}
          </p>
        )}
      </div>
      {ficha && (
        <Ficha
          key={ficha.id}
          c={ficha}
          casa={{ servicos: casa.servicos, barbeiros: casa.equipe.filter((x) => x.funcao === "BARBEIRO" && x.ativo) }}
          planos={casa.planos.filter((x) => x.ativo && x.cortes > 0)}
          faltasParaCobrar={cobrar}
          agora={agora}
          hoje={hoje}
          voltar={paraClientes({ ...aqui, cliente: undefined })}
        />
      )}
    </div>
  );
}

/** "hoje", "24/11", "24/11/2025" */
function dia(d: Date, hoje: string) {
  const x = diaLocal(d);
  if (x === hoje) return diaFalado(x, hoje);
  return x.slice(0, 4) === hoje.slice(0, 4) ? ddmm(x) : `${ddmm(x)}/${x.slice(0, 4)}`;
}
