import { emHora, type Intervalo, somaDias } from "@/lib/horarios";

export type Linha<A, B> = Intervalo & { id: string } & (
    | { tipo: "agendado"; a: A }
    | { tipo: "bloqueio"; b: B }
    | { tipo: "almoco" }
    | { tipo: "livre" }
  );

/** Tudo de um barbeiro num dia, na ordem da hora. Bloqueio de vários dias é cortado neste. */
export function juntaDia<A extends Intervalo & { id: string }, B extends Intervalo & { id: string }>(p: {
  dia: string;
  agendamentos: A[];
  bloqueios: B[];
  livres: Date[];
  almoco: [string, string] | null;
}): Linha<A, B>[] {
  const [comeco, final] = [emHora(p.dia, "00:00"), emHora(somaDias(p.dia, 1), "00:00")];
  const linhas: Linha<A, B>[] = [
    ...p.agendamentos.map((a) => ({ tipo: "agendado" as const, id: a.id, inicio: a.inicio, fim: a.fim, a })),
    ...p.bloqueios.map((b) => ({
      tipo: "bloqueio" as const,
      id: b.id,
      inicio: b.inicio < comeco ? comeco : b.inicio,
      fim: b.fim > final ? new Date(+final - 60_000) : b.fim, // 23:59, não "00:00"
      b,
    })),
    ...p.livres.map((d) => ({ tipo: "livre" as const, id: `livre-${+d}`, inicio: d, fim: d })),
  ];
  if (p.almoco && p.almoco[0] < p.almoco[1])
    linhas.push({ tipo: "almoco", id: "almoco", inicio: emHora(p.dia, p.almoco[0]), fim: emHora(p.dia, p.almoco[1]) });
  return linhas.toSorted((x, y) => +x.inicio - +y.inicio);
}

/** Posição na grade que vai de `abre` a `fecha` (horas cheias), sem vazar pra fora dela. */
export function caixa(l: Intervalo, dia: string, abre: number, fecha: number, pxHora: number) {
  const zero = +emHora(dia, "00:00");
  const px = (d: Date) => (Math.min(Math.max((+d - zero) / 3_600_000, abre), fecha) - abre) * pxHora;
  return { top: px(l.inicio), height: px(l.fim) - px(l.inicio) };
}
