// O que as telas do painel leem. Cada função confere o login sozinha: não dá pra esquecer numa página.
import { exigeUsuario } from "@/lib/sessao";
import * as agenda from "./agenda";
import * as casa from "./casa";
import * as clientes from "./clientes";
import * as dinheiro from "./financeiro";
import * as tattoo from "./tattoo";

const protegido =
  <A extends unknown[], R>(fn: (...args: A) => Promise<R>) =>
  async (...args: A) => {
    await exigeUsuario();
    return fn(...args);
  };

export const lerContadores = protegido(agenda.contadores);
export const lerPendentes = protegido(agenda.pendentes);
export const lerAgendaDoDia = protegido(agenda.agendaDoDia);
export const lerAgendaDoMes = protegido(agenda.agendaDoMes);
export const lerSemanaDeTattoo = protegido(tattoo.semanaDeTattoo);
export const lerOrcamentos = protegido(tattoo.orcamentos);
export const lerImagemTattoo = protegido(tattoo.imagemTattoo);
export const lerClientes = protegido(clientes.listarClientes);
export const lerFicha = protegido(clientes.fichaDoCliente);
export const lerCasa = protegido(casa.casa);
export const lerBloqueiosEFeriados = protegido(casa.bloqueiosEFeriados);
export const lerFinanceiro = protegido(dinheiro.financeiro);
export const lerPlanilha = protegido(dinheiro.planilhaDoMes);
