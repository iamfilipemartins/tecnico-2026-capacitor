// Fim da temporada no fim da rodada: o resumo (posição, campeões, quem sobe e quem cai, a Copa), a avaliação da diretoria
// com os convites de outros clubes (Assumir), as finanças com os contratos que terminam e os prêmios de cada série; e o
// quadro do playoff de acesso logo depois de cada perna. Versão web: resumoHTML, poResumo, dirResumoHTML, finHTML,
// premiosHTML e poHTML em resumos.js, ofertaClube em diretoria.js, balancoHTML em mercado.js
import type {ReactNode} from "react";
import {StyleSheet, Text, View, type StyleProp, type TextStyle} from "react-native";
import {NOMES} from "@dados";
import {assumirClube} from "@jogo/motor/comandos";
import {conta, mi, virg} from "@jogo/motor/consultas";
import {confTxt, posAtual} from "@jogo/motor/engine/diretoria";
import {elencoDe, ultimoAno} from "@jogo/motor/engine/mercado";
import {OBJ_TXT, PAT_BONUS, PAT_TIPOS} from "@jogo/motor/engine/patrocinio";
import {artC, doC} from "@jogo/motor/engine/pretemporada";
import {reais, virg1} from "@jogo/motor/engine/propostas";
import {divDe, forcaTime} from "@jogo/motor/engine/temporada";
import {nomeC} from "@jogo/motor/texto";
import type {Balanco, Div, Jogo, Premio, Resumo, Setor, Sigla} from "@jogo/motor/tipos";
import {Aviso, Botao, Camisa, Cartao, T} from "../../componentes";
import {agir} from "../../jogo";
import {UI, abaPadrao, limpar} from "../../ui";
import {useRolagem} from "../../rolagem";
import {SOMBRA, texto, useCores, useTinta} from "../../tema";
import {Sw} from "./Marcas";
import {POS_PO, linhasBalanco} from "./logica";
import {Bloco} from "./Bloco";

/** parágrafo (16, com o espaço da versão web entre parágrafos) */
function P({children, mt = 16, mb, tam, muted, style}: {children: ReactNode; mt?: number; mb?: number; tam?: number; muted?: boolean; style?: StyleProp<TextStyle>}) {
  return <T tam={tam} muted={muted} style={[{marginTop: mt, marginBottom: mb, lineHeight: (tam ?? 16) * 1.5}, style]}>{children}</T>;
}
/** negrito dentro do parágrafo */
const B = ({children, cor}: {children: ReactNode; cor?: string}) => <Text style={{fontFamily: texto(700), color: cor}}>{children}</Text>;
/** camisa e nome do clube no meio do texto */
const Clube = ({s, b, depois}: {s: Sigla; b?: boolean; depois?: boolean}) => depois ? <>{b ? <B>{nomeC(s)}</B> : nomeC(s)}<Sw s={s} /></> : <><Sw s={s} />{b ? <B>{nomeC(s)}</B> : nomeC(s)}</>;
/** lista de clubes com a camisa, separados por vírgula */
const clubes = (xs: Sigla[]) => xs.map((s, i) => <Text key={s}>{i ? ", " : ""}<Clube s={s} /></Text>);
/** subtítulo dentro do resumo (h3.sec) */
const H3 = ({children, mt = 26, mb = 0}: {children: string; mt?: number; mb?: number}) => <T v="h3" tam={20} style={{marginTop: mt, marginBottom: mb}}>{children}</T>;

/** um clube que oferece o cargo: camisa, divisão, posição, força do time, caixa e o botão de assumir */
export function OfertaClube({G, s}: {G: Jogo; s: Sigla}) {
  const t = useTinta(), rol = useRolagem(), d = divDe(G, s), p = posAtual(G, s);
  const info = `Série ${d}${(G.tab?.[s]?.j || 0) ? ` · ${p}º lugar` : ""} · força ${virg1(forcaTime(G, s))} · caixa de ${reais(G.cx[s] ?? 0)}`;
  const assumir = () => { agir(G => { if (assumirClube(G, s)) { limpar("passo"); UI.aba = abaPadrao(); } }); rol.topo(); };
  return (
    <View style={[estilos.ofc, {borderTopColor: t.line}]}>
      <View style={{width: 44}}><Camisa s={s} tam={40} /></View>
      <View style={estilos.ofcNm} accessible accessibilityLabel={`${nomeC(s)}: ${info}`}>
        <T peso={700}>{nomeC(s)}</T>
        <T v="peq" tam={13} muted style={{lineHeight: 17}}>{info}</T>
      </View>
      <Botao pri peq testID={`assumir-${s}`} rotulo={`Assumir ${artC(s)}`} onPress={assumir}>Assumir</Botao>
    </View>
  );
}

