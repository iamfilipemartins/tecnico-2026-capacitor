// Linhas de lista que mudam pouco. A tela do jogo ao vivo redesenha tudo a cada minuto, mas cada linha (um jogo da
// rodada, um jogador da escalação, um lance) só muda de vez em quando: a linha guarda o elemento do último desenho junto
// com o que ela mostra (deps) e, se nada mudou, devolve o mesmo elemento, e o React pula a linha inteira.
// As deps têm de cobrir tudo o que a linha mostra (as cores também); quem está dentro dela continua redesenhando sozinho
// com os próprios ganchos (o modo claro/escuro, por exemplo).
import {useRef, type ReactElement} from "react";

type Guardadas = Map<string, {deps: readonly unknown[]; el: ReactElement}>;
const iguais = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((x, i) => Object.is(x, b[i]));

/** guarda(chave, deps, elemento): o elemento do desenho anterior da linha, se as deps são as mesmas; senão, o novo */
export function useLinhasGuardadas() {
  const r = useRef<{antes: Guardadas; agora: Guardadas}>({antes: new Map(), agora: new Map()}).current;
  // as linhas do desenho anterior; as que não aparecerem neste desenho são esquecidas no próximo
  r.antes = r.agora; r.agora = new Map();
  return (chave: string, deps: readonly unknown[], el: ReactElement): ReactElement => {
    const v = r.antes.get(chave), x = v && iguais(v.deps, deps) ? v : {deps, el};
    r.agora.set(chave, x);
    return x.el;
  };
}
