// Motor do treino: regras do ataque do jogador, sem React.
// Recebe o encontro atual e devolve o próximo estado, de modo que a tela e
// uma simulação em lote usem exatamente o mesmo código.
//
// Resultado:
//   { tipo: 'ignorar' }                    ação inválida agora, nada muda
//   { tipo: 'erro', mensagem }             ataque cadastrado com dados inválidos
//   { tipo: 'escolha', encontro }          falta escolher o efeito do Golpe Ardiloso
//   { tipo: 'golpe', resultado, encontro } golpe resolvido
//
// As demais funções (turno do monstro, rodadas, iniciativa, movimento) seguem
// o mesmo padrão: recebem o encontro e devolvem o próximo, ou null/ignorar.

import {
  efeitosCondicoesTreino
} from './condicoes';
import {
  acaoBonusDisponivel,
  ataqueAlcancaNoTreino,
  distanciaDoEcoAoAlvo,
  ataqueCorpoACorpoNoTreino,
  miraFirmeDisponivel
} from './acoesTreino';
import {
  nivelNaClasse,
  furtivoDisponivel,
  rolarAtaqueFurtivo,
  opcoesGolpeArdiloso,
  bonusSalvaguardaAdversario,
  adversarioImuneA,
  resolverSalvaguarda,
  limiteRetirada,
  condicaoDoGolpeArdiloso,
  duracaoVenenoRodadas,
  escolherReacaoDefensiva,
  podeUsarGolpeAtordoante
} from './habilidadesTreino';
import {
  maestriaDoAtaque,
  vexAtivoContra,
  proximoEstadoVex,
  ataqueEhLeve
} from './maestriaArmas';
import {
  podeAtaqueExtra,
  modificadorDanoDoExtra
} from './ataquesExtras';
import {
  limiteAtaquesDoTurno,
  podeLiberarEncarnacao,
  acoesDeAtaqueNoTurno,
  encarnacoesNaRodada
} from './guerreiro';
import {
  interpretarAcoesMonstro
} from './acoesMonstroTreino';
import {
  aplicarResistenciaTreino
} from './danoTreino';

const IGNORAR = { tipo: 'ignorar' };

export const dadoAleatorio = lados => 1 + Math.floor(Math.random() * lados);

