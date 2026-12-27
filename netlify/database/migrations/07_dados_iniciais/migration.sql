-- Dados pra casa abrir: só cria o que falta, nunca desfaz o que foi mudado no painel.
-- shortcut: feriados só até 2027; acrescentar 2028 numa migration nova.

-- pendente: fim do almoço a confirmar com a casa
INSERT INTO "ConfigCasa" (id, horarios, "almocoInicio", "almocoFim", "whatsappCasa") VALUES
  (1, '{"1":["09:00","19:00"],"2":["09:00","19:00"],"3":["09:00","19:00"],"4":["09:00","19:00"],"5":["09:00","19:00"],"6":["09:00","18:00"]}',
   '12:30', '13:30', '5553981028496')
ON CONFLICT DO NOTHING;

INSERT INTO "Profissional" (id, nome, funcao, instagram, whatsapp, "diasTrabalho")
SELECT gen_random_uuid()::text, v.* FROM (VALUES
  ('Guizzy', 'BARBEIRO'::"Funcao", '@guizzybarber', NULL, ARRAY[1,2,3,4,5,6]),
  ('Emerson', 'TATUADOR'::"Funcao", NULL, '5553981549676', ARRAY[1,2,3,4,5,6])
) v WHERE NOT EXISTS (SELECT 1 FROM "Profissional");

INSERT INTO "Servico" (id, nome, "duracaoMin", "precoCentavos")
SELECT gen_random_uuid()::text, v.* FROM (VALUES
  ('Corte', 45, 5000), ('Barba', 45, 4500), ('Corte + barba', 60, 8000), ('Sobrancelha', 10, 1500)
) v WHERE NOT EXISTS (SELECT 1 FROM "Servico");

INSERT INTO "Plano" (id, nome, inclui, cortes, "precoCentavos")
SELECT gen_random_uuid()::text, v.* FROM (VALUES
  ('2 cortes', '2 cortes por mês', 2, 8990),
  ('4 cortes', '4 cortes por mês', 4, 15990),
  ('4 cortes + barba', '4 cortes + barba por mês', 4, 29990)
) v WHERE NOT EXISTS (SELECT 1 FROM "Plano");

-- Nacionais + 20/09 (RS) + 02/02 (Navegantes, Pelotas). Entram fechados; o painel decide quais abrem.
INSERT INTO "Feriado" (dia, nome) VALUES
  ('2026-12-25', 'Natal'), ('2027-01-01', 'Ano-novo'), ('2027-02-02', 'Navegantes'), ('2027-02-09', 'Carnaval'),
  ('2027-03-26', 'Sexta-feira Santa'), ('2027-04-21', 'Tiradentes'), ('2027-05-01', 'Dia do Trabalho'),
  ('2027-05-27', 'Corpus Christi'), ('2027-09-07', 'Independência'), ('2027-09-20', 'Revolução Farroupilha'),
  ('2027-10-12', 'Nossa Senhora Aparecida'), ('2027-11-02', 'Finados'), ('2027-11-15', 'Proclamação da República'),
  ('2027-11-20', 'Consciência Negra'), ('2027-12-25', 'Natal')
ON CONFLICT DO NOTHING;
