import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { promisify } from "node:util";
import { db } from "@/lib/db";

const COOKIE = "rebel_sessao";
const HORA = 3_600_000;
const TENTATIVAS_MAX = 10;
const TRAVA_MS = HORA / 4;

const scryptAsync = promisify<string, Buffer, number, Buffer>(scrypt);
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function hashSenha(senha: string) {
  const sal = randomBytes(16);
  return `${sal.toString("hex")}:${(await scryptAsync(senha, sal, 64)).toString("hex")}`;
}

async function confereSenha(senha: string, guardada: string) {
  const [sal, hash] = guardada.split(":").map((x) => Buffer.from(x, "hex"));
  return timingSafeEqual(await scryptAsync(senha, sal, 64), hash);
}

// E-mail que não existe gasta o mesmo tempo de um que existe: a demora não entrega quem tem conta.
const HASH_FALSO = `${"0".repeat(32)}:${"0".repeat(128)}`;

/** Banco ainda sem ninguém: o primeiro acesso nasce de PAINEL_EMAIL e PAINEL_SENHA. Depois disso, não valem mais nada. */
async function primeiroAcesso() {
  const email = process.env.PAINEL_EMAIL?.trim().toLowerCase();
  const senha = process.env.PAINEL_SENHA ?? "";
  if (!email || senha.length < 10 || (await db.usuario.count())) return;
  // skipDuplicates: dois logins ao mesmo tempo não brigam pelo mesmo e-mail
  await db.usuario.createMany({ data: { nome: "Rebel", email, senhaHash: await hashSenha(senha) }, skipDuplicates: true });
}

/** Confere e-mail e senha. Dez erros seguidos travam a conta por 15 minutos. */
export async function autentica(email: string, senha: string) {
  email = email.trim().toLowerCase();
  await primeiroAcesso();
  await db.usuario.updateMany({
    where: { email, travadoAte: { lt: new Date() } },
    data: { tentativas: 0, travadoAte: null },
  });
  // Conta a tentativa antes de conferir: vários pedidos ao mesmo tempo não furam o limite.
  const { count } = await db.usuario.updateMany({
    where: { email, travadoAte: null },
    data: { tentativas: { increment: 1 } },
  });
  const usuario = count ? await db.usuario.findUnique({ where: { email } }) : null;
  const certa = await confereSenha(senha, usuario?.senhaHash ?? HASH_FALSO);
  if (!usuario) return null;
  if (certa && usuario.tentativas <= TENTATIVAS_MAX) {
    await db.usuario.update({ where: { id: usuario.id }, data: { tentativas: 0, travadoAte: null } });
    return usuario;
  }
  if (usuario.tentativas >= TENTATIVAS_MAX)
    await db.usuario.updateMany({
      where: { id: usuario.id, travadoAte: null },
      data: { travadoAte: new Date(Date.now() + TRAVA_MS) },
    });
  return null;
}

/** Abre a sessão: 30 dias com "manter conectado"; sem, 12 horas ou até fechar o navegador. */
export async function abreSessao(usuarioId: string, manter: boolean) {
  const token = randomBytes(32).toString("base64url");
  const expiraEm = new Date(Date.now() + (manter ? 30 * 24 : 12) * HORA);
  await db.sessao.deleteMany({ where: { expiraEm: { lt: new Date() } } });
  await db.sessao.create({ data: { tokenHash: hashToken(token), usuarioId, expiraEm } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    ...(manter && { expires: expiraEm }),
  });
}

export async function fechaSessao() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.sessao.deleteMany({ where: { tokenHash: hashToken(token) } });
  jar.delete(COOKIE);
}

export const usuarioAtual = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const sessao = await db.sessao.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { expiraEm: true, usuario: { select: { id: true, nome: true } } },
  });
  return sessao && sessao.expiraEm > new Date() ? sessao.usuario : null;
});

export async function exigeUsuario() {
  return (await usuarioAtual()) ?? redirect("/painel/entrar");
}
