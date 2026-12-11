import {
  maestriasDaFicha, maestriaDoAtaque, vexAtivoContra, proximoEstadoVex,
  armaDoAtaque, ataqueEhLeve, ARMAS_PARA_SELECAO,
} from './maestriaArmas';

test('lê a maestria em português e inglês, de texto ou objeto', () => {
  const ficha = {
    features: [
      'Segundo Fôlego',
      { nome: 'Maestria em Armas (Adaga, Rapieira)' },
      { name: 'Weapon Mastery (Handaxe; Longbow)' },
      null,
      42,
    ],
  };

  expect(maestriasDaFicha(ficha)).toEqual(['Adaga', 'Rapieira', 'Handaxe', 'Longbow']);
});

test('ficha sem habilidades ou sem maestria não quebra', () => {
  expect(maestriasDaFicha(undefined)).toEqual([]);
  expect(maestriasDaFicha({})).toEqual([]);
  expect(maestriasDaFicha({ features: ['Estilo de Luta (Duelismo)'] })).toEqual([]);
});

test('o ataque herda a maestria da arma escolhida', () => {
  const maestrias = ['Rapieira', 'Adaga'];

  expect(maestriaDoAtaque({ nome: 'Rapieira' }, maestrias)).toBe('vex');
  expect(maestriaDoAtaque({ nome: 'Rapieira +1' }, maestrias)).toBe('vex');
  expect(maestriaDoAtaque({ nome: 'adaga' }, maestrias)).toBe('nick');
  expect(maestriaDoAtaque({ nome: 'Espada Curta' }, maestrias)).toBeNull();
  expect(maestriaDoAtaque({ nome: 'Garras de Gato' }, maestrias)).toBeNull();
  expect(maestriaDoAtaque({ nome: 'Rapieira' }, [])).toBeNull();
  expect(maestriaDoAtaque({}, maestrias)).toBeNull();
});

test('nome de arma desconhecido não dá maestria', () => {
  expect(maestriaDoAtaque({ nome: 'Lâmina Estranha' }, ['Lâmina Estranha'])).toBeNull();
});

test('Vex dura até o fim do próximo turno e só vale contra o mesmo alvo', () => {
  const vex = { a1: { ateRodada: 4 } };

  expect(vexAtivoContra(vex, 'a1', 3)).toBe(true);
  expect(vexAtivoContra(vex, 'a1', 4)).toBe(true);
  expect(vexAtivoContra(vex, 'a1', 5)).toBe(false);
  expect(vexAtivoContra(vex, 'a2', 3)).toBe(false);
  expect(vexAtivoContra(undefined, 'a1', 3)).toBe(false);
});

test('acertar com arma Vex causando dano cria o efeito para a rodada seguinte', () => {
  expect(proximoEstadoVex({ alvoId: 'a1', rodada: 3, acertou: true, dano: 7, maestria: 'vex' }))
    .toEqual({ a1: { ateRodada: 4 } });
});

test('errar, não causar dano ou usar outra maestria não cria o efeito', () => {
  const base = { alvoId: 'a1', rodada: 3, acertou: true, dano: 7, maestria: 'vex' };

  expect(proximoEstadoVex({ ...base, acertou: false })).toEqual({});
  expect(proximoEstadoVex({ ...base, dano: 0 })).toEqual({});
  expect(proximoEstadoVex({ ...base, maestria: 'nick' })).toEqual({});
  expect(proximoEstadoVex({ ...base, maestria: null })).toEqual({});
});

test('qualquer rolagem de ataque contra o alvo gasta o Vex anterior', () => {
  const vex = { a1: { ateRodada: 4 }, a2: { ateRodada: 4 } };

  expect(proximoEstadoVex({ vexPorAlvo: vex, alvoId: 'a1', rodada: 4, acertou: false, dano: 0, maestria: null }))
    .toEqual({ a2: { ateRodada: 4 } });
});

test('acertar de novo com Vex renova o efeito', () => {
  const vex = { a1: { ateRodada: 4 } };

  expect(proximoEstadoVex({ vexPorAlvo: vex, alvoId: 'a1', rodada: 4, acertou: true, dano: 5, maestria: 'vex' }))
    .toEqual({ a1: { ateRodada: 5 } });
});

