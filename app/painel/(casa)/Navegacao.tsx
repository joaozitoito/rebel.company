"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { CASA, type Item } from "./menu";

type Contas = { cabelo: number; tattoo: number };

export default function Navegacao({ itens, contas, abas }: { itens: Item[]; contas?: Contas; abas?: boolean }) {
  const aqui = usePathname();
  // No celular, as telas da casa ficam dentro da aba "Mais".
  const naAba = abas && CASA.some((i) => i.href === aqui) ? "/painel/mais" : aqui;
  return itens.map((i) => {
    const n = i.conta && contas?.[i.conta];
    const dentro = (
      <>
        <span>{abas ? i.aba : i.rotulo}</span>
        {!!n && (
          <span className="rounded-full bg-ambar px-[7px] py-px text-[11px] font-bold text-tinta">
            {n}
            <span className="sr-only"> esperando</span>
          </span>
        )}
      </>
    );
    const classe = abas ? "group relative flex flex-1 items-center justify-center gap-1 text-sm text-papel/70 before:absolute before:top-1.5 before:h-[3px] before:w-7 aria-[current=page]:font-bold aria-[current=page]:text-papel aria-[current=page]:before:bg-vermelho data-breve:text-papel/40" : "flex min-h-10 items-center justify-between gap-2.5 px-3.5 text-sm text-papel/80 hover:text-papel aria-[current=page]:bg-vermelho aria-[current=page]:font-semibold aria-[current=page]:text-papel data-breve:text-papel/40";
    return i.pronta ? (
      <Link key={i.href} href={i.href} className={classe} aria-current={naAba === i.href ? "page" : undefined}>
        {dentro}
      </Link>
    ) : (
      <span key={i.href} className={classe} data-breve title="em breve">
        {dentro}
      </span>
    );
  });
}

/** Pedido novo do site e a linha da hora aparecem sozinhos: relê a tela a cada minuto, só com ela à vista. */
export function Atualiza() {
  const { refresh } = useRouter();
  useEffect(() => {
    const seVisivel = () => document.visibilityState === "visible" && refresh();
    const t = setInterval(seVisivel, 60_000);
    document.addEventListener("visibilitychange", seVisivel);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", seVisivel);
    };
  }, [refresh]);
  return null;
}
