function normalizarTipo(valor) {
  const tipo = String(valor ?? '').trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  return ({
    fire: 'fogo',
    piercing: 'perfurante',
    slashing: 'cortante',
    bludgeoning: 'contundente',
    cold: 'frio',
    acid: 'acido',
    necrotic: 'necrotico',
    poison: 'veneno',
    lightning: 'eletrico',
    thunder: 'trovao',
    psychic: 'psiquico',
    radiant: 'radiante',
    force: 'forca',
  })[tipo] ?? tipo;
}

export function aplicarResistenciaTreino(dano, tipo, resistencias) {
  const lista = Array.isArray(resistencias)
    ? resistencias
    : typeof resistencias === 'string'
      ? resistencias.split(/[,;]+/)
      : [];

  const tipoNormalizado = normalizarTipo(tipo);
  const temResistencia = tipoNormalizado &&
    lista.some(item => normalizarTipo(item) === tipoNormalizado);

  return temResistencia ? Math.floor(dano / 2) : dano;
}