import { CONDICOES } from '../utils/condicoes';

export default function CondicoesDoTreino({ encontro, onAlternar }) {
  if (!encontro) return null;

  const alvo = encontro.alvos?.find(item => item.id === encontro.alvoSelecionadoId);

  const grupos = [
    {
      id: 'jogador',
      nome: 'Você',
      manuais: encontro.condicoesJogador ?? [],
      automaticas: encontro.teiaAtiva ? ['Contido'] : [],
    },
  ];

  if (alvo) {
    grupos.push({
      id: alvo.id,
      nome: alvo.nome,
      manuais: alvo.condicoes ?? [],
      automaticas: (encontro.atordoadoAteRodada ?? 0) >= (encontro.rodada ?? 1)
        ? ['Atordoado']
        : [],
    });
  }

  return (
    <details className="border-t border-[#c8a84b20] pt-3 text-sm">
      <summary className="cursor-pointer text-[#e1c77c]">Condições do treino</summary>

      {grupos.map(grupo => (
        <div key={grupo.id} className="mt-3 space-y-2">
          <p>{grupo.nome}</p>
          <div className="flex flex-wrap gap-2">
            {CONDICOES.map(({ label, cor }) => {
              const automatica = grupo.automaticas.includes(label);
              const ativa = automatica || grupo.manuais.includes(label);

              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={ativa}
                  disabled={automatica}
                  onClick={() => onAlternar(grupo.id, label)}
                  className="rounded-sm border px-2 py-1 text-xs"
                  style={{
                    borderColor: ativa ? cor : '#c8a84b25',
                    backgroundColor: ativa ? `${cor}35` : 'transparent',
                  }}
                >
                  {label}{automatica ? ' · automático' : ''}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </details>
  );
}