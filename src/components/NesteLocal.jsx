import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { cinzel } from '../estilos';
import { getCampanhaId } from '../utils/campanha';
import { registrosDoGancho } from '../utils/ganchosSessaoZero';
import usePolling from '../utils/usePolling';
import { notificar } from '../utils/notificar';
import MixSom, { resumoMix } from './MixSom';

const link = 'text-sm text-[#c8a84b] hover:underline';
const inputSom = 'w-full rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-2 py-1 text-xs text-[#e1c77c] placeholder:text-[#8a7e68] focus:outline-none focus:border-[#c8a84b60]';

function ListaLocal({ titulo, vazia, children }) {
  return (
    <section className="min-w-0 border-t border-[#c8a84b20] pt-3">
      <h3 style={cinzel} className="mb-2 text-xs text-[#c8a84b]">{titulo}</h3>
      {vazia ? (
        <p className="text-sm text-[#9a8e78]">Nada registrado aqui.</p>
      ) : (
        <ul className="space-y-2">{children}</ul>
      )}
    </section>
  );
}

export default function NesteLocal({ combateAtivo = false }) {
  const campanha = getCampanhaId();
  const [localId, setLocalId] = useState(undefined);
  const [dados, setDados] = useState(null);
  const [revisao, setRevisao] = useState(0);
  const [erroLocal, setErroLocal] = useState(false);

  usePolling(() => {
    api.get(`/campanha-local/${campanha}`)
      .then(res => {
        setLocalId(res.data?.data ?? null);
        setErroLocal(false);
      })
      .catch(() => setErroLocal(true));
  }, 15000);

  useEffect(() => {
    if (!localId) return;
    let ativo = true;

    async function carregar() {
      const [atlas, encontros, mural, respostas, favores, locais] = await Promise.allSettled([
        api.get(`/atlas-mestre/${campanha}`),
        api.get('/encontros-preparados', { params: { local_id: localId } }),
        api.get('/rumores/mural'),
        api.get(`/sessao-zero/campanha/${campanha}/respostas`),
        api.get(`/relacoes/${campanha}/favores-pendentes`),
        api.get(`/locations/${campanha}`),
      ]);

      if (!ativo) return;

      const pins = atlas.status === 'fulfilled' ? atlas.value.data.data?.pins || [] : [];
      const local = pins.find(pin => String(pin.id) === String(localId));
      const npcs = local?.npcs || [];
      const idsNpcs = new Set(npcs.map(npc => String(npc.id)));
      const npcsDoLocal = new Map(
        npcs.map(npc => [`/mestre?aba=npcs#npc-${npc.id}`, npc])
      );
      const ganchos = [];

      if (respostas.status === 'fulfilled') {
        for (const personagem of respostas.value.data.data || []) {
          for (const [campo, texto] of Object.entries(personagem.respostas || {})) {
            if (!texto) continue;
            const registros = registrosDoGancho({ personagemId: personagem.id, campo });
            const npc = registros.map(rota => npcsDoLocal.get(rota)).find(Boolean);
            if (npc) {
              ganchos.push({
                chave: `${personagem.id}:${campo}`,
                personagemId: personagem.id,
                nome: personagem.nome,
                texto,
                npc: npc.nome,
              });
            }
          }
        }
      }

      const registro = locais.status === 'fulfilled'
        ? (locais.value.data.data || []).find(l => String(l.id) === String(localId))
        : null;

      setDados({
        localId,
        revisao,
        local,
        ganchos,
        encontros: encontros.status === 'fulfilled' ? encontros.value.data.data || [] : [],
        rumores: mural.status === 'fulfilled'
          ? (mural.value.data.data || []).filter(r => String(r.local_id) === String(localId))
          : [],
        incompleto: [atlas, encontros, mural, respostas].some(r => r.status === 'rejected'),
        favores: favores.status === 'fulfilled'
        ? (favores.value.data.data || []).filter(favor => idsNpcs.has(String(favor.npc_id)))
        : [],
        som: {
          exploracao: registro?.sound_explore || '',
          combate: registro?.sound_combat || '',
          mix: registro?.sound_mix || {},
        },
      });
    }

    carregar();
    return () => { ativo = false; };
  }, [campanha, localId, revisao]);

  const [fimCombate, setFimCombate] = useState(false);
  const [inicioCombate, setInicioCombate] = useState(false);
  const estavaEmCombate = useRef(false);

  useEffect(() => {
    if (combateAtivo && !estavaEmCombate.current) setInicioCombate(true);
    if (!combateAtivo) setInicioCombate(false);
    if (estavaEmCombate.current && !combateAtivo) setFimCombate(true);
    if (combateAtivo) setFimCombate(false);
    estavaEmCombate.current = combateAtivo;
  }, [combateAtivo]);

  useEffect(() => {
    if (!inicioCombate) return;
    const t = setTimeout(() => setInicioCombate(false), 20000);
    return () => clearTimeout(t);
  }, [inicioCombate]);

  if (localId === null && !erroLocal) return null;

  const atual = dados?.localId === localId ? dados : null;
  const atualizando = Boolean(localId) && (!atual || atual.revisao !== revisao);
  const local = atual?.local;
  const hrefAtlas = `/atlas?local=${encodeURIComponent(localId || '')}`;
  const npcs = local?.npcs || [];
  const lendas = local?.lendas || [];
  const favoresPendentes = atual?.favores ?? [];

  async function salvarSom(campo, chave, valor) {
    const limpo = valor.trim();
    if (limpo === (atual?.som?.[chave] || '')) return;
    const anterior = dados?.som;
    setDados(d => d && ({ ...d, som: { ...d.som, [chave]: limpo } }));
    try {
      await api.patch(`/locations/${localId}`, { [campo]: limpo || null });
      notificar('Som salvo.', 'sucesso');
    } catch (e) {
      setDados(d => d && ({ ...d, som: anterior }));
      notificar(e.response?.data?.detail || 'Erro ao salvar o som.', 'erro');
    }
  }

  async function salvarMix(modo, valor) {
    const anterior = dados?.som;
    const mix = { ...(atual?.som?.mix || {}), [modo]: valor };
    setDados(d => d && ({ ...d, som: { ...d.som, mix } }));
    try {
      await api.patch(`/locations/${localId}`, { sound_mix: mix });
      notificar('Mix salvo.', 'sucesso');
    } catch (e) {
      setDados(d => d && ({ ...d, som: anterior }));
      notificar(e.response?.data?.detail || 'Erro ao salvar o mix.', 'erro');
    }
  }

  return (
    <section className="mb-4 rounded-sm border border-[#c8a84b30] bg-[#161410] p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p style={cinzel} className="text-xs tracking-[3px] text-[#c8a84b]">NESTE LOCAL</p>
          {local && (
            <h2 style={cinzel} className="mt-1 text-lg text-[#e8e0d0]">{local.nome}</h2>
          )}
          {atual && (
            <div key={localId} className="mt-2 grid gap-2 sm:grid-cols-2">
              <label className="flex items-center gap-2">
                <span aria-hidden="true">🎵</span>
                <input
                  defaultValue={atual.som?.exploracao || ''}
                  placeholder="Preset de sons: exploração (nome no TableTone)"
                  maxLength={60}
                  onBlur={e => salvarSom('sound_explore', 'exploracao', e.target.value)}
                  className={inputSom}
                />
              </label>
              <label className="flex items-center gap-2">
                <span aria-hidden="true">⚔</span>
                <input
                  defaultValue={atual.som?.combate || ''}
                  placeholder="Preset de sons: combate (nome no TableTone)"
                  maxLength={60}
                  onBlur={e => salvarSom('sound_combat', 'combate', e.target.value)}
                  className={inputSom}
                />
              </label>
            </div>
          )}
          {atual && (
            <details key={`mix-${localId}`} className="mt-2 rounded-sm border border-[#c8a84b25]">
              <summary className="cursor-pointer px-3 py-2 text-xs text-[#e1c77c] hover:bg-[#c8a84b10]">
                Mix de som (referência)
              </summary>
              <div className="grid gap-3 border-t border-[#c8a84b20] p-3 sm:grid-cols-2">
                <MixSom key={`${localId}-e`} titulo="EXPLORAÇÃO"
                  valor={atual.som?.mix?.explore} onSalvar={v => salvarMix('explore', v)} />
                <MixSom key={`${localId}-c`} titulo="COMBATE"
                  valor={atual.som?.mix?.combat} onSalvar={v => salvarMix('combat', v)} />
              </div>
            </details>
          )}
        </div>
        <div className="flex items-center gap-3">
          {local && <Link to={hrefAtlas} className={link}>Ver no Atlas</Link>}
          {localId && (
            <button
              type="button"
              disabled={atualizando}
              onClick={() => setRevisao(n => n + 1)}
              className="rounded-sm border border-[#c8a84b30] px-3 py-1 text-xs
                         text-[#c8a84b] hover:bg-[#c8a84b10] disabled:opacity-50"
            >
              {atualizando ? 'Atualizando…' : 'Atualizar'}
            </button>
          )}
        </div>
      </div>

      {atual && inicioCombate && (
        <p role="status" className="mt-2 flex items-center justify-between gap-2 rounded-sm border border-[#b0705060] bg-[#b0705015] px-3 py-1.5 text-xs text-[#e5a078]">
          <span>
            ⚔ Combate: clima <strong>Action</strong>
            {atual.som?.combate ? <> · preset <strong>{atual.som.combate}</strong></> : ''}
            {resumoMix(atual.som?.mix?.combat) ? <> · {resumoMix(atual.som.mix.combat)}</> : ''}
          </span>
          <button type="button" onClick={() => setInicioCombate(false)} className="text-[#e5a078] hover:underline">ok</button>
        </p>
      )}
      {atual && fimCombate && (
        <p role="status" className="mt-2 flex items-center justify-between gap-2 rounded-sm border border-[#c8a84b40] bg-[#c8a84b10] px-3 py-1.5 text-xs text-[#e1c77c]">
          <span>
            Combate encerrado: toque 🏅 <strong>Vitória</strong> ou 💀 <strong>Derrota</strong> antes de sair do Action
            {atual.som?.exploracao ? <>, depois carregue o preset <strong>{atual.som.exploracao}</strong></> : ''}
            {resumoMix(atual.som?.mix?.explore) ? <> ({resumoMix(atual.som.mix.explore)})</> : ''}
          </span>
          <button type="button" onClick={() => setFimCombate(false)} className="text-[#c8a84b] hover:underline">ok</button>
        </p>
      )}

      {erroLocal && (
        <p role="status" className="mb-2 text-sm text-red-400">
          Não foi possível verificar o local atual do grupo.
        </p>
      )}
      {!erroLocal && (localId === undefined || (!atual && localId)) && (
        <p className="text-sm text-[#9a8e78]">Carregando o local do grupo…</p>
      )}

      {atual?.incompleto && (
        <p role="status" className="mb-3 text-sm text-[#9a8e78]">
          Parte do conteúdo não carregou. Tente atualizar.
        </p>
      )}
      {atual && !local && !atual.incompleto && (
        <p className="text-sm text-[#9a8e78]">O local atual não foi encontrado no Atlas.</p>
      )}

      {favoresPendentes.length > 0 && (
        <ListaLocal titulo="Favores pendentes">
          {favoresPendentes.map(favor => (
            <li key={favor.id}>
              <Link to={`/relacoes#vinculo-${favor.id}`} className={link}>
                {favor.titulo}
              </Link>
              <p className="text-xs text-[#9a8e78]">
                {favor.data} · {favor.faltam < 0
                  ? 'Vencido'
                  : favor.faltam === 0 ? 'Vence hoje' : `Faltam ${favor.faltam} dia(s)`}
              </p>
            </li>
          ))}
        </ListaLocal>
      )}

      {atual && (
        <div className="space-y-3">
          {atual.encontros.length > 0 && (
            <section className="flex flex-wrap items-center gap-2 border-t border-[#c8a84b20] pt-3">
              <h3 style={cinzel} className="mr-1 text-xs text-[#b5a78e]">
                Encontros preparados
              </h3>

              {atual.encontros.map(encontro => (
                <Link
                  key={encontro.id}
                  to={`/mestre?aba=painel&encontro=${encodeURIComponent(encontro.id)}`}
                  className="max-w-full break-words rounded-sm border border-[#c8a84b40]
                            px-3 py-1.5 text-sm text-[#e1c77c] hover:bg-[#c8a84b15]"
                >
                  {encontro.titulo}
                </Link>
              ))}
            </section>
          )}

          <details
            key={localId}
            className="group rounded-sm border border-[#c8a84b25] bg-[#0f0e0c]"
          >
            <summary
              className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2
                        px-3 py-2 text-sm text-[#e1c77c] hover:bg-[#c8a84b10]
                        [&::-webkit-details-marker]:hidden"
            >
              <span>Ver detalhes do local</span>

              <span className="ml-auto flex items-center gap-2">
                {atual.favores?.some(favor => favor.faltam <= 0) && (
                  <span className="text-xs text-[#e5a078]">
                    {atual.favores.some(favor => favor.faltam < 0)
                      ? 'Há favor vencido'
                      : 'Há favor que vence hoje'}
                  </span>
                )}
                <span aria-hidden="true" className="transition-transform group-open:rotate-90">
                  ›
                </span>
              </span>
            </summary>

            <div className="grid gap-4 border-t border-[#c8a84b20] p-3 sm:grid-cols-2">

          <ListaLocal titulo="NPCs do local" vazia={!npcs.length}>
            {npcs.map(npc => (
              <li key={npc.id}>
                <Link to={`/mestre?aba=npcs#npc-${npc.id}`} className={link}>
                  {npc.nome}
                </Link>
              </li>
            ))}
          </ListaLocal>

          <ListaLocal titulo="Rumores anotados" vazia={!atual.rumores.length}>
            {atual.rumores.map(rumor => (
              <li key={rumor.id} className="text-sm">
                <p className="break-words italic">“{rumor.texto}”</p>
                <p className="text-xs text-[#9a8e78]">— {rumor.fonte}</p>
              </li>
            ))}
            {!!atual.rumores.length && (
              <li><Link to="/quadro" className={link}>Abrir Quadro de Rumores</Link></li>
            )}
          </ListaLocal>

          <ListaLocal titulo="Lendas do local" vazia={!lendas.length}>
            {lendas.map(lenda => (
              <li key={lenda.id}>
                <Link to={hrefAtlas} className={link}>{lenda.titulo}</Link>
                <span className="ml-2 text-xs text-[#9a8e78]">
                  {!lenda.ativa ? 'Inativa' : lenda.descoberta ? 'Descoberta' : '? Por descobrir'}
                </span>
              </li>
            ))}
          </ListaLocal>

          <ListaLocal titulo="Ganchos pessoais" vazia={!atual.ganchos.length}>
            {atual.ganchos.map(gancho => (
              <li key={gancho.chave}>
                <Link
                  to="/mestre?aba=sessao#ganchos"
                  state={{ personagemGancho: gancho.personagemId }}
                  className={link}
                >
                  {gancho.nome} · {gancho.npc}
                </Link>
                <p className="break-words text-sm text-[#9a8e78]">{gancho.texto}</p>
              </li>
            ))}
          </ListaLocal>
        </div>
      </details>
    </div>
  )}
  </section>
  );
}