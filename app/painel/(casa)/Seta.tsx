import Link from "next/link";
import * as s from "../ui";

/** Botão de trocar de dia, semana ou mês. */
export default function Seta({ href, rotulo, children }: { href: string; rotulo: string; children: string }) {
  return (
    <Link href={href} aria-label={rotulo} className={`${s.secundario} !w-auto shrink-0`}>
      {children}
    </Link>
  );
}
