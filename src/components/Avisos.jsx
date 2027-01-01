import { Link } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';
import { cinzel } from '../estilos';
import { confirmar, notificar } from '../utils/notificar';

const TIPOS = { contrato: 'Contrato', procurado: 'Procura-se', comunicado: 'Comunicado' };
const VAZIO = { tipo: 'comunicado', titulo: '', texto: '', publicado: false };
const campo = 'w-full bg-[#0f0e0c] border border-[#c8a84b20] p-2 text-sm';

export default function Avisos({ isMestre, mundo = [] }) {
  const [avisos, setAvisos] = useState([]);
  const [novo, setNovo] = useState(VAZIO);
  const [ideia, setIdeia] = useState('');
  const [gerando, setGerando] = useState(false);
  const [filtro, setFiltro] = useState('');

  async function gerar() {
    setGerando(true);
    try {
      const res = await api.post('/avisos/gerar', { ideia: ideia.trim() });
      setNovo(prev => ({ ...prev, ...res.data.data }));
    } catch {
      notificar('Não foi possível gerar o aviso.', 'erro');
    }
    setGerando(false);
  }

  const carregar = useCallback(async () => {
    try {
      const res = await api.get(isMestre ? '/avisos/gerenciar' : '/avisos');
      setAvisos(res.data.data || []);
    } catch {
      notificar('Não foi possível carregar os avisos.', 'erro');
    }
  }, [isMestre]);

  useEffect(() => { carregar(); }, [carregar]);

  async function executar(acao) {
    try {
      await acao();
      await carregar();
    } catch {
      notificar('Não foi possível salvar o aviso.', 'erro');
    }
  }

  if (!isMestre && !avisos.length) return null;

  return (
    <section className="mb-8">
      <h2 style={cinzel} className="mb-3 text-[#c8a84b]">Avisos</h2>

      {isMestre && (
        <form className="mb-4 space-y-2" onSubmit={e => {
          e.preventDefault();
          executar(async () => { await api.post('/avisos', novo); setNovo(VAZIO); });
        }}>
           <div className="flex gap-2">
            <input aria-label="Ideia para a IA" placeholder="Ideia: caçar o lobo do moinho" maxLength={300}
              className={campo} value={ideia} onChange={e => setIdeia(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} />
            <button type="button" onClick={gerar} disabled={gerando || ideia.trim().length < 3}
              className="text-sm text-[#c8a84b] disabled:opacity-50">
              {gerando ? 'Gerando…' : 'Gerar'}
            </button>
          </div>
          <select aria-label="Tipo" className={campo} value={novo.tipo}
            onChange={e => setNovo({ ...novo, tipo: e.target.value })}>
            {Object.entries(TIPOS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>

          <input aria-label="Título" placeholder="Título" required maxLength={80} className={campo}
            value={novo.titulo} onChange={e => setNovo({ ...novo, titulo: e.target.value })} />

          <textarea aria-label="Texto" placeholder="Texto do aviso" required maxLength={600} className={campo}
            value={novo.texto} onChange={e => setNovo({ ...novo, texto: e.target.value })} />

          <select aria-label="Ficha vinculada" className={campo}
            value={novo.entidade_id ? `${novo.entidade_tipo}:${novo.entidade_id}` : ''}
            onChange={e => {
                const f = mundo.find(m => `${m.tipo}:${m.id}` === e.target.value);
                setNovo({ ...novo, entidade_tipo: f?.tipo ?? null, entidade_id: f ? String(f.id) : null });
            }}>
            <option value="">Sem ficha vinculada</option>
            {mundo.filter(m => !filtro || m.tipo === filtro ||
              (m.tipo === novo.entidade_tipo && String(m.id) === novo.entidade_id)
            ).map(m => (
                <option key={`${m.tipo}:${m.id}`} value={`${m.tipo}:${m.id}`}>{m.nome} · {m.tipo}</option>
            ))}
          </select>

          <input type="number" min={0} max={3650} aria-label="Prazo em dias" placeholder="Prazo em dias (opcional)"
            className={campo} value={novo.em_dias ?? ''}
            onChange={e => setNovo({ ...novo, em_dias: e.target.value === '' ? null : Number(e.target.value) })} />
          
          <button className="text-sm text-[#c8a84b] underline">Criar rascunho</button>
        </form>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {avisos.map(a => (
          <article key={a.id} className="border border-[#c8a84b30] bg-[#161410] p-4">
            <p className="text-xs uppercase tracking-widest text-[#9a8e78]">
              {TIPOS[a.tipo]}{!a.publicado && ' · rascunho'}
            </p>
            <h3 style={cinzel} className="mt-1 text-[#e1c77c]">{a.titulo}</h3>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm">{a.texto}</p>

            {a.dias_restantes != null && (
              <p className={`mt-2 text-xs ${a.dias_restantes < 0 ? 'text-[#c18078]' : 'text-[#c8a84b]'}`}>
                {a.dias_restantes < 0 ? 'Prazo encerrado'
                  : a.dias_restantes === 0 ? 'Vence hoje'
                  : `Faltam ${a.dias_restantes} dia(s)`}
              </p>
            )}

            <select aria-label="Filtrar fichas por tipo" className={campo} value={filtro}
              onChange={e => setFiltro(e.target.value)}>
              <option value="">Todos os tipos</option>
              {[...new Set(mundo.map(m => m.tipo))].map(t => <option key={t} value={t}>{t}</option>)}
            </select>

            {mundo.filter(m => m.tipo === a.entidade_tipo && String(m.id) === a.entidade_id).map(m => (
              <Link key={m.id} className="mt-2 inline-block text-xs text-[#c8a84b] underline"
                to={`${isMestre ? '/wiki' : '/enciclopedia'}?tipo=${encodeURIComponent(m.tipo)}&id=${encodeURIComponent(m.id)}`}>
                Abrir ficha · {m.nome}
              </Link>
            ))}

            {isMestre && (
              <div className="mt-3 flex gap-4 text-xs">
                <button type="button" className="text-[#c8a84b]" onClick={() => executar(() =>
                  api.put(`/avisos/${a.id}`, { ...a, publicado: !a.publicado }))}>
                  {a.publicado ? 'Recolher' : 'Publicar'}
                </button>
                <button type="button" className="text-[#c18078]" onClick={async () => {
                  if (await confirmar('Apagar este aviso?')) executar(() => api.delete(`/avisos/${a.id}`));
                }}>Apagar</button>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}