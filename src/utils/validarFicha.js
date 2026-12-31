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

    const classes = ficha.classes ?? [];
  const soma = classes.reduce((s, c) => s + Number(c.level || 0), 0);
  if (classes.length && soma !== nivel) {
    avisos.push(`Soma das classes (${soma}) difere do nível (${nivel}).`);
  }

  const prof = 2 + Math.floor((nivel - 1) / 4);
  if (Number(ficha.combat?.proficiency_bonus) !== prof) {
    avisos.push(`Bônus de proficiência deveria ser +${prof}.`);
  }

  const habilidade = ficha.spellcasting?.ability;
  const valor = Number((ficha.atrib_atual ?? ficha.attributes)?.[habilidade]);
  if (valor) {
    const cd = 8 + prof + Math.floor((valor - 10) / 2);
    if (Number(ficha.spellcasting.dc) !== cd) {
      avisos.push(`CD de magia seria ${cd}; confira se há item ou bônus.`);
    }
  }

  const bruxo = Number(classes.find(c => c.name === 'Bruxo')?.level || 0);
  const pacto = ficha.spellcasting?.espacos_compartilhados?.pacto;
  if (bruxo && pacto) {
    const total = bruxo >= 17 ? 4 : bruxo >= 11 ? 3 : bruxo >= 2 ? 2 : 1;
    const circulo = Math.min(5, Math.ceil(bruxo / 2));
    if (pacto.total !== total || pacto.circulo !== circulo) {
      avisos.push(`Pacto deveria ter ${total} espaço(s) de ${circulo}º círculo.`);
    }
    if (pacto.usados > pacto.total) avisos.push('Espaços de pacto usados acima do total.');
  }

  return avisos;
}