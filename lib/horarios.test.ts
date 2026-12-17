import { describe, expect, it } from "vitest";
import { horariosLivres, type ConfigHorarios } from "./horarios";

const seg_sex: [string, string] = ["09:00", "19:00"];
const config: ConfigHorarios = {
  horarios: { 1: seg_sex, 2: seg_sex, 3: seg_sex, 4: seg_sex, 5: seg_sex, 6: ["09:00", "18:00"] },
  almocoInicio: "12:30",
  almocoFim: "13:30",
  intervaloSlotsMin: 45,
  antecedenciaMinDias: 1,
  janelaDias: 30,
};

// "Hoje" = quinta 17/12/2026, 10h em Pelotas.
const agora = new Date("2026-12-17T10:00:00-03:00");
const h = (dia: string, hhmm: string) => new Date(`${dia}T${hhmm}:00-03:00`);
const base = { duracaoMin: 45, config, diasTrabalho: [1, 2, 3, 4, 5, 6], agendamentos: [], bloqueios: [], agora };
const horas = (ds: Date[]) =>
  ds.map((d) => new Date(d.getTime() - 3 * 3600e3).toISOString().slice(11, 16));

const SEXTA = "2026-12-18";
const DIA_CHEIO = ["09:00", "09:45", "10:30", "11:15", "13:30", "14:15", "15:00", "15:45", "16:30", "17:15", "18:00"];

describe("horariosLivres", () => {
  it("dia útil: grade de 45 min, pula o almoço e respeita o fechamento", () => {
    expect(horas(horariosLivres({ ...base, dia: SEXTA }))).toEqual(DIA_CHEIO);
  });

  it("sábado fecha às 18h", () => {
    expect(horas(horariosLivres({ ...base, dia: "2026-12-19" })).at(-1)).toBe("17:15");
  });

  it("domingo fechado", () => {
    expect(horariosLivres({ ...base, dia: "2026-12-20" })).toEqual([]);
  });

  it("dia em que o profissional não trabalha", () => {
    expect(horariosLivres({ ...base, dia: SEXTA, diasTrabalho: [1, 2, 3, 4] })).toEqual([]);
  });

  it("serviço curto cabe antes do almoço e no fim do dia", () => {
    const r = horas(horariosLivres({ ...base, dia: SEXTA, duracaoMin: 10 }));
    expect(r).toContain("12:00");
    expect(r).toContain("18:45");
  });

  it("serviço de 60 min não invade o almoço nem passa do fechamento", () => {
    const r = horas(horariosLivres({ ...base, dia: SEXTA, duracaoMin: 60 }));
    expect(r).toContain("11:15"); // 11:15–12:15
    expect(r.at(-1)).toBe("18:00"); // 18:00–19:00
  });

  it("pendente e confirmado seguram o horário; recusado, cancelado e faltou não", () => {
    const ag = (ini: string, fim: string, status: string) => ({ inicio: h(SEXTA, ini), fim: h(SEXTA, fim), status });
    const r = horas(
      horariosLivres({
        ...base,
        dia: SEXTA,
        agendamentos: [
          ag("15:00", "16:00", "PENDENTE"),
          ag("09:00", "09:45", "CONFIRMADO"),
          ag("10:30", "11:15", "RECUSADO"),
          ag("13:30", "14:15", "CANCELADO"),
          ag("17:15", "18:00", "FALTOU"),
        ],
      }),
    );
    expect(r).not.toContain("09:00");
    expect(r).not.toContain("15:00");
    expect(r).not.toContain("15:45"); // 15:45 bate no pendente até 16:00
    expect(r).toContain("14:15"); // termina 15:00, só encosta
    expect(r).toContain("16:30");
    expect(r).toEqual(expect.arrayContaining(["10:30", "13:30", "17:15"]));
  });

  it("bloqueio parcial tira só o intervalo", () => {
    const r = horas(horariosLivres({ ...base, dia: SEXTA, bloqueios: [{ inicio: h(SEXTA, "14:00"), fim: h(SEXTA, "16:00") }] }));
    expect(r).toEqual(["09:00", "09:45", "10:30", "11:15", "16:30", "17:15", "18:00"]); // 13:30 vai até 14:15, bate no bloqueio
  });

  it("feriado (bloqueio da casa o dia todo) fecha o dia", () => {
    const dia = "2026-12-25";
    expect(horariosLivres({ ...base, dia, bloqueios: [{ inicio: h(dia, "00:00"), fim: h(dia, "23:59") }] })).toEqual([]);
  });

  it("antecedência mínima de 1 dia: hoje não, amanhã sim", () => {
    expect(horariosLivres({ ...base, dia: "2026-12-17" })).toEqual([]);
    expect(horariosLivres({ ...base, dia: SEXTA })).not.toEqual([]);
  });

  it("janela de 30 dias", () => {
    expect(horariosLivres({ ...base, dia: "2027-01-16" })).not.toEqual([]); // sáb, +30
    expect(horariosLivres({ ...base, dia: "2027-01-18" })).toEqual([]); // seg, +32
    expect(horariosLivres({ ...base, dia: "2027-01-18", agora: h("2026-12-19", "10:00") })).not.toEqual([]);
  });

  it("usa o dia de Pelotas, não o de UTC", () => {
    // 23:30 de quinta em Pelotas já é sexta em UTC; sexta ainda é "amanhã".
    expect(horariosLivres({ ...base, dia: SEXTA, agora: h("2026-12-17", "23:30") })).not.toEqual([]);
  });
});
