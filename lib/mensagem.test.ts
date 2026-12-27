import { expect, test } from "vitest";
import { diaFalado, duracao, mostraWhatsapp } from "./formato";
import { textoDeRecusa } from "./mensagem";

const as = (dia: string, h: string) => new Date(`${dia}T${h}:00-03:00`);
const pedido = { inicio: as("2026-11-24", "11:00"), cliente: { nome: "Rafael Dutra" }, profissional: { nome: "Guizzy" } };

test("texto de recusa muda com o motivo e a sugestão", () => {
  const texto = (...p: [Parameters<typeof textoDeRecusa>[1], Date | null]) => textoDeRecusa(pedido, ...p, "2026-11-24");
  expect(texto("horario", as("2026-11-24", "17:00"))).toBe(
    "Fala, Rafael! Aqui é da Rebel. O horário de hoje às 11:00 não vai dar, mas tem vaga às 17:00 com Guizzy. Fica bom pra ti? É só responder aqui.",
  );
  expect(texto("barbeiro", as("2026-11-25", "10:00"))).toContain("Guizzy não vai conseguir atender hoje às 11:00, mas tem vaga amanhã às 10:00.");
  expect(texto("outro", null)).toContain("me chama aqui");
});

test("formatos do painel", () => {
  expect(mostraWhatsapp("5553981028496")).toBe("(53) 9 8102-8496");
  expect(mostraWhatsapp("555332221111")).toBe("(53) 3222-1111");
  expect([10, 60, 90, 65].map(duracao)).toEqual(["10 min", "1h", "1h30", "1h05"]);
  expect(diaFalado("2026-12-01", "2026-11-30")).toBe("amanhã");
});
