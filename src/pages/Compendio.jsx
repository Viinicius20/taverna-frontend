import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { cinzel, crimson } from '../estilos';
import api from '../services/api';
import CreditoSRD from '../components/CreditoSRD';

function ResultadosSrd({ edicao, termo }) {
  const [resultado, setResultado] = useState(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;

    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get('/compendio/srd', {
          params: { edicao, q: termo },
        });
        if (ativo) setResultado(data);
      } catch {
        if (ativo) setErro(true);
      }
    }, 250);

    return () => {
      ativo = false;
      clearTimeout(timer);
    };
  }, [edicao, termo]);

  return (
    <section className="mt-6 space-y-2 border-t border-[#c8a84b20] pt-4">
      <h2 style={cinzel} className="text-[#e1c77c]">No SRD oficial</h2>
      {erro && <p role="alert">Não foi possível buscar no SRD.</p>}
      {!erro && !resultado && <p role="status">Buscando no SRD…</p>}
      {resultado?.data.length === 0 && (
        <p className="text-sm text-[#a09880]">
          Nenhuma página encontrada. Tente o nome em inglês.
        </p>
      )}

      {resultado?.data.map(pagina => (
        <details
          key={pagina.pagina}
          className="rounded-sm border border-[#c8a84b25] bg-[#161410]"
        >
          <summary className="cursor-pointer px-4 py-3 text-sm text-[#e1c77c]">
            {resultado.fonte.nome} · Página {pagina.pagina}
          </summary>
          <div className="space-y-3 border-t border-[#c8a84b20] px-4 py-3">
            <a
              href={`${resultado.fonte.url.split('#')[0]}#page=${pagina.pagina}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-[#c8a84b] hover:underline"
            >
              Abrir página no PDF oficial ↗
            </a>
            <p lang="en" className="whitespace-pre-line text-sm leading-relaxed">
              {pagina.texto}
            </p>
          </div>
        </details>
      ))}
    </section>
  );
}

function CompararRegra({ slug, edicao, descricao }) {
  const outraEdicao = edicao === '2024' ? '2014' : '2024';
  const [aberto, setAberto] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    let ativo = true;

    api.get('/compendio', {
      params: { edicao: outraEdicao, slug, limite: 1 },
    }).then(({ data }) => {
      if (ativo) setResultado(data);
    }).catch(() => {
      if (ativo) setErro(true);
    });

    return () => { ativo = false; };
  }, [aberto, outraEdicao, slug]);

  function alternar() {
    setResultado(null);
    setErro(false);
    setAberto(!aberto);
  }

  const regra = resultado?.data?.[0];

  return (
    <div className="space-y-3">
      <div className={aberto ? 'grid gap-4 sm:grid-cols-2' : ''}>
        <div className="space-y-2">
          {aberto && <p style={cinzel} className="text-sm text-[#e1c77c]">{edicao}</p>}
          <p className="leading-relaxed">{descricao}</p>
        </div>

        {aberto && (
          <div className="space-y-2 border-t border-[#c8a84b20] pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
            <p style={cinzel} className="text-sm text-[#e1c77c]">
              {outraEdicao}{regra && ` · ${regra.nome}`}
            </p>
            {erro && <p role="alert">Não foi possível carregar a outra edição.</p>}
            {!erro && !resultado && <p role="status">Carregando…</p>}
            {resultado && !regra && (
              <p className="text-[#b5a78e]">Sem cartão cadastrado em {outraEdicao}.</p>
            )}
            {regra && (
              <>
                <p className="leading-relaxed">{regra.descricao}</p>
                {regra.fonte_livro ? (
                  <p className="text-xs text-[#a09880]">Fonte · {regra.fonte_livro}</p>
                ) : resultado.fonte?.url && (
                  <a href={resultado.fonte.url} target="_blank" rel="noopener noreferrer"
                    className="text-xs text-[#c8a84b] hover:underline">
                    {resultado.fonte.nome}{regra.secao_fonte && ` · ${regra.secao_fonte}`}
                  </a>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <button type="button" aria-expanded={aberto} onClick={alternar}
        className="rounded-sm border border-[#c8a84b40] px-3 py-1.5 text-xs text-[#e1c77c] hover:bg-[#c8a84b15]">
        {aberto ? 'Fechar comparação' : `Comparar com ${outraEdicao}`}
      </button>
    </div>
  );
}

function OraculoRegras({ edicao, assuntoInicial = '' }) {
  const [assunto, setAssunto] = useState(assuntoInicial);
  const [pergunta, setPergunta] = useState('');
  const [resultado, setResultado] = useState(null);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function perguntar(e) {
    e.preventDefault();
    if (enviando || assunto.trim().length < 2 || pergunta.trim().length < 5) return;

    setEnviando(true);
    setResultado(null);
    setErro('');

    try {
      const { data } = await api.post('/compendio/oraculo', {
        edicao,
        assunto: assunto.trim(),
        pergunta: pergunta.trim(),
      });
      setResultado(data);
    } catch (e) {
      const detalhe = e.response?.data?.detail;
      setErro(typeof detalhe === 'string' ? detalhe : 'Não foi possível consultar o Oráculo.');
    } finally {
      setEnviando(false);
    }
  }

  const campo =
    'w-full rounded-sm border border-[#c8a84b30] bg-[#0f0e0c] px-3 py-2 text-sm';

  return (
    <details className="mb-6 rounded-sm border border-[#c8a84b25] bg-[#161410]"
    open={Boolean(assuntoInicial)}
    >
      <summary style={cinzel} className="cursor-pointer px-4 py-3 text-[#e1c77c]">
        Oráculo de Regras · {edicao}
      </summary>

      <form onSubmit={perguntar} className="space-y-3 border-t border-[#c8a84b20] p-4">
        <label className="block text-sm">
          Regras ou magias
          <input
            className={`${campo} mt-1`}
            value={assunto}
            onChange={e => setAssunto(e.target.value)}
            placeholder="Ex.: Hex + Rajada de Golpes"
            minLength={2}
            maxLength={80}
            required
          />
        </label>

        <label className="block text-sm">
          Pergunta
          <textarea
            className={`${campo} mt-1`}
            value={pergunta}
            onChange={e => setPergunta(e.target.value)}
            placeholder="Ex.: Posso usar sem fazer a ação Atacar?"
            rows={2}
            minLength={5}
            maxLength={500}
            required
          />
        </label>

        <button
          type="submit"
          disabled={enviando}
          className="rounded-sm bg-[#c8a84b] px-3 py-2 text-xs font-bold text-[#161410] disabled:opacity-50"
        >
          {enviando ? 'Consultando…' : 'Perguntar'}
        </button>

        {erro && <p role="alert" className="text-sm text-red-300">{erro}</p>}

        {resultado && (
          <div role="status" className="space-y-3 border-t border-[#c8a84b20] pt-3">
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{resultado.resposta}</p>
            <ul className="flex flex-wrap gap-3 text-xs text-[#c8a84b]">
              {resultado.referencias.map(ref => (
                <li key={ref.pagina}>
                  <a href={ref.url} target="_blank" rel="noopener noreferrer"
                    className="hover:underline">
                    {ref.nome} · Página {ref.pagina} ↗
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </form>
    </details>
  );
}

const CLASSES_COM_MAGIA = [
  ['Bard', 'Bardo'], ['Cleric', 'Clérigo'], ['Druid', 'Druida'],
  ['Paladin', 'Paladino'], ['Ranger', 'Patrulheiro'], ['Sorcerer', 'Feiticeiro'],
  ['Warlock', 'Bruxo'], ['Wizard', 'Mago'],
];

function ListaMagias({ classe, nivel, termo }) {
  const [magias, setMagias] = useState(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get('/compendio/magias', {
          params: { classe, nivel, q: termo, limite: 100 },
        });
        if (ativo) setMagias(data.data);
      } catch {
        if (ativo) setErro(true);
      }
    }, 250);

    return () => {
      ativo = false;
      clearTimeout(timer);
    };
  }, [classe, nivel, termo]);

  if (erro) return <p role="alert">Não foi possível carregar as magias.</p>;
  if (!magias) return <p role="status">Carregando magias…</p>;
  if (!magias.length) return <p className="text-sm text-[#a09880]">Nenhuma magia encontrada.</p>;

  return magias.map(magia => (
    <details key={magia.id} className="rounded-sm border border-[#c8a84b25] bg-[#161410]">
      <summary className="cursor-pointer px-4 py-2 text-sm text-[#e1c77c]">{magia.name}</summary>
      <div className="space-y-2 border-t border-[#c8a84b20] px-4 py-3 text-sm">
        <p className="text-xs text-[#a09880]">
          {[magia.school, magia.range, magia.duration, magia.components].filter(Boolean).join(' · ')}
        </p>
        <p className="whitespace-pre-line leading-relaxed">{magia.description}</p>
      </div>
    </details>
  ));
}

function Magias({ termo }) {
  const [classe, setClasse] = useState('Wizard');
  const [nivel, setNivel] = useState(0);
  const [aberto, setAberto] = useState(false);
  const campo = 'rounded-sm border border-[#c8a84b30] bg-[#161410] px-3 py-2 text-sm';

  return (
    <details
      className="mb-6 rounded-sm border border-[#c8a84b25] p-4"
      onToggle={e => setAberto(e.currentTarget.open)}
    >
      <summary style={cinzel} className="cursor-pointer text-[#e1c77c]">Magias por classe</summary>
      <div className="my-3 flex gap-3">
        <select aria-label="Classe" className={campo} value={classe}
          onChange={e => setClasse(e.target.value)}>
          {CLASSES_COM_MAGIA.map(([valor, rotulo]) => (
            <option key={valor} value={valor}>{rotulo}</option>
          ))}
        </select>
        <select aria-label="Círculo" className={campo} value={nivel}
          onChange={e => setNivel(Number(e.target.value))}>
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => (
            <option key={n} value={n}>{n === 0 ? 'Truques' : `${n}º círculo`}</option>
          ))}
        </select>
      </div>
      {aberto && (
        <div className="space-y-2">
          <ListaMagias key={`${classe}:${nivel}:${termo}`} classe={classe} nivel={nivel} termo={termo} />
        </div>
      )}
    </details>
  );
}

export default function Compendio() {
  const [params] = useSearchParams();
  const slugDoLink = params.get('slug');
  const assuntoDoLink = params.get('oraculo')?.trim().slice(0, 80) ?? '';
  const edicaoDoLink = params.get('edicao') === '2014' ? '2014' : '2024';
  const [edicao, setEdicao] = useState(
  () => params.get('edicao') === '2014' ? '2014' : '2024'
  );
  const [busca, setBusca] = useState(() => params.get('q') ?? '');

  const [resultado, setResultado] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);
  const [pedidoOraculo, setPedidoOraculo] = useState(null);
  const pedidoAtual = pedidoOraculo?.edicao === edicao ? pedidoOraculo : null;
  const [carregandoMais, setCarregandoMais] = useState(false);

  useEffect(() => {
    let ativo = true;
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get('/compendio', {
            params: { edicao, q: busca.trim(), limite: 50 },
        });

        if (ativo) setResultado({ ...data, temMais: data.data.length === 50 });
      } catch {
        if (ativo) setErro(true);
      } finally {
        if (ativo) setCarregando(false);
      }
    }, 250);

    return () => {
      ativo = false;
      clearTimeout(timer);
    };
  }, [edicao, busca]);

  function alterarConsulta(setter, valor, anterior) {
    if (valor === anterior) return;
    setter(valor);
    setCarregando(true);
    setErro(false);
  }

  async function carregarMais() {
    const base = resultado;
    setCarregandoMais(true);
    try {
      const { data } = await api.get('/compendio', {
        params: { edicao, q: busca.trim(), limite: 50, offset: base.data.length },
      });
      // ignora a resposta se a busca ou a edição mudou no meio
      setResultado(atual => atual === base
        ? { ...atual, data: [...atual.data, ...data.data], temMais: data.data.length === 50 }
        : atual);
    } catch {
      setErro(true);
    } finally {
      setCarregandoMais(false);
    }
  }

  const campo =
    'rounded-sm border border-[#c8a84b30] bg-[#161410] px-3 py-2 text-sm text-[#e8e0d8]';

  return (
    <main className="min-h-screen bg-[#0f0e0c] text-[#e8e0d8]" style={crimson}>
      <div className="mx-auto max-w-4xl px-6 py-10">
        <Link to="/enciclopedia" className="text-sm text-[#c8a84b] hover:underline">
          ← Enciclopédia
        </Link>
        <h1 style={cinzel} className="mb-6 mt-3 text-3xl">Compêndio</h1>

        <div className="mb-6 flex flex-col gap-3 sm:flex-row">
          <select
            aria-label="Edição das regras"
            className={campo}
            value={edicao}
            onChange={e => alterarConsulta(setEdicao, e.target.value, edicao)}
          >
            <option value="2024">5e · 2024</option>
            <option value="2014">5e · 2014</option>
          </select>

          <input
            type="search"
            aria-label="Buscar regra"
            className={`${campo} flex-1`}
            value={busca}
            maxLength={80}
            placeholder="Buscar regra em português ou inglês…"
            onChange={e => alterarConsulta(setBusca, e.target.value, busca)}
          />
        </div>

        <Magias termo={busca.trim()} />
        {carregando && <p role="status">Buscando regras…</p>}
        {erro && <p role="alert" className="text-red-300">Não foi possível consultar o Compêndio.</p>}

        {!carregando && !erro && resultado && (
          <>
            {resultado.data.length === 0 && (
              <p className="text-[#a09880]">Nenhuma regra encontrada na edição {edicao}.</p>
            )}

            <div className="space-y-2">
              {resultado.data.map(regra => (
                <details
                  key={`${regra.edicao}-${regra.slug}`}
                  open={regra.slug === slugDoLink || undefined}
                  className="rounded-sm border border-[#c8a84b25] bg-[#161410]"
                >
                  <summary className="cursor-pointer px-4 py-3">
                    <span style={cinzel} className="text-[#e1c77c]">{regra.nome}</span>
                    {regra.nome_original !== regra.nome && (
                      <span className="ml-2 text-sm text-[#a09880]">{regra.nome_original}</span>
                    )}
                  </summary>
                  <div className="space-y-2 border-t border-[#c8a84b20] px-4 py-3">
                    <a
                      href={resultado.fonte.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-[#c8a84b] hover:underline"
                    >
                      {resultado.fonte.nome} · {regra.secao_fonte}
                    </a>
                    <CompararRegra slug={regra.slug} edicao={regra.edicao} descricao={regra.descricao} />
                    <button
                      type="button"
                      className="text-xs text-[#c8a84b] hover:underline"
                      onClick={() => {
                        setPedidoOraculo(anterior => ({
                          id: (anterior?.id ?? 0) + 1,
                          edicao: regra.edicao,
                          nome: regra.nome,
                        }));
                        document.getElementById('oraculo-regras')?.scrollIntoView({ block: 'start' });
                      }}
                    >
                      Perguntar ao Oráculo ↑
                    </button>
                  </div>
                </details>
              ))}
            </div>

            {resultado.temMais && (
              <button
                type="button"
                onClick={carregarMais}
                disabled={carregandoMais}
                className="mt-3 w-full rounded-sm border border-[#c8a84b40] py-2 text-sm text-[#e1c77c] hover:bg-[#c8a84b15] disabled:opacity-50"
              >
                {carregandoMais ? 'Carregando…' : 'Carregar mais'}
              </button>
            )}

            {busca.trim().length >= 2 && (
            <ResultadosSrd
                key={`${edicao}:${busca.trim()}`}
                edicao={edicao}
                termo={busca.trim()}
            />
            )}

            <div id="oraculo-regras" className="scroll-mt-4">
              <OraculoRegras
                key={`${edicao}:${pedidoAtual?.id ?? 0}:${assuntoDoLink}`}
                edicao={edicao}
                assuntoInicial={
                  pedidoAtual?.nome ?? (edicao === edicaoDoLink ? assuntoDoLink : '')
                }
              />
            </div>

            <details className="mt-8 text-sm text-[#a09880]">
              <summary className="cursor-pointer">Fontes e licenças</summary>
              <p className="mt-2">
                {resultado.fonte.nome} · {resultado.fonte.autor} ·{' '}
                <a href={resultado.fonte.licenca_url} className="text-[#c8a84b] hover:underline">
                  {resultado.fonte.licenca}
                </a>
              </p>
              <p>{resultado.fonte.alteracoes}</p>
            </details>
          </>
        )}
        <CreditoSRD />
      </div>
    </main>
  );
}