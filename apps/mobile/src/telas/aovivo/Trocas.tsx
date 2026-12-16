// Painel de substituição do técnico na partida ao vivo: entra jogador de qualquer posição, desde que o time mantenha o
// mínimo em campo (1 goleiro, 3 defensores e 2 meio-campistas); goleiro só troca com goleiro, a não ser na troca obrigatória
// do goleiro expulso. Também a lesão (troca obrigatória ou um a menos) e o goleiro que saiu sem reposição (goleiro do banco,
// um de linha no gol ou o time sem goleiro). O que entra no painel (e quem fica selecionado) vem do motor (painelTrocas);
// aqui, o desenho. Versão web: trocaHTML em vivo.js, os toques em acoes.js e .troca/.linhas em 03-partida.css
import type {ReactNode} from "react";
import {Pressable, StyleSheet, Text, View, useColorScheme} from "react-native";
import {efeitoTroca, fecharTrocas, ficarSemTroca, goleiroDoBanco, improvisarNoGol, painelTrocas, seguirSemGoleiro, selecionar, substituir} from "@jogo/motor/aovivo";
import {MINIMO, SUB, intervalo, papel} from "@jogo/motor/engine/partida";
import {NOMES_POS, qtd} from "@jogo/motor/comandos";
import type {Escalacao, Id, Jogador, PorSetor, Setor} from "@jogo/motor/tipos";
import {Botao, Detalhes, Pos, T} from "../../componentes";
import {SuperficieCtx, texto, useCores} from "../../tema";
import {useJogo} from "../../jogo";
import {Cartaozinho} from "../rodada/Marcas";
import {agirVivo, mudarVivo, vv} from "./estado";

// cores que a versão web escolhe com light-dark(): [claro, escuro]
const FUNDO = ["#fffbe6", "#1f1b07"], TOQUE = ["#f2f6f3", "#14201a"], FOLEGO_MD = ["#8a6a00", "#f0c419"], BORDA = "#ffd400";
const POS: Record<Setor, string> = {G: "goleiro", D: "defensor", M: "meio-campista", A: "atacante"};
const form = (c: PorSetor) => `${c.D}-${c.M}-${c.A}`;

/** marcas à direita da linha (antes da força): texto ("✓ ", "↑ ", "sugerido · ") ou o cartão amarelo */
type Marca = string | "cartao";

/** o efeito de uma troca no ataque ou na defesa, com uma casa: o sinal (1, 0 ou −1) e o texto (+1,2, −0,8 ou =) */
const sinal = (x: number): [number, string] => { const r = Math.round(x * 10) / 10, t = Math.abs(r).toFixed(1).replace(".", ","); return [Math.sign(r), r > 0 ? `+${t}` : r < 0 ? `−${t}` : "="]; };
const sinalTxt = (x: number) => { const [s, t] = sinal(x); return s ? t : "igual"; };
/** o número do efeito em destaque: em verde se melhora, em vermelho se piora */
function Sinal({x}: {x: number}) {
  const c = useCores(), [s, t] = sinal(x);
  return <Text style={[estilos.b, s > 0 ? {color: c.win} : s < 0 ? {color: c.loss} : null]}>{t}</Text>;
}
/** fôlego: o número em destaque, amarelo abaixo de 70% e vermelho abaixo de 50% (as faixas das barras da escalação) */
function Folego({v}: {v: number}) {
  const c = useCores(), escuro = useColorScheme() === "dark", n = Math.round(v);
  return <>fôlego <Text style={[estilos.b, {color: n < 50 ? c.loss : n < 70 ? FOLEGO_MD[escuro ? 1 : 0] : c.ink}]}>{n}%</Text></>;
}

