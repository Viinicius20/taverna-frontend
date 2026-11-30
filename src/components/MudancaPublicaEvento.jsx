import { useState } from 'react';
import api from '../services/api';
import { confirmar, notificar } from '../utils/notificar';

const campo = 'w-full rounded-sm border border-[#c8a84b25] bg-[#0f0e0c] px-2 py-2 text-sm';
const botao = 'rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#c8a84b] ' +
  'hover:bg-[#c8a84b10] disabled:opacity-40';

export default function MudancaPublicaEvento({ evento, campanha, onMudou }) {
  const [form, setForm] = useState(null);
  const [locais, setLocais] = useState([]);
  const [ocupado, setOcupado] = useState(false);
  const publicada = Boolean(evento.mudanca_publicada_em);
  const rota = `/world-events/${evento.id}/mudanca-publica`;

  async function abrir() {
    if (ocupado) return;
    setOcupado(true);
    try {
      const res = await api.get(`/locations/${campanha}`);
      setLocais(res.data.data || []);
      setForm({
        titulo: evento.mudanca_titulo || '',
        texto: evento.mudanca_texto || '',
        local_id: evento.mudanca_local_id || '',
        usar_encontros: Boolean(evento.mudanca_usar_encontros),
      });
    } catch {
      notificar('Não foi possível carregar os locais.', 'erro');
    } finally {
      setOcupado(false);
    }
  }

  async function publicar(e) {
    e.preventDefault();
    if (ocupado || !form.titulo.trim() || !form.texto.trim()) return;
    setOcupado(true);
    try {
      await api.put(rota, {
        ...form,
        titulo: form.titulo.trim(),
        texto: form.texto.trim(),
        local_id: form.local_id || null,
      });
      setForm(null);
      await onMudou();
      notificar('Mudança publicada.', 'sucesso');
    } catch (erro) {
      const detalhe = erro.response?.data?.detail;
      notificar(typeof detalhe === 'string' ? detalhe : 'Não foi possível publicar.', 'erro');
    } finally {
      setOcupado(false);
    }
  }

  async function retirar() {
    if (ocupado || !(await confirmar('Retirar esta mudança do Atlas e do Diário?'))) return;
    setOcupado(true);
    try {
      await api.delete(rota);
      await onMudou();
      notificar('Publicação retirada.', 'sucesso');
    } catch {
      notificar('Não foi possível retirar a publicação.', 'erro');
    } finally {
      setOcupado(false);
    }
  }

  if (!form) {
    return (
      <div className="space-y-2 border-t border-[#c8a84b20] pt-3">
        {publicada && (
          <p className="text-sm text-[#9a8e78]">Publicado · {evento.mudanca_titulo}</p>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={abrir} disabled={ocupado} className={botao}>
            {publicada ? 'Editar publicação' : 'Publicar mudança'}
          </button>
          {publicada && (
            <button type="button" onClick={retirar} disabled={ocupado}
              className="text-xs text-[#c18078] hover:underline">
              Retirar publicação
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={publicar} className="space-y-3 border-t border-[#c8a84b20] pt-3">
      <fieldset disabled={ocupado} className="space-y-3">
        <label className="block text-sm">
          Título público
          <input required maxLength={120} value={form.titulo} className={campo}
            onChange={e => setForm(prev => ({ ...prev, titulo: e.target.value }))} />
        </label>

        <label className="block text-sm">
          O que mudou no mundo?
          <textarea required rows={3} maxLength={1500} value={form.texto} className={campo}
            onChange={e => setForm(prev => ({ ...prev, texto: e.target.value }))} />
        </label>

        <label className="block text-sm">
          Local no Atlas
          <select value={form.local_id} className={campo}
            onChange={e => setForm(prev => ({ ...prev, local_id: e.target.value }))}>
            <option value="">Sem local · aparece só no Diário</option>
            {locais.map(local => <option key={local.id} value={local.id}>{local.name}</option>)}
          </select>
        </label>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.usar_encontros}
            onChange={e => setForm(prev => ({ ...prev, usar_encontros: e.target.checked }))} />
          Usar como contexto nos encontros aleatórios
        </label>

        <div className="flex gap-2">
          <button type="submit" className={botao}>Publicar para o grupo</button>
          <button type="button" className={botao} onClick={() => setForm(null)}>Cancelar</button>
        </div>
      </fieldset>
    </form>
  );
}