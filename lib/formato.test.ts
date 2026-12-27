import { expect, test } from "vitest";
import { deAte, diasDaSemana, haQuanto, horaCurta, periodoFalado } from "./formato";

test("hora curta, período e há quanto tempo", () => {
  const d = (iso: string) => new Date(`${iso}-03:00`);
  expect(["2026-11-24T09:00", "2026-11-24T14:30", "2026-11-24T10:00", "2026-11-24T00:00"].map((x) => horaCurta(d(x)))).toEqual(["9h", "14h30", "10h", "0h"]);
  expect([[1, 2, 3, 4, 5, 6], [2, 4], [1, 2, 4], [6, 5], []].map(diasDaSemana)).toEqual(["seg a sáb", "ter, qui", "seg, ter, qui", "sex, sáb", "nenhum dia"]);
  expect(deAte("2026-11-23", "2026-11-28")).toBe("23 a 28 de novembro");
  expect(deAte("2026-11-30", "2026-12-05")).toBe("30 de nov a 5 de dez");
  const p = (de: string, ate: string) => periodoFalado({ inicio: d(de), fim: d(ate) });
  expect([p("2026-11-28T18:00", "2026-11-28T19:00"), p("2026-11-28T00:00", "2026-11-29T00:00"), p("2026-12-10T00:00", "2026-12-15T00:00")]).toEqual([
    "sáb, 28/11 · 18:00 às 19:00", "sáb, 28/11 · dia inteiro", "10/12 a 14/12",
  ]);
  const agora = d("2026-11-24T10:00");
  expect(["2026-11-24T10:00", "2026-11-24T09:48", "2026-11-24T08:00", "2026-11-23T23:00", "2026-11-19T10:00"].map((x) => haQuanto(d(x), agora))).toEqual(["agora", "há 12 min", "há 2 h", "ontem", "há 5 dias"]);
});