export function resolverAtaqueJogador({
  encontro, ataque, rajada = false, escolhaArdilosa = null, peloEco = false,
  encarnacao = false, extra = null, rolarDado = dadoAleatorio,
}) {
  const pendente = encontro?.golpeArdilosoPendente;
  const viaEncarnacao = pendente?.encarnacao ?? encarnacao;
  const viaExtra = pendente ? (pendente.extra ?? null) : extra;

  if (pendente && escolhaArdilosa === null) return IGNORAR;
  if (!pendente && escolhaArdilosa !== null) return IGNORAR;

  if (!encontro || encontro.furtividadePendente || encontro.turnoMonstro ||
      encontro.pvAdversario <= 0 || encontro.pvJogador <= 0) return IGNORAR;

  if (encontro?.faseIniciativa !== 'jogador') return IGNORAR;
  if (!rajada && encontro.acaoGastaNaTeia) return IGNORAR;

  const efeitosJogador = efeitosCondicoesTreino(encontro.condicoesJogador);
  if (efeitosJogador.impedeAcoes) return IGNORAR;

  const alvoSelecionado = encontro.alvos.find(
    alvo => alvo.id === encontro.alvoSelecionadoId
  );
  const efeitosAlvo = efeitosCondicoesTreino(alvoSelecionado?.condicoes);
  const alvoCaido = alvoSelecionado?.condicoes?.includes('Caído');

  const ataquesAcaoExtras = encontro.ataquesAcaoExtras ?? [];
  const ataquesFeitos = Number(Boolean(encontro.ataqueAbertura)) +
    ataquesAcaoExtras.filter(golpe => !golpe.encarnacao && !golpe.extra).length;
  const limite = limiteAtaquesDoTurno(encontro);

  if (viaExtra) {
    if (
      rajada || viaEncarnacao || (pendente?.peloEco ?? peloEco) ||
      !podeAtaqueExtra({
        encontro, ataque, extra: viaExtra,
        acaoBonusLivre: acaoBonusDisponivel(encontro),
      })
    ) return IGNORAR;
  } else if (viaEncarnacao) {
    if (
      rajada || !podeLiberarEncarnacao(encontro) ||
      !ataqueCorpoACorpoNoTreino(ataque)
    ) return IGNORAR;
  } else if (
    rajada
      ? !(encontro.golpesRajadaRestantes > 0)
      : (encontro.rajadaUsada && !encontro.surtoNoTurno) || ataquesFeitos >= limite
  ) return IGNORAR;

  const bonus = Number(ataque.bonus || 0);
  const expressao = String(ataque.dano ?? '').replace(/\s+/g, '').toLowerCase();
  const partes = expressao.match(/^(\d+)d(\d+)([+-]\d+)?$/);

  if (!Number.isInteger(bonus) || !partes) {
    return {
      tipo: 'erro',
      mensagem: 'Esse ataque precisa de um bônus numérico e dano como 1d8+4.',
    };
  }

  const quantidade = Number(partes[1]);
  const faces = Number(partes[2]);
  const modificador = Number(partes[3] ?? 0);
  const modificadorUsado = viaExtra === 'leve' || viaExtra === 'nick'
    ? modificadorDanoDoExtra({
        modificadorDigitado: modificador,
        ataque,
        atributos: encontro.perfilTreino?.atributos,
        estiloDuasArmas: encontro.perfilTreino?.estiloDuasArmas,
      })
    : modificador;

  if (quantidade < 1 || quantidade > 100 || faces < 2 || faces > 1000) {
    return {
      tipo: 'erro',
      mensagem: 'A quantidade de dados ou o número de faces está fora do limite do treino.',
    };
  }

  const viaEco = viaEncarnacao || (pendente?.peloEco ?? peloEco);
  const distanciaDoAtaque = viaEco
    ? distanciaDoEcoAoAlvo(encontro)
    : encontro.distancia;

  if (
    distanciaDoAtaque == null ||
    (viaEco && rajada) ||
    !ataqueAlcancaNoTreino(ataque, distanciaDoAtaque)
  ) return IGNORAR;

  const rodada = encontro.rodada ?? 1;
  const efeitoAtordoante = encontro.efeitosAtordoante?.[encontro.alvoSelecionadoId];
  const efeitoAtivo = efeitoAtordoante?.rodada === rodada;
  const adversarioAtordoado = encontro.edicao2024
    ? efeitoAtivo && efeitoAtordoante.atordoou
    : (encontro.atordoadoAteRodada ?? 0) >= rodada;

  const antesDoPrimeiroTurnoDoMonstro =
    (encontro.rodada ?? 1) === 1 && !encontro.turnoMonstro;

  const vantagemAssassinar =
    encontro.assassino2014 && antesDoPrimeiroTurnoDoMonstro;

  const temVantagem = Boolean(
    encontro.escondido || adversarioAtordoado || (alvoCaido && encontro.distancia <= 1.5) ||
    vantagemAssassinar || efeitosAlvo.vantagemContra || encontro.miraFirmePendente ||
    (efeitoAtivo && efeitoAtordoante.vantagemPendente) ||
    vexAtivoContra(encontro.vexPorAlvo, encontro.alvoSelecionadoId, rodada)
  );
  const temDesvantagem = Boolean(
    encontro.teiaAtiva || efeitosJogador.desvantagemAoAtacar ||
    (alvoCaido && encontro.distancia > 1.5)
  );

  const dadosAtaque = pendente?.dadosAtaque ?? [rolarDado(20)];

  if (!pendente && temVantagem !== temDesvantagem) {
    dadosAtaque.push(rolarDado(20));
  }

  const d20 = temDesvantagem
    ? Math.min(...dadosAtaque)
    : Math.max(...dadosAtaque);

  const total = d20 + bonus;
  const acertou = d20 === 20 || (d20 !== 1 && total >= encontro.caAdversario);
  const critico = acertou && (
    d20 === 20 || (vantagemAssassinar && encontro.adversarioSurpreso)
  );

  const nivelLadino = nivelNaClasse(encontro.perfilTreino?.classes, 'rogue');
  const usaFurtivo = acertou && furtivoDisponivel({
    nivelLadino,
    ataque,
    vantagem: temVantagem,
    desvantagem: temDesvantagem,
    jaUsou: encontro.furtivoUsadoNaRodada,
  });

  const dadosDano = acertou
    ? Array.from({ length: critico ? quantidade * 2 : quantidade }, () => rolarDado(faces))
    : [];

  const danoBase = acertou
    ? Math.max(0, dadosDano.reduce((soma, dado) => soma + dado, modificadorUsado))
    : 0;

  const dadosHex = acertou && encontro.hexAtivo &&
    encontro.alvoHexId === encontro.alvoSelecionadoId
    ? Array.from({ length: critico ? 2 : 1 }, () => rolarDado(6))
    : [];

  const danoHex = dadosHex.reduce((soma, dado) => soma + dado, 0);

  const mecanicaArdilosa = encontro.mecanicaGolpeArdiloso;
  const tamanhoAlvo = String(
    encontro.adversario.size ?? encontro.adversario.tamanho ?? ''
  ).trim().toLowerCase();

  const alvoPodeCair = [
    'tiny', 'small', 'medium', 'large',
    'miúdo', 'minúsculo', 'pequeno', 'médio', 'grande',
  ].includes(tamanhoAlvo);
  const alvoImuneAVeneno = adversarioImuneA(encontro.adversario, /envenenad|poison/i);

  const opcoesArdilosas = !pendente && encontro.edicao2024 && nivelLadino >= 5 && usaFurtivo
    ? opcoesGolpeArdiloso({
        mecanica: mecanicaArdilosa,
        nivelLadino,
        podeDerrubar: alvoPodeCair,
        podeEnvenenar: !alvoImuneAVeneno,
      })
    : [];

  if (opcoesArdilosas.length > 0) {
    return {
      tipo: 'escolha',
      encontro: {
        ...encontro,
        golpeArdilosoPendente: {
          ataque, rajada, peloEco: viaEco, dadosAtaque, total, opcoes: opcoesArdilosas, encarnacao: viaEncarnacao,
          extra: viaExtra,
        },
      },
    };
  }

  const opcaoEscolhida = pendente?.opcoes?.find(opcao => opcao.id === escolhaArdilosa) ?? null;
  const custoFurtivo = opcaoEscolhida?.custo ?? 0;
  let resultadoArdiloso = null;
  let retiradaArdilosa = null;

  if (opcaoEscolhida && opcaoEscolhida.id !== 'retirar') {
    const atributos = encontro.perfilTreino.atributos;
    const des = Number(atributos.dex ?? atributos.dexterity ?? atributos.des);
    const cd = 8 + Number(encontro.perfilTreino.proficiencia) +
      Math.floor((des - 10) / 2);
    const bonus = bonusSalvaguardaAdversario(
      encontro.adversario, opcaoEscolhida.id === 'envenenar' ? 'con' : 'dex'
    );

    if (!Number.isFinite(cd) || bonus === null) {
      return {
        tipo: 'erro',
        mensagem: 'Confira a Destreza do ladino e a salvaguarda do alvo ou escolha o dano completo.',
      };
    }

    const salvaguarda = resolverSalvaguarda({ cd, bonus, rolarDado });
    resultadoArdiloso = {
      efeito: opcaoEscolhida.id,
      cd,
      total: salvaguarda.total,
      afetou: salvaguarda.falhou,
      caiu: opcaoEscolhida.id === 'derrubar' && salvaguarda.falhou,
    };
  }

  if (opcaoEscolhida?.id === 'retirar') {
    const metros = limiteRetirada({
      deslocamentoJogador: encontro.deslocamentoJogador,
      impedido: encontro.teiaAtiva || efeitosJogador.impedeMovimento,
      fracao: mecanicaArdilosa?.retirar?.deslocamento_fracao,
    });

    retiradaArdilosa = metros > 0 ? { metros } : null;
    resultadoArdiloso = { efeito: 'retirar', afetou: metros > 0, metros };
  }

  const condicaoArdilosa = condicaoDoGolpeArdiloso(resultadoArdiloso, mecanicaArdilosa);

  const furtivo = usaFurtivo
    ? rolarAtaqueFurtivo(nivelLadino, critico, rolarDado, custoFurtivo)
    : null;
  const danoFurtivo = furtivo?.total ?? 0;

  const dano = danoBase + danoHex + danoFurtivo;

  const resultado = {
    nome: ataque.nome,
    peloEco: viaEco,
    encarnacao: viaEncarnacao,
    extra: viaExtra,
    leve: ataqueEhLeve(ataque),
    alvoId: encontro.alvoSelecionadoId,
    corpoACorpo: /^(?:corpo a corpo|melee)$/i.test(ataque.alcanceTipo ?? ataque.tipo ?? ''),
    dadosAtaque,
    dadosDano,
    modificadorDano: modificadorUsado,
    dadosHex,
    total,
    acertou,
    critico,
    dano,
    danoHex,
    danoFurtivo,
    dadosFurtivo: furtivo?.dados ?? [],
    golpeArdiloso: resultadoArdiloso,
  };

  return {
    tipo: 'golpe',
    resultado,
    encontro: {
    ...encontro,
    ...(viaEncarnacao && {
      usosEncarnacao: encontro.usosEncarnacao - 1,
      encarnacoesNaRodada: encarnacoesNaRodada(encontro) + 1,
      encarnacaoUsadaNaRodada:
        encarnacoesNaRodada(encontro) + 1 >= acoesDeAtaqueNoTurno(encontro),
    }),
    ...(viaExtra === 'leve' && { acaoBonusUsada: 'ataque-leve', ataqueLeveExtraUsado: true }),
    ...(viaExtra === 'nick' && { ataqueLeveExtraUsado: true }),
    ...(viaExtra === 'bonus' && { acaoBonusUsada: 'golpe-bonus' }),
    lamentosPendentes: danoFurtivo > 0 &&
    encontro.usosLamentos > 0 &&
    encontro.alvos.some(alvo =>
      alvo.id !== encontro.alvoSelecionadoId && alvo.pvAdversario > 0
    )
    ? {
        alvoOriginalId: encontro.alvoSelecionadoId,
        dados: Math.ceil(nivelLadino / 2 / 2),
      }
    : null,
    golpeArdilosoPendente: null,
    alvos: condicaoArdilosa
      ? encontro.alvos.map(alvo => alvo.id === encontro.alvoSelecionadoId
          ? { ...alvo, condicoes: [...new Set([...(alvo.condicoes ?? []), condicaoArdilosa])] }
          : alvo)
      : encontro.alvos,
    venenosArdilosos: resultadoArdiloso?.efeito === 'envenenar' && resultadoArdiloso.afetou
      ? {
          ...encontro.venenosArdilosos,
          [encontro.alvoSelecionadoId]: {
            cd: resultadoArdiloso.cd,
            ateRodada: rodada + duracaoVenenoRodadas(mecanicaArdilosa),
          },
        }
      : encontro.venenosArdilosos,
    retiradaArdilosaPendente: retiradaArdilosa,
    escondido: false,
    cdParaEncontrar: null,
    miraFirmePendente: false,
    efeitosAtordoante: efeitoAtivo && efeitoAtordoante.vantagemPendente
      ? {
          ...encontro.efeitosAtordoante,
          [encontro.alvoSelecionadoId]: { ...efeitoAtordoante, vantagemPendente: false },
        }
      : encontro.efeitosAtordoante,
    pvAdversario: Math.max(0, encontro.pvAdversario - dano),
    furtivoUsadoNaRodada: Boolean(encontro.furtivoUsadoNaRodada || usaFurtivo),
    vexPorAlvo: proximoEstadoVex({
      vexPorAlvo: encontro.vexPorAlvo,
      alvoId: encontro.alvoSelecionadoId,
      rodada,
      acertou,
      dano,
      maestria: maestriaDoAtaque(ataque, encontro.perfilTreino?.maestrias),
    }),
    ataqueAbertura: rajada || encontro.ataqueAbertura || viaExtra
      ? encontro.ataqueAbertura
      : resultado,
    ataquesAcaoExtras: !rajada && (encontro.ataqueAbertura || viaExtra)
      ? [...ataquesAcaoExtras, resultado]
      : ataquesAcaoExtras,
    golpesRajada: rajada
      ? [...(encontro.golpesRajada ?? []), resultado]
      : encontro.golpesRajada,
    golpesRajadaRestantes: rajada
      ? encontro.golpesRajadaRestantes - 1
      : encontro.golpesRajadaRestantes,
    },
  };
}


