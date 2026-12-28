import api from '../services/api';

export async function carregarCartasHomebrew(edicao) {
  const { data } = await api.get('/subclasses-homebrew');

  return data.data
    .filter(sub => sub.edicao === edicao)
    .flatMap(sub => {
      const slug = `hb-${sub.id}`;
      return [
        { categoria: 'subclasse', classe: sub.classe, slug, nome: `${sub.nome} · Homebrew` },
        ...sub.habilidades.map((h, i) => ({
          categoria: 'habilidade_subclasse',
          classe: sub.classe,
          slug: `${slug}-${i}`,
          nome: h.nome,
          descricao: h.descricao,
          nivel_classe: h.nivel,
          mecanica: { subclasse: slug },
        })),
      ];
    });
}