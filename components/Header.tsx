import Link from "next/link";
import s from "./Header.module.css";

/** Header das páginas internas: logo + "← voltar ao início" (Tinos, como a logo). */
export default function Header() {
  return (
    <header className={s.header}>
      <Link href="/" aria-label="Rebel.co, início">
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG vetorial da logo */}
        <img src="/rebel/logo.svg" alt="" width={184} height={29} className={s.logo} />
      </Link>
      <Link href="/" className={s.voltar}>
        ← voltar<span className={s.soDesktop}> ao início</span>
      </Link>
    </header>
  );
}