// ---------------------------------------------------------------------------
// Estado do combate sem React: mesmas regras que a tela usa, em funções que
// recebem o encontro e devolvem o próximo (ou null quando a ação não vale).
// ---------------------------------------------------------------------------

export function aplicarDanoComHex(encontro, dano, origem) {
  const pvJogador = Math.max(0, encontro.pvJogador - dano);

  return {
    pvJogador,
    hexAtivo: Boolean(encontro.hexAtivo && pvJogador > 0),
    testesHexPendentes: !encontro.hexAtivo || pvJogador === 0
      ? []
      : [
          ...(encontro.testesHexPendentes ?? []),
          ...(dano > 0 ? [{ origem, cd: Math.max(10, Math.floor(dano / 2)) }] : []),
        ],
  };
}

export function proximoAdversarioDaRodada(encontro) {
  if (!encontro?.iniciativa ||
    !['antes', 'depois'].includes(encontro.faseIniciativa)) return null;

  const turnos = [
    ...(encontro.turnosMonstros ?? []),
    ...(encontro.turnoMonstro ? [encontro.turnoMonstro] : []),
  ];

  const posicaoJogador = encontro.iniciativa.findIndex(item => item.id === 'jogador');
  const ordemDaFase = encontro.faseIniciativa === 'antes'
    ? encontro.iniciativa.slice(0, posicaoJogador)
    : encontro.iniciativa.slice(posicaoJogador + 1);

  const alvo = ordemDaFase
    .map(item => encontro.alvos.find(a => a.id === item.id))
    .find(item => {
      if (!item) return false;

      const pv = item.id === encontro.alvoSelecionadoId
        ? encontro.pvAdversario
        : item.pvAdversario;

      return pv > 0 && !turnos.some(turno => turno.alvoId === item.id);
    });

  if (!alvo) return null;

  return alvo.id === encontro.alvoSelecionadoId
    ? {
        ...alvo,
        distancia: encontro.distancia,
        atordoadoAteRodada: encontro.atordoadoAteRodada ?? 0,
      }
    : alvo;
}

