/* eslint-disable @next/next/no-img-element -- SVGs do Figma (fita, seta) */
import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Muro from "./agendar/Muro";
import s from "./agendar/agendar.module.css";
import a from "./avulsas.module.css";

export const metadata: Metadata = { title: "Se perdeu? · Rebel.co" };

export default function NaoEncontrada() {
  return (
    <>
      <Header />
      <Muro palavra="Ops" fundo="ops">
        <p className={a.numero} aria-hidden>
          404
        </p>
        <section className={a.cartaz}>
          <img src="/rebel/fita.svg" alt="" className={a.fita} />
          <h1>Se perdeu?</h1>
          <p>Essa página não existe. Bora voltar pro caminho.</p>
          <div className={s.acoes}>
            <Link href="/" className={`${s.botao} ${s.botaoTinta}`}>
              Voltar ao início
              <img src="/rebel/seta.svg" alt="" width={26} height={26} />
            </Link>
            <Link href="/agendar" className={`${s.botao} ${a.vermelho}`}>
              Agendar corte
              <img src="/rebel/seta.svg" alt="" width={26} height={26} />
            </Link>
          </div>
        </section>
      </Muro>
    </>
  );
}
