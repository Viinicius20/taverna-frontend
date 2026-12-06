import { acaoBonusDisponivel } from '../utils/acoesTreino';


export default function AcoesDoTreino({
  simulacaoCombate,
  setSimulacaoCombate,
  ataques,
  atacarNaSimulacao,
  ativarRajadaSimulacao,
  usarGolpeAtordoanteSimulacao,
  conjurarHexSimulacao,
  conjurarPassoNebulosoSimulacao,
  resumirGolpeSimulacao,
}) {
  if (!simulacaoCombate?.encontro) return null;

  return (
    <div className="space-y-3">
      {simulacaoCombate?.encontro && (() => {
                        const encontro = simulacaoCombate.encontro;
                        const garras = ataques.find(ataque =>
                          String(ataque.nome ?? '').trim().toLowerCase() === 'garras de gato'
                        );
      
                        if (!encontro.recursoRajada || !garras) return null;
      
                        return (
                          <div className="space-y-2 text-sm text-[#b5a78e]">
                            <p>{encontro.recursoRajada.nome} no treino: {encontro.recursoRajada.saldo}</p>
      
                            {encontro.pvAdversario > 0 && encontro.pvJogador > 0 &&
                              !encontro.furtividadePendente && !encontro.turnoMonstro && (
                                <>
                                  {!encontro.rajadaUsada && (encontro.edicao2024 || encontro.ataqueAbertura) && (
                                    <button
                                      type="button"
                                      disabled={
                                        encontro.recursoRajada.saldo === 0 ||
                                        encontro.passoNebulosoNestaRodada ||
                                        encontro.hexNestaRodada
                                    }
                                      onClick={ativarRajadaSimulacao}
                                      className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-[#e1c77c] disabled:opacity-50"
                                    >
                                      Rajada de Golpes · gastar 1 {encontro.recursoRajada.nome}
                                    </button>
                                  )}
      
                                  {encontro.golpesRajadaRestantes > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => atacarNaSimulacao(garras, true)}
                                      className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-[#e1c77c]"
                                    >
                                      Rolar golpe da Rajada · {encontro.golpesRajadaRestantes} restantes
                                    </button>
                                  )}
                                </>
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
                        const nomeGolpe = String(golpe?.nome ?? '').trim().toLowerCase();
      
                        return (
                          <>
                            {!encontro.edicao2024 && !encontro.turnoMonstro &&
                              encontro.pvAdversario > 0 && encontro.recursoRajada?.saldo > 0 &&
                              golpe?.acertou && !golpe.golpeAtordoante &&
                              nomeGolpe === 'garras de gato' && (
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
                              </p>
                            )}
                          </>
                        );
                      })()}
      
                      {simulacaoCombate?.encontro?.perfilTreino?.magias?.includes('Hex') && (() => {
                        const encontro = simulacaoCombate.encontro;
                        const indisponivel = encontro.passoNebulosoNestaRodada ||
                          encontro.rajadaUsada || encontro.defesaPacienteAtiva ||
                          encontro.turnoMonstro || encontro.furtividadePendente ||
                          encontro.pvJogador <= 0 || encontro.pvAdversario <= 0 ||
                          encontro.hexNestaRodada ||
                          encontro.distancia > 27;
      
                        return (
                          <div className="space-y-2 text-sm">
                            {!encontro.hexGasto ? (
                              <button
                                type="button"
                                disabled={Boolean(indisponivel)}
                                onClick={conjurarHexSimulacao}
                                className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-[#e1c77c] disabled:opacity-50"
                              >
                                Conjurar Hex · uso gratuito
                              </button>
                            ) : (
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
      
                      {simulacaoCombate?.encontro?.perfilTreino?.magias?.includes('Passo Nebuloso') && (() => {
                        const encontro = simulacaoCombate.encontro;
                        const distanciaPedida = simulacaoCombate.distanciaTeleporte ?? '9';
                        const metros = Number(distanciaPedida.replace(',', '.'));
                        const indisponivel = encontro.passoNebulosoGasto || encontro.rajadaUsada ||
                          encontro.defesaPacienteAtiva || encontro.turnoMonstro ||
                          encontro.furtividadePendente ||
                          encontro.pvJogador <= 0 || encontro.pvAdversario <= 0 ||
                          !Number.isFinite(metros) || metros <= 0 || metros > 9;
      
                        return (
                          <div className="space-y-2 text-sm">
                            <p>Passo Nebuloso · {encontro.passoNebulosoGasto ? 'Uso gratuito gasto' : '1 uso gratuito'}</p>
      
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
      
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    disabled={Boolean(indisponivel) || encontro.distancia <= 1.5}
                                    onClick={() => conjurarPassoNebulosoSimulacao('aproximar', distanciaPedida)}
                                    className="rounded-sm border border-[#c8a84b40] px-3 py-2 disabled:opacity-50"
                                  >
                                    Teleportar pra perto
                                  </button>
                                  <button
                                    type="button"
                                    disabled={Boolean(indisponivel)}
                                    onClick={() => conjurarPassoNebulosoSimulacao('afastar', distanciaPedida)}
                                    className="rounded-sm border border-[#c8a84b40] px-3 py-2 disabled:opacity-50"
                                  >
                                    Teleportar pra longe
                                  </button>
                                </div>
                                <p className="text-xs text-[#b5a78e]">Use um destino livre que o personagem consiga ver.</p>
                              </>
                            )}
      
                            {encontro.registroPassoNebuloso && (
                              <p role="status">{encontro.registroPassoNebuloso}</p>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                );
                }