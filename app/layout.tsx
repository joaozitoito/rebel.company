import type { Metadata } from "next";
import { Archivo, Big_Shoulders, Pinyon_Script, Playfair_Display, Tinos } from "next/font/google";
import "./globals.css";

const pinyon = Pinyon_Script({ weight: "400", subsets: ["latin"], variable: "--font-script" });
const playfair = Playfair_Display({
  weight: ["700", "900"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-titulo",
});
const bigShoulders = Big_Shoulders({ axes: ["opsz"], subsets: ["latin"], variable: "--font-numero" });
const archivo = Archivo({ subsets: ["latin"], variable: "--font-texto" });
const tinos = Tinos({ weight: "400", subsets: ["latin"], variable: "--font-nav" });

export const metadata: Metadata = {
  title: "Rebel · Barbearia e Tattoo",
  description: "Corte atemporal. Arte que marca. Pelotas – RS.",
  robots: { index: false }, // endereço de teste: tirar quando divulgar, senão o Google não acha
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      data-scroll-behavior="smooth"
      className={`${pinyon.variable} ${playfair.variable} ${bigShoulders.variable} ${archivo.variable} ${tinos.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
