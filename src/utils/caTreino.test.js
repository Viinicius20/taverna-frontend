import { calcularCaTreino } from './caTreino';

const atuais = { dex: 14, wis: 14, con: 16 };
const planejados = { dex: 18, wis: 16, con: 14 };

test.each([
  ['manual', 16],
  ['monge', 19],
  ['barbaro', 17],
  ['destreza', 18],
  ['media', 16],
  ['mediaComTalento', 17],
])('ajusta a CA pela diferença dos modificadores na regra %s', (regra, ca) => {
  expect(calcularCaTreino(16, atuais, planejados, regra)).toBe(ca);
});

test('preserva a CA quando falta um atributo exigido pela regra', () => {
  expect(calcularCaTreino(16, atuais, { dex: 18 }, 'monge')).toBe(16);
});
