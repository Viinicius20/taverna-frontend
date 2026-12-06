export function acaoBonusDisponivel(encontro) {
  return Boolean(
    encontro &&
    !encontro.acaoBonusUsada &&
    !encontro.furtividadePendente &&
    !encontro.turnoMonstro &&
    encontro.pvJogador > 0 &&
    encontro.pvAdversario > 0
  );
}