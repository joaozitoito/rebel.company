-- O site e o painel listam por id, e a 07 criou ids sorteados. Número vem antes do cuid ("c..."), então o que a casa criar depois entra no fim.
UPDATE "Servico" s SET id = v.id FROM (VALUES
  ('1', 'Corte'), ('2', 'Barba'), ('3', 'Corte + barba'), ('4', 'Sobrancelha')
) v(id, nome) WHERE s.nome = v.nome;

UPDATE "Plano" p SET id = v.id FROM (VALUES
  ('1', '2 cortes'), ('2', '4 cortes'), ('3', '4 cortes + barba')
) v(id, nome) WHERE p.nome = v.nome;
