import { normalizaWhatsapp } from "./formato";

export const LOCAIS = ["Antebraço", "Braço", "Perna", "Costas", "Costela", "Mão", "Pescoço", "Outro"];
export const TAMANHOS = ["até 5 cm", "até 12 cm", "12 cm +"];
export const CORES = ["Preto e cinza", "Colorida"];
export const VEZES = ["É a 1ª tattoo", "Já tenho outras"];
export const FOTO_MAX = 800_000; // bytes; o corpo de uma Server Action vai até 1 MB

/** Confere o formulário de orçamento (vem do navegador: nada aqui é confiável). */
export function lerOrcamento(fd: FormData) {
  const texto = (campo: string) => String(fd.get(campo) ?? "").trim();
  const ideia = texto("ideia");
  if (ideia.length < 3 || ideia.length > 1000) return { erro: "Conta a ideia em poucas palavras (até 1000 letras)." };
  const [localCorpo, tamanho, cor, vez] = ["local", "tamanho", "cor", "vez"].map(texto);
  if (!LOCAIS.includes(localCorpo) || !TAMANHOS.includes(tamanho)) return { erro: "Escolhe o lugar do corpo e o tamanho." };
  if (!CORES.includes(cor) || !VEZES.includes(vez)) return { erro: "Escolhe a cor e diz se é a primeira." };
  const nome = texto("nome").replace(/\s+/g, " ");
  if (nome.length < 2 || nome.length > 80) return { erro: "Escreve teu nome pra gente saber quem é." };
  const whatsapp = normalizaWhatsapp(texto("whatsapp"));
  if (!whatsapp) return { erro: "Confere o WhatsApp: DDD + número, tipo (53) 9 8102-8496." };
  return {
    cliente: { nome, whatsapp },
    pedido: { ideia, localCorpo, tamanho, colorida: cor === CORES[1], primeiraTattoo: vez === VEZES[0] },
  };
}

type Pedido = { ideia: string; localCorpo: string; tamanho: string; colorida: boolean; primeiraTattoo: boolean };

/** Mensagem que vai pronta pro WhatsApp do Emerson. */
export const mensagemOrcamento = (p: Pedido, foto?: string) =>
  [
    "Oi, Emerson! Quero um orçamento de tattoo.",
    "",
    `Ideia: ${p.ideia}`,
    `Onde: ${p.localCorpo}`,
    `Tamanho: ${p.tamanho}`,
    `Cor: ${CORES[Number(p.colorida)]}`,
    p.primeiraTattoo ? VEZES[0] : VEZES[1],
    ...(foto ? [`Referência: ${foto}`] : []),
  ].join("\n");
