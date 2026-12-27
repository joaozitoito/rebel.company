import { redirect } from "next/navigation";

// shortcut: abre na agenda de cabelo; trocar pra /painel/mes se a casa preferir começar pela Visão do mês.
export default function Painel() {
  redirect("/painel/cabelo");
}
