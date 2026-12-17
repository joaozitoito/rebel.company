/* eslint-disable @next/next/no-img-element -- manchas são SVGs com blur do Figma */
import s from "./agendar.module.css";

/** Fundo vermelho das páginas internas: manchas desfocadas + palavra gigante em caligrafia. */
export default function Muro(p: { palavra: string; recibo?: boolean; children: React.ReactNode }) {
  return (
    <main className={s.muro}>
      <div className={s.fundo} aria-hidden>
        {p.recibo ? (
          <>
            <img src="/rebel/mancha-recibo.svg" alt="" className={s.recibo1} />
            <img src="/rebel/mancha-recibo.svg" alt="" className={s.recibo2} />
            <img src="/rebel/mancha-brilho-recibo.svg" alt="" className={s.reciboBrilho} />
          </>
        ) : (
          <>
            <img src="/rebel/mancha.svg" alt="" className={s.mancha1} />
            <img src="/rebel/mancha.svg" alt="" className={s.mancha2} />
            <img src="/rebel/mancha-brilho.svg" alt="" className={s.brilho} />
          </>
        )}
        <span className={`${s.palavra} ${p.recibo ? s.palavraRecibo : ""}`}>{p.palavra}</span>
      </div>
      <div className={s.conteudo}>{p.children}</div>
    </main>
  );
}
