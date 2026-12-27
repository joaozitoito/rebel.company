import { expect, test } from "vitest";
import { nivel, resumoDoMes } from "./resumo";

const b = (livres: number, ocupacao: number | null, id = "g") => ({ id, nome: id, livres, ocupacao });
const d = (dia: string, barbeiro: ReturnType<typeof b>, atendimentos = 0, pendentes = 0) => ({ dia, atendimentos, pendentes, tattoos: [1], barbeiros: [barbeiro] });

test("nível do dia", () => {
  expect(nivel({ barbeiros: [b(0, null)] })).toBe("fechado");
  expect(nivel({ barbeiros: [b(0, 1)] })).toBe("lotado");
  expect(nivel({ barbeiros: [b(3, 0.8)] })).toBe("poucos");
  expect(nivel({ barbeiros: [b(4, 0.5)] })).toBe("bastante");
  expect(nivel({ barbeiros: [b(0, null), b(2, 0.5)] })).toBe("poucos");
});

test("resumo ignora as pontas da grade, dia fechado na média e pedido velho", () => {
  const dias = [d("2026-10-31", b(1, 1), 9, 9), d("2026-11-01", b(0, null)), d("2026-11-02", b(0, 1), 5, 1), d("2026-11-03", b(5, 0.5), 2, 2)];
  expect(resumoDoMes(dias, "2026-11", "2026-11-03")).toMatchObject({ atendimentos: 7, tattoos: 3, pendentes: 2, ocupacao: [{ ocupacao: 0.75 }] });
});