/** as metas da diretoria, a confiança e os convites */
function Diretoria({G, R}: {G: Jogo; R: Resumo}) {
  const c = useCores(), t = useTinta(); if (!R.dir) return null;
  const meta = (rot: string, txt: string, ok: boolean, primeira?: boolean) => (
    <View key={rot} style={[estilos.mt, !primeira && {borderTopWidth: 1, borderTopColor: t.line}]} accessible accessibilityLabel={`${rot}: ${txt}, ${ok ? "cumprida" : "não cumprida"}`}>
      <Text style={[estilos.mi, {color: ok ? c.win : c.loss}]}>{ok ? "✓" : "✗"}</Text>
      <T tam={15} style={{flex: 1, lineHeight: 22}}><B>{rot}:</B> {txt}</T>
    </View>
  );
  const conv = G.conv?.length && G.fase === "fim" ? G.conv : null;
  return (
    <View>
      <H3>Diretoria</H3>
      <View style={{marginTop: 6, marginBottom: 8}}>
        {meta("Campeonato", R.dir.metas.liga, R.dir.liga, true)}
        {R.dir.metas.copa ? meta(`${NOMES.copa}`, R.dir.metas.copa, !!R.dir.copa) : null}
        {meta("Finanças", R.dir.metas.fin, R.dir.fin)}
      </View>
      <P mt={8}>Confiança da diretoria: <B>{R.dir.conf}</B> de 100 ({confTxt(R.dir.conf)}).{conv ? ` Você recebeu ${conv.length === 1 ? "um convite" : `${conv.length} convites`}:` : ""}</P>
      {conv ? <View style={{marginTop: 16}}>{conv.map(s => <OfertaClube key={s} G={G} s={s} />)}</View> : null}
    </View>
  );
}

/** receitas e despesas da temporada, com o saldo e o caixa no fim */
function TabelaBalanco({b, cx}: {b: Balanco; cx?: number | null}) {
  const c = useCores(), t = useTinta();
  return (
    <View style={[estilos.tw, SOMBRA, {backgroundColor: c.bg}]}>
      {linhasBalanco(b, cx).map(([rot, v, tot, sinal]) => (
        <View key={rot} style={[estilos.bal, {borderTopColor: t.line}]} accessible accessibilityLabel={`${rot}: ${mi(v)}`}>
          <T v="peq" tam={14.5} peso={tot ? 700 : 400} style={{flex: 1, lineHeight: 22}}>{rot}</T>
          <T v="peq" tam={14.5} peso={tot ? 700 : 400} num cor={sinal === "pos" ? c.win : sinal === "neg" ? c.loss : undefined}>{mi(v)}</T>
        </View>
      ))}
    </View>
  );
}

/** finanças da temporada no resumo e os contratos que terminam (renove antes de seguir) */
function Financas({G, R}: {G: Jogo; R: Resumo}) {
  if (!R.fin) return null;
  const venc = G.fase === "fim" ? elencoDe(G, G.clube).filter(p => ultimoAno(G, p)) : [];
  // patrocínio do formato antigo: o bônus pela meta vinha em "bonus"
  const pat = R.pat as (NonNullable<Resumo["pat"]> & {bonus?: number}) | null | undefined;
  const bonus = pat?.bon == null ? (pat?.obj ? <P>Bônus do patrocínio ({pat.n}, meta de {OBJ_TXT[pat.obj]}): {pat.bonus ? <B>{mi(pat.bonus)}</B> : "meta não cumprida"}.</P> : null)
    : PAT_BONUS.has(pat.t) ? <P>Bônus do patrocínio ({pat.n}, {PAT_TIPOS[pat.t].toLowerCase()}): {pat.bon ? <B>{mi(pat.bon)}</B> : "nenhum"}{pat.obj ? `; meta de ${OBJ_TXT[pat.obj]} ${pat.ok ? "cumprida" : "não cumprida"}` : pat.tit ? `; ${pat.ok ? "título conquistado" : "sem o título"}` : ""}.</P> : null;
  const nomes = venc.sort((a, b) => b.ce - a.ce).slice(0, 6).map(p => p.n).join(", ");
  return (
    <View>
      <H3 mt={16} mb={6}>Finanças</H3>
      <P mt={10}>Premiação pelo {R.pos}º lugar{R.div === "B" && R.promovidos.includes(G.clube) ? " e pelo acesso" : ""}: <B>{mi(R.premio ?? NaN)}</B>.</P>
      {bonus}
      <View style={{marginTop: 16}}><TabelaBalanco b={R.fin} cx={R.fin.cx} /></View>
      {venc.length ? (
        <Aviso style={{marginTop: 16}}>
          {`${conta(venc.length, "contrato termina", "contratos terminam")} agora: ${nomes}${venc.length > 6 ? ` e mais ${venc.length - 6}` : ""}. Renove na aba Mercado antes de seguir para a próxima temporada (a resposta sai na hora), ou ${venc.length === 1 ? "ele vira agente livre" : "eles viram agentes livres"}.`}
        </Aviso>
      ) : null}
    </View>
  );
}

