"use client";

import { useState } from "react";
import { diaFalado, hora, mostraWhatsapp, reais } from "@/lib/formato";
import { diaLocal } from "@/lib/horarios";
import type { lerPendentes } from "@/lib/painel/dados";
import { aprovar } from "../acoes";
import Janelas, { type Aberta, Erro, useAcao } from "./Janelas";
import * as s from "../ui";

export type Pendente = Awaited<ReturnType<typeof lerPendentes>>[number];

/** Pedidos do site esperando resposta: aba "Pedidos" no celular, coluna da direita no computador. */
export default function Pedidos(p: { pendentes: Pendente[]; agora: Date; hoje: string }) {
  const [aberta, setAberta] = useState<Aberta | null>(null);
  if (p.pendentes.length === 0) return <p className={s.vazio}>Nenhum pedido esperando. Tudo respondido.</p>;
  return (
    <>
      <ul className="flex max-w-xl flex-col gap-4">
        {p.pendentes.map((a) => (
          <Pedido key={a.id} a={a} hoje={p.hoje} abrir={setAberta} />
        ))}
      </ul>
      <Janelas aberta={aberta} abrir={setAberta} agora={p.agora} hoje={p.hoje} />
    </>
  );
}

function Pedido({ a, hoje, abrir }: { a: Pendente; hoje: string; abrir: (x: Aberta) => void }) {
  const { rodar, rodando, erro } = useAcao();
  return (
    <li className="flex flex-col gap-2 border-[1.5px] border-dashed border-ambar-escuro bg-papel-claro p-3.5 text-sm text-tinta-suave">
      <div className="flex items-center justify-between">
        <b className="font-placa text-xl leading-none font-black tracking-[0.02em] text-tinta uppercase">
          {diaFalado(diaLocal(a.inicio), hoje)}, {hora(a.inicio)}
        </b>
        {a.clienteNovo && <span className={s.etiqueta} data-tom="tinta">cliente novo</span>}
      </div>
      <b className="text-base font-semibold text-tinta">{a.cliente.nome}</b>
      <span>
        {a.servico.nome} · {reais(a.valorCentavos ?? a.servico.precoCentavos)} · com {a.profissional.nome}
      </span>
      <span>{mostraWhatsapp(a.cliente.whatsapp)}</span>
      <Erro>{erro}</Erro>
      <div className={s.dupla}>
        <button className={s.positivo} disabled={rodando} onClick={() => rodar(() => aprovar(a.id), (d) => d.whatsapp)}>
          {rodando ? "Aprovando…" : "Aprovar"}
        </button>
        <button className={`${s.secundario} ${s.perigo}`} disabled={rodando} onClick={() => abrir({ tipo: "recusar", a })}>
          Recusar
        </button>
      </div>
      <button className="w-fit py-1 text-[13px] font-medium underline" onClick={() => abrir({ tipo: "detalhe", a })}>
        remarcar ou chamar no WhatsApp →
      </button>
    </li>
  );
}
