// Simulação em lote do treino: roda várias lutas completas, sem tela, com o
// mesmo motor de regras que o treino manual usa (utils/motorCombate.js).
//
// O jogador segue uma política fixa e simples (ver jogarTurnoPadrao); o
// adversário usa a escolha local de ataque (sem IA). Serve para comparar builds
// sob as mesmas condições, não para prever o que um jogador faria.

import {
  dadoAleatorio, resolverAtaqueJogador, resolverTurnoDoMonstro, resolverVeneno,
  escolherAtaqueLocal, rolarIniciativa, selecionarAlvo, moverJogador,
  encerrarTurnoJogador, comecarTurnoJogador, avancarRodada,
  ativarRajada, usarMiraFirme, usarGolpeAtordoante,
} from './motorCombate';
import { acaoBonusDisponivel, ataqueAlcancaNoTreino, miraFirmeDisponivel } from './acoesTreino';
import { ehGolpeDesarmado, nivelNaClasse, temTecnicaMaoAberta } from './habilidadesTreino';
import { podeAtaqueExtra } from './ataquesExtras';
import { vexAtivoContra } from './maestriaArmas';
import {
  aplicarSegundoFolego, aplicarSurtoDeAcao, ataquesNormaisFeitos, limiteAtaquesDoTurno,
} from './guerreiro';

export const RODADAS_MAXIMAS_PADRAO = 20;

const NOMES_DE_CLASSE = {
  artificer: 'Artífice', barbarian: 'Bárbaro', bard: 'Bardo', cleric: 'Clérigo',
  druid: 'Druida', fighter: 'Guerreiro', monk: 'Monge', paladin: 'Paladino',
  ranger: 'Patrulheiro', rogue: 'Ladino', sorcerer: 'Feiticeiro',
  warlock: 'Bruxo', wizard: 'Mago',
};

export function rotuloDoBuild(encontro) {
  const classes = encontro?.perfilTreino?.classes ?? [];

  return classes
    .map(classe => `${NOMES_DE_CLASSE[classe.classeCompendio] ?? classe.classeCompendio} ${classe.nivel}`)
    .join(' / ') || 'Build sem classe';
}

