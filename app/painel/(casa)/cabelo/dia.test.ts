import { expect, test } from "vitest";
import { hora } from "@/lib/formato";
import { caixa, juntaDia } from "./dia";

const as = (dia: string, h: string) => new Date(`${dia}T${h}:00-03:00`);
const D = "2026-11-24";

test("junta o dia na ordem e corta bloqueio de vários dias", () => {
  const linhas = juntaDia({
    dia: D,
    agendamentos: [{ id: "a", inicio: as(D, "14:00"), fim: as(D, "14:45") }],
    bloqueios: [{ id: "b", inicio: as("2026-11-20", "09:00"), fim: as("2026-11-30", "09:00") }],
    livres: [as(D, "13:30")],
    almoco: ["12:30", "13:30"],
  });
  expect(linhas.map((l) => `${l.tipo} ${hora(l.inicio)}-${hora(l.fim)}`)).toEqual([
    "bloqueio 00:00-23:59", "almoco 12:30-13:30", "livre 13:30-13:30", "agendado 14:00-14:45",
  ]);
});

test("caixa: posição em pixels sem sair da grade", () => {
  expect(caixa({ inicio: as(D, "10:30"), fim: as(D, "11:15") }, D, 9, 20, 80)).toEqual({ top: 120, height: 60 });
  expect(caixa({ inicio: as(D, "00:00"), fim: as(D, "23:59") }, D, 9, 20, 80)).toEqual({ top: 0, height: 880 });
});
