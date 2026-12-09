export function salvaguardasDaFicha(fichaAtual) {
  const salvas = fichaAtual?.combat?.saving_throws ?? {};

  const porClasse = {
    artificer: ['con', 'int'],
    barbarian: ['str', 'con'],
    bard: ['dex', 'cha'],
    cleric: ['wis', 'cha'],
    druid: ['int', 'wis'],
    fighter: ['str', 'con'],
    monk: ['str', 'dex'],
    paladin: ['wis', 'cha'],
    ranger: ['str', 'dex'],
    rogue: ['dex', 'int'],
    sorcerer: ['con', 'cha'],
    warlock: ['wis', 'cha'],
    wizard: ['int', 'wis'],
  };

  const proficientesDaClasse = porClasse[fichaAtual?.classeInicialSalvaguardas];
    if (!proficientesDaClasse) return salvas;

    const proficientes = new Set([
    ...proficientesDaClasse,
    ...(fichaAtual.feats ?? []).flatMap(talento =>
        talento?.salvaguardaResiliente ? [talento.salvaguardaResiliente] : []
    ),
    ]);

  const nivel = Number(fichaAtual.total_level ?? fichaAtual.level);
  if (!Number.isInteger(nivel) || nivel < 1 || nivel > 20) return salvas;

  const profSalva = Number(fichaAtual.combat?.proficiency_bonus);
  const prof = Number.isInteger(profSalva) && profSalva > 0
    ? profSalva
    : 2 + Math.floor((nivel - 1) / 4);

  return Object.fromEntries(
    ['str', 'dex', 'con', 'int', 'wis', 'cha'].map(attr => {
        const valor = Number(fichaAtual.attributes?.[attr] ?? 10);
        const mod = Math.floor((valor - 10) / 2);
        return [attr, mod + (proficientes.has(attr) ? prof : 0)];
    })
  );
}