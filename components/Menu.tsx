"use client";
import { SECOES } from "./secoes";
import s from "./Header.module.css";

/** Menu do celular. Popover nativo: Esc e toque fora já fecham. */
export default function Menu() {
  return (
    <>
      <button type="button" popoverTarget="menu" className={s.menuBotao}>
        Menu
      </button>
      <nav id="menu" popover="auto" aria-label="Seções" className={s.menu}>
        {SECOES.map(([href, nome]) => (
          <a key={href} href={href} onClick={(e) => e.currentTarget.parentElement?.hidePopover()}>
            {nome}
          </a>
        ))}
      </nav>
    </>
  );
}
