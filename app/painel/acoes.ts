"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { ehConflito } from "@/lib/horarios";
import * as agenda from "@/lib/painel/agenda";
import * as casa from "@/lib/painel/casa";
import * as clientes from "@/lib/painel/clientes";
import { Recusa } from "@/lib/painel/comum";
import * as planos from "@/lib/painel/planos";
import * as painelTattoo from "@/lib/painel/tattoo";
import { abreSessao, autentica, exigeUsuario, fechaSessao } from "@/lib/sessao";

export async function entrar(fd: FormData): Promise<{ erro: string }> {
  const usuario = await autentica(String(fd.get("email") ?? ""), String(fd.get("senha") ?? "").slice(0, 200));
  if (!usuario) return { erro: "E-mail ou senha não conferem. Depois de 10 erros, o acesso trava por 15 minutos." };
  await abreSessao(usuario.id, fd.get("manter") === "on");
  redirect("/painel");
}

export async function sair() {
  await fechaSessao();
  redirect("/painel/entrar");
}

type Resultado<R> = { ok: true; dados: R } | { ok: false; erro: string };

/** Toda ação passa por aqui: confere o login, roda e devolve o erro que dá pra mostrar na tela. */
function acao<A extends unknown[], R>(fn: (...args: A) => Promise<R>, { le = false } = {}) {
  return async (...args: A): Promise<Resultado<R>> => {
    await exigeUsuario();
    try {
      const dados = await fn(...args);
      if (!le) refresh();
      return { ok: true, dados };
    } catch (e) {
      if (e instanceof Recusa) return { ok: false, erro: e.message };
      if (ehConflito(e)) return { ok: false, erro: "Já tem gente marcada nesse horário." };
      throw e;
    }
  };
}

export const horariosPraMarcar = acao(agenda.horariosPraMarcar, { le: true });
export const marcar = acao(agenda.marcar);
export const aprovar = acao(agenda.aprovar);
export const recusar = acao(agenda.recusar);
export const sugestoesPraRecusar = acao(agenda.sugestoesPraRecusar, { le: true });
export const remarcar = acao(agenda.remarcar);
export const concluir = acao(agenda.concluir);
export const naoVeio = acao(agenda.naoVeio);
export const cancelar = acao(agenda.cancelar);

export const moverPedido = acao(painelTattoo.moverPedido);
export const marcarSessao = acao(painelTattoo.marcarSessao);
export const remarcarSessao = acao(painelTattoo.remarcarSessao);
export const sinalPago = acao(painelTattoo.sinalPago);
export const concluirSessao = acao(painelTattoo.concluirSessao);
export const cancelarSessao = acao(painelTattoo.cancelarSessao);
export const anexarImagem = acao(painelTattoo.anexarImagem);
export const tirarImagem = acao(painelTattoo.tirarImagem);

export const buscarClientes = acao(clientes.listarClientes, { le: true });
export const salvarCliente = acao(clientes.salvarCliente);
export const venderPlano = acao(planos.venderPlano);
export const desfazerVenda = acao(planos.desfazerVenda);

export const salvarCasa = acao(casa.salvarCasa);
export const quemPega = acao(casa.quemPega, { le: true });
export const bloquear = acao(async (b: casa.NovoBloqueio) => casa.bloquear(b, (await exigeUsuario()).nome));
export const desbloquear = acao(casa.desbloquear);
export const decidirFeriado = acao(casa.decidirFeriado);
