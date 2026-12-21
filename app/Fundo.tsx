import type { CSSProperties } from "react";
import Luzes from "@/components/Luzes";
import l from "@/components/Luzes.module.css";
import s from "./home.module.css";

// Camadas "Parallax · mancha" e "Parallax · caligrafia" do Figma: [arquivo, x, y, largura, altura?],
// já contando a sobra do desfoque. x é medido no quadro de 1440 (desktop) e de 390 (celular).
type Mancha = [arquivo: string, x: number, y: number, w: number, h?: number];
type Palavra = [texto: string, x: number, y: number, tamanho: number, xCel: number, yCel: number, tamanhoCel: number];
type Camadas = { desktop: Mancha[]; celular: Mancha[]; palavra?: Palavra };

const CAMADAS = {
  hero: {
    desktop: [["m-hero-1", -360, -420, 1220], ["m-hero-1", 740, 229, 1220], ["m-hero-2", 220, 540, 1020]],
    celular: [["mm-hero", -310, -270, 740], ["mm-hero", 50, 270, 740]],
  },
  servicos: {
    desktop: [["m-servicos-1", -118, 6, 1287], ["m-servicos-2", -98, -24, 1348]],
    celular: [["mm-servicos-1", -100, -64, 798], ["mm-servicos-2", -100, -64, 860]],
  },
  equipe: {
    desktop: [
      ["m-verm-1", -533, -583, 1368],
      ["m-verm-1", 706, 305, 1368],
      ["m-verm-2", 344, -51, 925],
      ["elipse-1", 780, -220, 940, 740],
      ["elipse-2", -320, 480, 940, 840],
    ],
    celular: [["mm-equipe-1", -355, -277, 762], ["mm-equipe-1", 9, 220, 762], ["mm-equipe-2", -32, 86, 533]],
    palavra: ["Equipe", 770, 751, 320, 89, 501, 144],
  },
  flash: {
    desktop: [["m-creme-1", -492, 251, 1287], ["m-creme-2", 665, -523, 1348]],
    celular: [["mm-flash-1", -354, 260, 766], ["mm-flash-2", -22, -295, 825]],
  },
  trabalhos: {
    desktop: [["m-verm-1", -533, -583, 1368], ["m-verm-1", 706, 325, 1368], ["m-verm-2", 344, -49, 925]],
    celular: [["mm-trab-1", -399, -306, 860], ["mm-trab-1", -40, 373, 860], ["mm-trab-2", -32, 150, 592]],
    palavra: ["Cadeira", 638, 771, 320, -37, 685, 170],
  },
  casa: {
    desktop: [["m-creme-1", -492, -4, 1287], ["m-creme-2", 665, -523, 1348]],
    celular: [["mm-casa-1", -368, 428, 798], ["mm-casa-2", -40, -306, 860]],
  },
  // mancha clara mais à direita que no Figma: lá o card do mapa (retirado) segurava o contraste do texto
  agenda: {
    desktop: [["m-verm-1", -533, -583, 1368], ["m-verm-1", 706, -65, 1368], ["m-verm-2", 640, -88, 925]],
    celular: [["mm-agenda-1", -100, -64, 671], ["mm-agenda-1", -100, -64, 671], ["mm-agenda-2", 110, -54, 479]],
    palavra: ["Agenda", 716, 430, 274, 20, 56, 119],
  },
  rodape: {
    desktop: [["m-rodape-1", -108, -108, 1368], ["m-rodape-2", -108, -108, 1166]],
    celular: [["mm-rodape-1", -128, -72, 645], ["mm-rodape-2", -87, -72, 564]],
    palavra: ["Rebel", 1107, 275, 175, 77, 48, 111],
  },
} satisfies Record<string, Camadas>;

const mancha = ([arquivo, x, y, w, h = w]: Mancha, i: number) => (
  <i
    key={i}
    className={`${l.luz} ${s.mancha}`}
    style={{ "--x": `${x}px`, top: y, width: w, height: h, backgroundImage: `url(/rebel/home/${arquivo}.svg)` } as CSSProperties}
  />
);

/** Fundo com profundidade de uma seção: manchas desfocadas + palavra gigante apagada. */
export default function Fundo({ secao }: { secao: keyof typeof CAMADAS }) {
  const { desktop, celular, palavra }: Camadas = CAMADAS[secao];
  return (
    <Luzes>
      <div className={s.manchasGrandes}>{desktop.map(mancha)}</div>
      <div className={s.manchasCelular}>{celular.map(mancha)}</div>
      {palavra && (
        <span
          className={s.palavra}
          style={
            {
              "--x": `${palavra[1]}px`,
              "--y": `${palavra[2]}px`,
              "--t": `${palavra[3]}px`,
              "--xc": `${palavra[4]}px`,
              "--yc": `${palavra[5]}px`,
              "--tc": `${palavra[6]}px`,
            } as CSSProperties
          }
        >
          {palavra[0]}
        </span>
      )}
    </Luzes>
  );
}
