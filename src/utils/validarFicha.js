export function validarFicha(ficha) {
  const avisos = [];
  const nivel = Number(ficha.level);
  if (!Number.isInteger(nivel) || nivel < 1 || nivel > 20) {
    avisos.push('Nível deve ficar entre 1 e 20.');
  }

  const hpMax = Number(ficha.combat?.hp_max);
  if (!(hpMax > 0)) avisos.push('PV máximo não preenchido.');
  else if (Number(ficha.combat?.hp) > hpMax) avisos.push('PV atual acima do máximo.');

  for (const r of ficha.recursos ?? []) {
    const nome = r.nome ?? r.name ?? 'sem nome';
    if (Number(r.atual ?? r.max) > Number(r.max) || Number(r.atual) < 0) {
      avisos.push(`Recurso "${nome}" com valor fora do limite.`);
    }
  }

  const vistas = new Set();
  for (const magia of ficha.spellcasting?.spells ?? []) {
    const nome = String(magia.name ?? '').trim().toLowerCase();
    if (!nome) avisos.push('Há uma magia sem nome.');
    else if (vistas.has(nome)) avisos.push(`Magia repetida: ${magia.name}.`);
    vistas.add(nome);
  }

  return avisos;
}