test('não altera o objeto original', () => {
  const vex = { a1: { ateRodada: 4 } };
  proximoEstadoVex({ vexPorAlvo: vex, alvoId: 'a1', rodada: 4, acertou: false, dano: 0, maestria: null });

  expect(vex).toEqual({ a1: { ateRodada: 4 } });
});

test('o campo arma do ataque manda; sem ele vale o nome', () => {
  expect(armaDoAtaque({ nome: 'Minha lâmina', arma: 'rapier' }).id).toBe('rapier');
  expect(armaDoAtaque({ nome: 'Rapieira +1' }).id).toBe('rapier');
  expect(armaDoAtaque({ nome: 'Lança de Montaria' }).id).toBe('lance');
  expect(armaDoAtaque({ nome: 'Lança' }).id).toBe('spear');
  expect(armaDoAtaque({ nome: 'Balance' })).toBeNull();
  expect(armaDoAtaque({ nome: 'Minha lâmina', arma: 'inexistente' })).toBeNull();
  expect(armaDoAtaque({})).toBeNull();
});

test('a maestria usa o tipo da arma escolhido no ataque', () => {
  expect(maestriaDoAtaque({ nome: 'Minha lâmina', arma: 'rapier' }, ['Rapieira'])).toBe('vex');
  expect(maestriaDoAtaque({ nome: 'Minha lâmina', arma: 'rapier' }, ['Adaga'])).toBeNull();
  expect(maestriaDoAtaque({ nome: 'Rapieira', arma: 'dagger' }, ['Rapieira'])).toBeNull();
});

test('leve vem da arma e pode ser forçado no ataque', () => {
  expect(ataqueEhLeve({ nome: 'Adaga' })).toBe(true);
  expect(ataqueEhLeve({ nome: 'Rapieira' })).toBe(false);
  expect(ataqueEhLeve({ nome: 'Minha faca', arma: 'dagger' })).toBe(true);
  expect(ataqueEhLeve({ nome: 'Adaga', leve: false })).toBe(false);
  expect(ataqueEhLeve({ nome: 'Faca', leve: true })).toBe(true);
  expect(ataqueEhLeve({ nome: 'Garras de Gato' })).toBe(false);
});

test('a lista do seletor de arma tem id e rótulo únicos', () => {
  const ids = ARMAS_PARA_SELECAO.map(arma => arma.id);

  expect(new Set(ids).size).toBe(ids.length);
  expect(ARMAS_PARA_SELECAO.every(arma => arma.rotulo)).toBe(true);
  expect(ids).toContain('shortsword');
});

test('a ficha guarda a maestria como "Arma [Propriedade]" e isso é lido', () => {
  const ficha = {
    features: ['Maestria em Armas (Adaga [Nick], Espada Curta [Vex], Cimitarra [Nick])'],
  };
  const maestrias = maestriasDaFicha(ficha);

  expect(maestrias).toEqual(['Adaga [Nick]', 'Espada Curta [Vex]', 'Cimitarra [Nick]']);
  expect(maestriaDoAtaque({ nome: 'Espada curta' }, maestrias)).toBe('vex');
  expect(maestriaDoAtaque({ nome: 'Minha lâmina', arma: 'shortsword' }, maestrias)).toBe('vex');
  expect(maestriaDoAtaque({ nome: 'Adaga', arma: 'dagger' }, maestrias)).toBe('nick');
  expect(maestriaDoAtaque({ nome: 'Rapieira' }, maestrias)).toBeNull();
});

test('o valor entre colchetes manda sobre a tabela de armas', () => {
  expect(maestriaDoAtaque({ nome: 'Adaga' }, ['Adaga [Vex]'])).toBe('vex');
  expect(maestriaDoAtaque({ nome: 'Adaga' }, ['Adaga'])).toBe('nick');
  expect(maestriaDoAtaque({ nome: 'Adaga' }, ['Adaga [ ]'])).toBe('nick');
});
