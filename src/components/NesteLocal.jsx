import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { cinzel } from '../estilos';
import { getCampanhaId } from '../utils/campanha';
import { registrosDoGancho } from '../utils/ganchosSessaoZero';
import usePolling from '../utils/usePolling';
import { notificar } from '../utils/notificar';

const link = 'text-sm text-[#c8a84b] hover:underline';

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

export default function NesteLocal({ onCarregarEncontro, podeCarregar = false, onAdicionarMonstro, onAdicionarNpc, idsEmCombate }) {
  const campanha = getCampanhaId();
  const [localId, setLocalId] = useState(undefined);
  const [dados, setDados] = useState(null);
  const [revisao, setRevisao] = useState(0);
  const [erroLocal, setErroLocal] = useState(false);
  const [carregandoEncontro, setCarregandoEncontro] = useState(null);
  const [monstros, setMonstros] = useState({ localId: null, itens: [], estado: 'ocioso', termos: 0 });
  const [qtdMonstro, setQtdMonstro] = useState(1);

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
        monstrosTexto: registro?.monsters || '',
        fixos: registro?.fixed_monsters || [],
      });
    }

    carregar();
    return () => { ativo = false; };
  }, [campanha, localId, revisao]);

  if (localId === null && !erroLocal) return null;

  const atual = dados?.localId === localId ? dados : null;
  const atualizando = Boolean(localId) && (!atual || atual.revisao !== revisao);
  const local = atual?.local;
  const hrefAtlas = `/atlas?local=${encodeURIComponent(localId || '')}`;
  const npcs = local?.npcs || [];
  const lendas = local?.lendas || [];
  const favoresPendentes = atual?.favores ?? [];

  async function carregarEncontro(id) {
    if (!onCarregarEncontro || !podeCarregar) return;
    setCarregandoEncontro(id);
    try {
      const res = await api.get(`/encontros-preparados/${id}`);
      onCarregarEncontro(res.data.data);
    } catch {
      alert('Não foi possível carregar o encontro.');
    } finally {
      setCarregandoEncontro(null);
    }
  }

  function termosDoTexto(texto) {
    return [...new Set(
      String(texto || '')
        .split(/[,;\n.]| e | ou /i)
        .map(t => t
          .replace(/\(.*?\)/g, '')
          .replace(/^\s*(\d+|um|uma|uns|umas|o|a|os|as)\s+/i, '')
          .trim()
          .toLowerCase())
        .filter(t => t.length >= 3)
    )].slice(0, 6);
  }

  async function buscarNoBestiario(termo) {
    const palavras = termo.split(/\s+/).filter(p => p.length >= 4);
    const tentativas = [...new Set([termo, ...palavras].map(t => t.replace(/s$/, '')))].slice(0, 3);
    for (const t of tentativas) {
      try {
        const res = await api.get(`/bestiary?name=${encodeURIComponent(t)}`);
        const achado = (res.data.data || [])[0];
        if (achado) return achado;
      } catch { /* tenta a próxima */ }
    }
    return null;
  }

  async function sugerirMonstros() {
    setMonstros({ localId, itens: [], estado: 'buscando', termos: 0 });
    try {
      const termos = termosDoTexto(atual?.monstrosTexto);
      const achados = await Promise.all(termos.map(buscarNoBestiario));
      const vistos = new Set();
      const itens = [];
      for (const m of achados) {
        if (m && !vistos.has(m.id)) { vistos.add(m.id); itens.push(m); }
      }
      setMonstros({ localId, itens, estado: 'pronto', termos: termos.length });
    } catch {
      setMonstros({ localId, itens: [], estado: 'erro', termos: 0 });
    }
  }

  function adicionarAoCombate(m) {
    if (!onAdicionarMonstro) return;
    onAdicionarMonstro({ nome: m.name, hp: m.hp, dex: m.dex, qtd: qtdMonstro });
    notificar(`${qtdMonstro}× ${m.name} no combate.`, 'sucesso');
  }

  async function salvarFixos(lista) {
    const anterior = dados?.fixos;
    setDados(d => d && ({ ...d, fixos: lista }));
    try {
      await api.patch(`/locations/${localId}`, { fixed_monsters: lista });
    } catch (e) {
      setDados(d => d && ({ ...d, fixos: anterior }));
      notificar(e.response?.data?.detail || 'Erro ao salvar os monstros do local.', 'erro');
    }
  }

  function fixarMonstro(m) {
    const fixos = atual?.fixos || [];
    if (fixos.some(f => f.id === m.id)) return;
    salvarFixos([...fixos, { id: m.id, name: m.name, hp: m.hp, cr: m.cr, dex: m.dex ?? null }]);
  }

  function desafixarMonstro(id) {
    salvarFixos((atual?.fixos || []).filter(f => f.id !== id));
  }

  return (
    <section className="mb-4 rounded-sm border border-[#c8a84b30] bg-[#161410] p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p style={cinzel} className="text-xs tracking-[3px] text-[#c8a84b]">NESTE LOCAL</p>
          {local && (
            <h2 style={cinzel} className="mt-1 text-lg text-[#e8e0d0]">{local.nome}</h2>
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
                <span key={encontro.id} className="inline-flex max-w-full items-stretch">
                  <Link
                    to={`/sessao?encontro=${encodeURIComponent(encontro.id)}`}
                    className="max-w-full break-words rounded-l-sm border border-[#c8a84b40]
                              px-3 py-1.5 text-sm text-[#e1c77c] hover:bg-[#c8a84b15]"
                  >
                    {encontro.titulo}
                  </Link>
                  <button
                    type="button"
                    disabled={!podeCarregar || carregandoEncontro === encontro.id}
                    onClick={() => carregarEncontro(encontro.id)}
                    title={podeCarregar ? 'Carregar no combate' : 'Já há monstros no combate'}
                    className="rounded-r-sm border border-l-0 border-[#c8a84b40] px-2 text-xs
                              text-[#e1c77c] hover:bg-[#c8a84b15] disabled:opacity-40"
                  >
                    {carregandoEncontro === encontro.id ? '…' : '⚔'}
                  </button>
                </span>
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
                <li key={npc.id} className="flex items-center justify-between gap-2">
                  <Link to={`/mestre?aba=npcs#npc-${npc.id}`} className={link}>
                    {npc.nome}
                  </Link>
                  {onAdicionarNpc && (
                    <button
                      type="button"
                      disabled={idsEmCombate?.has(String(npc.id))}
                      onClick={() => onAdicionarNpc(npc.id)}
                      className="rounded-sm border border-[#c8a84b30] px-2 py-0.5 text-xs text-[#c8a84b]
                                hover:bg-[#c8a84b10] disabled:opacity-40"
                    >
                      {idsEmCombate?.has(String(npc.id)) ? 'No combate' : '+ combate'}
                    </button>
                  )}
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
                    to="/sessao#ganchos"
                    state={{ personagemGancho: gancho.personagemId }}
                    className={link}
                  >
                    {gancho.nome} · {gancho.npc}
                  </Link>
                  <p className="break-words text-sm text-[#9a8e78]">{gancho.texto}</p>
                </li>
              ))}
            </ListaLocal>

            <section className="min-w-0 border-t border-[#c8a84b20] pt-3 sm:col-span-2">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <h3 style={cinzel} className="text-xs text-[#c8a84b]">Monstros do local</h3>
                <button
                  type="button"
                  onClick={sugerirMonstros}
                  disabled={monstros.localId === localId && monstros.estado === 'buscando'}
                  className="rounded-sm border border-[#c8a84b30] px-2 py-0.5 text-xs text-[#c8a84b]
                            hover:bg-[#c8a84b10] disabled:opacity-50"
                >
                  {monstros.localId === localId && monstros.estado === 'buscando'
                    ? 'Buscando…' : 'Sugerir do bestiário'}
                </button>
                <label className="ml-auto flex items-center gap-1 text-xs text-[#9a8e78]">
                  Qtd
                  <input
                    type="number" min={1} max={20} value={qtdMonstro}
                    onChange={e => setQtdMonstro(Math.min(20, Math.max(1, Number(e.target.value) || 1)))}
                    className="w-12 rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-1 py-0.5 text-center text-[#c8a84b]"
                  />
                </label>
              </div>

              {(atual?.fixos || []).length > 0 && (
                <ul className="mb-2 flex flex-wrap gap-2">
                  {atual.fixos.map(m => (
                    <li key={m.id} className="inline-flex items-stretch">
                      <button
                        type="button"
                        onClick={() => adicionarAoCombate(m)}
                        className="rounded-l-sm border border-[#c8a84b40] px-3 py-1.5 text-left text-sm
                                  text-[#e1c77c] hover:bg-[#c8a84b15]"
                      >
                        📌 {m.name}{' '}
                        <span className="text-xs text-[#9a8e78]">CR {m.cr} · HP {m.hp}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => desafixarMonstro(m.id)}
                        title="Desafixar"
                        aria-label={`Desafixar ${m.name}`}
                        className="rounded-r-sm border border-l-0 border-[#c8a84b40] px-2 text-xs
                                  text-[#9a8e78] hover:bg-[#c8a84b15] hover:text-red-400"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {monstros.localId === localId && monstros.estado === 'erro' && (
                <p className="text-sm text-red-400">Não foi possível buscar os monstros.</p>
              )}
              {monstros.localId === localId && monstros.estado === 'pronto' && monstros.itens.length === 0 && (
                <p className="text-sm text-[#9a8e78]">
                  {monstros.termos === 0
                    ? 'Este local não tem texto de monstros.'
                    : 'Nenhum monstro do bestiário bate com o texto deste local.'}
                </p>
              )}
              {monstros.localId === localId && monstros.itens.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {monstros.itens.map(m => (
                    <li key={m.id} className="inline-flex items-stretch">
                      <button
                        type="button"
                        onClick={() => adicionarAoCombate(m)}
                        className="rounded-l-sm border border-[#c8a84b40] px-3 py-1.5 text-left text-sm
                                  text-[#e1c77c] hover:bg-[#c8a84b15]"
                      >
                        + {m.name}{' '}
                        <span className="text-xs text-[#9a8e78]">CR {m.cr} · HP {m.hp}</span>
                      </button>
                      <button
                        type="button"
                        disabled={(atual?.fixos || []).some(f => f.id === m.id)}
                        onClick={() => fixarMonstro(m)}
                        title="Fixar neste local"
                        aria-label={`Fixar ${m.name}`}
                        className="rounded-r-sm border border-l-0 border-[#c8a84b40] px-2 text-xs
                                  text-[#e1c77c] hover:bg-[#c8a84b15] disabled:opacity-40"
                      >
                        📌
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </details>
      </div>
    )}
  </section>
  );
}