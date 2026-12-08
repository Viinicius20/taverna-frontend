// Regras de Ladino/Monge usadas pelo simulador de combate (modo treino).
// Funções puras: recebem o d20/dados por parâmetro pra poderem ser testadas.

const NOMES_GOLPE_DESARMADO = [
  'garras de gato',
  'ataque desarmado',
  'golpe desarmado',
  'desarmado',
  'unarmed strike',
];

export function ehGolpeDesarmado(nome) {
  return NOMES_GOLPE_DESARMADO.includes(String(nome ?? '').trim().toLowerCase());
}

export function nivelNaClasse(classes, classeCompendio) {
  return (Array.isArray(classes) ? classes : [])
    .filter(classe => classe?.classeCompendio === classeCompendio)
    .reduce((soma, classe) => soma + (Number(classe.nivel) || 0), 0);
}

// 1d6 no nível 1 de Ladino, +1d6 a cada dois níveis (3d6 no nível 5).
export function quantidadeDadosFurtivo(nivelLadino) {
  const nivel = Number(nivelLadino);
  return Number.isFinite(nivel) && nivel >= 1 ? Math.ceil(nivel / 2) : 0;
}

// Ataque Furtivo: arma de acuidade ou à distância (não vale em golpe desarmado),
// uma vez por turno, com vantagem efetiva na jogada. A regra do "aliado a 1,5 m
// do alvo" não é simulada porque o treino não tem aliados.
export function furtivoDisponivel({ nivelLadino, ataque, vantagem, desvantagem, jaUsou }) {
  if (jaUsou || quantidadeDadosFurtivo(nivelLadino) === 0) return false;
  if (!vantagem || desvantagem) return false;
  if (ataque?.furtivo === false) return false;
  if (ataque?.furtivo === true) return true;
  return !ehGolpeDesarmado(ataque?.nome);
}

export function rolarAtaqueFurtivo(nivelLadino, critico, rolarDado) {
  const quantidade = quantidadeDadosFurtivo(nivelLadino) * (critico ? 2 : 1);
  const dados = Array.from({ length: quantidade }, () => rolarDado(6));
  return { dados, total: dados.reduce((soma, dado) => soma + dado, 0) };
}

export function temTipoFisico(texto) {
  return /contundente|cortante|perfurante|bludgeoning|slashing|piercing/i
    .test(String(texto ?? ''));
}

// Uma reação por rodada. Esquiva Sobrenatural (Ladino 5): metade do dano.
// Defletir Ataques (Monge 3, 2024): 1d10 + DES + nível de Monge, só dano
// contundente, cortante ou perfurante. Com as duas, escolhe a de maior
// redução esperada (o jogador decide antes de rolar).
export function escolherReacaoDefensiva({
  dano, nivelLadino, nivelMonge, modDes, edicao2024, fisico, rolarDado,
}) {
  if (!(dano > 0)) return null;

  const podeEsquivar = nivelLadino >= 5;
  const podeDefletir = Boolean(edicao2024 && nivelMonge >= 3 && fisico);
  if (!podeEsquivar && !podeDefletir) return null;

  const reducaoEsquiva = dano - Math.floor(dano / 2);
  const reducaoEsperadaDeflexao = 5.5 + (Number(modDes) || 0) + nivelMonge;

  const usarDeflexao = podeDefletir &&
    (!podeEsquivar || reducaoEsperadaDeflexao > reducaoEsquiva);

  if (usarDeflexao) {
    const dado = rolarDado(10);
    const reducao = Math.max(0, dado + (Number(modDes) || 0) + nivelMonge);
    return {
      tipo: 'defletir-ataques',
      nome: 'Defletir Ataques',
      danoOriginal: dano,
      danoFinal: Math.max(0, dano - reducao),
      detalhe: `1d10 (${dado}) + DES + nível de Monge = ${reducao}`,
    };
  }

  return {
    tipo: 'esquiva-sobrenatural',
    nome: 'Esquiva Sobrenatural',
    danoOriginal: dano,
    danoFinal: Math.floor(dano / 2),
    detalhe: 'metade do dano',
  };
}