interface PropsLinha {
  p: Jogador;
  L: Escalacao;
  testID: string;
  on?: boolean;
  marcas?: Marca[];
  /** linhas embaixo do nome (fôlego, efeito da troca) e o que elas dizem para o leitor de tela */
  extra?: ReactNode;
  leitura?: string;
  aoTocar: () => void;
}
/** as mesmas linhas das escalações: posição, nome com as habilidades, marcas e força (toque para escolher) */
function Linha({p, L, testID, on = false, marcas = [], extra, leitura = "", aoTocar}: PropsLinha) {
  const c = useCores(), escuro = useColorScheme() === "dark", forte = on ? estilos.forte : null;
  const fala = [`${p.pos} ${p.n}`, p.hab.length ? p.hab.join("/") : "", `força ${p.f}`, marcas.includes("cartao") ? "amarelo" : "", leitura].filter(Boolean).join(", ");
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={fala} aria-pressed={on} accessibilityState={{selected: on}} onPress={aoTocar}
      style={({pressed}) => [estilos.linha, {borderBottomColor: c.line}, on ? {backgroundColor: c.sel} : pressed ? {backgroundColor: TOQUE[escuro ? 1 : 0]} : null]}>
      {on ? <View style={[estilos.marcaSel, {backgroundColor: c.win}]} /> : null}
      <View style={estilos.ps}><Pos p={p} noGol={L.on.includes(p.id) && p.id === L.gol} /></View>
      <View style={estilos.nm}>
        <Text style={[estilos.nome, {color: c.ink}, forte]}>{p.n}{p.hab.length ? <Text style={[estilos.hab, {color: c.muted}]}> {p.hab.join("/")}</Text> : null}</Text>
        {extra ? <Text style={[estilos.prev, {color: c.muted}, forte]}>{extra}</Text> : null}
      </View>
      <View style={estilos.mk}>
        {marcas.map((m, i) => m === "cartao" ? <Cartaozinho key={i} cor="am" style={estilos.cartao} /> : <Text key={i} style={[estilos.mkTxt, {color: c.muted}]}>{m}</Text>)}
        <Text style={[estilos.forca, {color: c.ink}]}>{p.f}</Text>
      </View>
    </Pressable>
  );
}

// os espaços seguem os da versão web, onde as margens de um parágrafo e do título seguinte se juntam (a maior vale):
// depois de um parágrafo (que já tem 8 embaixo), o título ou o pé só completam a diferença
/** um grupo do painel: título (Sai, Entra no lugar de…) e as linhas; aposTexto: logo depois de um parágrafo */
function Grupo({titulo, aposTexto, children}: {titulo: string; aposTexto?: boolean; children: ReactNode}) {
  return <View><T v="h3" tam={16} style={[estilos.grTit, aposTexto && {marginTop: 2}]}>{titulo}</T>{children}</View>;
}
const Cont = ({children}: {children: ReactNode}) => <T muted tam={14} style={estilos.cont}>{children}</T>;
const B = ({children}: {children: ReactNode}) => <Text style={estilos.negrito}>{children}</Text>;
const Frase = ({children}: {children: ReactNode}) => <T style={estilos.frase}>{children}</T>;
/** os botões no pé do painel (Fechar, Seguir com um a menos, Seguir sem goleiro) */
const Pe = ({aposTexto, children}: {aposTexto?: boolean; children: ReactNode}) => <View style={[estilos.tools, aposTexto && {marginTop: 4}]}>{children}</View>;
const Fechar = () => <Botao testID="vivoFechar" style={estilos.botao} onPress={() => mudarVivo(fecharTrocas)}>Fechar</Botao>;

