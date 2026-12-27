import { expect, test } from "vitest";
import { lerOrcamento, mensagemOrcamento } from "./orcamento";

const CERTO = {
  ideia: "rosa fine line",
  local: "Antebraço",
  tamanho: "até 12 cm",
  cor: "Preto e cinza",
  vez: "É a 1ª tattoo",
  nome: " Ana  Souza ",
  whatsapp: "(53) 9 8102-8496",
};
const form = (troca = {}) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ ...CERTO, ...troca })) fd.set(k, v as string);
  return fd;
};

test("formulário certo vira pedido", () => {
  expect(lerOrcamento(form())).toEqual({
    cliente: { nome: "Ana Souza", whatsapp: "5553981028496" },
    pedido: { ideia: "rosa fine line", localCorpo: "Antebraço", tamanho: "até 12 cm", colorida: false, primeiraTattoo: true },
  });
});

test.each([
  { ideia: "" },
  { ideia: "x".repeat(1001) },
  { local: "Nariz" },
  { tamanho: "" },
  { cor: "Azul" },
  { vez: "" },
  { nome: "A" },
  { whatsapp: "123" },
])("recusa %o", (troca) => {
  expect(lerOrcamento(form(troca))).toHaveProperty("erro");
});

test("mensagem leva tudo, e a foto só quando tem", () => {
  const p = { ideia: "rosa", localCorpo: "Mão", tamanho: "até 5 cm", colorida: true, primeiraTattoo: false };
  expect(mensagemOrcamento(p)).toBe(
    "Oi, Emerson! Quero um orçamento de tattoo.\n\nIdeia: rosa\nOnde: Mão\nTamanho: até 5 cm\nCor: Colorida\nJá tenho outras",
  );
  expect(mensagemOrcamento(p, "https://x/foto")).toMatch(/Referência: https:\/\/x\/foto$/);
});
