import { cinzel, crimson } from '../estilos';
import { getCampanhaId } from '../utils/campanha';
import { confirmar } from '../utils/notificar';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const CAMPANHA_ID = getCampanhaId();

export default function Historico() {
  const navigate = useNavigate();
  const [sessoes, setSessoes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [expandida, setExpandida] = useState(null);
  const [encerrando, setEncerrando] = useState(false);
  const [rascunho, setRascunho] = useState(null);

  useEffect(() => {
    buscarSessoes();
  }, []);

  async function buscarSessoes() {
    try {
      const res = await api.get(`/sessions/${CAMPANHA_ID}`);
      const json = res.data;
      setSessoes(json.data || []);
    } catch {
      setSessoes([]);
    }
    setCarregando(false);
  }

async function gerarRascunho() {
  setEncerrando(true);
  try {
    const { data } = await api.post('/sessions/rascunho', { campaign_id: CAMPANHA_ID });
    setRascunho(data.summary);
  } catch (e) {
    alert(e.response?.data?.detail || 'Erro ao gerar o rascunho.');
  }
  setEncerrando(false);
}

async function encerrarSessao() {
  setEncerrando(true);
  try {
    const { data: json } = await api.post('/sessions/encerrar', { campaign_id: CAMPANHA_ID, resumo: rascunho });
    if (json.success) {
      buscarSessoes();
      setRascunho(null);
      if (json.eventos_avancados?.length > 0) {
        const resumo = json.eventos_avancados.map(e => 
          `• ${e.name}: ${e.progress_antes}% → ${e.progress_depois}%`
        ).join('\n');
        alert(`🌎 O mundo avançou enquanto vocês estavam ocupados:\n\n${resumo}`);
      }
    } else {
      alert(json.detail || 'Erro ao encerrar sessão');
    }
  } catch {
    alert('Erro ao encerrar sessão.');
  }
  setEncerrando(false);
}

async function deletarSessao(id) {
  if (!(await confirmar('Deletar esta sessão?'))) return;
  try {
    await api.delete(`/sessions/${id}`);
    setSessoes(prev => prev.filter(s => s.id !== id));
  } catch {
    alert('Erro ao deletar sessão.');
  }
}

  return (
    <div className="min-h-screen bg-[#0f0e0c] text-[#e8e0d0] page-fade" style={crimson}>
      <nav className="flex items-center justify-between px-4 py-4 border-b border-[#c8a84b20]">
        <span style={cinzel} className="text-[#c8a84b] text-lg tracking-widest font-bold cursor-pointer"
          onClick={() => navigate('/')}>⚔ TAVERNA</span>
        <button onClick={() => navigate('/')}
          className="text-[#9a8e78] text-sm hover:text-[#c8a84b] transition-colors" style={cinzel}>
          Voltar
        </button>
        <button onClick={gerarRascunho}
          disabled={encerrando || rascunho !== null}
          className="bg-[#c8a84b] text-[#0f0e0c] px-6 py-2 text-xs tracking-widest font-bold hover:bg-[#e0c060] transition-colors disabled:opacity-30 mb-8"
          style={{ ...cinzel, borderRadius: '2px' }}>
          {encerrando ? 'Aguarde...' : '📖 Gerar relatório'}
        </button>
      </nav>

      <div className="max-w-3xl mx-auto px-4 py-10">
        <p style={cinzel} className="text-[#c8a84b] text-xs tracking-[4px] mb-2 opacity-70">CRÔNICAS</p>
        <h1 style={cinzel} className="text-2xl text-[#f0e8d8] font-semibold mb-8">Histórico de Sessões</h1>

        {rascunho !== null && (
          <div className="mb-8 space-y-3 border border-[#c8a84b40] bg-[#161410] p-4">
            <textarea aria-label="Rascunho do relatório" rows={8} value={rascunho}
              onChange={e => setRascunho(e.target.value)}
              className="w-full bg-[#0f0e0c] border border-[#c8a84b20] p-3 text-sm" />
            <div className="flex gap-4 text-sm">
              <button type="button" onClick={encerrarSessao} disabled={encerrando || !rascunho.trim()}
                className="text-[#c8a84b] underline disabled:opacity-50">Salvar e encerrar sessão</button>
              <button type="button" onClick={() => setRascunho(null)} disabled={encerrando}
                className="text-[#9a8e78]">Descartar</button>
            </div>
          </div>
        )}

        {carregando ? (
          <div className="flex items-center gap-3 justify-center py-16">
            <div className="w-6 h-6 border border-[#c8a84b40] border-t-[#c8a84b] rounded-full animate-spin" />
            <p style={cinzel} className="text-[#8a7e68] text-xs tracking-widest">CARREGANDO...</p>
          </div>
        ) : sessoes.length === 0 ? (
          <p style={cinzel} className="text-[#8a7e68] text-sm text-center py-16">NENHUMA SESSÃO REGISTRADA</p>
        ) : (
          <div className="space-y-2">
            {sessoes.map(s => (
              <div key={s.id} className="border border-[#c8a84b15] bg-[#161410]"
                style={{ borderRadius: '2px' }}>
                <div className="px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-[#1c1a16] transition-colors"
                  onClick={() => setExpandida(expandida === s.id ? null : s.id)}>
                  <div className="flex items-center gap-3">
                    <span style={cinzel} className="text-[#c8a84b] text-xs opacity-60">#{s.session_number}</span>
                    <span style={cinzel} className="text-[#e8e0d0] text-sm">{s.title}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[#8a7e68] text-xs">
                      {new Date(s.created_at).toLocaleDateString('pt-BR')}
                    </span>
                    <span className="text-[#8a7e68] text-xs">{expandida === s.id ? '▲' : '▼'}</span>
                    <button
                      onClick={e => { e.stopPropagation(); deletarSessao(s.id); }}
                      className="text-red-600 hover:text-red-600 text-sm transition-colors px-1">
                      ×
                    </button>
                  </div>
                </div>
                {expandida === s.id && s.summary && (
                  <div className="px-4 pb-4 border-t border-[#c8a84b10] pt-3">
                    <p className="text-[#8a8070] text-sm leading-relaxed font-light">{s.summary}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}