const POS: Record<Setor, string> = {G: "Goleiro", D: "Defesa", M: "Meio-campo", A: "Ataque"};
/** prêmios de uma série, com a seleção do campeonato */
function Premios({R, d}: {R: Resumo; d: Div}) {
  const t = useTinta(), P0 = R.premios?.[d]; if (!P0) return null;
  const media = (v: number) => "média " + virg(v.toFixed(2));
  const itens: [string, Premio | null, (v: number) => string][] = [["Craque", P0.craque, media], ["Revelação", P0.rev, media], ["Artilheiro", P0.art, v => v + " gols"], ["Garçom", P0.gar, v => v + " assistências"]];
  const lista = itens.filter((x): x is [string, Premio, (v: number) => string] => !!x[1]);
  return (
    <View>
      <H3>{`Prêmios da Série ${d}`}</H3>
      <View style={{marginTop: 6}}>
        {lista.map(([rot, x, un], i) => (
          <View key={rot} style={[estilos.prem, i > 0 && {borderTopWidth: 1, borderTopColor: t.line}]} accessible accessibilityLabel={`${rot}: ${x[0]}, ${nomeC(x[1])}${x[2] != null ? `, ${un(x[2])}` : ""}`}>
            <T muted style={{width: 99, lineHeight: 24}}>{rot}</T>
            <View style={{flex: 1, minWidth: 0}}>
              <T peso={700} style={{lineHeight: 24}}>{x[0]}</T>
              <T v="peq" tam={13} muted style={{lineHeight: 19}}>{nomeC(x[1])}{x[2] != null ? ` · ${un(x[2])}` : ""}</T>
            </View>
          </View>
        ))}
      </View>
      {P0.sel.length ? (
        <View style={{marginTop: 10}}>
          <T v="peq" tam={14} peso={700}>Seleção do campeonato</T>
          {(["G", "D", "M", "A"] as const).map(s => {
            const xs = P0.sel.filter(x => x[2] === s);
            return xs.length ? (
              <T key={s} v="peq" tam={14} style={{marginTop: 4, lineHeight: 21}}>
                <Text style={{color: t.muted}}>{POS[s]}:</Text> {xs.map((x, i) => <Text key={i}>{i ? ", " : ""}{x[0]} <Text style={{color: t.muted, fontSize: 11.5}}>({nomeC(x[1])})</Text></Text>)}
              </T>
            ) : null;
          })}
        </View>
      ) : null}
    </View>
  );
}

/** no resumo da temporada: como foi o playoff do seu clube */
function PlayoffResumo({G, R}: {G: Jogo; R: Resumo}) {
  const po = R.po; if (!po || (G.ult && /^Playoff/.test(G.ult.rot))) return null;  // logo depois do playoff, o quadro do placar somado já está na tela
  const rc = R.clube ?? G.clube, k = po.conf.findIndex(c => c.includes(rc)); if (k < 0) return null;
  const [hi, lo] = po.conf[k], [aH, aL] = po.ag[k], subiu = po.venc[k] === rc, [ph, pl] = POS_PO[k];
  return (
    <P>Playoff de acesso: <Clube s={hi} /> <B>{aH} × {aL}</B> <Clube s={lo} depois /> no placar somado. {aH === aL ? `Empate: subiu ${artC(hi)}, mais bem colocado (${ph}º contra ${pl}º).` : `Subiu ${artC(po.venc[k])}.`}{subiu ? "" : <> <B>{nomeC(rc)} não subiu.</B></>}</P>
  );
}

