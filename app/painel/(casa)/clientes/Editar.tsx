"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { mostraWhatsapp } from "@/lib/formato";
import type { lerFicha } from "@/lib/painel/dados";
import { salvarCliente } from "../../acoes";
import { Erro, Janela, useAcao } from "../Janelas";
import { paraClientes } from "./endereco";
import * as s from "../../ui";

export type Cliente = NonNullable<Awaited<ReturnType<typeof lerFicha>>>;
export const aniversarioDe = (c: Cliente) =>
  c.aniversarioDia ? [c.aniversarioDia, c.aniversarioMes].map((n) => String(n).padStart(2, "0")).join("/") : "";

/** Cadastro novo (sem `c`) ou edição. */
export default function Editar({ c, fechar }: { c?: Cliente; fechar: () => void }) {
  const { push } = useRouter();
  const { rodar, rodando, erro } = useAcao(fechar);
  const [x, setX] = useState({
    nome: c?.nome ?? "",
    whatsapp: c ? mostraWhatsapp(c.whatsapp) : "",
    aniversario: c ? aniversarioDe(c) : "",
    observacao: c?.observacao ?? "",
    faltas: String(c?.faltas ?? 0),
  });
  const campo = (k: keyof typeof x) => ({
    value: x[k],
    onChange: (e: { target: { value: string } }) => setX({ ...x, [k]: e.target.value }),
    className: s.entrada,
    autoComplete: "off",
  });
  return (
    <Janela titulo={c ? "Editar dados" : "Novo cliente"} sub={c ? c.nome : "pra quem ainda não marcou pelo site"} fechar={fechar}>
      <form
        className={s.janelaCorpo}
        onSubmit={(e) => {
          e.preventDefault();
          rodar(async () => {
            const r = await salvarCliente(c?.id ?? null, { ...x, faltas: Number(x.faltas) });
            if (r.ok && !c) push(paraClientes({ cliente: r.dados.id }));
            return r;
          });
        }}
      >
        <label className={s.campo}>
          <span className={s.rotulo}>Nome</span>
          <input required minLength={2} maxLength={80} {...campo("nome")} />
        </label>
        <label className={s.campo}>
          <span className={s.rotulo}>WhatsApp</span>
          <input type="tel" required placeholder="(53) 9 ____-____" {...campo("whatsapp")} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className={s.campo}>
            <span className={s.rotulo}>Aniversário</span>
            <input placeholder="dia/mês" maxLength={5} {...campo("aniversario")} />
          </label>
          {c && (
            <label className={s.campo}>
              <span className={s.rotulo}>Faltas</span>
              <input type="number" inputMode="numeric" required min={0} max={99} {...campo("faltas")} />
            </label>
          )}
        </div>
        <label className={s.campo}>
          <span className={s.rotulo}>Observação</span>
          <textarea rows={3} maxLength={500} placeholder="Degradê baixo, pente 1 na lateral…" {...campo("observacao")} className={`${s.entrada} py-3`} />
        </label>
        <Erro>{erro}</Erro>
        <div className={s.rodape}>
          <button type="button" className={`${s.secundario} ${s.soComputador}`} onClick={fechar}>Cancelar</button>
          <button className={s.positivo} disabled={rodando}>{rodando ? "Salvando…" : "Salvar"}</button>
        </div>
      </form>
    </Janela>
  );
}
