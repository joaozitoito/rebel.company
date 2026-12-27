import { redirect } from "next/navigation";

// shortcut: abre na agenda de cabelo; quando a Visão do mês existir, decidir com a casa qual é a primeira tela.
export default function Painel() {
  redirect("/painel/cabelo");
}
