const PACTO = {
  1: [1, 1], 2: [2, 1], 3: [2, 2], 4: [2, 2], 5: [2, 3], 6: [2, 3],
  7: [2, 4], 8: [2, 4], 9: [2, 5], 10: [2, 5], 11: [3, 5], 12: [3, 5],
  13: [3, 5], 14: [3, 5], 15: [3, 5], 16: [3, 5], 17: [4, 5], 18: [4, 5],
  19: [4, 5], 20: [4, 5],
};
const ARCANA = { 11: 6, 13: 7, 15: 8, 17: 9 };
const INVOCACOES = {
  2014: { 2: 2, 5: 3, 7: 4, 9: 5, 12: 6, 15: 7, 18: 8 },
  2024: { 1: 1, 2: 3, 5: 5, 7: 6, 9: 7, 12: 8, 15: 9, 18: 10 },
};

export function nivelDeBruxo(ficha) {
  const ehBruxo = nome => ['bruxo', 'warlock'].includes(String(nome || '').trim().toLowerCase());
  if (Array.isArray(ficha?.classes) && ficha.classes.length) {
    return ficha.classes
      .filter(c => ehBruxo(c?.name))
      .reduce((soma, c) => soma + (Number(c.level) || 0), 0);
  }
  return ehBruxo(ficha?.class) ? Number(ficha?.level) || 0 : 0;
}

function porNivel(tabela, nivel) {
  const chaves = Object.keys(tabela).map(Number).filter(k => k <= nivel);
  return chaves.length ? tabela[Math.max(...chaves)] : 0;
}

export function progressaoBruxo(nivel, ruleset = '2014') {
  const n = Math.max(0, Math.min(20, Number(nivel) || 0));
  if (!n) return null;
  const edicao = String(ruleset) === '2024' ? 2024 : 2014;
  const [espacos, circulo] = PACTO[n];
  return {
    espacos,
    circulo,
    arcana: Object.entries(ARCANA).filter(([lv]) => Number(lv) <= n).map(([, c]) => c),
    invocacoesMax: porNivel(INVOCACOES[edicao], n),
    temDadiva: edicao === 2014 && n >= 3,
  };
}