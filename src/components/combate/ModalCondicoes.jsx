import { createPortal } from 'react-dom';
import { cinzel } from '../../estilos';
import { useState } from 'react';

const DURACOES = [
  { v: null, l: 'Até remover' },
  { v: 1, l: '1 turno' },
  { v: 2, l: '2' },
  { v: 3, l: '3' },
  { v: 5, l: '5' },
  { v: 10, l: '10' },
];

export default function ModalCondicoes({ combatente, lista, onToggle, onFechar }) {
  const [duracao, setDuracao] = useState(null);

  function fechar() {
    setDuracao(null);
    onFechar();
  }

  if (!combatente) return null;
  const ativas = combatente.condicoes || [];

  return createPortal(
    <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 px-4"
      onClick={onFechar}>
      <div className="modal-anim bg-[#161410] border border-[#c8a84b30] max-w-sm w-full"
        style={{ borderRadius: '2px' }} onClick={e => e.stopPropagation()}>
        <div className="px-6 py-4 border-b border-[#c8a84b15]">
          <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[3px]">
            CONDIÇÕES · {combatente.nome}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 px-6 pt-4">
          <span style={cinzel} className="text-[#8a7e68] text-xs tracking-[2px]">DURAÇÃO:</span>
          {DURACOES.map(d => (
            <button key={d.l} type="button" onClick={() => setDuracao(d.v)}
              className="px-2 py-0.5 text-xs border transition-all"
              style={{
                ...cinzel, borderRadius: '2px',
                borderColor: duracao === d.v ? '#c8a84b' : '#c8a84b25',
                backgroundColor: duracao === d.v ? '#c8a84b20' : 'transparent',
                color: duracao === d.v ? '#c8a84b' : '#8a7e68',
              }}>
              {d.l}
            </button>
          ))}
        </div>
        <div className="p-6 flex flex-wrap gap-2">
          {lista.map(({ label, cor }) => {
            const ativo = ativas.includes(label);
            const resta = combatente.duracoes?.[label];
            return (
              <button key={label} onClick={() => onToggle(label, duracao)}
                className="px-3 py-1 text-xs border transition-all"
                style={{
                  ...cinzel, borderRadius: '2px',
                  borderColor: ativo ? cor : '#c8a84b15',
                  backgroundColor: ativo ? `${cor}25` : 'transparent',
                  color: ativo ? cor : '#4a4030',
                }}>
                {label}{ativo && resta ? ` · ${resta}` : ''}
              </button>
            );
          })}
        </div>
        <div className="px-6 pb-6">
          <button onClick={onFechar}
            className="w-full border border-[#c8a84b20] text-[#8a7e68] py-2 text-xs hover:border-[#c8a84b40] transition-colors"
            style={{ ...cinzel, borderRadius: '2px' }}>
            Fechar
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}