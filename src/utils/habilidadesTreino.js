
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

const NOMES_SEM_FURTIVO = [
  'ataque desarmado',
  'golpe desarmado',
  'desarmado',
  'unarmed strike',
];

export function semFurtivoPorPadrao(nome) {
  return NOMES_SEM_FURTIVO.includes(String(nome ?? '').trim().toLowerCase());
}

export function nivelNaClasse(classes, classeCompendio) {
  return (Array.isArray(classes) ? classes : [])
    .filter(classe => classe?.classeCompendio === classeCompendio)
    .reduce((soma, classe) => soma + (Number(classe.nivel) || 0), 0);
}

export function quantidadeDadosFurtivo(nivelLadino) {
  const nivel = Number(nivelLadino);
  return Number.isFinite(nivel) && nivel >= 1 ? Math.ceil(nivel / 2) : 0;
}

export function furtivoDisponivel({ nivelLadino, ataque, vantagem, desvantagem, jaUsou }) {
  if (jaUsou || quantidadeDadosFurtivo(nivelLadino) === 0) return false;
  if (!vantagem || desvantagem) return false;
  if (ataque?.furtivo === false) return false;
  if (ataque?.furtivo === true) return true;
  return !semFurtivoPorPadrao(ataque?.nome);
}

export function rolarAtaqueFurtivo(nivelLadino, critico, rolarDado, custoDados = 0) {
  const quantidadeBase = quantidadeDadosFurtivo(nivelLadino);
  const quantidade = Math.max(0, quantidadeBase - custoDados) * (critico ? 2 : 1);
  const dados = Array.from({ length: quantidade }, () => rolarDado(6));

  return { dados, total: dados.reduce((soma, dado) => soma + dado, 0) };
}

export function temTipoFisico(texto) {
  return /contundente|cortante|perfurante|bludgeoning|slashing|piercing/i
    .test(String(texto ?? ''));
}

export function escolherReacaoDefensiva({
  dano, nivelLadino, nivelMonge, modDes, edicao2024, fisico, rolarDado,
  mecanicaDefletirAtaques,
}) {
  if (!(dano > 0)) return null;

  const podeEsquivar = nivelLadino >= 5;
  const podeDefletir = Boolean(edicao2024 && nivelMonge >= 3 && fisico);
  if (!podeEsquivar && !podeDefletir) return null;

  const reducaoEsquiva = dano - Math.floor(dano / 2);
  const formula = mecanicaDefletirAtaques?.reducao_dano;
  const faces = Number(/^1d(\d+)$/i.exec(formula?.dado ?? '')?.[1] ?? 10);
  const facesDeflexao = faces >= 2 && faces <= 100 ? faces : 10;

  const somaNivel = formula?.soma_nivel_monge !== false;
  const bonusDes = (formula?.atributo ?? 'dex') === 'dex'
    ? Number(modDes) || 0
    : 0;
  const bonusDeflexao = bonusDes + (somaNivel ? nivelMonge : 0);
  const reducaoEsperadaDeflexao = (facesDeflexao + 1) / 2 + bonusDeflexao;

  const usarDeflexao = podeDefletir &&
    (!podeEsquivar || reducaoEsperadaDeflexao > reducaoEsquiva);

  if (usarDeflexao) {
    const dado = rolarDado(facesDeflexao);
    const reducao = Math.max(0, dado + bonusDeflexao);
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

export function podeUsarGolpeAtordoante(encontro, golpe) {
  return Boolean(
    encontro?.faseIniciativa === 'jogador' && !encontro.turnoMonstro &&
    encontro.pvJogador > 0 && encontro.pvAdversario > 0 &&
    encontro.recursoRajada?.saldo > 0 &&
    golpe?.acertou && !golpe.golpeAtordoante &&
    golpe.alvoId === encontro.alvoSelecionadoId &&
    (ehGolpeDesarmado(golpe.nome) || (encontro.edicao2024 && golpe.corpoACorpo)) &&
    (!encontro.edicao2024 || (
      nivelNaClasse(encontro.perfilTreino?.classes, 'monk') >= 5 &&
      !encontro.golpeAtordoanteUsado
    ))
  );
}

export function temTecnicaMaoAberta(classes) {
  return (classes ?? []).some(classe => {
    const subclasse = String(classe.subclasse ?? '').normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return classe.classeCompendio === 'monk' && classe.nivel >= 3 &&
      /open[ -]hand|mao aberta/.test(subclasse);
  });
}
