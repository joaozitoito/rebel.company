// Mensagens prontas do WhatsApp. Servidor e telas usam as mesmas.
import { zap } from "@/lib/casa";
import { ddmm, diaFalado, hora, semanaLonga } from "@/lib/formato";
import { diaLocal } from "@/lib/horarios";

/** "terça, 24/11 às 10:00" */
export const quando = (d: Date) => `${semanaLonga(diaLocal(d))}, ${ddmm(diaLocal(d))} às ${hora(d)}`;

const comeco = (nome: string) => `Fala, ${nome.split(" ")[0]}! Aqui é da Rebel. `;

/** Link que abre o WhatsApp do cliente com a mensagem pronta. Quem envia é a pessoa. */
export const mensagemPara = (cliente: { nome: string; whatsapp: string }, texto: string) =>
  zap(cliente.whatsapp, comeco(cliente.nome) + texto);

export type Motivo = "horario" | "barbeiro" | "outro";

/** Texto de "Recusar pedido". A pessoa ainda edita antes de abrir o WhatsApp. */
export function textoDeRecusa(
  a: { inicio: Date; cliente: { nome: string }; profissional: { nome: string } },
  motivo: Motivo,
  sugestao: Date | null,
  hoje: string,
) {
  const dia = (d: Date) => diaFalado(diaLocal(d), hoje);
  const barbeiro = a.profissional.nome;
  const pedido = `${dia(a.inicio)} às ${hora(a.inicio)}`;
  const nao = {
    horario: `O horário de ${pedido} não vai dar`,
    barbeiro: `${barbeiro} não vai conseguir atender ${pedido}`,
    outro: `Não vou conseguir confirmar o teu horário de ${pedido}`,
  }[motivo];
  const mesmoDia = sugestao && diaLocal(sugestao) === diaLocal(a.inicio);
  const convite = sugestao
    ? `mas tem vaga ${mesmoDia ? "" : `${dia(sugestao)} `}às ${hora(sugestao)}${motivo === "barbeiro" ? "" : ` com ${barbeiro}`}. Fica bom pra ti? É só responder aqui.`
    : "mas me chama aqui que a gente acha outro.";
  return `${comeco(a.cliente.nome)}${nao}, ${convite}`;
}
