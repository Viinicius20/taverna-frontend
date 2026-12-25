import { useState } from 'react';
import api from '../services/api';

const COMPLETOS = ['bard', 'cleric', 'druid', 'sorcerer', 'wizard'];

const ehTercoConjurador = subclasse =>
  /eldritch-knight|arcane-trickster/.test(subclasse ?? '');

export function circuloNovo(classe, nivel, edicao, subclasse) {
  if (ehTercoConjurador(subclasse)) {
    return { 3: 1, 7: 2, 13: 3, 19: 4 }[nivel] ?? null;
  }

  const impar = nivel % 2 === 1;
  if (COMPLETOS.includes(classe)) return impar && nivel <= 17 ? (nivel + 1) / 2 : null;
  if (classe === 'warlock') {
    if (impar && nivel <= 9) return (nivel + 1) / 2;
    return { 11: 6, 13: 7, 15: 8, 17: 9 }[nivel] ?? null;
  }
  if (classe === 'paladin' || classe === 'ranger') {
    const primeiro = edicao === '2024' ? 1 : 2;
    return { [primeiro]: 1, 5: 2, 9: 3, 13: 4, 17: 5 }[nivel] ?? null;
  }
  return null;
}

export default function MagiasDoCirculo({ classe, nivel, edicao, subclasse }) {
  const circulo = circuloNovo(classe, nivel, edicao, subclasse);
  const [magias, setMagias] = useState(null);
  const [erro, setErro] = useState(false);

  if (!circulo) return null;

  async function carregar(e) {
    if (!e.currentTarget.open || magias) return;
    setErro(false);
    try {
      const { data } = await api.get('/compendio/magias', {
        params: {
          classe: ehTercoConjurador(subclasse) ? 'wizard' : classe,
          nivel: circulo,
          limite: 100,
        },
      });
      setMagias(data.data);
    } catch {
      setErro(true);
    }
  }

  return (
    <details onToggle={carregar} className="text-sm">
      <summary className="cursor-pointer text-[#e1c77c]">Magias de {circulo}º círculo</summary>
      {erro && <p role="alert">Não foi possível carregar as magias.</p>}
      {!erro && !magias && <p role="status">Carregando…</p>}
      {magias?.length === 0 && <p>Nenhuma magia cadastrada.</p>}
      <div className="mt-1 space-y-1 pl-3">
        {magias?.map(magia => (
          <details key={magia.id}>
            <summary className="cursor-pointer text-[#e8e0d8]">{magia.name}</summary>
            <div className="my-1 space-y-1 border-l border-[#c8a84b30] pl-3">
              <p className="text-xs text-[#a09880]">
                {[magia.school, magia.range, magia.duration, magia.components]
                  .filter(Boolean).join(' · ')}
              </p>
              <p className="whitespace-pre-line leading-relaxed text-[#b5a78e]">
                {magia.description || 'Sem descrição cadastrada.'}
              </p>
            </div>
          </details>
        ))}
      </div>
    </details>
  );
}