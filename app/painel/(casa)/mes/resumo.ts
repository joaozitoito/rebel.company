type Dia = {
  dia: string;
  atendimentos: number;
  pendentes: number;
  tattoos: unknown[];
  barbeiros: { id: string; nome: string; livres: number; ocupacao: number | null }[];
};

const POUCOS = 3; // por barbeiro

/** Cor do dia: fechado, lotado, poucos ou bastante horário livre, somando os barbeiros que abrem. */
export function nivel(d: Pick<Dia, "barbeiros">) {
  const abertos = d.barbeiros.filter((b) => b.ocupacao !== null);
  if (!abertos.length) return "fechado";
  const livres = abertos.reduce((n, b) => n + b.livres, 0);
  return livres === 0 ? "lotado" : livres <= POUCOS * abertos.length ? "poucos" : "bastante";
}

/** Números da coluna da direita: só os dias do próprio mês, não as pontas da grade. */
export function resumoDoMes(todos: Dia[], mes: string, hoje: string) {
  const dias = todos.filter((d) => d.dia.startsWith(mes));
  const soma = (ds: Dia[], f: (d: Dia) => number) => ds.reduce((n, d) => n + f(d), 0);
  return {
    atendimentos: soma(dias, (d) => d.atendimentos),
    tattoos: soma(dias, (d) => d.tattoos.length),
    pendentes: soma(dias.filter((d) => d.dia >= hoje), (d) => d.pendentes),
    ocupacao: (todos[0]?.barbeiros ?? []).map((b) => {
      const abertos = dias.flatMap((d) => d.barbeiros.find((x) => x.id === b.id)?.ocupacao ?? []);
      return { ...b, ocupacao: abertos.length ? abertos.reduce((a, n) => a + n, 0) / abertos.length : null };
    }),
  };
}