export function rolarIniciativa({ encontro, bonusJogador, rolarDado = dadoAleatorio }) {
  if (!encontro || encontro.iniciativa || encontro.furtividadePendente) return null;

  const d20Jogador = rolarDado(20);

  const iniciativa = [
    {
      id: 'jogador',
      nome: 'Você',
      total: d20Jogador + (Number(bonusJogador) || 0),
    },
    ...encontro.alvos.map(alvo => {
      const atributos = alvo.adversario.attributes ?? {};
      const destreza = Number(
        atributos.dex ?? atributos.dexterity ?? atributos.des ?? atributos.destreza ?? 10
      );
      const bonus = Number.isFinite(destreza) ? Math.floor((destreza - 10) / 2) : 0;

      return { id: alvo.id, nome: alvo.nome, total: rolarDado(20) + bonus };
    }),
  ].sort((a, b) => b.total - a.total);

  return {
    ...encontro,
    iniciativa,
    faseIniciativa: iniciativa[0].id === 'jogador' ? 'jogador' : 'antes',
  };
}

export function selecionarAlvo(encontro, alvoId) {
  if (!encontro || encontro.turnoMonstro || encontro.furtividadePendente ||
      encontro.pvJogador <= 0 || encontro.alvoSelecionadoId === alvoId) return null;

  const alvo = encontro.alvos.find(item => item.id === alvoId);
  if (!alvo || alvo.pvAdversario <= 0) return null;

  const alvos = encontro.alvos.map(item =>
    item.id === encontro.alvoSelecionadoId
      ? {
          ...item,
          pvAdversario: encontro.pvAdversario,
          distancia: encontro.distancia,
          atordoadoAteRodada: encontro.atordoadoAteRodada ?? 0,
        }
      : item
  );

  return {
    ...encontro,
    alvos,
    alvoSelecionadoId: alvo.id,
    adversario: alvo.adversario,
    pvAdversario: alvo.pvAdversario,
    caAdversario: alvo.caAdversario,
    distancia: alvo.distancia,
    atordoadoAteRodada: alvo.atordoadoAteRodada,
  };
}

export function moverJogador(encontro, direcao, valor) {
  const texto = String(valor ?? '').trim();
  const metros = Number(texto.replace(',', '.'));

  if (!texto || !Number.isFinite(metros) || metros <= 0 ||
      !['aproximar', 'afastar'].includes(direcao)) return null;

  if (!encontro || encontro.turnoMonstro || encontro.furtividadePendente ||
      encontro.pvJogador <= 0 || encontro.pvAdversario <= 0 ||
      metros > encontro.movimentoRestante || encontro.acaoBonusUsada === 'mira-firme') return null;

  if (
    encontro?.faseIniciativa !== 'jogador' ||
    encontro.teiaAtiva ||
    efeitosCondicoesTreino(encontro.condicoesJogador).impedeMovimento
  ) return null;

  const avancar = direcao === 'aproximar';
  const espacoAteAlvo = Math.max(0, encontro.distancia - 1.5);
  if (avancar && metros > espacoAteAlvo) return null;

  return {
    ...encontro,
    distancia: Number((encontro.distancia + (avancar ? -metros : metros)).toFixed(3)),
    movimentoRestante: Number((encontro.movimentoRestante - metros).toFixed(3)),
    moveuNesteTurno: true,
  };
}

