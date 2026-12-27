"use client";

import { type ReactNode, useState } from "react";
import { semanaLonga } from "@/lib/formato";
import { Janela, Opcoes } from "../Janelas";
import type { Tela } from "./tela";
import * as s from "../../ui";

type Edicao<T> = { x: T; guardar: (x: T) => void; tirar?: () => void; fechar: () => void };

/** Mexe numa linha da tabela. Só vai pro banco no "Salvar alterações" da tela. */
function Editor<T extends { id?: string; nome: string }>(
  p: Edicao<T> & { titulo: string; sub: string; children: (x: T, muda: (parte: Partial<T>) => void) => ReactNode },
) {
  const [x, setX] = useState(p.x);
  const muda = (parte: Partial<T>) => setX({ ...x, ...parte });
  return (
    <Janela titulo={p.titulo} sub={p.sub} fechar={p.fechar}>
      <form
        className={s.janelaCorpo}
        onSubmit={(e) => {
          e.preventDefault();
          p.guardar({ ...x, nome: x.nome.trim() });
        }}
      >
        <Campo rotulo="Nome">
          <input required minLength={2} maxLength={40} autoComplete="off" value={x.nome} onChange={(e) => muda({ nome: e.target.value } as Partial<T>)} className={s.entrada} />
        </Campo>
        {p.children(x, muda)}
        {p.tirar && <button type="button" className={s.linkVermelho} onClick={p.tirar}>tirar da lista</button>}
        <div className={s.rodape}>
          <button type="button" className={`${s.secundario} ${s.soComputador}`} onClick={p.fechar}>Cancelar</button>
          <button className={s.secundario}>Pronto</button>
        </div>
      </form>
    </Janela>
  );
}

const Campo = ({ rotulo, children }: { rotulo: string; children: ReactNode }) => (
  <label className={s.campo}>
    <span className={s.rotulo}>{rotulo}</span>
    {children}
  </label>
);

function Numero(p: { rotulo: string; valor: string; mudar: (v: string) => void; min: number; max: number; centavos?: boolean }) {
  return (
    <Campo rotulo={p.rotulo}>
      <input type="number" inputMode={p.centavos ? "decimal" : "numeric"} step={p.centavos ? "0.01" : 1} required min={p.min} max={p.max} value={p.valor} onChange={(e) => p.mudar(e.target.value)} className={s.entrada} />
    </Campo>
  );
}

export function EditarServico(p: Edicao<Tela["servicos"][number]>) {
  return (
    <Editor {...p} titulo={p.x.nome || "Novo serviço"} sub="o tempo de cadeira manda nos horários que o site oferece">
      {(x, muda) => (
        <div className="grid grid-cols-2 gap-3">
          <Numero rotulo="Duração (min)" valor={x.duracaoMin} mudar={(duracaoMin) => muda({ duracaoMin })} min={5} max={480} />
          <Numero rotulo="Preço (R$)" valor={x.preco} mudar={(preco) => muda({ preco })} min={0} max={100000} centavos />
        </div>
      )}
    </Editor>
  );
}

export function EditarPlano(p: Edicao<Tela["planos"][number]>) {
  return (
    <Editor {...p} titulo={p.x.nome || "Novo plano"} sub="quem já comprou continua com o que comprou">
      {(x, muda) => (
        <>
          <Campo rotulo="O que inclui">
            <input required minLength={2} maxLength={80} placeholder="4 cortes por mês" value={x.inclui} onChange={(e) => muda({ inclui: e.target.value })} className={s.entrada} />
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Numero rotulo="Quantos cortes" valor={x.cortes} mudar={(cortes) => muda({ cortes })} min={1} max={31} />
            <Numero rotulo="Preço (R$)" valor={x.preco} mudar={(preco) => muda({ preco })} min={0} max={100000} centavos />
          </div>
        </>
      )}
    </Editor>
  );
}

const DIAS = [1, 2, 3, 4, 5, 6];

export function EditarPessoa(p: Edicao<Tela["equipe"][number]>) {
  return (
    <Editor {...p} titulo={p.x.nome || "Nova pessoa"} sub="quem aparece na agenda e no site">
      {(x, muda) => (
        <>
          {!x.id && (
            <Opcoes rotulo="Função" opcoes={[["BARBEIRO", "Barbeiro"], ["TATUADOR", "Tatuador"]] as const} valor={x.funcao} escolher={(funcao) => muda({ funcao })} />
          )}
          <Campo rotulo={x.funcao === "TATUADOR" ? "WhatsApp (recebe os orçamentos)" : "WhatsApp (se quiser)"}>
            <input type="tel" required={x.ativo && x.funcao === "TATUADOR"} placeholder="(53) 9 ____-____" value={x.whatsapp} onChange={(e) => muda({ whatsapp: e.target.value })} className={s.entrada} />
          </Campo>
          <fieldset className="flex flex-col gap-1.5">
            <legend className={`${s.rotulo} mb-1.5`}>Dias que trabalha</legend>
            <div className="grid grid-cols-3 gap-1">
              {DIAS.map((d) => (
                <label key={d} className={`${s.check} min-h-11`}>
                  <input
                    type="checkbox"
                    checked={x.diasTrabalho.includes(d)}
                    onChange={(e) => muda({ diasTrabalho: e.target.checked ? [...x.diasTrabalho, d].sort() : x.diasTrabalho.filter((y) => y !== d) })}
                  />
                  {/* 1º/11/2026 foi domingo */}
                  {semanaLonga(`2026-11-0${d + 1}`)}
                </label>
              ))}
            </div>
          </fieldset>
          <label className={`${s.check} min-h-11`}>
            <input type="checkbox" checked={x.ativo} onChange={(e) => muda({ ativo: e.target.checked })} />
            Está na equipe
          </label>
        </>
      )}
    </Editor>
  );
}
