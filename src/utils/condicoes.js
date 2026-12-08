export const CONDICOES = [
  { label: 'Caído', cor: '#8a2020' },
  { label: 'Envenenado', cor: '#4a8a20' },
  { label: 'Paralisado', cor: '#8a6020' },
  { label: 'Enfeitiçado', cor: '#a86aa8' },
  { label: 'Amedrontado', cor: '#6a4020' },
  { label: 'Atordoado', cor: '#6a8aaa' },
  { label: 'Invisível', cor: '#6a6a6a' },
  { label: 'Surdo', cor: '#4a4030' },
  { label: 'Cego', cor: '#303030' },
  { label: 'Incapacitado', cor: '#8a2050' },
  { label: 'Petrificado', cor: '#607060' },
  { label: 'Inconsciente', cor: '#202020' },
  { label: 'Agarrado', cor: '#8a6020' },
  { label: 'Contido', cor: '#8a6020' },
  { label: 'Exaustão', cor: '#786550' },
];

export function efeitosCondicoesTreino(condicoes = []) {
  const contido = condicoes.includes('Contido');
  const atordoado = condicoes.includes('Atordoado');

  return {
    impedeMovimento: contido || atordoado || condicoes.includes('Agarrado'),
    impedeAcoes: atordoado,
    desvantagemAoAtacar: contido,
    vantagemContra: contido || atordoado,
  };
}