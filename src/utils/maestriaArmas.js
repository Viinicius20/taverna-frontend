
function normalizar(texto) {
  return String(texto ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

const ARMAS = [
  { nomes: ['club', 'clava'], maestria: 'slow' },
  { nomes: ['dagger', 'adaga'], maestria: 'nick' },
  { nomes: ['greatclub', 'clava grande'], maestria: 'push' },
  { nomes: ['handaxe', 'machadinha', 'machado de mao'], maestria: 'vex' },
  { nomes: ['javelin', 'azagaia'], maestria: 'slow' },
  { nomes: ['light hammer', 'martelo leve'], maestria: 'nick' },
  { nomes: ['mace', 'maca'], maestria: 'sap' },
  { nomes: ['quarterstaff', 'bordao', 'cajado'], maestria: 'topple' },
  { nomes: ['sickle', 'foice'], maestria: 'nick' },
  { nomes: ['spear', 'lanca'], maestria: 'sap' },
  { nomes: ['dart', 'dardo'], maestria: 'vex' },
  { nomes: ['light crossbow', 'besta leve'], maestria: 'slow' },
  { nomes: ['shortbow', 'arco curto'], maestria: 'vex' },
  { nomes: ['sling', 'funda'], maestria: 'slow' },
  { nomes: ['battleaxe', 'machado de batalha'], maestria: 'topple' },
  { nomes: ['flail', 'mangual'], maestria: 'sap' },
  { nomes: ['glaive'], maestria: 'graze' },
  { nomes: ['greataxe', 'machado grande'], maestria: 'cleave' },
  { nomes: ['greatsword', 'espada grande', 'montante'], maestria: 'graze' },
  { nomes: ['halberd', 'alabarda'], maestria: 'cleave' },
  { nomes: ['lance', 'lanca de montaria', 'lanca de cavalaria'], maestria: 'topple' },
  { nomes: ['longsword', 'espada longa'], maestria: 'sap' },
  { nomes: ['maul', 'malho'], maestria: 'topple' },
  { nomes: ['morningstar', 'maca estrela'], maestria: 'sap' },
  { nomes: ['pike', 'pique'], maestria: 'push' },
  { nomes: ['rapier', 'rapieira'], maestria: 'vex' },
  { nomes: ['scimitar', 'cimitarra'], maestria: 'nick' },
  { nomes: ['shortsword', 'espada curta'], maestria: 'vex' },
  { nomes: ['trident', 'tridente'], maestria: 'topple' },
  { nomes: ['warhammer', 'martelo de guerra'], maestria: 'push' },
  { nomes: ['war pick', 'picareta de guerra'], maestria: 'sap' },
  { nomes: ['whip', 'chicote'], maestria: 'slow' },
  { nomes: ['blowgun', 'zarabatana'], maestria: 'vex' },
  { nomes: ['hand crossbow', 'besta de mao'], maestria: 'vex' },
  { nomes: ['heavy crossbow', 'besta pesada'], maestria: 'push' },
  { nomes: ['longbow', 'arco longo'], maestria: 'slow' },
  { nomes: ['musket', 'mosquete'], maestria: 'slow' },
  { nomes: ['pistol', 'pistola'], maestria: 'vex' },
];

function maestriaDaArma(nome) {
  const alvo = normalizar(nome);
  return ARMAS.find(arma => arma.nomes.includes(alvo))?.maestria ?? null;
}

export function maestriasDaFicha(ficha) {
  return (Array.isArray(ficha?.features) ? ficha.features : []).flatMap(feature => {
    const nome = typeof feature === 'string' ? feature : feature?.nome ?? feature?.name;
    const lista = /^(?:weapon mastery|maestria em armas)\s*\((.+)\)$/i
      .exec(String(nome ?? '').trim())?.[1];

    return lista ? lista.split(/[,;]/).map(item => item.trim()).filter(Boolean) : [];
  });
}

export function maestriaDoAtaque(ataque, maestrias) {
  const nomeAtaque = normalizar(ataque?.nome);
  if (!nomeAtaque) return null;

  const escolhida = (Array.isArray(maestrias) ? maestrias : []).find(item => {
    const nome = normalizar(item);
    return nome && (nomeAtaque === nome || nomeAtaque.includes(nome));
  });

  return escolhida ? maestriaDaArma(escolhida) : null;
}

export function vexAtivoContra(vexPorAlvo, alvoId, rodada) {
  const efeito = vexPorAlvo?.[alvoId];
  return Boolean(efeito && efeito.ateRodada >= rodada);
}

export function proximoEstadoVex({ vexPorAlvo, alvoId, rodada, acertou, dano, maestria }) {
  const proximo = { ...(vexPorAlvo ?? {}) };
  delete proximo[alvoId];

  if (acertou && dano > 0 && maestria === 'vex') {
    proximo[alvoId] = { ateRodada: rodada + 1 };
  }

  return proximo;
}