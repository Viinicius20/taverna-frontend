import { acaoBonusDisponivel, ataqueAlcancaNoTreino, miraFirmeDisponivel } from '../utils/acoesTreino';
import { ehGolpeDesarmado, nivelNaClasse, podeUsarGolpeAtordoante, temTecnicaMaoAberta } from '../utils/habilidadesTreino';
import { podeAtaqueExtra } from '../utils/ataquesExtras';


export default function AcoesDoTreino({
  simulacaoCombate,
  setSimulacaoCombate,
  ataques,
  atacarNaSimulacao,
  ativarRajadaSimulacao,
  usarGolpeAtordoanteSimulacao,
  usarTecnicaMaoAberta,
  usarMiraFirmeSimulacao,
  conjurarHexSimulacao,
  conjurarPassoNebulosoSimulacao,
  resumirGolpeSimulacao,
}) {
  if (!simulacaoCombate?.encontro) return null;

    const encontro = simulacaoCombate.encontro;
    const podeUsarAcaoBonus = acaoBonusDisponivel(encontro);
    const magias = encontro.perfilTreino?.magias ?? [];
    const recurso = encontro.recursoRajada;

    const garras = ataques.find(ataque => ehGolpeDesarmado(ataque.nome));

    const golpeRajada = encontro.golpesRajada?.at(-1);
    const podeUsarMaoAberta = encontro.faseIniciativa === 'jogador' &&
      encontro.pvJogador > 0 && encontro.pvAdversario > 0 &&
      golpeRajada?.acertou && !golpeRajada.maoAberta &&
      golpeRajada.alvoId === encontro.alvoSelecionadoId &&
      temTecnicaMaoAberta(encontro.perfilTreino?.classes);
    const empurrao = simulacaoCombate.empurraoMaoAberta ?? '4.5';
    const metrosEmpurrao = Number(empurrao);

    const distanciaPedida = String(simulacaoCombate.distanciaTeleporte ?? '9');
    const metros = Number(distanciaPedida.replace(',', '.'));
    const podeTeleportar = podeUsarAcaoBonus &&
    Number.isFinite(metros) && metros > 0 && metros <= 9;

    const acoes = [
    {
        id: 'rajada',
        rotulo: `Rajada de Golpes · gastar 1 ${recurso?.nome ?? 'Ki'}`,
        visivel: Boolean(recurso && garras && !encontro.rajadaUsada &&
        (encontro.edicao2024 || encontro.ataqueAbertura)),
        disponivel: podeUsarAcaoBonus &&
        recurso?.saldo > 0 &&
        ataqueAlcancaNoTreino(garras, encontro.distancia),
        executar: ativarRajadaSimulacao,
    },
    {
        id: 'mira-firme',
        rotulo: 'Mira Firme · ação bônus',
        visivel: encontro.edicao2024 &&
          nivelNaClasse(encontro.perfilTreino?.classes, 'rogue') >= 3,
        disponivel: miraFirmeDisponivel(encontro),
        executar: usarMiraFirmeSimulacao,
    },
    {
        id: 'hex',
        rotulo: 'Conjurar Hex · uso gratuito',
        visivel: magias.includes('Hex') && !encontro.hexGasto,
        disponivel: podeUsarAcaoBonus && encontro.distancia <= 27,
        executar: conjurarHexSimulacao,
    },
    {
        id: 'passo-aproximar',
        rotulo: 'Teleportar pra perto',
        visivel: magias.includes('Passo Nebuloso') && !encontro.passoNebulosoGasto,
        disponivel: podeTeleportar && encontro.distancia > 1.5,
        executar: () => conjurarPassoNebulosoSimulacao('aproximar', distanciaPedida),
    },
    {
        id: 'passo-afastar',
        rotulo: 'Teleportar pra longe',
        visivel: magias.includes('Passo Nebuloso') && !encontro.passoNebulosoGasto,
        disponivel: podeTeleportar,
        executar: () => conjurarPassoNebulosoSimulacao('afastar', distanciaPedida),
    },
    ].filter(acao => acao.visivel);

  return (
    <div className="space-y-3">
      {encontro.miraFirmePendente && (
        <p role="status">Mira Firme · vantagem no próximo ataque</p>
      )}
      {simulacaoCombate?.encontro && (() => {
                        const encontro = simulacaoCombate.encontro;
                        const garras = ataques.find(ataque => ehGolpeDesarmado(ataque.nome));
      
                        if (!encontro.recursoRajada || !garras) return null;
      
                        return (
                          <div className="space-y-2 text-sm text-[#b5a78e]">
                            <p>{encontro.recursoRajada.nome} no treino: {encontro.recursoRajada.saldo}</p>
      
                            {encontro.pvAdversario > 0 && encontro.pvJogador > 0 &&
                              !encontro.furtividadePendente && !encontro.turnoMonstro && (
                                <>
                                  {encontro.golpesRajadaRestantes > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => atacarNaSimulacao(garras, true)}
                                      disabled={!ataqueAlcancaNoTreino(garras, encontro.distancia)}
                                      className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-[#e1c77c]"
                                    >
                                      Rolar golpe da Rajada · {encontro.golpesRajadaRestantes} restantes
                                    </button>
                                  )}
                                </>
                              )}
      
                            {podeUsarMaoAberta && (
                              <fieldset className="space-y-2 border border-[#c8a84b40] p-2">
                                <legend>Técnica da Mão Aberta</legend>
                                <div className="flex flex-wrap items-center gap-3">
                                  <button type="button" onClick={() => usarTecnicaMaoAberta('reacoes')}>
                                    {encontro.edicao2024 ? 'Bloquear ataques de oportunidade' : 'Bloquear reações'}
                                  </button>
                                  <button type="button" onClick={() => usarTecnicaMaoAberta('derrubar')}>
                                    Derrubar
                                  </button>
                                  <label>
                                    Distância do empurrão (m){' '}
                                    <input
                                      type="number"
                                      min="0.1"
                                      max="4.5"
                                      step="any"
                                      value={empurrao}
                                      className="w-16 bg-[#161410]"
                                      onChange={e => {
                                        const empurraoMaoAberta = e.target.value;
                                        setSimulacaoCombate(atual => ({ ...atual, empurraoMaoAberta }));
                                      }}
                                    />
                                  </label>
                                  <button
                                    type="button"
                                    disabled={!(metrosEmpurrao > 0 && metrosEmpurrao <= 4.5)}
                                    onClick={() => usarTecnicaMaoAberta('empurrar', metrosEmpurrao)}
                                  >
                                    Empurrar
                                  </button>
                                </div>
                              </fieldset>
                            )}

                            {(encontro.golpesRajada ?? []).map((golpe, indice) => (
                              <p key={indice}>
                                Rajada {indice + 1} · {resumirGolpeSimulacao(golpe)}
                              </p>
                            ))}
                          </div>
                        );
                      })()}
      
                      {simulacaoCombate?.encontro && (() => {
                        const encontro = simulacaoCombate.encontro;
                        const golpe = encontro.golpesRajada?.at(-1) ??
                          encontro.ataquesAcaoExtras?.at(-1) ??
                          encontro.ataqueAbertura;
                        const teste = encontro.ultimoAtordoamento;
                        return (
                          <>
                            {podeUsarGolpeAtordoante(encontro, golpe) && (
                                <button
                                type="button"
                                onClick={usarGolpeAtordoanteSimulacao}
                                className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c]"
                                >
                                Golpe Atordoante · gastar 1 {encontro.recursoRajada.nome}
                                </button>
                            )}
      
                            {teste && (
                              <p role="status">
                                Golpe Atordoante · CON {teste.total} contra CD {teste.cd}
                                {' · '}{teste.atordoou ? 'Adversário atordoado' : 'Adversário resistiu'}
                                {!teste.atordoou && encontro.edicao2024 &&
                                  ' · Deslocamento reduzido à metade e vantagem no próximo ataque contra o alvo'}
                              </p>
                            )}
                          </>
                        );
                      })()}
      
                      {simulacaoCombate?.encontro?.perfilTreino?.magias?.includes('Hex') && (() => {
                        const encontro = simulacaoCombate.encontro;
      
                        return (
                          <div className="space-y-2 text-sm">
                            {encontro.hexGasto && (
                              <p>Hex · {encontro.hexAtivo ? 'Concentração ativa' : 'Uso gratuito gasto'}</p>
                            )}
      
                            {encontro.hexAtivo && (
                              <button
                                type="button"
                                onClick={() => setSimulacaoCombate(atual => {
                                  if (!atual?.encontro?.hexAtivo) return atual;
                                  return { ...atual, encontro: { ...atual.encontro, hexAtivo: false } };
                                })}
                                className="text-xs text-[#e1c77c] hover:underline"
                              >
                                Encerrar concentração de Hex
                              </button>
                            )}
                          </div>
                        );
                      })()}
      
                      {magias.includes('Passo Nebuloso') && (
                        <div className="space-y-2 text-sm">
                            <p>
                            Passo Nebuloso · {encontro.passoNebulosoGasto ? 'Uso gratuito gasto' : '1 uso gratuito'}
                            </p>

                            {!encontro.passoNebulosoGasto && (
                            <>
                                <label className="flex items-center gap-2">
                                Distância do teleporte (m)
                                <input
                                    type="number"
                                    min="0.1"
                                    max="9"
                                    step="any"
                                    value={distanciaPedida}
                                    onChange={e => {
                                    const distanciaTeleporte = e.target.value;
                                    setSimulacaoCombate(atual => ({ ...atual, distanciaTeleporte }));
                                    }}
                                    className="w-20 rounded-sm border border-[#c8a84b40] bg-[#161410] px-2 py-1"
                                />
                                </label>
                                <p className="text-xs text-[#b5a78e]">
                                Use um destino livre que o personagem consiga ver.
                                </p>
                            </>
                            )}

                            {encontro.registroPassoNebuloso && (
                            <p role="status">{encontro.registroPassoNebuloso}</p>
                            )}
                        </div>
                        )}

                        {encontro.faseIniciativa === 'jogador' && encontro.pvAdversario > 0 &&
                          encontro.pvJogador > 0 && !encontro.turnoMonstro &&
                          !encontro.furtividadePendente && !encontro.golpeArdilosoPendente && (() => {
                            const rotulos = {
                              leve: 'Ataque extra com arma leve · ação bônus',
                              nick: 'Nick · ataque extra com arma leve',
                              bonus: 'Golpe desarmado bônus',
                            };
                            const extras = ataques.flatMap(ataque =>
                              ['leve', 'nick', 'bonus']
                                .filter(extra => podeAtaqueExtra({
                                  encontro, ataque, extra, acaoBonusLivre: podeUsarAcaoBonus,
                                }))
                                .map(extra => ({ ataque, extra })));

                            if (extras.length === 0) return null;

                            return (
                              <div className="flex flex-wrap gap-2">
                                {extras.map(({ ataque, extra }) => (
                                  <button
                                    key={`${extra}-${ataque.nome}`}
                                    type="button"
                                    onClick={() => atacarNaSimulacao(ataque, false, null, false, false, extra)}
                                    disabled={!ataqueAlcancaNoTreino(ataque, encontro.distancia)}
                                    className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs
                                            text-[#e1c77c] disabled:opacity-50"
                                  >
                                    {rotulos[extra]} · {ataque.nome}
                                  </button>
                                ))}
                              </div>
                            );
                          })()}

                        {acoes.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {acoes.map(acao => (
                            <button
                                key={acao.id}
                                type="button"
                                onClick={acao.executar}
                                disabled={!acao.disponivel}
                                className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs
                                        text-[#e1c77c] disabled:opacity-50"
                            >
                                {acao.rotulo}
                            </button>
                          ))}
                        </div>
                        )}
                    </div>
                );
                }