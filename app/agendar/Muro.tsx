/* eslint-disable @next/next/no-img-element -- manchas são SVGs com blur do Figma */
import Luzes from "@/components/Luzes";
import l from "@/components/Luzes.module.css";
import s from "./agendar.module.css";

/** Fundo vermelho das páginas internas: manchas desfocadas + palavra gigante em caligrafia. */
export default function Muro(p: { palavra: string; recibo?: boolean; children: React.ReactNode }) {
  return (
    <main className={s.muro}>
      <Luzes className={s.fundo}>
        {p.recibo ? (
          <>
            <img src="/rebel/mancha-recibo.svg" alt="" className={`${l.luz} ${s.recibo1}`} />
            <img src="/rebel/mancha-recibo.svg" alt="" className={`${l.luz} ${s.recibo2}`} />
            <img src="/rebel/mancha-brilho-recibo.svg" alt="" className={`${l.luz} ${s.reciboBrilho}`} />
          </>
        ) : (
          <>
            <img src="/rebel/mancha.svg" alt="" className={`${l.luz} ${s.mancha1}`} />
            <img src="/rebel/mancha.svg" alt="" className={`${l.luz} ${s.mancha2}`} />
            <img src="/rebel/mancha-brilho.svg" alt="" className={`${l.luz} ${s.brilho}`} />
          </>
        )}
        <span className={`${s.palavra} ${p.recibo ? s.palavraRecibo : ""}`}>{p.palavra}</span>
      </Luzes>
      <div className={s.conteudo}>{p.children}</div>
    </main>
  );
}