export function PainelTrocas() {
  const G = useJogo(), escuro = useColorScheme() === "dark";
  const T0 = G?.partida ? painelTrocas(G, vv) : null;
  if (!G || !T0) return null;
  const {P, lesionados, contagem: c0, forca: agora} = T0, L = P.L[T0.l], m = G.partida!.min;
  const forcado = lesionados.length > 0, semGol = T0.golPend != null, expulso = T0.expulso;
  const titulo = semGol ? (expulso ? "Goleiro expulso" : "Sem goleiro em campo") : forcado ? "Lesão: troca obrigatória" : intervalo(m) ? "Trocas no intervalo" : `Trocas no minuto ${m}`;
  const fol = (id: Id) => L.en?.[id] ?? 100;
  // o painel: a caixa amarela, o título, as trocas e paradas usadas e o time em campo agora
  const caixa = (corpo: ReactNode) => (
    <SuperficieCtx.Provider value="sumula">
      <View testID="vivoTroca" style={[estilos.troca, {backgroundColor: FUNDO[escuro ? 1 : 0]}]}>
        <T v="h3" tam={18} style={estilos.titulo}>{titulo}</T>
        <Cont>Trocas: {L.sub} de {SUB.max} · paradas: {L.par} de {SUB.paradas}{intervalo(m) ? " · o intervalo não conta" : L.aberta ? " · esta parada já contou" : " · trocar agora gasta 1 parada"}.</Cont>
        <Cont>Em campo: <B>{form(c0)}</B> · ataque <B>{Math.round(agora.att)}</B> · defesa <B>{Math.round(agora.def)}</B>. Mínimo: 1 goleiro, 3 defensores e 2 meio-campistas.</Cont>
        {corpo}
      </View>
    </SuperficieCtx.Provider>
  );

  if (semGol) {
    // goleiro expulso (ou machucado sem reposição): troca obrigatória ou, sem troca, alguém vai para o gol
    const gk = G.P[T0.golPend!], oque = expulso ? "foi expulso" : "saiu machucado";
    const marca = (id: Id): Marca[] => [...(P.pend.includes(id) ? ["✚ "] : []), ...(P.am.includes(id) ? ["cartao" as const, " "] : [])];
    const leituraMarca = (id: Id) => P.pend.includes(id) ? "machucado" : "";
    if (T0.tipo === "goleiro") {
      const sel = vv.sel != null ? G.P[vv.sel] : null;
      return caixa(<>
        <Frase><B>{gk.n}</B> {oque}. Troca obrigatória: escolha o jogador de linha que sai e o goleiro que entra.</Frase>
        <Grupo titulo="Sai" aposTexto>
          {T0.sai.map(id => <Linha key={id} p={G.P[id]} L={L} testID={`troca-saig-${id}`} on={id === vv.sel} marcas={[...marca(id), ...(id === vv.sel ? ["✓ "] : [])]}
            leitura={leituraMarca(id)} aoTocar={() => mudarVivo(v => selecionar(v, id))} />)}
        </Grupo>
        <Grupo titulo={`Goleiro que entra no lugar de ${sel?.n ?? ""}`}>
          {T0.entram.map(p => <Linha key={p.id} p={p} L={L} testID={`troca-entrag-${p.id}`} marcas={["↑ "]} aoTocar={() => agirVivo((G, v) => goleiroDoBanco(G, v, p.id))} />)}
        </Grupo>
      </>);
    }
    if (T0.tipo === "semGoleiro") return caixa(<>
      <Frase><B>{gk.n}</B> {oque} e não há jogador de linha que possa ir para o gol: o time segue sem goleiro.</Frase>
      <Pe aposTexto><Botao pri testID="vivoSemGol" style={estilos.botao} onPress={() => agirVivo(seguirSemGoleiro)}>Seguir sem goleiro</Botao></Pe>
    </>);
    const motivo = {trocas: "você não tem mais trocas", paradas: "as 3 paradas já foram usadas", goleiro: "não há goleiro disponível no banco", linha: "não há jogador de linha para sair", banco: ""}[T0.motivo ?? "trocas"];
    return caixa(<>
      <Frase><B>{gk.n}</B> {oque} e {motivo}. Escolha o jogador de linha que vai para o gol até o fim da partida.</Frase>
      <Grupo titulo="Vai para o gol" aposTexto>
        {T0.gol.map(id => <Linha key={id} p={G.P[id]} L={L} testID={`troca-gol-${id}`} marcas={[...(id === T0.sugerido ? ["sugerido · "] : []), ...marca(id), "🧤 "]}
          leitura={[id === T0.sugerido ? "sugerido" : "", leituraMarca(id)].filter(Boolean).join(", ")} aoTocar={() => agirVivo((G, v) => improvisarNoGol(G, v, id))} />)}
      </Grupo>
    </>);
  }
  let aviso: ReactNode = null;
  if (forcado) {
    // lesão: troca obrigatória; sem ninguém que possa entrar (ou sem trocas), o time fica com um a menos
    const p = G.P[lesionados[0]], ps = papel(G, L, p.id);
    const fica = (T0.motivo === "goleiro" ? " Não há goleiro no banco" : T0.motivo === "banco" ? " Ninguém no banco pode entrar no lugar dele" : " Você não tem mais trocas") + ": o time segue com um a menos" + (ps === "G" ? " e um jogador de linha vai para o gol." : ".");
    aviso = <Frase><B>{p.n}</B> se machucou e não pode continuar.{T0.tipo === "semTroca" ? fica : " Escolha quem entra."}</Frase>;
    if (T0.tipo === "semTroca") return caixa(<>{aviso}<Pe aposTexto><Botao pri testID="vivoSem" style={estilos.botao} onPress={() => agirVivo(ficarSemTroca)}>Seguir com um a menos</Botao></Pe></>);
  } else if (T0.tipo === "acabou") return caixa(<><T>Você não tem mais trocas nesta partida.</T><Pe><Fechar /></Pe></>);

  // quem sai (o improvisado no gol fica até o fim: só sai se se machucar) e quem pode entrar no lugar do selecionado
  const selId = vv.sel!, sel = G.P[selId], ps = papel(G, L, selId), entram = T0.entram;
  const preso = ps !== "G" && c0[ps] <= MINIMO[ps];  // a posição dele está no mínimo: só entra alguém da mesma posição
  const regra = ps === "G" ? "Goleiro só troca com goleiro." : preso ? `Com ${qtd(c0[ps], ps)} em campo (${c0[ps] < MINIMO[ps] ? `o mínimo é ${MINIMO[ps]}` : "o mínimo"}), só entra ${POS[ps]} no lugar dele.` : "";
  const semFolego = (id: Id) => G.P[id].s === "G" || papel(G, L, id) === "G";
  // quem pode entrar, por posição (a mesma primeiro); com o efeito de cada um na formação, no ataque e na defesa
  const grupos = (["G", "D", "M", "A"] as const).slice().sort((x, y) => Number(x !== ps) - Number(y !== ps)).map(st => [st, entram.filter(p => p.s === st)] as const).filter(g => g[1].length);
  const entra = (p: Jogador) => {
    const e = efeitoTroca(G, L, selId, p.id), att = e.forca.att - agora.att, def = e.forca.def - agora.def;
    const fo = p.s === "G" ? "" : `fôlego ${Math.round(fol(p.id))}%${p.dg ? ", jogou há pouco" : ""}, `;
    return (
      <Linha key={p.id} p={p} L={L} testID={`troca-entra-${p.id}`} marcas={["↑ "]} leitura={`${fo}${form(e.contagem)}, ataque ${sinalTxt(att)}, defesa ${sinalTxt(def)}`}
        aoTocar={() => agirVivo((G, v) => substituir(G, v, p.id))}
        extra={<>
          {p.s === "G" ? null : <><Folego v={fol(p.id)} />{p.dg ? " · jogou há pouco" : ""}{"\n"}</>}
          {form(e.contagem)} · ataque <Sinal x={att} /> · defesa <Sinal x={def} />
        </>} />
    );
  };
  const cansado = ps !== "G" && fol(selId) < 100;
  return caixa(<>
    {aviso}
    <Grupo titulo="Sai" aposTexto>
      {T0.sai.map(id => <Linha key={id} p={G.P[id]} L={L} testID={`troca-sai-${id}`} on={id === selId}
        marcas={[...(P.am.includes(id) ? ["cartao" as const, " "] : []), ...(id === selId ? ["✓ "] : [])]}
        extra={semFolego(id) ? null : <Folego v={fol(id)} />} leitura={semFolego(id) ? "" : `fôlego ${Math.round(fol(id))}%`}
        aoTocar={() => mudarVivo(v => selecionar(v, id))} />)}
    </Grupo>
    <Grupo titulo={`Entra no lugar de ${sel.n}`}>
      {regra ? <Cont>{regra}</Cont> : null}
      <Cont>Fôlego de quem está no banco e o efeito se entrar agora{intervalo(m) ? ", no intervalo" : `, aos ${m}'`}.{cansado ? ` ${sel.n.split(" ")[0]} está com ${Math.round(fol(selId))}% de fôlego: quanto mais ele cansar, maior o ganho.` : ""}</Cont>
      {grupos.length ? grupos.map(([st, ps2], i) => (
        <View key={`${selId}-${st}`}>
          <T tam={13} peso={700} muted style={[estilos.gpos, i === 0 && {marginTop: 2}]}>{NOMES_POS[st][1][0].toUpperCase() + NOMES_POS[st][1].slice(1)}</T>
          {ps2.slice(0, 5).map(entra)}
          {ps2.length > 5 ? <Detalhes mini resumo={`Ver mais ${ps2.length - 5}`} testID={`troca-mais-${st}`}>{ps2.slice(5).map(entra)}</Detalhes> : null}
        </View>
      )) : <T muted>Não há quem possa entrar no lugar dele.</T>}
    </Grupo>
    {forcado ? null : <Pe><Fechar /></Pe>}
  </>);
}

