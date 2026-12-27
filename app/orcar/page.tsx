/* eslint-disable @next/next/no-img-element -- SVGs do Figma (fita) */
import type { Metadata } from "next";
import Header from "@/components/Header";
import Muro from "../agendar/Muro";
import s from "../agendar/agendar.module.css";
import OrcarForm from "./OrcarForm";
import o from "./orcar.module.css";

export const metadata: Metadata = { title: "Orçar tattoo · Rebel.co" };

const COMO_FUNCIONA = [
  "tu monta o pedido aqui",
  "a mensagem vai pronta pro WhatsApp do Emerson",
  "valor, sinal e data combinados com ele",
];

// Orçar tattoo (Figma 98:510 desktop, 99:437 celular)
export default function OrcarPage() {
  return (
    <>
      <Header />
      <Muro palavra="Tattoo" fundo="tattoo">
        <h1 className={s.titulo}>Conta tua ideia.</h1>
        <p className={s.subtitulo}>
          <span className={s.soDesktop}>não precisa estar pronta, o desenho a gente faz junto</span>
          <span className={o.soCelular}>vai direto pro WhatsApp do Emerson</span>
        </p>
        <div className={s.grid}>
          <OrcarForm />
          <aside className={`${o.lambe} ${o.papel} ${o.papelEmerson}`}>
            <img src="/rebel/fita.svg" alt="" className={`${s.fita} ${s.fitaComanda}`} />
            <span className={o.semFoto}>cole a foto aqui</span>
            <span className={o.funcao}>Tatuador</span>
            <h2>Emerson</h2>
            <ol>
              {COMO_FUNCIONA.map((passo) => (
                <li key={passo}>{passo}</li>
              ))}
            </ol>
          </aside>
        </div>
      </Muro>
    </>
  );
}
