import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import AcoesDoTreino from './AcoesDoTreino';

const goblin = {
  id: 'g', name: 'Goblin', size: 'Small', speed: '9 m',
  attributes: { dex: 14, con: 10 }, saving_throws: {},
  actions: [{ name: 'Ataque', description: '+4 para acertar, alcance 1,5 m, 1d6+2 de dano cortante' }],
};

const encontroBase = {
  edicao2024: true, faseIniciativa: 'jogador', adversario: goblin,
  alvos: [{ id: 'a1', nome: 'Goblin', adversario: goblin, condicoes: [], pvAdversario: 30, caAdversario: 13, distancia: 3 }],
  alvoSelecionadoId: 'a1', pvAdversario: 30, caAdversario: 13,
  pvJogador: 50, pvJogadorInicial: 50, caJogador: 16,
  distancia: 3, deslocamentoJogador: 9, movimentoRestante: 9,
  limiteAtaquesAcao: 2, condicoesJogador: [], salvaguardasTreino: { con: 3 },
  usosSurto: 1, usosSegundoFolego: 0,
  perfilTreino: {
    classes: [{ classeCompendio: 'fighter', nivel: 5 }, { classeCompendio: 'rogue', nivel: 3 }],
    atributos: { str: 16, dex: 12, con: 14, wis: 10 }, proficiencia: 3, maestrias: [], magias: ['Hex'],
  },
};

const espada = { nome: 'Espada Longa', bonus: 7, dano: '1d8+4', alcanceTipo: 'corpo a corpo' };

function Painel({ ataques = [espada], comBase = true }) {
  const [simulacao, setSimulacao] = useState({
    encontro: encontroBase,
    ...(comBase ? { encontroBase } : {}),
  });

  return (
    <AcoesDoTreino
      simulacaoCombate={simulacao}
      setSimulacaoCombate={setSimulacao}
      ataques={ataques}
      atacarNaSimulacao={() => {}}
      resumirGolpeSimulacao={() => ''}
    />
  );
}

test('o botão simula 30 lutas e mostra a linha do build com os números', () => {
  render(<Painel />);

  fireEvent.click(screen.getByRole('button', { name: /Simular 30 lutas deste build/ }));

  expect(screen.getByText('Guerreiro 5 / Ladino 3')).toBeTruthy();
  expect(screen.getByText('Goblin')).toBeTruthy();
  expect(screen.getByText(/^\d+%$/)).toBeTruthy();
  expect(screen.getByText(/Não simulado no lote: Hex\./)).toBeTruthy();
  expect(screen.getByRole('button', { name: /Limpar comparação/ })).toBeTruthy();
});

test('cada execução acrescenta uma linha e limpar zera a tabela', () => {
  render(<Painel />);
  const simular = () => fireEvent.click(screen.getByRole('button', { name: /Simular 30 lutas/ }));

  simular();
  simular();
  expect(screen.getAllByText('Guerreiro 5 / Ladino 3')).toHaveLength(2);

  fireEvent.click(screen.getByRole('button', { name: /Limpar comparação/ }));
  expect(screen.queryByText('Guerreiro 5 / Ladino 3')).toBeNull();
});

test('guarda só as 6 comparações mais recentes', () => {
  render(<Painel />);

  for (let i = 0; i < 8; i += 1) {
    fireEvent.click(screen.getByRole('button', { name: /Simular 30 lutas/ }));
  }

  expect(screen.getAllByText('Guerreiro 5 / Ladino 3')).toHaveLength(6);
});

test('sem ataques cadastrados o botão fica desabilitado e explica por quê', () => {
  render(<Painel ataques={[]} />);

  expect(screen.getByRole('button', { name: /Simular 30 lutas/ }).disabled).toBe(true);
  expect(screen.getByText(/Cadastre ao menos um ataque/)).toBeTruthy();
});

test('sem o encontro inicial o botão fica desabilitado', () => {
  render(<Painel comBase={false} />);

  expect(screen.getByRole('button', { name: /Simular 30 lutas/ }).disabled).toBe(true);
});
