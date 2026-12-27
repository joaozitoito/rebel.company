// Cria o acesso de alguém ao painel, ou troca a senha se o e-mail já existe (e derruba os aparelhos conectados):
//   npm run usuario -- "Guizzy" guizzy@email.com
import { createInterface } from "node:readline/promises";
import { db } from "../lib/db";
import { hashSenha } from "../lib/sessao";

async function main() {
  const [nome, bruto] = process.argv.slice(2);
  const email = bruto?.trim().toLowerCase();
  if (!nome || !email?.includes("@")) throw new Error('Uso: npm run usuario -- "Nome" email@exemplo.com');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const senha = await rl.question("Senha (aparece na tela, mínimo 10 letras): ");
  rl.close();
  if (senha.length < 10) throw new Error("Senha curta demais: mínimo 10 letras.");
  const dados = { nome, senhaHash: await hashSenha(senha), tentativas: 0, travadoAte: null };
  const { id } = await db.usuario.upsert({ where: { email }, create: { email, ...dados }, update: dados });
  await db.sessao.deleteMany({ where: { usuarioId: id } });
  console.log(`Pronto: ${nome} entra com ${email}`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
