// Armas do 2024: maestria, propriedades que o simulador usa (leve, acuidade,
// à distância) e nomes em português e inglês. Hoje o simulador usa Vex e Nick;
// as outras maestrias ficam na tabela para quando forem implementadas.
// Confira os nomes em português contra o seu livro e acrescente variações.

function normalizar(texto) {
  return String(texto ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

// Procura o termo como palavra inteira ("lance" não casa com "balance").
function contemPalavra(texto, termo) {
  return ` ${texto} `.includes(` ${termo} `);
}

const ARMAS = [
  { id: 'club', rotulo: 'Clava', nomes: ['club', 'clava'], maestria: 'slow', leve: true },
  { id: 'dagger', rotulo: 'Adaga', nomes: ['dagger', 'adaga'], maestria: 'nick', leve: true, acuidade: true },
  { id: 'greatclub', rotulo: 'Clava Grande', nomes: ['greatclub', 'clava grande'], maestria: 'push' },
  { id: 'handaxe', rotulo: 'Machadinha', nomes: ['handaxe', 'machadinha', 'machado de mao'], maestria: 'vex', leve: true },
  { id: 'javelin', rotulo: 'Azagaia', nomes: ['javelin', 'azagaia'], maestria: 'slow' },
  { id: 'light-hammer', rotulo: 'Martelo Leve', nomes: ['light hammer', 'martelo leve'], maestria: 'nick', leve: true },
  { id: 'mace', rotulo: 'Maça', nomes: ['mace', 'maca'], maestria: 'sap' },
  { id: 'quarterstaff', rotulo: 'Bordão', nomes: ['quarterstaff', 'bordao', 'cajado'], maestria: 'topple' },
  { id: 'sickle', rotulo: 'Foice', nomes: ['sickle', 'foice'], maestria: 'nick', leve: true },
  { id: 'spear', rotulo: 'Lança', nomes: ['spear', 'lanca'], maestria: 'sap' },
  { id: 'dart', rotulo: 'Dardo', nomes: ['dart', 'dardo'], maestria: 'vex', acuidade: true, distancia: true },
  { id: 'light-crossbow', rotulo: 'Besta Leve', nomes: ['light crossbow', 'besta leve'], maestria: 'slow', distancia: true },
  { id: 'shortbow', rotulo: 'Arco Curto', nomes: ['shortbow', 'arco curto'], maestria: 'vex', distancia: true },
  { id: 'sling', rotulo: 'Funda', nomes: ['sling', 'funda'], maestria: 'slow', distancia: true },
  { id: 'battleaxe', rotulo: 'Machado de Batalha', nomes: ['battleaxe', 'machado de batalha'], maestria: 'topple' },
  { id: 'flail', rotulo: 'Mangual', nomes: ['flail', 'mangual'], maestria: 'sap' },
  { id: 'glaive', rotulo: 'Glaive', nomes: ['glaive'], maestria: 'graze' },
  { id: 'greataxe', rotulo: 'Machado Grande', nomes: ['greataxe', 'machado grande'], maestria: 'cleave' },
  { id: 'greatsword', rotulo: 'Espada Grande', nomes: ['greatsword', 'espada grande', 'montante'], maestria: 'graze' },
  { id: 'halberd', rotulo: 'Alabarda', nomes: ['halberd', 'alabarda'], maestria: 'cleave' },
  { id: 'lance', rotulo: 'Lança de Montaria', nomes: ['lance', 'lanca de montaria', 'lanca de cavalaria'], maestria: 'topple' },
  { id: 'longsword', rotulo: 'Espada Longa', nomes: ['longsword', 'espada longa'], maestria: 'sap' },
  { id: 'maul', rotulo: 'Malho', nomes: ['maul', 'malho'], maestria: 'topple' },
  { id: 'morningstar', rotulo: 'Maça Estrela', nomes: ['morningstar', 'maca estrela'], maestria: 'sap' },
  { id: 'pike', rotulo: 'Pique', nomes: ['pike', 'pique'], maestria: 'push' },
  { id: 'rapier', rotulo: 'Rapieira', nomes: ['rapier', 'rapieira'], maestria: 'vex', acuidade: true },
  { id: 'scimitar', rotulo: 'Cimitarra', nomes: ['scimitar', 'cimitarra'], maestria: 'nick', leve: true, acuidade: true },
  { id: 'shortsword', rotulo: 'Espada Curta', nomes: ['shortsword', 'espada curta'], maestria: 'vex', leve: true, acuidade: true },
  { id: 'trident', rotulo: 'Tridente', nomes: ['trident', 'tridente'], maestria: 'topple' },
  { id: 'warhammer', rotulo: 'Martelo de Guerra', nomes: ['warhammer', 'martelo de guerra'], maestria: 'push' },
  { id: 'war-pick', rotulo: 'Picareta de Guerra', nomes: ['war pick', 'picareta de guerra'], maestria: 'sap' },
  { id: 'whip', rotulo: 'Chicote', nomes: ['whip', 'chicote'], maestria: 'slow', acuidade: true },
  { id: 'blowgun', rotulo: 'Zarabatana', nomes: ['blowgun', 'zarabatana'], maestria: 'vex', distancia: true },
  { id: 'hand-crossbow', rotulo: 'Besta de Mão', nomes: ['hand crossbow', 'besta de mao'], maestria: 'vex', leve: true, distancia: true },
  { id: 'heavy-crossbow', rotulo: 'Besta Pesada', nomes: ['heavy crossbow', 'besta pesada'], maestria: 'push', distancia: true },
  { id: 'longbow', rotulo: 'Arco Longo', nomes: ['longbow', 'arco longo'], maestria: 'slow', distancia: true },
  { id: 'musket', rotulo: 'Mosquete', nomes: ['musket', 'mosquete'], maestria: 'slow', distancia: true },
  { id: 'pistol', rotulo: 'Pistola', nomes: ['pistol', 'pistola'], maestria: 'vex', distancia: true },
];

// Para o seletor "tipo da arma" no cadastro do ataque.
export const ARMAS_PARA_SELECAO = ARMAS.map(({ id, rotulo }) => ({ id, rotulo }));

// A arma do ataque: o campo `arma` (id da lista acima) manda; sem ele, procura
// o nome de uma arma dentro do nome do ataque ("Rapieira +1"), preferindo o
// nome mais longo ("Lança de Montaria" antes de "Lança").
export function armaDoAtaque(ataque) {
  if (ataque?.arma) return ARMAS.find(arma => arma.id === ataque.arma) ?? null;

  const nome = normalizar(ataque?.nome);
  if (!nome) return null;

  let melhor = null;
  let tamanho = 0;

  for (const arma of ARMAS) {
    for (const apelido of arma.nomes) {
      if (apelido.length > tamanho && contemPalavra(nome, apelido)) {
        melhor = arma;
        tamanho = apelido.length;
      }
    }
  }

  return melhor;
}

// `leve: true/false` no ataque força o valor; sem ele vale o da arma.
export function ataqueEhLeve(ataque) {
  if (typeof ataque?.leve === 'boolean') return ataque.leve;
  return Boolean(armaDoAtaque(ataque)?.leve);
}

// Lê "Maestria em Armas (Adaga, Rapieira)" ou "Weapon Mastery (...)" nas
// habilidades da ficha. Nunca lança erro.
export function maestriasDaFicha(ficha) {
  return (Array.isArray(ficha?.features) ? ficha.features : []).flatMap(feature => {
    const nome = typeof feature === 'string' ? feature : feature?.nome ?? feature?.name;
    const lista = /^(?:weapon mastery|maestria em armas)\s*\((.+)\)$/i
      .exec(String(nome ?? '').trim())?.[1];

    return lista ? lista.split(/[,;]/).map(item => item.trim()).filter(Boolean) : [];
  });
}

// Cada item da ficha vem como "Espada Curta [Vex]" (nome + maestria entre
// colchetes) ou só "Espada Curta".
function lerItemDeMaestria(item) {
  const texto = String(item ?? '');
  const comColchetes = /^(.*?)\s*\[([^\]]+)\]\s*$/.exec(texto);

  return {
    nome: normalizar(comColchetes ? comColchetes[1] : texto),
    maestria: comColchetes ? normalizar(comColchetes[2]) : null,
  };
}

// A maestria só vale se a arma do ataque estiver entre as escolhidas na ficha.
// O que está entre colchetes na ficha manda; sem ele, vale a tabela de armas.
export function maestriaDoAtaque(ataque, maestrias) {
  const escolhidas = Array.isArray(maestrias) ? maestrias : [];
  const arma = armaDoAtaque(ataque);
  if (!arma || !escolhidas.length) return null;

  for (const item of escolhidas) {
    const { nome, maestria } = lerItemDeMaestria(item);
    if (arma.nomes.includes(nome)) return maestria || arma.maestria;
  }

  return null;
}

// Vex: acertar causando dano dá vantagem no próximo ataque contra a mesma
// criatura, até o fim do seu próximo turno.
export function vexAtivoContra(vexPorAlvo, alvoId, rodada) {
  const efeito = vexPorAlvo?.[alvoId];
  return Boolean(efeito && efeito.ateRodada >= rodada);
}

// Toda rolagem de ataque contra o alvo gasta o Vex anterior; um acerto com
// dano usando arma com Vex cria um novo.
export function proximoEstadoVex({ vexPorAlvo, alvoId, rodada, acertou, dano, maestria }) {
  const proximo = { ...(vexPorAlvo ?? {}) };
  delete proximo[alvoId];

  if (acertou && dano > 0 && maestria === 'vex') {
    proximo[alvoId] = { ateRodada: rodada + 1 };
  }

  return proximo;
}

export { normalizar as normalizarNomeDeArma };