export function encerrarTurnoJogador(encontro) {
  if (
    encontro?.faseIniciativa !== 'jogador' ||
    encontro.pvJogador <= 0 ||
    encontro.furtividadePendente ||
    encontro.golpeArdilosoPendente
  ) return null;

  return {
    ...encontro,
    faseIniciativa: 'depois',
    retiradaArdilosaPendente: null,
    lamentosPendentes: null,
    movimentoTaticoPendente: null,
  };
}

export function comecarTurnoJogador(encontro) {
  if (encontro?.faseIniciativa !== 'antes' || encontro.pvJogador <= 0 ||
      proximoAdversarioDaRodada(encontro) ||
      encontro.turnoMonstro?.venenoPendente ||
      encontro.turnoMonstro?.teiaPendente ||
      (encontro.hexAtivo && encontro.testesHexPendentes?.length)) return null;

  return {
    ...encontro,
    faseIniciativa: 'jogador',
    reacaoUsada: false,
    turnosMonstros: [
      ...(encontro.turnosMonstros ?? []),
      ...(encontro.turnoMonstro ? [encontro.turnoMonstro] : []),
    ],
    turnoMonstro: null,
  };
}

export function avancarRodada(encontro) {
  if (
    encontro?.faseIniciativa !== 'depois' ||
    encontro.turnoMonstro?.venenoPendente ||
    (encontro.hexAtivo && encontro.testesHexPendentes?.length > 0) ||
    proximoAdversarioDaRodada(encontro) ||
    encontro.pvJogador <= 0 ||
    encontro.turnoMonstro?.teiaPendente ||
    !encontro.alvos.some(alvo =>
      (alvo.id === encontro.alvoSelecionadoId
        ? encontro.pvAdversario
        : alvo.pvAdversario) > 0
    )
  ) return null;

  const rodada = encontro.rodada ?? 1;

  return {
    ...encontro,
    rodada: rodada + 1,
    faseIniciativa: encontro.iniciativa[0].id === 'jogador' ? 'jogador' : 'antes',
    historicoRodadas: [
      ...(encontro.historicoRodadas ?? []),
      {
        rodada,
        ataque: encontro.ataqueAbertura,
        golpesRajada: encontro.golpesRajada ?? [],
        turnoMonstro: encontro.turnoMonstro,
        pvJogador: encontro.pvJogador,
        pvAdversario: encontro.pvAdversario,
        ataquesAcaoExtras: encontro.ataquesAcaoExtras ?? [],
        turnosMonstros: [
          ...(encontro.turnosMonstros ?? []),
          ...(encontro.turnoMonstro ? [encontro.turnoMonstro] : []),
        ],
      },
    ],
    ataqueAbertura: null,
    movimentoRestante: encontro.teiaAtiva ? 0 : encontro.deslocamentoJogador,
    acaoGastaNaTeia: false,
    resultadoEscapeTeia: null,
    ataquesAcaoExtras: [],
    turnoMonstro: null,
    turnosMonstros: [],
    rajadaUsada: false,
    acaoBonusUsada: null,
    furtivoUsadoNaRodada: false,
    encarnacaoUsadaNaRodada: false,
    encarnacoesNaRodada: 0,
    surtoNoTurno: false,
    movimentoTaticoPendente: null,
    ataqueLeveExtraUsado: false,
    golpeAtordoanteUsado: false,
    moveuNesteTurno: false,
    miraFirmePendente: false,
    reacaoUsada: encontro.iniciativa[0].id === 'jogador' ? false : encontro.reacaoUsada,
    passoNebulosoNestaRodada: false,
    registroPassoNebuloso: null,
    golpesRajada: [],
    golpesRajadaRestantes: 0,
    ultimoAtordoamento: null,
    hexNestaRodada: false,
  };
}

// Salvaguarda de CON contra o veneno da mordida do adversário.
// Devolve { tipo: 'ignorar' } | { tipo: 'erro', mensagem } | { tipo: 'ok', encontro }.
export function resolverVeneno({ encontro, salvaguardasFallback = {}, rolarDado = dadoAleatorio }) {
  const veneno = encontro?.turnoMonstro?.venenoPendente;
  if (!veneno || encontro.pvJogador <= 0) return IGNORAR;

  const salvaguardas = encontro.salvaguardasTreino ?? salvaguardasFallback ?? {};
  const con = salvaguardas.con ?? salvaguardas.constitution;

  if (con == null || String(con).trim() === '' || !Number.isInteger(Number(con))) {
    return { tipo: 'erro', mensagem: 'Preencha o bônus da salvaguarda de CON na ficha.' };
  }

  const bonus = Number(con);
  const d20 = rolarDado(20);
  const total = d20 + bonus;
  const passou = total >= veneno.cd;

  const dadosVeneno = Array.from(
    { length: veneno.quantidade * (encontro.turnoMonstro.critico ? 2 : 1) },
    () => rolarDado(veneno.faces)
  );
  const danoRolado = dadosVeneno.reduce((soma, dado) => soma + dado, 0);

  const dano = passou ? Math.floor(danoRolado / 2) : danoRolado;

  return {
    tipo: 'ok',
    encontro: {
      ...encontro,
      ...aplicarDanoComHex(encontro, dano, 'Veneno'),
      turnoMonstro: {
        ...encontro.turnoMonstro,
        venenoPendente: null,
        resultadoVeneno: { d20, bonus, total, cd: veneno.cd, passou, danoRolado, dano, dadosVeneno },
      },
    },
  };
}

