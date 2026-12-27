/* eslint-disable @next/next/no-img-element -- SVGs do Figma */
import EntrarForm from "./EntrarForm";

// Manchas do Figma: [arquivo, x, y, tamanho], já com a sobra do desfoque.
const MANCHAS = {
  celular: [["m-1", -210, -230, 560], ["m-2", 110, 30, 500], ["m-3", -30, -30, 400]],
  computador: [["1", -340, -360, 920], ["2", 160, 380, 900], ["3", -200, 420, 660]],
} as const;

const manchas = (lista: (typeof MANCHAS)[keyof typeof MANCHAS]) =>
  lista.map(([arquivo, left, top, width]) => (
    <img key={arquivo} src={`/rebel/painel/entrar-${arquivo}.svg`} alt="" className="absolute max-w-none" style={{ left, top, width }} />
  ));

export default function EntrarPage() {
  return (
    <main className="min-h-dvh lg:grid lg:grid-cols-[43%_1fr]">
      <div className="relative flex h-[330px] flex-col items-center overflow-hidden bg-vermelho pt-[120px] text-papel lg:h-auto lg:justify-center lg:pt-0">
        <div className="absolute top-0 left-1/2 -ml-[195px] lg:hidden">{manchas(MANCHAS.celular)}</div>
        <div className="absolute top-0 left-0 max-lg:hidden">
          {manchas(MANCHAS.computador)}
          <span className="absolute top-[473px] -left-[62px] font-caligrafia text-[380px] leading-normal opacity-7">Rebel</span>
        </div>
        <img src="/rebel/home/logo-papel.svg" alt="Rebel" className="relative h-auto w-[158px] lg:w-[244px]" />
        <p className="relative mt-3.5 text-xs font-semibold tracking-[0.16em] uppercase lg:mt-5 lg:text-[13px]">painel da casa</p>
      </div>
      <EntrarForm />
    </main>
  );
}
