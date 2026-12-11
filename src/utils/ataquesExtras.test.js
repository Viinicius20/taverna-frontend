import {
  temEstiloDuasArmas, fezAtaqueLeveNoTurno, podeAtaqueExtra, modificadorDanoDoExtra,
} from './ataquesExtras';

const perfil = {
  maestrias: ['Adaga', 'Rapieira'],
  classes: [{ classeCompendio: 'rogue', nivel: 5 }],
  atributos: { str: 8, dex: 18 },
};

function montar(extra = {}) {
  return {
    faseIniciativa: 'jogador', edicao2024: true,
    ataqueAbertura: { nome: 'Adaga', leve: true },
    ataquesAcaoExtras: [], perfilTreino: perfil, ...extra,
  };
}

test('reconhece o estilo Combate com Duas Armas em português e inglês', () => {
  expect(temEstiloDuasArmas({ features: ['Estilo de Luta (Combate com Duas Armas)'] })).toBe(true);
  expect(temEstiloDuasArmas({ features: [{ name: 'Two-Weapon Fighting' }] })).toBe(true);
  expect(temEstiloDuasArmas({ features: ['Estilo de Luta (Duelismo)'] })).toBe(false);
  expect(temEstiloDuasArmas({})).toBe(false);
});

test('só conta ataque leve do golpe normal do turno', () => {
  expect(fezAtaqueLeveNoTurno(montar())).toBe(true);
  expect(fezAtaqueLeveNoTurno(montar({ ataqueAbertura: { nome: 'Espada Longa', leve: false } }))).toBe(false);
  expect(fezAtaqueLeveNoTurno(montar({ ataqueAbertura: null }))).toBe(false);
  expect(fezAtaqueLeveNoTurno(montar({
    ataqueAbertura: null,
    ataquesAcaoExtras: [{ leve: true, extra: 'leve' }, { leve: true, peloEco: true }],
  }))).toBe(false);
  expect(fezAtaqueLeveNoTurno(montar({
    ataqueAbertura: { leve: false },
    ataquesAcaoExtras: [{ leve: true }],
  }))).toBe(true);
});

test('ataque extra leve: exige ação bônus, arma leve e golpe leve antes', () => {
  const adaga = { nome: 'Adaga' };

  expect(podeAtaqueExtra({ encontro: montar(), ataque: adaga, extra: 'leve', acaoBonusLivre: true })).toBe(true);
  expect(podeAtaqueExtra({ encontro: montar(), ataque: adaga, extra: 'leve', acaoBonusLivre: false })).toBe(false);
  expect(podeAtaqueExtra({ encontro: montar(), ataque: { nome: 'Espada Longa' }, extra: 'leve', acaoBonusLivre: true })).toBe(false);
  expect(podeAtaqueExtra({ encontro: montar({ ataqueAbertura: null }), ataque: adaga, extra: 'leve', acaoBonusLivre: true })).toBe(false);
  expect(podeAtaqueExtra({ encontro: montar({ ataqueLeveExtraUsado: true }), ataque: adaga, extra: 'leve', acaoBonusLivre: true })).toBe(false);
  expect(podeAtaqueExtra({ encontro: montar(), ataque: { nome: 'Faca', leve: true }, extra: 'leve', acaoBonusLivre: true })).toBe(true);
});

test('Nick: só com a maestria da arma, sem gastar ação bônus, uma vez por turno', () => {
  const adaga = { nome: 'Adaga' };

  expect(podeAtaqueExtra({ encontro: montar(), ataque: adaga, extra: 'nick', acaoBonusLivre: false })).toBe(true);
  expect(podeAtaqueExtra({ encontro: montar(), ataque: { nome: 'Espada Curta' }, extra: 'nick', acaoBonusLivre: false })).toBe(false);
  expect(podeAtaqueExtra({ encontro: montar(), ataque: { nome: 'Rapieira' }, extra: 'nick', acaoBonusLivre: false })).toBe(false);
  expect(podeAtaqueExtra({ encontro: montar({ ataqueLeveExtraUsado: true }), ataque: adaga, extra: 'nick', acaoBonusLivre: false })).toBe(false);
  expect(podeAtaqueExtra({ encontro: montar({ perfilTreino: { ...perfil, maestrias: [] } }), ataque: adaga, extra: 'nick', acaoBonusLivre: false })).toBe(false);
});