/** o resumo da temporada encerrada */
export function ResumoTemporada({G}: {G: Jogo}) {
  const R = G.resumo!, rc = R.clube ?? G.clube, sub = R.div === "B" && R.promovidos.includes(rc), cai = R.div === "A" && R.rebaixados.includes(rc);
  const caiC = !!R.sobemC && R.div === "B" && R.caemB.includes(rc);
  return (
    <Cartao style={{marginTop: 26}} testID="resumo-temporada">
      <T v="h2" tam={24} style={{marginBottom: 10}}>Temporada {R.temp} encerrada</T>
      <P mt={0} mb={8} tam={18}>{nomeC(rc)} terminou em <B>{R.pos}º na Série {R.div}</B> com {R.pts} pontos.{sub ? <> <B>Acesso à Série A!</B></> : cai ? <> <B>Rebaixado para a Série B.</B></> : caiC ? <> <B>Rebaixado para a Série C.</B></> : null}</P>
      <P mt={8}>Campeão da Série A: <Clube s={R.campA} b /> · Campeão da Série B: <Clube s={R.campB} b /></P>
      <PlayoffResumo G={G} R={R} />
      <P>Sobem: {clubes(R.promovidos)}.{"\n"}Caem da A: {clubes(R.rebaixados)}.{R.sobemC ? <>{"\n"}Caem para a Série C (um ano fora das competições): {clubes(R.caemB)}.{"\n"}Voltam da Série C: {clubes(R.sobemC)}.</> : null}</P>
      {R.campC ? <P>Campeão da {NOMES.copa}: <Clube s={R.campC} b />{R.copa ? ` · ${nomeC(rc)} na Copa: ${R.copa.toLowerCase()}` : ""}</P> : null}
      <Diretoria G={G} R={R} />
      <Financas G={G} R={R} />
      <Premios R={R} d={R.div} />
      <Premios R={R} d={R.div === "A" ? "B" : "A"} />
      <P muted mb={16}>Antes da próxima temporada: as promessas crescem, a faixa de cada jogador se aproxima do nível do time, quem sobe ganha um pouco de força e quem cai perde um pouco, quem fez 40 anos renasce como jovem e abre a pré-temporada, com 10 dias de janela de transferências. Cartões e lesões zeram.</P>
    </Cartao>
  );
}

/** playoff da Série B: o placar somado de cada confronto e quem sobe (empate no placar somado classifica o mais bem
 * colocado: não há pênaltis). Depois da ida, diz como a volta se decide; depois da volta, quem subiu e por quê */
export function Playoff({G}: {G: Jogo}) {
  const c = useCores(), po = G.po;
  if (!po || !G.ult || !/^Playoff/.test(G.ult.rot) || po.perna < 1) return null;
  const fim = po.perna >= 2, k0 = po.conf.findIndex(x => x.includes(G.clube));
  return (
    <Bloco titulo="Playoff de acesso">
      <Cartao>
        {k0 >= 0 && fim ? <T tam={16} style={{marginBottom: 8}}>{po.venc[k0] === G.clube ? <B cor={c.win}>{nomeC(G.clube)} conquistou o acesso à Série A!</B> : <B>{nomeC(G.clube)} não subiu.</B>}</T> : null}
        {po.conf.map(([hi, lo], k) => {
          const [aH, aL] = po.ag[k], [ph, pl] = POS_PO[k], eu = k === k0;
          const txt = !fim ? `Depois da ida. A volta é na casa ${doC(hi)} (${ph}º); empate no placar somado classifica ${artC(hi)}, mais bem colocado. Não há pênaltis.`
            : aH === aL ? `Empate no placar somado: sobe ${artC(hi)}, mais bem colocado na Série B (${ph}º contra ${pl}º). Não há pênaltis.`
            : `Sobe ${artC(po.venc[k])}, que fez mais gols nos dois jogos.`;
          return (
            <View key={k} style={[estilos.pol, k > 0 && {borderTopWidth: 1, borderTopColor: c.line, paddingTop: 8}]}>
              <T tam={16} peso={eu ? 600 : 400} style={{lineHeight: 24}}><Clube s={hi} /> <B>{aH} × {aL}</B> <Clube s={lo} depois /></T>
              <T v="peq" tam={13.5} muted style={{marginTop: 2, lineHeight: 20}}>{txt}</T>
            </View>
          );
        })}
      </Cartao>
    </Bloco>
  );
}

const estilos = StyleSheet.create({
  ofc: {flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: 1},
  ofcNm: {flex: 1, minWidth: 0},
  mt: {flexDirection: "row", gap: 6, paddingVertical: 7},
  mi: {width: 22, textAlign: "center", fontFamily: texto(800), fontSize: 16, lineHeight: 22},
  tw: {borderRadius: 18, paddingTop: 2, paddingHorizontal: 10, paddingBottom: 6},
  bal: {flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 5, paddingHorizontal: 2, borderTopWidth: 1},
  prem: {flexDirection: "row", gap: 10, alignItems: "baseline", paddingVertical: 8},
  pol: {paddingBottom: 8}
});
