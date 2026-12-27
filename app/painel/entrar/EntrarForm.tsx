"use client";

import { useState, useTransition } from "react";
import { entrar } from "../acoes";
import * as s from "../ui";

export default function EntrarForm() {
  const [erro, setErro] = useState("");
  const [entrando, start] = useTransition();
  return (
    // method="post": se enviarem antes de o JavaScript carregar, a senha não vai parar no endereço.
    <form
      method="post"
      className="mx-auto flex max-w-[460px] flex-col gap-4 px-6 py-10 lg:w-[428px] lg:gap-[18px] lg:self-center"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setErro("");
        start(async () => setErro((await entrar(fd))?.erro ?? "")); // deu certo: o servidor redireciona
      }}
    >
      <h1 className="font-serifa text-[40px] leading-none font-black lg:text-[44px]">Entrar</h1>
      <p className="text-sm text-tinta-suave">Só pra equipe: Guizzy e Emerson.</p>
      <label className={s.campo}>
        <span className={s.rotulo}>E-mail</span>
        <input name="email" type="email" autoComplete="username" required className={s.entrada} />
      </label>
      <label className={s.campo}>
        <span className={s.rotulo}>Senha</span>
        <input name="senha" type="password" autoComplete="current-password" required className={s.entrada} />
      </label>
      <label className={s.check}>
        <input type="checkbox" name="manter" defaultChecked />
        Manter conectado neste aparelho
      </label>
      {erro && (
        <p className={s.erro} role="alert">
          {erro}
        </p>
      )}
      <button className={s.primario} disabled={entrando}>
        {entrando ? "Entrando…" : "Entrar no painel"}
      </button>
      <details className="text-sm text-tinta-suave">
        <summary className={`${s.linkVermelho} list-none [&::-webkit-details-marker]:hidden`}>Esqueci a senha</summary>
        <p>Pede pra quem cuida do site criar uma senha nova pra ti.</p>
      </details>
    </form>
  );
}
