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

  if (nome === 'garras de gato' || nome === 'ataque desarmado') {
    return distancia <= 1.5;
  }

  return true;
}