const estilos = StyleSheet.create({
  troca: {borderWidth: 2, borderColor: BORDA, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, marginTop: 12},
  titulo: {marginBottom: 6},
  cont: {lineHeight: 21, marginBottom: 8},
  negrito: {fontFamily: texto(700)},
  frase: {marginBottom: 8},
  grTit: {marginTop: 10, marginBottom: 6},
  gpos: {marginTop: 10, marginBottom: 2, lineHeight: 19.5},
  linha: {flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingVertical: 6, paddingHorizontal: 8, borderBottomWidth: 1},
  marcaSel: {position: "absolute", top: 0, bottom: 0, left: 0, width: 4},
  ps: {width: 40},
  nm: {flex: 1, minWidth: 0},
  nome: {fontFamily: texto(400), fontSize: 15, lineHeight: 19.5},
  hab: {fontSize: 13},
  forte: {fontFamily: texto(700)},
  prev: {marginTop: 1, fontFamily: texto(400), fontSize: 12.5, lineHeight: 17.5},
  b: {fontFamily: texto(700)},
  mk: {flexDirection: "row", alignItems: "center"},
  mkTxt: {fontFamily: texto(400), fontSize: 13, lineHeight: 19.5},
  cartao: {marginLeft: 3},
  forca: {fontFamily: texto(700), fontSize: 15, lineHeight: 22.5, fontVariant: ["tabular-nums"]},
  tools: {flexDirection: "row", marginTop: 12},
  botao: {minHeight: 44}
});
