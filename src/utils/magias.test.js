import { calcularMagia } from './magias';

const ficha = {
  level: 6,
  atributos: { cha: 18 },
  spellcasting: { bruxo: { invocacoes: ['Agonizing Blast'] } },
};

test('Healing Word em 3º círculo rola 3d4 + Carisma', () => {
  const r = calcularMagia({
    spell: { name: 'Healing Word', level: 1, description: 'Regains 1d4 hit points.' },
    ficha, atributo: 'cha', circuloEscolhido: 3,
  });
  expect([r.qtdDados, r.bonusDado]).toEqual([3, 4]);
});

test('Eldritch Blast soma Carisma com Agonizing Blast', () => {
  const r = calcularMagia({
    spell: { name: 'Eldritch Blast', level: 0, description: 'Make a ranged spell attack. 1d10 force.' },
    ficha, atributo: 'cha',
  });
  expect([r.qtdDados, r.bonusDado, r.escala, r.usaAtaque, r.usaCd])
    .toEqual([1, 4, 2, true, false]);
});