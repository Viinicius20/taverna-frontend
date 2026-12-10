import { nivelNaClasse } from './habilidadesTreino';
import { efeitosCondicoesTreino } from './condicoes';

export function acaoBonusDisponivel(encontro) {
  return Boolean(
    encontro?.faseIniciativa === 'jogador' &&
    !encontro.acaoBonusUsada &&
    !encontro.furtividadePendente &&
    !encontro.turnoMonstro &&
    !efeitosCondicoesTreino(encontro.condicoesJogador).impedeAcoes &&
    encontro.pvJogador > 0 &&
    encontro.pvAdversario > 0
  );
}

export function ataqueAlcancaNoTreino(ataque, distancia) {
  const nome = String(ataque?.nome ?? '').trim().toLowerCase();
  const alcance = Number(ataque?.alcanceMetros);
  const tipo = String(ataque?.alcanceTipo ?? ataque?.tipo ?? '')
    .trim().toLowerCase();

  if (Number.isFinite(alcance) && alcance > 0) {
    return distancia <= alcance + 0.001;
  }

  const corpoACorpo = ['corpo a corpo', 'melee'].includes(tipo) ||
    /^(?:soco|garras de gato|ataque desarmado|golpe desarmado|desarmado|unarmed strike)$/i
      .test(nome);

  return !corpoACorpo || distancia <= 1.5 + 0.001;
}

export function miraFirmeDisponivel(encontro) {
  return acaoBonusDisponivel(encontro) && encontro.edicao2024 &&
    nivelNaClasse(encontro.perfilTreino?.classes, 'rogue') >= 3 &&
    !encontro.moveuNesteTurno;
}

export function distanciaDoEcoAoAlvo(encontro) {
  const eco = encontro?.ecoCavaleiro;

  if (
    !eco ||
    eco.alvoReferenciaId !== encontro.alvoSelecionadoId ||
    eco.rodadaManifestacao !== encontro.rodada ||
    eco.distanciaJogadorAoAlvo !== encontro.distancia
  ) return null;

  return eco.distanciaInicialDoAlvo;
}

export function ataqueCorpoACorpoNoTreino(ataque) {
  const tipo = String(ataque?.alcanceTipo ?? ataque?.tipo ?? '').trim().toLowerCase();
  const nome = String(ataque?.nome ?? '').trim();

  return ['corpo a corpo', 'melee'].includes(tipo) ||
    /^(?:soco|garras de gato|ataque desarmado|golpe desarmado|desarmado|unarmed strike)$/i
      .test(nome);
}