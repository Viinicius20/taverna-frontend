// Motor do treino: regras do ataque do jogador, sem React.
// Recebe o encontro atual e devolve o próximo estado, de modo que a tela e
// uma simulação em lote usem exatamente o mesmo código.
//
// Resultado:
//   { tipo: 'ignorar' }                    ação inválida agora, nada muda
//   { tipo: 'erro', mensagem }             ataque cadastrado com dados inválidos
//   { tipo: 'escolha', encontro }          falta escolher o efeito do Golpe Ardiloso
//   { tipo: 'golpe', resultado, encontro } golpe resolvido

import {
  efeitosCondicoesTreino
} from './condicoes';
import {
  acaoBonusDisponivel,
  ataqueAlcancaNoTreino,
  distanciaDoEcoAoAlvo,
  ataqueCorpoACorpoNoTreino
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
  duracaoVenenoRodadas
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