test('golpe desarmado bônus do Monge: 2024 sem exigência; 2014 exige a ação Atacar', () => {
  const monge = { ...perfil, classes: [{ classeCompendio: 'monk', nivel: 3 }] };
  const garras = { nome: 'Ataque Desarmado' };

  expect(podeAtaqueExtra({ encontro: montar({ perfilTreino: monge, ataqueAbertura: null }), ataque: garras, extra: 'bonus', acaoBonusLivre: true })).toBe(true);
  expect(podeAtaqueExtra({ encontro: montar({ perfilTreino: monge, ataqueAbertura: null, edicao2024: false }), ataque: garras, extra: 'bonus', acaoBonusLivre: true })).toBe(false);
  expect(podeAtaqueExtra({ encontro: montar({ perfilTreino: monge, edicao2024: false }), ataque: garras, extra: 'bonus', acaoBonusLivre: true })).toBe(true);
  expect(podeAtaqueExtra({ encontro: montar({ perfilTreino: monge }), ataque: { nome: 'Adaga' }, extra: 'bonus', acaoBonusLivre: true })).toBe(false);
  expect(podeAtaqueExtra({ encontro: montar(), ataque: garras, extra: 'bonus', acaoBonusLivre: true })).toBe(false);
  expect(podeAtaqueExtra({ encontro: montar({ perfilTreino: monge }), ataque: garras, extra: 'bonus', acaoBonusLivre: false })).toBe(false);
});

test('tipo desconhecido de ataque extra nunca é permitido', () => {
  expect(podeAtaqueExtra({ encontro: montar(), ataque: { nome: 'Adaga' }, extra: 'xyz', acaoBonusLivre: true })).toBe(false);
  expect(podeAtaqueExtra({ encontro: null, ataque: { nome: 'Adaga' }, extra: 'leve', acaoBonusLivre: true })).toBe(false);
});

test('o extra leve tira o modificador de atributo do dano digitado', () => {
  const atributos = { str: 8, dex: 18 };

  expect(modificadorDanoDoExtra({ modificadorDigitado: 4, ataque: { nome: 'Adaga' }, atributos })).toBe(0);
  expect(modificadorDanoDoExtra({ modificadorDigitado: 5, ataque: { nome: 'Adaga' }, atributos })).toBe(1);
  expect(modificadorDanoDoExtra({ modificadorDigitado: 4, ataque: { nome: 'Adaga' }, atributos, estiloDuasArmas: true })).toBe(4);
});

test('o atributo descontado depende da arma', () => {
  const atributos = { str: 16, dex: 10 };

  expect(modificadorDanoDoExtra({ modificadorDigitado: 3, ataque: { nome: 'Machadinha' }, atributos })).toBe(0);
  expect(modificadorDanoDoExtra({ modificadorDigitado: 3, ataque: { nome: 'Besta de Mão' }, atributos })).toBe(3);
  expect(modificadorDanoDoExtra({ modificadorDigitado: 3, ataque: { nome: 'Adaga' }, atributos })).toBe(0);
});

test('não desconta se o dano digitado é menor que o modificador ou o modificador é negativo', () => {
  expect(modificadorDanoDoExtra({ modificadorDigitado: 1, ataque: { nome: 'Adaga' }, atributos: { dex: 18 } })).toBe(1);
  expect(modificadorDanoDoExtra({ modificadorDigitado: -1, ataque: { nome: 'Adaga' }, atributos: { str: 8, dex: 8 } })).toBe(-1);
  expect(modificadorDanoDoExtra({ modificadorDigitado: 2, ataque: { nome: 'Adaga' }, atributos: undefined })).toBe(2);
});
