-- Purge former mock ranking demo codes if leftover rows exist.
-- Ranking is real-only (quarterly paid sales); empty podium when none.

DELETE FROM public.afiliados
WHERE upper(codigo) IN (
  'PARCEIRO-GOLD',
  'PARCEIRO-PLAT',
  'PARCEIRO-EMRD',
  'PARCEIRO-RUBY',
  'PARCEIRO-SLVR',
  'PARCEIRO-BRNZ',
  'PARCEIRO-A7K2',
  'PARCEIRO-M3N9',
  'PARCEIRO-QX41',
  'PARCEIRO-ZT88',
  'PARCEIRO-AUDIT'
);
