import type { Metadata } from "next";
import Header from "@/components/Header";
import Muro from "../agendar/Muro";
import a from "../avulsas.module.css";

export const metadata: Metadata = { title: "Privacidade · Rebel.co" };

const TOPICOS = [
  [
    "O que a gente guarda",
    "Teu nome, WhatsApp e aniversário (dia e mês). No pedido de tattoo, também a ideia, a foto de referência, o local e o tamanho.",
  ],
  [
    "Pra que serve",
    "Confirmar e lembrar teu horário pelo WhatsApp, avisar se algo mudar e, se tu quiser, mandar um alô no teu aniversário. A gente também conta as faltas sem aviso, por causa da regra das duas faltas.",
  ],
  [
    "Com quem a gente divide",
    "Com ninguém de fora. Só a equipe da Rebel.co vê teus dados no painel da casa. A gente não vende nem passa teus dados pra ninguém.",
  ],
  ["Por quanto tempo", "Enquanto tu for cliente. Se ficar mais de 2 anos sem aparecer, a gente apaga."],
  [
    "Teus direitos (LGPD)",
    "Tu pode pedir pra ver, corrigir ou apagar teus dados quando quiser. É só chamar no WhatsApp da casa, (53) 98102-8496, que a gente resolve.",
  ],
  ["Quem cuida disso", "Rebel.co · Rua Padre Anchieta, 2144, Pelotas – RS. WhatsApp: (53) 98102-8496."],
];

export default function PrivacidadePage() {
  return (
    <>
      <Header />
      <Muro palavra="Rebel" fundo="papel">
        <article className={a.papel}>
          <h1>Privacidade</h1>
          <p className={a.data}>Atualizado em novembro de 2026</p>
          <p>A gente pede pouca coisa e só usa pra cuidar do teu horário. Sem letra miúda:</p>
          {TOPICOS.map(([titulo, texto]) => (
            <section key={titulo}>
              <h2>{titulo}</h2>
              <p>{texto}</p>
            </section>
          ))}
        </article>
      </Muro>
    </>
  );
}
