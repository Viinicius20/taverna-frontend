import { useEffect, useState } from 'react';
import api from '../services/api';
import { cinzel } from '../estilos';

export default function DetalheEntidade({ campanhaId, tipo, id, nome, onFechar }) {
  const [det, setDet] = useState(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;
    api.get(`/wiki-entidade/${campanhaId}/${tipo}/${id}/jogador`)
      .then(r => { if (ativo) setDet(r.data.data); })
      .catch(() => { if (ativo) setErro(true); });
    return () => { ativo = false; };
  }, [campanhaId, tipo, id]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4" onClick={onFechar}>
      <div role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}
        className="max-h-[85vh] w-full max-w-lg space-y-4 overflow-y-auto border border-[#c8a84b40] bg-[#161410] p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 style={cinzel} className="text-lg text-[#f0e8d8]">{nome}</h2>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="text-[#c8a84b]">✕</button>
        </div>

        {erro && <p className="text-sm text-[#9a8e78]">Vocês ainda não conhecem os detalhes.</p>}
        {!erro && !det && <p className="text-sm text-[#9a8e78]">Carregando…</p>}
        {det?.campos.length === 0 && <p className="text-sm text-[#9a8e78]">Nada registrado ainda.</p>}

        {det?.campos.map(c => (
          <div key={c.chave}>
            <p style={cinzel} className="mb-1 text-xs tracking-[2px] text-[#c8a84b]">{c.rotulo.toUpperCase()}</p>
            {c.itens ? c.itens.map((x, i) => (
              <p key={i} className="mb-1 text-sm text-[#b5a78e]">
                {x.titulo && <strong>{x.titulo}. </strong>}{x.texto}
              </p>
            )) : (
              <p className="whitespace-pre-line text-sm text-[#b5a78e]">{c.texto}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}