export default function SalvaguardasDoTreino({
  encontro,
  onRolarTeia,
  onRolarVeneno,
  onRolarConcentracao,
}) {
  if (!encontro || encontro.pvJogador <= 0) return null;

  const turno = encontro.turnoMonstro;
  const teia = turno?.teiaPendente;
  const veneno = turno?.venenoPendente;
  const concentracao = encontro.hexAtivo
    ? encontro.testesHexPendentes?.[0]
    : null;

  const teste = [
    teia && {
      rotulo: `Rolar DES contra Teia · CD ${teia.cd}`,
      rolar: onRolarTeia,
    },
    veneno && {
      rotulo: `Rolar CON contra Veneno · CD ${veneno.cd}`,
      rolar: onRolarVeneno,
    },
    concentracao && {
      rotulo: `Rolar CON pra manter Hex · CD ${concentracao.cd}`,
      rolar: onRolarConcentracao,
    },
  ].find(Boolean);

  if (!teste) return null;

  return (
    <button
      type="button"
      onClick={teste.rolar}
      className="rounded-sm border border-[#c8a84b40] px-3 py-2 text-xs text-[#e1c77c]"
    >
      {teste.rotulo}
    </button>
  );
}