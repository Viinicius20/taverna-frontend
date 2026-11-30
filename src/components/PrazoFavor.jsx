import { useState } from 'react';
import api from '../services/api';
import { notificar } from '../utils/notificar';

const botao = 'rounded-sm border border-[#c8a84b30] px-2 py-1 text-xs text-[#c8a84b] disabled:opacity-40';

export default function PrazoFavor({ campanha, vinculo, onMudou }) {
  const [aberto, setAberto] = useState(false);
  const [dias, setDias] = useState('7');
  const [salvando, setSalvando] = useState(false);
  const temPrazo = vinculo.favor_data_alvo != null;

  async function salvar(acao) {
    if (salvando) return;

    const emDias = Number(dias);
    if (acao === 'definir' && (!Number.isInteger(emDias) || emDias < 1 || emDias > 36500)) {
      notificar('Informe um número inteiro de dias entre 1 e 36500.', 'erro');
      return;
    }

    setSalvando(true);
    try {
      await api.put(`/relacoes/${campanha}/${vinculo.id}/prazo-favor`, {
        acao,
        ...(acao === 'definir' ? { em_dias: emDias } : {}),
      });
      setAberto(false);
      await onMudou();
    } catch (e) {
      const detalhe = e.response?.data?.detail;
      notificar(typeof detalhe === 'string' ? detalhe : 'Não foi possível atualizar o prazo.', 'erro');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
      {temPrazo && (
        <span className="text-[#9a8e78]">
          {vinculo.favor_cumprido ? '✓ Favor cumprido' : `Prazo · Dia ${vinculo.favor_data_alvo + 1}`}
        </span>
      )}

      {aberto ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={e => { e.preventDefault(); salvar('definir'); }}
        >
          <label className="flex items-center gap-2">
            Daqui a
            <input
              type="number" min={1} max={36500} step={1} required
              value={dias} onChange={e => setDias(e.target.value)}
              className="w-20 rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-2 py-1"
            />
            dias
          </label>
          <button type="submit" className={botao} disabled={salvando}>Salvar</button>
          <button type="button" className={botao} disabled={salvando}
            onClick={() => setAberto(false)}>Cancelar</button>
        </form>
      ) : (
        <>
          <button type="button" className={botao} disabled={salvando}
            onClick={() => setAberto(true)}>
            {temPrazo ? 'Reagendar' : 'Definir prazo'}
          </button>
          {temPrazo && !vinculo.favor_cumprido && (
            <button type="button" className={botao} disabled={salvando}
              onClick={() => salvar('cumprir')}>Marcar cumprido</button>
          )}
          {temPrazo && (
            <button type="button" className="text-[#c18078] hover:underline"
              disabled={salvando} onClick={() => salvar('remover')}>
              Remover prazo
            </button>
          )}
        </>
      )}
    </div>
  );
}