import { temTipoFisico } from './habilidadesTreino';

export function interpretarAcoesMonstro(acoes) {
    return acoes.flatMap((acao, indiceAcao) => {
      const texto = String(acao?.description ?? acao?.desc ?? acao?.descricao ?? '');
      const nome = acao?.name ?? acao?.nome ?? '';

      const tipoDanoBase = texto.match(
        /\d+d\d+(?:\s*[+-]\s*\d+)?\s+(?:dano\s+)?(perfurante|cortante|contundente|fogo|frio|ácido|necrótico|radiante|psíquico|força|trovão|elétrico|veneno)\b/i
      )?.[1]?.toLowerCase() ?? null;

      const danosAdicionais = [...texto.matchAll(
        /\bmais\s+(\d+)d(\d+)\s+(?:de\s+|dano\s+)?(perfurante|cortante|contundente|fogo|frio|ácido|necrótico|radiante|psíquico|força|trovão|elétrico|veneno)\b(?!\s*\()/gi
        )].flatMap(([, quantidade, faces, tipo]) => {
        const qtd = Number(quantidade);
        const lados = Number(faces);

        if (qtd < 1 || qtd > 100 || lados < 2 || lados > 1000) return [];

        return [{ quantidade: qtd, faces: lados, tipo: tipo.toLowerCase() }];
        });
      const mecanica = acao?.mecanica;

        if (
        mecanica?.tipo === 'teia' &&
        Number.isFinite(mecanica.alcance) && mecanica.alcance > 0 &&
        Number.isInteger(mecanica.cd) && mecanica.cd > 0 &&
        Number.isInteger(mecanica.cdEscapar) && mecanica.cdEscapar > 0
        ) {
        return [{
          indiceAcao,
          nome,
          tipo: 'teia',
          alcance: mecanica.alcance,
          cd: mecanica.cd,
          cdEscapar: mecanica.cdEscapar,
        }];
      }

      if (
        mecanica?.tipo === 'ataque' &&
        Number.isInteger(mecanica.bonus) &&
        Number.isInteger(mecanica.quantidade) &&
        mecanica.quantidade >= 1 && mecanica.quantidade <= 100 &&
        Number.isInteger(mecanica.faces) &&
        mecanica.faces >= 2 && mecanica.faces <= 1000 &&
        Number.isInteger(mecanica.modificador) &&
        Number.isFinite(mecanica.alcance) && mecanica.alcance > 0
        ) {
        return [{
            indiceAcao,
            nome: nome || 'Ataque do monstro',
            tipo: 'ataque',
            bonus: mecanica.bonus,
            quantidade: mecanica.quantidade,
            danosAdicionais,
            faces: mecanica.faces,
            modificador: mecanica.modificador,
            alcance: mecanica.alcance,
            alcanceLongo: Number.isFinite(mecanica.alcanceLongo) &&
            mecanica.alcanceLongo > mecanica.alcance
                ? mecanica.alcanceLongo
                : null,
            fisico: mecanica.fisico ?? temTipoFisico(texto),
            veneno: mecanica.veneno ?? null,
        }];
        }


      const teia = texto.match(
        /alcance\s*(\d+(?:[.,]\d+)?)(?:\s*\/\s*\d+(?:[.,]\d+)?)?\s*m(?:etros?)?\s*,?\s*cd\s*(\d+)\s*des/i
      );
      const escape = texto.match(/(?:for\s+ou\s+des)\s+cd\s*(\d+)/i);

      if (nome.trim().toLowerCase() === 'teia' && teia && escape) {

        return [{
          indiceAcao,
          nome,
          tipo: 'teia',
          alcance: Number(teia[1].replace(',', '.')),
          cd: Number(teia[2]),
          cdEscapar: Number(escape[1]),
        }];
      }
      const acerto = texto.match(/([+-]\s*\d+)\s*(?:para acertar|to hit)/i);
      const dano = texto.match(/(\d+)d(\d+)(?:\s*([+-])\s*(\d+))?/i);
      const alcance = texto.match(
        /(?:alcance|reach|range)\s*:?\s*(\d+(?:[.,]\d+)?)(?:\s*\/\s*\d+(?:[.,]\d+)?)?\s*(metros?|m\b|p[eé]s|ft\b)/i
      );
      const veneno = texto.match(
        /(\d+)d(\d+)\s+de\s+veneno\s*\(\s*Sal\s+CON\s+CD\s+(\d+)\s+para\s+metade\s*\)/i
      );

      if (!acerto || !dano || !alcance) return [];

      const emPes = /^(?:p[eé]s|ft)$/i.test(alcance[2]);
      const metros = Number(alcance[1].replace(',', '.')) * (emPes ? 0.3 : 1);
      const alcanceArremesso = texto.match(
        /alcance\s*:?\s*\d+(?:[.,]\d+)?\s*m(?:etros?)?\s+ou\s+(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)\s*m(?:etros?)?\b/i
      );
      const quantidade = Number(dano[1]);
      const faces = Number(dano[2]);

      if (quantidade < 1 || quantidade > 100 || faces < 2 || faces > 1000) {
        return [];
      }

      return [{
        indiceAcao,
        nome: acao.name ?? acao.nome ?? 'Ataque do monstro',
        bonus: Number(acerto[1].replace(/\s/g, '')),
        quantidade,
        faces,
        alcance: alcanceArremesso
            ? Number(alcanceArremesso[1].replace(',', '.'))
            : metros,
        alcanceLongo: alcanceArremesso
            ? Number(alcanceArremesso[2].replace(',', '.'))
            : null,
        fisico: temTipoFisico(texto),
        modificador: Number(dano[4] ?? 0) * (dano[3] === '-' ? -1 : 1),
        veneno: veneno
          ? { quantidade: Number(veneno[1]), faces: Number(veneno[2]), cd: Number(veneno[3]) }
          : null,
        danosAdicionais,
        tipoDanoBase,
      }];
    });
}