// Escolha local do ataque do adversário (sem IA): o de maior dano esperado
// contra a CA do jogador. Ignora a Teia, que exige passos manuais.
export function escolherAtaqueLocal({ opcoes, encontro }) {
  const ca = Number(encontro?.caJogador) || 10;

  const esperado = ataque => {
    if (ataque.tipo === 'teia') return -1;

    const chanceDeAcertar = Math.min(0.95, Math.max(0.05, (21 - (ca - ataque.bonus)) / 20));
    const danoMedio = ataque.quantidade * (ataque.faces + 1) / 2 + ataque.modificador +
      (ataque.danosAdicionais ?? []).reduce(
        (soma, parcela) => soma + parcela.quantidade * (parcela.faces + 1) / 2, 0
      ) +
      (ataque.veneno ? ataque.veneno.quantidade * (ataque.veneno.faces + 1) / 4 : 0);

    return chanceDeAcertar * danoMedio;
  };

  return [...opcoes].sort((a, b) => esperado(b) - esperado(a))[0] ?? null;
}

export function resolverTurnoDoMonstro({
  encontro, planejar = false, escolha = null, escolherAtaque = null,
  resistenciasFicha = null, rolarDado = dadoAleatorio,
}) {
  if (
    !encontro ||
    encontro.furtividadePendente ||
    encontro.pvJogador <= 0 ||
    encontro.turnoMonstro?.venenoPendente ||
    encontro.turnoMonstro?.teiaPendente ||
    (encontro.hexAtivo && encontro.testesHexPendentes?.length > 0)
  ) return IGNORAR;

  const alvoDaVez = proximoAdversarioDaRodada(encontro);
  if (!alvoDaVez) return IGNORAR;

  const efeitosMonstro = efeitosCondicoesTreino(alvoDaVez.condicoes);
  const efeitosJogador = efeitosCondicoesTreino(encontro.condicoesJogador);

  const turnosMonstros = [
    ...(encontro.turnosMonstros ?? []),
    ...(encontro.turnoMonstro ? [encontro.turnoMonstro] : []),
  ];

  let registroFimVeneno = null;

  const registrarTurno = resultado => ({
    alvoId: alvoDaVez.id,
    nomeAdversario: alvoDaVez.nome,
    ...(registroFimVeneno ? { venenoArdiloso: registroFimVeneno } : {}),
    ...resultado,
  });

  if ((encontro.rodada ?? 1) === 1 && encontro.adversarioSurpreso) {
    return {
      tipo: 'turno',
      encontro: {
          ...encontro,
          turnosMonstros,
          turnoMonstro: registrarTurno({
            mensagem: 'O adversário perdeu o primeiro turno por surpresa.',
          }),
      },
    };
  }


  const efeitoAtordoante = encontro.efeitosAtordoante?.[alvoDaVez.id];
  const rodadaDoEfeito = (encontro.rodada ?? 1) -
    (encontro.faseIniciativa === 'antes' ? 1 : 0);
  const efeitoAtivo = efeitoAtordoante?.rodada === rodadaDoEfeito;

  if (
    efeitosMonstro.impedeAcoes || (efeitoAtivo && efeitoAtordoante.atordoou) ||
    (alvoDaVez.atordoadoAteRodada ?? 0) > (encontro.rodada ?? 1)
  ) {
    return {
      tipo: 'turno',
      encontro: {
          ...encontro,
          turnosMonstros,
          turnoMonstro: registrarTurno({
            mensagem: 'O adversário perdeu o turno por estar atordoado.',
          }),
      },
    };
  }

  const acoes = Array.isArray(alvoDaVez.adversario.actions)
    ? alvoDaVez.adversario.actions
    : [];

  const ataquesValidos = interpretarAcoesMonstro(acoes).filter(
    ataque => ataque.tipo !== 'teia' || !encontro.teiaAtiva
  );

  const velocidade = String(alvoDaVez.adversario.speed ?? '').match(
    /^\s*(?:(?:caminhada|walk(?:ing)?)\s*:?\s*)?(\d+(?:[.,]\d+)?)\s*(metros?|m\b|p[eé]s|ft\b)/i
  );

  const velocidadeEmMetros = velocidade && !efeitosMonstro.impedeMovimento
    ? Number(velocidade[1].replace(',', '.')) *
      (/^(?:p[eé]s|ft)$/i.test(velocidade[2]) ? 0.3 : 1) * (efeitoAtivo ? 0.5 : 1)
    : 0;

  const levantou = velocidadeEmMetros > 0 && alvoDaVez.condicoes?.includes('Caído');
  const deslocamento = levantou ? velocidadeEmMetros / 2 : velocidadeEmMetros;
  const distanciaInicial = alvoDaVez.distancia;

  const ataquesAoAlcance = ataquesValidos.filter(item =>
    distanciaInicial <= (item.alcanceLongo ?? item.alcance) + 0.001
  );

  const ataquesAposMover = ataquesValidos.filter(item =>
    distanciaInicial <= (item.alcanceLongo ?? item.alcance) + deslocamento + 0.001
  );
  const opcoes = (ataquesAoAlcance.length ? ataquesAoAlcance : ataquesAposMover).slice(0, 20);

  if (planejar) return { tipo: 'planejamento', opcoes, alvoDaVez };

  let ataque = opcoes[0];
  let origemEscolha = opcoes.length === 1 ? 'unica-opcao' : 'padrao';

  if (opcoes.length > 1) {
    const escolhida = escolha
      ? opcoes.find(item => item.indiceAcao === escolha.indiceAcao)
      : escolherAtaque?.({ opcoes, encontro, alvoDaVez });

    if (escolhida) {
      ataque = escolhida;
      origemEscolha = escolha?.origem ?? 'local';
    }
  }

  const ataqueDeReferencia = ataque ?? ataquesValidos[0];
  const movimento = ataqueDeReferencia
    ? Number(Math.min(
        deslocamento,
        Math.max(0, distanciaInicial - ataqueDeReferencia.alcance)
      ).toFixed(3))
    : 0;

  const distanciaFinal = Number((distanciaInicial - movimento).toFixed(3));

  const venenoArdiloso = encontro.venenosArdilosos?.[alvoDaVez.id];

  if (venenoArdiloso && alvoDaVez.condicoes?.includes('Envenenado')) {
    const bonusCon = bonusSalvaguardaAdversario(alvoDaVez.adversario, 'con');
    const expirou = (encontro.rodada ?? 1) >= venenoArdiloso.ateRodada;
    const teste = !expirou && bonusCon !== null
      ? resolverSalvaguarda({
          cd: venenoArdiloso.cd,
          bonus: bonusCon,
          rolarDado,
        })
      : null;

    registroFimVeneno = {
      cd: venenoArdiloso.cd,
      total: teste?.total ?? null,
      expirou,
      terminou: expirou || Boolean(teste && !teste.falhou),
    };
  }

  const posicaoDepoisDoTurno = {
    venenosArdilosos: registroFimVeneno?.terminou
      ? Object.fromEntries(
          Object.entries(encontro.venenosArdilosos ?? {}).filter(([id]) => id !== alvoDaVez.id)
        )
      : encontro.venenosArdilosos,
    distancia: alvoDaVez.id === encontro.alvoSelecionadoId
      ? distanciaFinal
      : encontro.distancia,
    alvos: encontro.alvos.map(alvo =>
      alvo.id === alvoDaVez.id ? {
        ...alvo,
        distancia: distanciaFinal,
        condicoes: (levantou
          ? alvo.condicoes.filter(condicao => condicao !== 'Caído')
          : (alvo.condicoes ?? []))
          .filter(condicao => !(registroFimVeneno?.terminou && condicao === 'Envenenado')),
      } : alvo
    ),
  };

  if (!ataque) {
    return {
      tipo: 'turno',
      encontro: {
          ...encontro,
          ...posicaoDepoisDoTurno,
          turnosMonstros,
          turnoMonstro: registrarTurno({
            movimento,
            mensagem: movimento > 0
              ? 'Ainda ficou fora do alcance.'
              : 'Nenhum ataque simples disponível ao alcance.',
          }),
      },
    };
  }

  if (ataque.tipo === 'teia') {
    return {
      tipo: 'turno',
      encontro: {
          ...encontro,
          ...posicaoDepoisDoTurno,
          turnosMonstros,
          turnoMonstro: registrarTurno({
            nome: ataque.nome,
            origemEscolha,
            movimento,
            mensagem: `${ataque.nome} · Salvaguarda de DES CD ${ataque.cd}`,
            teiaPendente: { cd: ataque.cd, cdEscapar: ataque.cdEscapar },
          }),
      },
    };
  }

  const vantagemMonstro = Boolean(encontro.teiaAtiva || efeitosJogador.vantagemContra);
  const desvantagemMonstro = efeitosMonstro.desvantagemAoAtacar ||
    alvoDaVez.condicoes?.includes('Envenenado') ||
    (!levantou && alvoDaVez.condicoes?.includes('Caído')) ||
    (ataque.alcanceLongo != null && distanciaFinal > ataque.alcance + 0.001);
  const dadosAtaqueMonstro = [rolarDado(20)];

  if (Boolean(vantagemMonstro) !== Boolean(desvantagemMonstro)) {
    dadosAtaqueMonstro.push(rolarDado(20));
  }

  const d20 = desvantagemMonstro
    ? Math.min(...dadosAtaqueMonstro)
    : Math.max(...dadosAtaqueMonstro);
  const total = d20 + ataque.bonus;
  const critico = d20 === 20;
  const acertou = critico || (d20 !== 1 && total >= encontro.caJogador);
  const dadosDano = acertou
    ? Array.from(
        { length: ataque.quantidade * (critico ? 2 : 1) },
        () => rolarDado(ataque.faces)
      )
    : [];

  const resistenciasJogador = [
    ...(Array.isArray(resistenciasFicha)
      ? resistenciasFicha
      : typeof resistenciasFicha === 'string'
        ? resistenciasFicha.split(/[,;]+/)
        : []),
    ...(encontro.perfilTreino?.resistencias ?? []),
  ];

  const parcelasAdicionais = acertou
    ? (ataque.danosAdicionais ?? []).map(parcela => {
        const dados = Array.from(
          { length: parcela.quantidade * (critico ? 2 : 1) },
          () => rolarDado(parcela.faces)
        );

        const danoRolado = dados.reduce((soma, dado) => soma + dado, 0);

        return {
          tipo: parcela.tipo,
          dados,
          danoRolado,
          dano: aplicarResistenciaTreino(danoRolado, parcela.tipo, resistenciasJogador),
        };
      })
    : [];

  const danoBase = acertou
    ? Math.max(0, dadosDano.reduce((soma, dado) => soma + dado, ataque.modificador))
    : 0;

  const dano = aplicarResistenciaTreino(
    danoBase,
    ataque.tipoDanoBase,
    resistenciasJogador
  ) + parcelasAdicionais.reduce((soma, parcela) => soma + parcela.dano, 0);

  const atributosJogador = encontro.perfilTreino?.atributos ?? {};
  const destrezaJogador = Number(
    atributosJogador.dex ?? atributosJogador.dexterity ?? atributosJogador.des
  );
  const reacao = acertou && !encontro.reacaoUsada
    ? escolherReacaoDefensiva({
        dano,
        nivelLadino: nivelNaClasse(encontro.perfilTreino?.classes, 'rogue'),
        nivelMonge: nivelNaClasse(encontro.perfilTreino?.classes, 'monk'),
        modDes: Number.isFinite(destrezaJogador)
          ? Math.floor((destrezaJogador - 10) / 2)
          : 0,
        edicao2024: encontro.edicao2024,
        fisico: ataque.fisico,
        rolarDado,
      })
    : null;
  const danoRecebido = reacao ? reacao.danoFinal : dano;

  return {
    tipo: 'turno',
    encontro: {
      ...encontro,
      ...posicaoDepoisDoTurno,
      ...aplicarDanoComHex(encontro, danoRecebido, ataque.nome),
      reacaoUsada: Boolean(encontro.reacaoUsada || reacao),
      turnosMonstros,
      turnoMonstro: registrarTurno({
        nome: ataque.nome,
        origemEscolha,
        d20,
        dadosAtaqueMonstro,
        total,
        acertou,
        critico,
        dano: danoRecebido,
        dadosDano,
        parcelasAdicionais,
        modificadorDano: ataque.modificador,
        reacao,
        movimento,
        venenoPendente: acertou ? ataque.veneno : null,
      }),
    },
  };
}

