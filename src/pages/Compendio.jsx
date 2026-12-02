import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cinzel, crimson } from '../estilos';
import api from '../services/api';

export default function Compendio() {
  const [edicao, setEdicao] = useState('2024');
  const [busca, setBusca] = useState('');
  const [resultado, setResultado] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;

    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get('/compendio', {
        params: {
            edicao: '2014',
            classe: 'monk',
            categoria: 'habilidade',
            nivel_de: 4,
            nivel_ate: 5,
        },
        });

        if (ativo) setResultado(data);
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
                  className="rounded-sm border border-[#c8a84b25] bg-[#161410]"
                >
                  <summary className="cursor-pointer px-4 py-3">
                    <span style={cinzel} className="text-[#e1c77c]">{regra.nome}</span>
                    {regra.nome_original !== regra.nome && (
                      <span className="ml-2 text-sm text-[#a09880]">{regra.nome_original}</span>
                    )}
                  </summary>
                  <div className="space-y-2 border-t border-[#c8a84b20] px-4 py-3">
                    <p className="leading-relaxed">{regra.descricao}</p>
                    <a
                      href={resultado.fonte.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-[#c8a84b] hover:underline"
                    >
                      {resultado.fonte.nome} · {regra.secao_fonte}
                    </a>
                  </div>
                </details>
              ))}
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
      </div>
    </main>
  );
}