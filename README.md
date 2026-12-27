# Rebel — site e painel

Barbearia e tattoo em Pelotas – RS. Site de agendamento (`/`) e painel da casa (`/painel`) no mesmo projeto.

Next.js (App Router) + TypeScript + Prisma + PostgreSQL, deploy na Netlify (banco incluso).

## Rodar

```bash
npm install
cp .env.example .env        # DATABASE_URL de um Postgres local, ex.: npx prisma dev
npx prisma migrate deploy   # tabelas, regras do banco e dados iniciais (equipe, serviços, planos, feriados)
npm run usuario -- "Guizzy" guizzy@email.com   # acesso ao painel; rodar de novo troca a senha
npm run dev
```

## Publicar

A Netlify cria o banco (por causa do `@netlify/database`) e aplica `netlify/database/migrations` a cada deploy.
Migration que já foi pro ar não se edita, renomeia nem apaga: conserta com outra. O nome precisa vir depois das que já existem (o carimbo de data do `prisma migrate dev` serve).

Primeiro acesso ao painel: variáveis `PAINEL_EMAIL` e `PAINEL_SENHA` (10 letras ou mais) no projeto da Netlify, novo deploy e entrar com elas. Só valem com o banco sem nenhum usuário; depois pode apagar as duas.

## Testes

```bash
npm test
```

- `lib/horarios.test.ts`: horários livres (expediente, almoço, bloqueios, antecedência, janela de 30 dias).
- `prisma/migration.test.ts`: roda a migration num Postgres em memória e testa as regras que vivem no banco.
- `lib/painel/painel.test.ts`: login e regras do painel com o Prisma de verdade num Postgres em memória.

## Onde está cada coisa

- `prisma/schema.prisma`: modelo de dados. A regra "um profissional não tem dois agendamentos ativos sobrepostos" é uma `EXCLUDE` constraint em `netlify/database/migrations/00_init/migration.sql`.
- `lib/horarios.ts`: cálculo dos horários livres.
- `app/agendar/`: fluxo de agendamento do cliente.
- `app/orcar/`: orçamento de tattoo (salva o pedido e monta a mensagem pro WhatsApp do Emerson). Regras em `lib/orcamento.ts`.
- `lib/sessao.ts`: login do painel (senha com scrypt, sessão no banco).
- `lib/painel/`: regras do painel. As telas leem por `lib/painel/dados.ts` e gravam por `app/painel/acoes.ts`; os dois conferem o login em cada chamada.
