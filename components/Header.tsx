/* eslint-disable @next/next/no-img-element -- SVGs do Figma (logo, seta) */
import Link from "next/link";
import Menu from "./Menu";
import { SECOES } from "./secoes";
import s from "./Header.module.css";

/** Header do site. Na home: links das seções + Agendar. Nas internas: "← voltar ao início". */
export default function Header({ home = false }: { home?: boolean }) {
  return (
    <header className={s.header}>
      <Link href="/" aria-label="Rebel.co, início" className={s.inicio}>
        <img src="/rebel/logo.svg" alt="" width={184} height={29} className={s.logo} />
      </Link>
      {home ? (
        <>
          <nav aria-label="Seções" className={s.nav}>
            {SECOES.map(([href, nome]) => (
              <a key={href} href={href}>
                {nome}
              </a>
            ))}
          </nav>
          <Link href="/agendar" className={s.agendar}>
            Agendar
            <img src="/rebel/seta.svg" alt="" width={21} height={21} />
          </Link>
          <Menu />
        </>
      ) : (
        <Link href="/" className={s.voltar}>
          ← voltar<span className={s.soDesktop}> ao início</span>
        </Link>
      )}
    </header>
  );
}
