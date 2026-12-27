"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { type Endereco, paraClientes } from "./endereco";
import * as s from "../../ui";

/** Procura enquanto digita, com uma pausa curta entre as teclas. */
export default function Busca({ aqui }: { aqui: Endereco }) {
  const { replace } = useRouter();
  const [procurando, start] = useTransition();
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(espera.current), []);
  return (
    <input
      type="search"
      aria-label="Buscar por nome ou WhatsApp"
      placeholder="Buscar por nome ou WhatsApp"
      autoComplete="off"
      maxLength={80}
      defaultValue={aqui.busca}
      aria-busy={procurando}
      className={`${s.entrada} lg:max-w-[340px] lg:bg-papel-claro`}
      onChange={(e) => {
        const busca = e.target.value.trim();
        clearTimeout(espera.current);
        espera.current = setTimeout(() => start(() => replace(paraClientes({ busca, filtro: aqui.filtro }), { scroll: false })), 300);
      }}
    />
  );
}
