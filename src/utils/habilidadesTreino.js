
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

// ---- Golpe Ardiloso (Ladino 5, 2024): Derrubar, Envenenar e Retirar-se ----

const ATRIBUTOS_SALVAGUARDA = {
  dex: ['dex', 'dexterity'],
  con: ['con', 'constitution'],
};

// Bônus de salvaguarda do adversário: o valor da ficha dele ou, se não houver,
// o modificador do atributo. Devolve null quando não dá pra saber.
export function bonusSalvaguardaAdversario(adversario, atributo) {
  const chaves = ATRIBUTOS_SALVAGUARDA[atributo];
  if (!chaves) return null;

  const salvaguardas = adversario?.saving_throws ?? {};
  const atributos = adversario?.attributes ?? {};
  const informado = chaves.map(chave => salvaguardas[chave])
    .find(valor => valor != null && String(valor).trim() !== '');

  const valor = informado != null
    ? Number(informado)
    : Math.floor((Number(chaves.map(chave => atributos[chave]).find(v => v != null)) - 10) / 2);

  return Number.isFinite(valor) ? valor : null;
}

export function adversarioImuneA(adversario, expressao) {
  return expressao.test(String(adversario?.condition_immunities ?? ''));
}

export function resolverSalvaguarda({ cd, bonus, rolarDado }) {
  const d20 = rolarDado(20);
  const total = d20 + bonus;
  return { d20, total, cd, falhou: total < cd };
}

// Só um efeito por Ataque Furtivo no Ladino 5. Cada efeito custa dados de
// Furtivo (1d6 cada) e só aparece se o compêndio o habilita.
export function opcoesGolpeArdiloso({ mecanica, nivelLadino, podeDerrubar, podeEnvenenar }) {
  if (!mecanica) return [];

  const disponiveis = quantidadeDadosFurtivo(nivelLadino);
  const habilitadas = Array.isArray(mecanica.opcoes) ? mecanica.opcoes : [];
  const custoPadrao = Number(mecanica.custo_dados_furtivo ?? 1);

  return [
    { id: 'derrubar', chave: 'trip', rotulo: 'Derrubar', permitido: podeDerrubar,
      custo: Number(mecanica.derrubar?.custo_d6_furtivo ?? custoPadrao) },
    { id: 'envenenar', chave: 'poison', rotulo: 'Envenenar', permitido: podeEnvenenar,
      custo: Number(mecanica.envenenar?.custo_d6_furtivo ?? custoPadrao) },
    { id: 'retirar', chave: 'withdraw', rotulo: 'Retirar-se', permitido: true,
      custo: Number(mecanica.retirar?.custo_d6_furtivo ?? custoPadrao) },
  ]
    .filter(opcao => opcao.permitido && habilitadas.includes(opcao.chave) &&
      Number.isInteger(opcao.custo) && opcao.custo > 0 && opcao.custo <= disponiveis)
    .map(({ id, rotulo, custo }) => ({ id, rotulo, custo }));
}

export function condicaoDoGolpeArdiloso(resultado, mecanica) {
  if (!resultado?.afetou) return null;
  if (resultado.efeito === 'derrubar') return mecanica?.derrubar?.condicao ?? 'Caído';
  if (resultado.efeito === 'envenenar') return mecanica?.envenenar?.condicao ?? 'Envenenado';
  return null;
}

// Retirar-se: até metade do deslocamento, sem ataques de oportunidade.
export function limiteRetirada({ deslocamentoJogador, impedido, fracao = 0.5 }) {
  if (impedido) return 0;
  const metros = Number(deslocamentoJogador) * Number(fracao);
  return Number.isFinite(metros) && metros > 0 ? Number(metros.toFixed(3)) : 0;
}

export function duracaoVenenoRodadas(mecanica) {
  const rodadas = Number(mecanica?.envenenar?.duracao_rodadas);
  return Number.isInteger(rodadas) && rodadas > 0 ? rodadas : 10;
}

export function limiteAtaquesPorAcao(classes = []) {
  return classes.reduce((limite, classe) => {
    const nivel = Number(classe.nivel);
    const id = classe.classeCompendio;
    const subclasse = String(classe.subclasse ?? '').trim().toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    if (id === 'fighter') {
      const ataques = nivel >= 20 ? 4 : nivel >= 11 ? 3 : nivel >= 5 ? 2 : 1;
      return Math.max(limite, ataques);
    }

    if (nivel >= 5 && ['barbarian', 'monk', 'paladin', 'ranger'].includes(id)) {
      return Math.max(limite, 2);
    }

    const bardoComAtaqueExtra = id === 'bard' &&
      /valor|espadas|swords/.test(subclasse);
    const magoComAtaqueExtra = id === 'wizard' &&
      /bladesing|lamina cantante|cantor de laminas/.test(subclasse);

    if (nivel >= 6 && (bardoComAtaqueExtra || magoComAtaqueExtra)) {
      return Math.max(limite, 2);
    }

    return limite;
  }, 1);
}

const GANHO_FIXO_PV_POR_CLASSE = {
  barbarian: 7,
  fighter: 6,
  paladin: 6,
  ranger: 6,
  artificer: 5,
  bard: 5,
  cleric: 5,
  druid: 5,
  monk: 5,
  rogue: 5,
  warlock: 5,
  sorcerer: 4,
  wizard: 4,
};

export function calcularPvRascunhoTreino({
  pvAtual, nivelAtual, nivelFuturo, classesAtuais, classesFuturas, conAtual, conFutura,
}) {
  if (
    !Number.isFinite(pvAtual) ||
    !Number.isInteger(nivelAtual) || nivelAtual < 1 ||
    !Number.isInteger(nivelFuturo) || nivelFuturo < nivelAtual ||
    !Number.isFinite(conAtual) || !Number.isFinite(conFutura)
  ) return pvAtual;

  const modAtual = Math.floor((conAtual - 10) / 2);
  const modFuturo = Math.floor((conFutura - 10) / 2);
  const niveisAtuais = new Map(
    classesAtuais.map(classe => [classe.classeCompendio, Number(classe.nivel)])
  );

  if (classesAtuais.reduce((soma, classe) => soma + Number(classe.nivel), 0) !== nivelAtual) {
    return pvAtual;
  }

  let niveisAdicionados = 0;
  let ganhoPv = 0;

  for (const classe of classesFuturas) {
    const id = classe.classeCompendio;
    const ganhoFixo = GANHO_FIXO_PV_POR_CLASSE[id];
    const niveisNovos = Number(classe.nivel) - (niveisAtuais.get(id) ?? 0);

    if (!Number.isInteger(niveisNovos) || niveisNovos < 0) return pvAtual;
    if (niveisNovos > 0 && !Number.isFinite(ganhoFixo)) return pvAtual;

    niveisAdicionados += niveisNovos;
    if (niveisNovos > 0) ganhoPv += niveisNovos * Math.max(1, ganhoFixo + modFuturo);
  }

  if (niveisAdicionados !== nivelFuturo - nivelAtual) return pvAtual;

  return Math.max(0, pvAtual + ganhoPv + nivelAtual * (modFuturo - modAtual));
}