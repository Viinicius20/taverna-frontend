export const REGRAS_CA_TREINO = {
  manual: 'Usar a CA da ficha',
  monge: 'Defesa sem armadura (DES + SAB)',
  barbaro: 'Defesa sem armadura (DES + CON)',
  destreza: 'Destreza integral',
  media: 'Armadura média (DES até +2)',
  mediaComTalento: 'Armadura média (DES até +3)',
};

export function calcularCaTreino(caFicha, atributosFicha, atributosTreino, regra) {
  const mod = (atributos, chave) => {
    const valor = atributos?.[chave];
    return valor == null || valor === '' ? NaN : Math.floor((Number(valor) - 10) / 2);
  };

  const parcela = atributos => {
    const des = mod(atributos, 'dex');
    switch (regra) {
      case 'monge': return des + mod(atributos, 'wis');
      case 'barbaro': return des + mod(atributos, 'con');
      case 'destreza': return des;
      case 'media': return Math.min(des, 2);
      case 'mediaComTalento': return Math.min(des, 3);
      default: return 0;
    }
  };

  const ajuste = parcela(atributosTreino) - parcela(atributosFicha);
  return Number(caFicha) + (Number.isFinite(ajuste) ? ajuste : 0);
}
