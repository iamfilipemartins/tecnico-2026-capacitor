// Buscar jogadores: por setor ou pelo nome, com filtro (negociáveis, no seu caixa, sem clube), potencial mínimo e ordem, de 50
// em 50. O toque num jogador abre a proposta (valor, salário e duração) e o pedido de empréstimo. Versão web: buscaHTML,
// buscaLista, acoesBusca e pedeHTML em negociacoes.js; .mbusca em 07-jogo.css.
import {useReducer, useState} from "react";
import {StyleSheet, TextInput, View, useWindowDimensions} from "react-native";
import {ECO, LIVRE, salMercado, valorDe} from "@jogo/motor/engine/mercado";
import {janelaAberta, type MapaElencos} from "@jogo/motor/engine/negociacao";
import {enviarProposta, erroCompra, quandoResposta, reais, salTxt, virg1} from "@jogo/motor/engine/propostas";
import {erroEmprestimo, pelo} from "@jogo/motor/engine/emprestimos";
import {conta, negDe, salCurto} from "@jogo/motor/consultas";
import {nomeC} from "@jogo/motor/texto";
import type {Jogador, Jogo, Setor} from "@jogo/motor/tipos";
import {Botao, Cartao, Segmento, Seletor, T, type Opcao} from "../../componentes";
import {texto, useCores} from "../../tema";
import {fazer, mv, type FiltroBusca, type OrdemBusca} from "./estado";
import {B, Bt, Ferramentas, Gr, Par, useLinhasMerc} from "./comuns";
import {Macoes, Pm, tocarLinha, verFicha} from "./elenco";
import {ORD_TXT, buscaLista, opsAnos, opsSal, opsValor, situacao} from "./logica";
import {useAosPoucos} from "../../aosPoucos";

const SETS: [Setor, string][] = [["G", "Goleiros"], ["D", "Defesa"], ["M", "Meio"], ["A", "Ataque"]];
const FILS: Opcao<FiltroBusca>[] = [{v: "todos", rot: "Todos"}, {v: "neg", rot: "Negociáveis"}, {v: "caixa", rot: "Valor no meu caixa"}, {v: "livres", rot: "Sem clube"}];
const POTS: Opcao<number>[] = [{v: 0, rot: "Qualquer"}, {v: 70, rot: "70 ou mais"}, {v: 75, rot: "75 ou mais"}, {v: 80, rot: "80 ou mais"}, {v: 85, rot: "85 ou mais"}];
const ORDS: Opcao<OrdemBusca>[] = [{v: "forca", rot: "Overall"}, {v: "pot", rot: "Potencial"}, {v: "novos", rot: "Mais novos"}, {v: "velhos", rot: "Mais velhos"}];