// Gerador determinístico (para testes e para repetir uma comparação).
export function criarDadoComSemente(semente) {
  let estado = semente >>> 0;

  const sorteio = () => {
    estado = (estado + 0x6D2B79F5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return lados => 1 + Math.floor(sorteio() * lados);
}

function pvTotalDosAdversarios(encontro) {
  return encontro.alvos.reduce((soma, alvo) => soma + Math.max(
    0,
    alvo.id === encontro.alvoSelecionadoId ? encontro.pvAdversario : alvo.pvAdversario
  ), 0);
}

// ---- turno dos adversários ----

function turnosDosAdversarios(encontro, { rolarDado, resistenciasFicha }) {
  let atual = encontro;

  for (let guarda = 0; guarda < 50 && atual.pvJogador > 0; guarda += 1) {
    const resultado = resolverTurnoDoMonstro({
      encontro: atual, escolherAtaque: escolherAtaqueLocal, resistenciasFicha, rolarDado,
    });
    if (resultado.tipo !== 'turno') break;

    atual = resultado.encontro;

    if (atual.turnoMonstro?.venenoPendente) {
      const veneno = resolverVeneno({ encontro: atual, rolarDado });

      atual = veneno.tipo === 'ok'
        ? veneno.encontro
        : { ...atual, turnoMonstro: { ...atual.turnoMonstro, venenoPendente: null } };
    }

    if (atual.turnoMonstro?.teiaPendente) {
      atual = { ...atual, turnoMonstro: { ...atual.turnoMonstro, teiaPendente: null } };
    }
  }

  return atual;
}

// ---- turno do jogador ----

function danoEsperado(ataque, caDoAlvo) {
  const partes = String(ataque?.dano ?? '').replace(/\s+/g, '').toLowerCase()
    .match(/^(\d+)d(\d+)([+-]\d+)?$/);
  if (!partes) return 0;

  const chance = Math.min(0.95, Math.max(0.05, (21 - (caDoAlvo - Number(ataque.bonus || 0))) / 20));
  return chance * (Number(partes[1]) * (Number(partes[2]) + 1) / 2 + Number(partes[3] ?? 0));
}

function porDanoEsperado(ataques, caDoAlvo) {
  return [...ataques].sort((a, b) => danoEsperado(b, caDoAlvo) - danoEsperado(a, caDoAlvo));
}

function ehCorpoACorpo(ataque) {
  const tipo = String(ataque?.alcanceTipo ?? ataque?.tipo ?? '').trim().toLowerCase();
  return !['à distância', 'a distancia', 'ranged', 'distância'].includes(tipo);
}

export function jogarTurnoPadrao(encontro, { ataques, rolarDado }) {
  let atual = encontro;
  const aplicar = proximo => {
    if (proximo) atual = proximo;
    return Boolean(proximo);
  };

  const classes = () => atual.perfilTreino?.classes;
  const garras = ataques.find(ataque => ehGolpeDesarmado(ataque.nome));
  const validos = ataques.filter(ataque => danoEsperado(ataque, 10) > 0);

  const garantirAlvoVivo = () => {
    if (atual.pvAdversario > 0) return true;

    const proximo = atual.alvos.find(alvo => alvo.id !== atual.alvoSelecionadoId && alvo.pvAdversario > 0);
    return proximo ? aplicar(selecionarAlvo(atual, proximo.id)) : false;
  };

  const atacar = (ataque, opcoes = {}) => {
    const base = { ataque, rolarDado, ...opcoes };
    let resultado = resolverAtaqueJogador({ encontro: atual, ...base });

    if (resultado.tipo === 'escolha') {
      resultado = resolverAtaqueJogador({ encontro: resultado.encontro, ...base, escolhaArdilosa: 'dano' });
    }
    if (resultado.tipo !== 'golpe') return false;

    atual = resultado.encontro;
    return true;
  };

  const tentarAtordoar = () => {
    const resultado = usarGolpeAtordoante({ encontro: atual, rolarDado });
    if (resultado.tipo === 'ok') atual = resultado.encontro;
  };

  if (!garantirAlvoVivo()) return atual;

  // 1. Cura quando está na metade dos PV
  if (atual.pvJogador <= (atual.pvJogadorInicial ?? 0) * 0.5) {
    aplicar(aplicarSegundoFolego(atual, rolarDado));
  }

  // 2. Aproxima se o melhor ataque é corpo a corpo e o alvo está longe
  const candidatos = porDanoEsperado(validos, atual.caAdversario);
  const principal = candidatos[0];
  if (!principal) return atual;

  if (ehCorpoACorpo(principal) && atual.distancia > 1.5 && !atual.teiaAtiva) {
    const metros = Math.min(atual.movimentoRestante, atual.distancia - 1.5);
    if (metros > 0) aplicar(moverJogador(atual, 'aproximar', String(metros)));
  }

  // 3. Ladino 2024: Mira Firme para ter vantagem (e Ataque Furtivo)
  if (
    nivelNaClasse(classes(), 'rogue') >= 3 && !atual.escondido &&
    !vexAtivoContra(atual.vexPorAlvo, atual.alvoSelecionadoId, atual.rodada ?? 1) &&
    !atual.moveuNesteTurno && miraFirmeDisponivel(atual)
  ) {
    aplicar(usarMiraFirme(atual));
  }

  // 4. Ataques normais; o Surto de Ação repete o conjunto quando o limite acaba
  for (let guarda = 0; guarda < 30; guarda += 1) {
    if (!garantirAlvoVivo()) return atual;

    const melhor = porDanoEsperado(validos, atual.caAdversario)
      .find(ataque => ataqueAlcancaNoTreino(ataque, atual.distancia)) ?? principal;

    if (atacar(melhor)) {
      tentarAtordoar();
      continue;
    }

    const limiteAtingido = ataquesNormaisFeitos(atual) >= limiteAtaquesDoTurno(atual);
    if (limiteAtingido && aplicar(aplicarSurtoDeAcao(atual))) continue;

    break;
  }

  if (!garantirAlvoVivo()) return atual;

  // 5. Ação bônus: Rajada (Monge) ou ataque extra com arma leve
  if (
    garras && atual.recursoRajada?.saldo > 0 &&
    aplicar(ativarRajada(atual))
  ) {
    for (let golpes = 0; golpes < 3 && atual.golpesRajadaRestantes > 0; golpes += 1) {
      if (!garantirAlvoVivo()) return atual;
      if (!atacar(garras, { rajada: true })) break;
      tentarAtordoar();
    }
    return atual;
  }

  const bonusLivre = () => acaoBonusDisponivel(atual);

  for (const extra of ['nick', 'leve', 'bonus']) {
    if (!garantirAlvoVivo()) return atual;
    if (extra === 'leve' && !bonusLivre()) continue;

    const ataque = porDanoEsperado(ataques, atual.caAdversario).find(candidato =>
      podeAtaqueExtra({ encontro: atual, ataque: candidato, extra, acaoBonusLivre: bonusLivre() })
      && ataqueAlcancaNoTreino(candidato, atual.distancia));

    if (ataque && atacar(ataque, { extra })) {
      tentarAtordoar();
      if (extra !== 'nick') break;
    }
  }

  return atual;
}

// O que o lote ainda não simula (aparece como aviso na tela).
export function habilidadesForaDoLote(encontro) {
  const avisos = [];
  const magias = encontro?.perfilTreino?.magias ?? [];

  if (magias.includes('Hex')) avisos.push('Hex');
  if (magias.includes('Passo Nebuloso')) avisos.push('Passo Nebuloso');
  if (encontro?.usosEncarnacao > 0) avisos.push('Eco do Cavaleiro do Eco');
  if (temTecnicaMaoAberta(encontro?.perfilTreino?.classes)) avisos.push('Técnica da Mão Aberta');
  if (encontro?.usosLamentos > 0) avisos.push('Lamentos do Túmulo');
  if (encontro?.furtividadePendente) avisos.push('Furtividade inicial (a luta começa sem se esconder)');

  return avisos;
}

// ---- uma luta e várias lutas ----

export function simularLuta({
  encontroBase, ataques, rolarDado = dadoAleatorio, maxRodadas = RODADAS_MAXIMAS_PADRAO,
  resistenciasFicha = encontroBase?.resistenciasFicha ?? null,
}) {
  const pvInicialAdversarios = pvTotalDosAdversarios(encontroBase);
  const pvInicialJogador = encontroBase.pvJogador;

  const bonusIniciativa = Number.isFinite(Number(encontroBase.bonusIniciativa))
    ? Number(encontroBase.bonusIniciativa)
    : Math.floor((Number(
        encontroBase.perfilTreino?.atributos?.dex ?? encontroBase.perfilTreino?.atributos?.dexterity ?? 10
      ) - 10) / 2);

  let encontro = {
    ...encontroBase, furtividadePendente: false, iniciativa: undefined, rodada: 1,
  };
  encontro = rolarIniciativa({ encontro, bonusJogador: bonusIniciativa, rolarDado }) ?? encontro;

  const contexto = { ataques, rolarDado, resistenciasFicha };

  const terminou = () =>
    encontro.pvJogador <= 0 || pvTotalDosAdversarios(encontro) <= 0;

  while ((encontro.rodada ?? 1) <= maxRodadas && !terminou()) {
    if (encontro.faseIniciativa === 'antes') {
      encontro = turnosDosAdversarios(encontro, contexto);
      if (terminou()) break;
      encontro = comecarTurnoJogador(encontro) ?? { ...encontro, faseIniciativa: 'jogador' };
    }

    encontro = jogarTurnoPadrao(encontro, contexto);
    if (terminou()) break;

    encontro = encerrarTurnoJogador(encontro) ?? { ...encontro, faseIniciativa: 'depois' };
    encontro = turnosDosAdversarios(encontro, contexto);
    if (terminou()) break;

    encontro = avancarRodada(encontro) ?? { ...encontro, rodada: (encontro.rodada ?? 1) + 1, faseIniciativa: 'jogador' };
  }

  const pvFinalAdversarios = pvTotalDosAdversarios(encontro);
  const venceu = pvFinalAdversarios <= 0 && encontro.pvJogador > 0;
  const perdeu = encontro.pvJogador <= 0;

  return {
    resultado: venceu ? 'vitoria' : perdeu ? 'derrota' : 'empate',
    rodadas: Math.min(encontro.rodada ?? 1, maxRodadas),
    danoCausado: pvInicialAdversarios - pvFinalAdversarios,
    danoRecebido: pvInicialJogador - Math.max(0, encontro.pvJogador),
    pvFinalJogador: Math.max(0, encontro.pvJogador),
  };
}

const media = valores => valores.length
  ? valores.reduce((soma, valor) => soma + valor, 0) / valores.length
  : 0;

export function resumirLutas(lutas) {
  const vitorias = lutas.filter(luta => luta.resultado === 'vitoria');

  return {
    lutas: lutas.length,
    vitorias: vitorias.length,
    derrotas: lutas.filter(luta => luta.resultado === 'derrota').length,
    empates: lutas.filter(luta => luta.resultado === 'empate').length,
    taxaDeVitoria: lutas.length ? vitorias.length / lutas.length : 0,
    rodadasMedias: media(lutas.map(luta => luta.rodadas)),
    rodadasMediasNasVitorias: media(vitorias.map(luta => luta.rodadas)),
    // dano por rodada de cada luta, depois a média das lutas
    dprMedio: media(lutas.map(luta => luta.danoCausado / Math.max(1, luta.rodadas))),
    danoRecebidoMedio: media(lutas.map(luta => luta.danoRecebido)),
    pvFinalMedioNasVitorias: media(vitorias.map(luta => luta.pvFinalJogador)),
  };
}

export function simularLutas({
  encontroBase, ataques, quantidade = 30, rolarDado = dadoAleatorio,
  maxRodadas = RODADAS_MAXIMAS_PADRAO,
}) {
  const lutas = Array.from({ length: quantidade }, () =>
    simularLuta({ encontroBase, ataques, rolarDado, maxRodadas }));

  return {
    rotulo: rotuloDoBuild(encontroBase),
    adversario: encontroBase.alvos.map(alvo => alvo.nome).join(', '),
    resumo: resumirLutas(lutas),
    avisos: habilidadesForaDoLote(encontroBase),
  };
}
