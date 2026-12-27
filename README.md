# Rebel.co — site e painel

Barbearia e tattoo em Pelotas – RS. Site de agendamento (`/`) e painel da casa (`/painel`) no mesmo projeto.

Next.js (App Router) + TypeScript + Prisma + PostgreSQL (Neon), deploy na Vercel.

## Rodar

```bash
npm install
cp .env.example .env        # DATABASE_URL do Neon (ou de um Postgres local, ex.: npx prisma dev)
npx prisma migrate deploy   # cria as tabelas e a regra de "sem horário sobreposto"
npx prisma db seed          # equipe, serviços, planos, horário da casa e feriados
npm run usuario -- "Guizzy" guizzy@email.com   # acesso ao painel; rodar de novo troca a senha
npm run dev
```

## Testes

```bash
npm test
```

- `lib/horarios.test.ts`: horários livres (expediente, almoço, bloqueios, antecedência, janela de 30 dias).
- `prisma/migration.test.ts`: roda a migration num Postgres em memória e testa as regras que vivem no banco.
- `lib/painel/painel.test.ts`: login e regras do painel com o Prisma de verdade num Postgres em memória.

## Onde está cada coisa

- `prisma/schema.prisma`: modelo de dados. A regra "um profissional não tem dois agendamentos ativos sobrepostos" é uma `EXCLUDE` constraint em `prisma/migrations/0_init/migration.sql`.
- `lib/horarios.ts`: cálculo dos horários livres.
- `app/agendar/`: fluxo de agendamento do cliente.
- `app/orcar/`: orçamento de tattoo (salva o pedido e monta a mensagem pro WhatsApp do Emerson). Regras em `lib/orcamento.ts`.
- `lib/sessao.ts`: login do painel (senha com scrypt, sessão no banco).
- `lib/painel/`: regras do painel. As telas leem por `lib/painel/dados.ts` e gravam por `app/painel/acoes.ts`; os dois conferem o login em cada chamada.
