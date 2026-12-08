import {
  ehGolpeDesarmado, nivelNaClasse, quantidadeDadosFurtivo, furtivoDisponivel,
  rolarAtaqueFurtivo, temTipoFisico, escolherReacaoDefensiva,
} from './habilidadesTreino';

const classes = [
  { classeCompendio: 'monk', nivel: 5 },
  { classeCompendio: 'rogue', nivel: 5 },
];

test('soma o nível por classe', () => {
  expect(nivelNaClasse(classes, 'rogue')).toBe(5);
  expect(nivelNaClasse(classes, 'monk')).toBe(5);
  expect(nivelNaClasse(undefined, 'rogue')).toBe(0);
});

test('dados de furtivo seguem a tabela do Ladino', () => {
  [[0, 0], [1, 1], [3, 2], [5, 3], [7, 4], [19, 10]]
    .forEach(([nivel, dados]) => expect(quantidadeDadosFurtivo(nivel)).toBe(dados));
});

test('furtivo exige vantagem efetiva, arma elegível e uma vez por turno', () => {
  const base = { nivelLadino: 5, ataque: { nome: 'Espada Curta' }, vantagem: true, desvantagem: false, jaUsou: false };
  expect(furtivoDisponivel(base)).toBe(true);
  expect(furtivoDisponivel({ ...base, vantagem: false })).toBe(false);
  expect(furtivoDisponivel({ ...base, desvantagem: true })).toBe(false);
  expect(furtivoDisponivel({ ...base, jaUsou: true })).toBe(false);
  expect(furtivoDisponivel({ ...base, nivelLadino: 0 })).toBe(false);
  expect(furtivoDisponivel({ ...base, ataque: { nome: 'Garras de Gato' } })).toBe(false);
  expect(furtivoDisponivel({ ...base, ataque: { nome: 'Ataque Desarmado' } })).toBe(false);
  expect(furtivoDisponivel({ ...base, ataque: { nome: 'Soco', furtivo: true } })).toBe(true);
});

test('crítico dobra os dados do furtivo', () => {
  expect(rolarAtaqueFurtivo(5, false, () => 4)).toEqual({ dados: [4, 4, 4], total: 12 });
  expect(rolarAtaqueFurtivo(5, true, () => 4).dados).toHaveLength(6);
});

test('reconhece golpe desarmado e dano físico', () => {
  expect(ehGolpeDesarmado(' Garras de Gato ')).toBe(true);
  expect(ehGolpeDesarmado('Espada Curta')).toBe(false);
  expect(temTipoFisico('1d8+3 de dano cortante')).toBe(true);
  expect(temTipoFisico('2d6 de dano de fogo')).toBe(false);
});

test('Esquiva Sobrenatural corta o dano pela metade, arredondando pra baixo', () => {
  const r = escolherReacaoDefensiva({ dano: 31, nivelLadino: 5, nivelMonge: 0, edicao2024: true, fisico: true, rolarDado: () => 1 });
  expect(r.tipo).toBe('esquiva-sobrenatural');
  expect(r.danoFinal).toBe(15);
});

test('Defletir Ataques só vale em 2024, com Monge 3+ e dano físico', () => {
  const base = { dano: 10, nivelLadino: 0, nivelMonge: 5, modDes: 4, edicao2024: true, fisico: true, rolarDado: () => 6 };
  expect(escolherReacaoDefensiva(base).danoFinal).toBe(0);
  expect(escolherReacaoDefensiva({ ...base, edicao2024: false })).toBeNull();
  expect(escolherReacaoDefensiva({ ...base, fisico: false })).toBeNull();
  expect(escolherReacaoDefensiva({ ...base, nivelMonge: 2 })).toBeNull();
});

test('com as duas reações, escolhe a de maior redução esperada', () => {
  const base = { nivelLadino: 5, nivelMonge: 5, modDes: 4, edicao2024: true, fisico: true, rolarDado: () => 5 };
  expect(escolherReacaoDefensiva({ ...base, dano: 12 }).tipo).toBe('defletir-ataques');
  expect(escolherReacaoDefensiva({ ...base, dano: 40 }).tipo).toBe('esquiva-sobrenatural');
  expect(escolherReacaoDefensiva({ ...base, dano: 12, fisico: false }).tipo).toBe('esquiva-sobrenatural');
});