export function Busca({G}: {G: Jogo}) {
  const c = useCores(), larg = Math.min(useWindowDimensions().width, 960) - 64;
  // filtros e nome só redesenham a busca (o campo não perde o foco), como na versão web
  const [, redesenhar] = useReducer((n: number) => n + 1, 0);
  const filtrar = (f: () => void) => { f(); mv.sel = null; mv.lim = 50; redesenhar(); };
  return (
    <View testID="merc-busca-cx">
      <Cartao style={{marginTop: 26}}>
        <Segmento rotulo="Posição" min={(larg - 12) / 4 - 5} valor={mv.nome ? "" : mv.set} aoMudar={s => filtrar(() => { if (s) mv.set = s; mv.nome = ""; })}
          opcoes={SETS.map(([s, n]) => ({v: s, rot: n, testID: `merc-pos-${s}`}))} />
        <View style={estilos.linha}>
          <Par rot="Mostrar"><Seletor rotulo="Mostrar" testID="merc-fil" valor={mv.fil} opcoes={FILS} aoMudar={v => filtrar(() => { mv.fil = v; })} /></Par>
          <Par rot="Nome">
            <TextInput testID="merc-busca" accessibilityLabel="Nome" value={mv.nome} placeholder="Ex.: Hulk" placeholderTextColor={c.muted} autoComplete="off" autoCorrect={false}
              spellCheck={false} autoCapitalize="none" returnKeyType="search" inputMode="search" onChangeText={t => filtrar(() => { mv.nome = t; })}
              style={[estilos.campo, {backgroundColor: c.bg, borderColor: c.line, color: c.ink}]} />
          </Par>
        </View>
        <View style={estilos.linha}>
          <Par rot="Potencial"><Seletor rotulo="Potencial" testID="merc-pot" valor={mv.pot} opcoes={POTS} aoMudar={v => filtrar(() => { mv.pot = v; })} /></Par>
          <Par rot="Ordenar por"><Seletor rotulo="Ordenar por" testID="merc-ord" valor={mv.ord} opcoes={ORDS} aoMudar={v => filtrar(() => { mv.ord = v; })} /></Par>
        </View>
      </Cartao>
      {/* outro filtro é outra lista (a nova abre aos poucos) */}
      <Lista key={[mv.set, mv.fil, mv.nome, mv.pot, mv.ord].join("|")} G={G} mais={() => { mv.lim = (mv.lim || 50) + 50; redesenhar(); }} />
    </View>
  );
}
/** a lista da busca, o "mostrar mais" e a contagem */
function Lista({G, mais}: {G: Jogo; mais: () => void}) {
  const {ps, n, lim, M, nome} = buscaLista(G, mv), ate = useAosPoucos(ps.length, 80);  // ao abrir, as linhas de uma tela; o resto logo depois
  const linha = useLinhasMerc();
  if (!n) return <T v="peq" tam={14} muted style={estilos.mres}>Ninguém encontrado{nome ? " com esse nome" : ""}{mv.pot ? ` com potencial ${mv.pot} ou mais` : ""}.</T>;
  return (
    <View>
      <Gr style={{marginTop: 12}} testID="merc-lista">
        {ps.slice(0, ate).map(p => (
          <View key={p.id}>
            {linha(G, p, [{v: virg1(valorDe(G, p)), r: "valor (mi)"}, {v: salCurto(salMercado(G, p)), r: "salário/mês"}, situacao(p, M)], mv.sel === p.id, () => tocarLinha(p.id))}
            {mv.sel === p.id ? <AcoesBusca key={`${p.id}:${mv.pre?.v ?? ""}:${mv.pre?.sal ?? ""}`} G={G} p={p} M={M} /> : null}
          </View>
        ))}
      </Gr>
      {ate < ps.length ? null : <>
        {n > lim ? <Botao testID="merc-mais" onPress={mais} style={{marginTop: 12}}>{`Mostrar mais ${Math.min(50, n - lim)} (de ${n - lim} restantes)`}</Botao> : null}
        <T v="peq" tam={14} muted style={estilos.mres}>{n > lim ? `Mostrando ${lim} de ${n}, ${ORD_TXT[mv.ord]}.` : `${conta(n, "jogador", "jogadores")}.`} Valor de mercado em R$ milhões; salário de mercado por mês.</T>
      </>}
    </View>
  );
}
/** as ações de um jogador de outro clube (ou sem clube): a ficha, a proposta e o pedido de empréstimo */
function AcoesBusca({G, p, M}: {G: Jogo; p: Jogador; M: MapaElencos}) {
  const livre = p.c === LIVRE, x = negDe(G, p.id, "compra"), e = M.get(p.id), pre = mv.pre?.id === p.id ? mv.pre : null;
  const val = opsValor(G, p, pre?.v), sal = opsSal(G, p, pre?.sal), anos = opsAnos(G, p, false);
  const [vVal, setVal] = useState(val.sel), [vSal, setSal] = useState(sal.sel), [vAnos, setAnos] = useState(anos.sel);
  const sit = livre ? "" : e?.neg ? `O ${nomeC(p.c)} listou como negociável: aceita menos que o valor.` : e?.chave ? `É um dos destaques do ${nomeC(p.c)}: só sai por bem mais que o valor.`
    : e?.tit ? `Titular no ${nomeC(p.c)}: o clube pede mais que o valor.` : `Reserva no ${nomeC(p.c)}: o clube pede um pouco mais que o valor.`;
  const topo = <>
    <Ferramentas><Bt testID="merc-ficha" onPress={() => verFicha(p.id)}>Ver ficha e comparar</Bt></Ferramentas>
    <Pm>{livre ? "Sem clube: assina só pelo salário." : `Valor de mercado: ${reais(valorDe(G, p))}. ${sit}`}</Pm>
    <Pm>{livre ? "" : `Ganha ${salTxt(p.sal || 0)}. `}Salário de mercado: {salTxt(salMercado(G, p))}. Clube maior, da Série A ou mais forte atrai: ele aceita menos.</Pm>
  </>;
  if (p.ep) return <Macoes testID="merc-acoes">{topo}<Pm peso={600}>Está emprestado {pelo(p.ep)} até o fim da temporada: não dá para negociar agora.</Pm></Macoes>;
  if (x?.st === "env") return <><Macoes testID="merc-acoes">{topo}<Pm peso={600}>Proposta enviada. A resposta chega {quandoResposta(G)}.</Pm></Macoes><Pede G={G} p={p} M={M} /></>;
  if (x?.st === "acordo") return <Macoes testID="merc-acoes">{topo}<Pm peso={600}>Acordo fechado: confirme ou cancele em Negociações, no alto da aba.</Pm></Macoes>;
  if (x?.fim) return <><Macoes testID="merc-acoes">{topo}<Pm peso={600}>{nomeC(p.c)} encerrou a negociação por ele nesta janela.</Pm></Macoes><Pede G={G} p={p} M={M} /></>;
  const motivo = erroCompra(G, p, 0, M);
  const selSal = <Par rot="Salário"><Seletor rotulo="Salário" testID="merc-psal" valor={vSal} opcoes={sal.ops} aoMudar={setSal} /></Par>;
  const selAnos = <Par rot="Contrato"><Seletor rotulo="Contrato" testID="merc-panos" valor={vAnos} opcoes={anos.ops} aoMudar={setAnos} /></Par>;
  return (
    <>
      <Macoes testID="merc-acoes">
        {topo}
        {livre ? <View style={estilos.nform}>{selSal}{selAnos}</View> : <>
          <View style={estilos.nform}><Par rot="Valor"><Seletor rotulo="Valor" testID="merc-pval" valor={vVal} opcoes={val.ops} aoMudar={setVal} /></Par>{selSal}</View>
          <View style={estilos.nform}>{selAnos}</View>
        </>}
        <Ferramentas>
          <Bt pri tamPri={15} testID="merc-env" disabled={!!motivo} onPress={() => fazer(G => { const r = enviarProposta(G, "compra", p.id, livre ? 0 : vVal, vSal, vAnos); if (r.ok) mv.pre = null; return r; })}>Enviar proposta</Bt>
        </Ferramentas>
        <Pm muted>{motivo || `A resposta chega ${quandoResposta(G)}: aceita, contraproposta ou recusa. Na terceira tentativa sem acordo, o clube encerra a negociação.`}</Pm>
      </Macoes>
      <Pede G={G} p={p} M={M} />
    </>
  );
}
/** pedir emprestado (só reservas de outros clubes, com a janela aberta): você paga o salário até o fim da temporada */
function Pede({G, p, M}: {G: Jogo; p: Jogador; M: MapaElencos}) {
  if (p.c === LIVRE) return null;
  if (!janelaAberta(G)) return <Macoes emp><Pm muted>Empréstimo só com a janela aberta: na pré-temporada e entre as rodadas {ECO.janela[0] + 1} e {ECO.janela[1] + 1}.</Pm></Macoes>;
  const x = negDe(G, p.id, "pede"), e = erroEmprestimo(G, "pede", p, M);
  if (x) return <Macoes emp><Pm peso={600}>Pedido de empréstimo enviado: resposta {quandoResposta(G)}.</Pm></Macoes>;
  return (
    <Macoes emp>
      <Pm><B>Empréstimo</B> até o fim da temporada: você paga o salário ({salTxt(p.sal || 0)}), sem valor de transferência.</Pm>
      <Ferramentas><Bt testID="merc-pede" disabled={!!e} onPress={() => fazer(G => enviarProposta(G, "pede", p.id))}>Pedir emprestado</Bt></Ferramentas>
      {e ? <Pm muted>{e}</Pm> : null}
    </Macoes>
  );
}

const estilos = StyleSheet.create({
  linha: {flexDirection: "row", gap: 10, marginTop: 12},
  campo: {minHeight: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontFamily: texto(400), fontSize: 16},
  mres: {marginTop: 10, marginHorizontal: 2},
  nform: {flexDirection: "row", gap: 10, marginTop: 10}
});
