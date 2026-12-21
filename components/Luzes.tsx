"use client";
import { type ReactNode, useEffect, useRef } from "react";
import l from "./Luzes.module.css";

/**
 * Luzes do fundo. Vão atrás do mouse (ou do dedo, inclusive rolando a página) e só se mexem
 * enquanto a seção está na tela, pra não gastar bateria. Cada filho com `l.luz` é uma luz.
 */
export default function Luzes({ className = "", children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current!;
    let quadro = 0;
    const seguir = (e: PointerEvent | TouchEvent) => {
      const { clientX, clientY } = "touches" in e ? e.touches[0] : e;
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${clientX - r.left - r.width / 2}px`);
        el.style.setProperty("--my", `${clientY - r.top - r.height / 2}px`);
      });
    };
    const parar = () => {
      cancelAnimationFrame(quadro);
      window.removeEventListener("pointermove", seguir);
      window.removeEventListener("touchmove", seguir);
      window.removeEventListener("touchstart", seguir);
    };
    const visivel = new IntersectionObserver(([{ isIntersecting }]) => {
      el.toggleAttribute("data-acesa", isIntersecting);
      parar();
      if (!isIntersecting) return;
      window.addEventListener("pointermove", seguir);
      window.addEventListener("touchmove", seguir, { passive: true });
      window.addEventListener("touchstart", seguir, { passive: true });
    });
    visivel.observe(el);
    return () => {
      visivel.disconnect();
      parar();
    };
  }, []);

  return (
    <div ref={ref} className={`${l.luzes} ${className}`} aria-hidden>
      {children}
    </div>
  );
}
