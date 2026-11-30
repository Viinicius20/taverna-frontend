import { useState } from 'react';
import api from '../services/api';
import { getCampanhaId } from '../utils/campanha';

const botao = 'rounded-sm border border-[#c8a84b30] px-3 py-1 text-xs text-[#c8a84b] disabled:opacity-50';

export default function VincularPistaHandout({ handoutId }) {
  const [aberto, setAberto] = useState(false);
  const [itens, setItens] = useState([]);
  const [valor, setValor] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const rota = `/gallery/${handoutId}/pista`;

  async function abrir() {
    if (ocupado) return;
    setOcupado(true);
    setMensagem('');
    try {
      const [indice, pista] = await Promise.all([
        api.get(`/wiki-indice/${getCampanhaId()}/jogador`),
        api.get(rota),
      ]);
      setItens((indice.data.data || []).filter(item => ['npc', 'local'].includes(item.tipo)));
      const atual = pista.data.data;
      setValor(atual ? `${atual.tipo}:${atual.entidade_id}` : '');
      setAberto(true);
    } catch {
      setMensagem('Não foi possível carregar o vínculo.');
    } finally {
      setOcupado(false);
    }
  }

  async function salvar() {
    if (ocupado) return;
    setOcupado(true);
    setMensagem('');
    const [tipo, entidadeId] = valor.split(':');

    try {
      await api.put(rota, { tipo: tipo || null, entidade_id: entidadeId || null });
      setAberto(false);
      setMensagem(valor ? 'Pista vinculada.' : 'Vínculo removido.');
    } catch (e) {
      const detalhe = e.response?.data?.detail;
      setMensagem(typeof detalhe === 'string' ? detalhe : 'Não foi possível salvar.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="my-2 space-y-2">
      {!aberto ? (
        <button type="button" onClick={abrir} disabled={ocupado} className={botao}>
          Vincular pista
        </button>
      ) : (
        <div className="flex flex-wrap gap-2">
          <select
            value={valor}
            onChange={e => setValor(e.target.value)}
            disabled={ocupado}
            aria-label="NPC ou local ligado ao documento"
            className="rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-2 py-1 text-sm"
          >
            <option value="">Sem vínculo</option>
            {valor && !itens.some(item => `${item.tipo}:${item.id}` === valor) && (
              <option value={valor} disabled>Vínculo atual está oculto</option>
            )}
            {itens.map(item => (
              <option key={`${item.tipo}:${item.id}`} value={`${item.tipo}:${item.id}`}>
                {item.tipo === 'npc' ? 'NPC' : 'Local'} · {item.nome}
              </option>
            ))}
          </select>
          <button type="button" onClick={salvar} disabled={ocupado} className={botao}>
            Salvar vínculo
          </button>
          <button type="button" onClick={() => setAberto(false)} disabled={ocupado} className={botao}>
            Cancelar
          </button>
        </div>
      )}
      {mensagem && <p role="status" className="text-xs text-[#9a8e78]">{mensagem}</p>}
    </div>
  );
}