// ---- ações de bônus e efeitos do jogador (sem React) ----

export function ativarRajada(encontro) {
  if (
    !acaoBonusDisponivel(encontro) ||
    !encontro.recursoRajada?.saldo ||
    (!encontro.edicao2024 && !encontro.ataqueAbertura)
  ) return null;

  return {
    ...encontro,
    recursoRajada: {
      ...encontro.recursoRajada,
      saldo: encontro.recursoRajada.saldo - 1,
    },
    rajadaUsada: true,
    golpesRajadaRestantes: 2,
    acaoBonusUsada: 'rajada',
  };
}

export function usarMiraFirme(encontro) {
  if (!miraFirmeDisponivel(encontro)) return null;

  return {
    ...encontro,
    acaoBonusUsada: 'mira-firme',
    miraFirmePendente: true,
    movimentoRestante: 0,
  };
}

// Devolve { tipo: 'ignorar' } | { tipo: 'erro', mensagem } | { tipo: 'ok', encontro }.
export function usarGolpeAtordoante({ encontro, rolarDado = dadoAleatorio }) {
  if (!encontro) return IGNORAR;

  if (efeitosCondicoesTreino(encontro.condicoesJogador).impedeAcoes) return IGNORAR;

  const veioDaRajada = Boolean(encontro.golpesRajada?.length);
  const veioDoAtaqueExtra = !veioDaRajada && Boolean(encontro.ataquesAcaoExtras?.length);

  const ultimoGolpe = encontro.golpesRajada?.at(-1) ??
    encontro.ataquesAcaoExtras?.at(-1) ??
    encontro.ataqueAbertura;

  if (!podeUsarGolpeAtordoante(encontro, ultimoGolpe)) return IGNORAR;

  const atributosTreino = encontro.perfilTreino.atributos;
  const sabedoria = Number(
    atributosTreino.wis ?? atributosTreino.wisdom ?? atributosTreino.sab
  );
  const proficiencia = encontro.perfilTreino.proficiencia;
  const salvaguardas = encontro.adversario.saving_throws ?? {};
  const atributos = encontro.adversario.attributes ?? {};
  const conMonstro = Number(atributos.con ?? atributos.constitution);
  const bonusCon = Number(
    salvaguardas.con ?? salvaguardas.constitution ??
    Math.floor((conMonstro - 10) / 2)
  );

  if (!Number.isFinite(sabedoria) || !Number.isInteger(proficiencia) ||
      proficiencia < 2 || !Number.isInteger(bonusCon)) {
    return {
      tipo: 'erro',
      mensagem: 'Confira a Sabedoria e a proficiência da ficha e a Constituição do adversário.',
    };
  }

  const cd = 8 + proficiencia + Math.floor((sabedoria - 10) / 2);
  const d20 = rolarDado(20);
  const total = d20 + bonusCon;
  const atordoou = total < cd;
  const rodada = encontro.rodada ?? 1;
  const resultado = { d20, total, cd, atordoou };
  const golpeMarcado = { ...ultimoGolpe, golpeAtordoante: resultado };

  return {
    tipo: 'ok',
    encontro: {
      ...encontro,
      recursoRajada: {
        ...encontro.recursoRajada,
        saldo: encontro.recursoRajada.saldo - 1,
      },
      ataqueAbertura: veioDaRajada || veioDoAtaqueExtra
        ? encontro.ataqueAbertura
        : golpeMarcado,
      ataquesAcaoExtras: veioDoAtaqueExtra
        ? [...encontro.ataquesAcaoExtras.slice(0, -1), golpeMarcado]
        : encontro.ataquesAcaoExtras,
      golpesRajada: veioDaRajada
        ? [...encontro.golpesRajada.slice(0, -1), golpeMarcado]
        : encontro.golpesRajada,
      atordoadoAteRodada: atordoou && !encontro.edicao2024
        ? rodada + 1
        : encontro.atordoadoAteRodada,
      golpeAtordoanteUsado: true,
      efeitosAtordoante: encontro.edicao2024
        ? {
            ...encontro.efeitosAtordoante,
            [encontro.alvoSelecionadoId]: {
              rodada, atordoou, vantagemPendente: !atordoou,
            },
          }
        : encontro.efeitosAtordoante,
      ultimoAtordoamento: resultado,
    },
  };
}
