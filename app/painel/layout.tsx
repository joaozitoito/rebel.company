import type { Metadata } from "next";
import "./painel.css";

export const metadata: Metadata = { title: "Painel · Rebel", robots: { index: false } };

export default function PainelLayout({ children }: LayoutProps<"/painel">) {
  return children;
}
