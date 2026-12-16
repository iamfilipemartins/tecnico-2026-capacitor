// Resumo da temporada encerrada (no alto da Tabela, na fase "fim"): posição final, campeões, playoff, quem sobe e quem
// cai, a Copa, as metas da diretoria e os convites, as finanças e os prêmios de cada série.
// Versão web: resumoHTML, poResumo, dirResumoHTML, finHTML e premiosHTML em resumos.js; ofertaClube em diretoria.js
import {StyleSheet, Text, View} from "react-native";
import {NOMES} from "@dados";
import type {Div, PremiosSerie, Resumo, Setor, Sigla} from "@jogo/motor/tipos";
import {divDe, forcaTime} from "@jogo/motor/engine/temporada";
import {reais, virg1} from "@jogo/motor/engine/propostas";
import {confTxt, posAtual} from "@jogo/motor/engine/diretoria";
import {OBJ_TXT, PAT_BONUS, PAT_TIPOS} from "@jogo/motor/engine/patrocinio";
import {assumirClube} from "@jogo/motor/comandos";
import {conta, mi, virg} from "@jogo/motor/consultas";
import {nomeC} from "@jogo/motor/texto";
import {agir, useJogo} from "../../jogo";
import {UI, abaPadrao, limpar} from "../../ui";
import {useRolagem} from "../../rolagem";
import {Aviso, Botao, Camisa, Cartao, T} from "../../componentes";
import {FIXAS, SOMBRA, titulo, useCores} from "../../tema";
import {contratosVencendo, playoffResumo, totaisBalanco} from "./logica";
import {Frase, Titulo, type Parte} from "./pecas";

/** os clubes de uma lista, com a camisa antes do nome: "Garoa, Planalto" */
const clubes = (xs: Sigla[]): Parte[] => xs.flatMap((s, i) => [...(i ? [", "] : []), {sw: s}, nomeC(s)]);

export function ResumoTemporada() {
  const G = useJogo()!, R = G.resumo!, rc = R.clube ?? G.clube, sub = R.div === "B" && R.promovidos.includes(rc), cai = R.div === "A" && R.rebaixados.includes(rc);
  const caiC = !!R.sobemC && R.div === "B" && R.caemB.includes(rc), po = playoffResumo(G, R);
  return (
    <Cartao style={{marginTop: 14}} testID="resumo">
      <T v="h2" tam={24} style={{marginBottom: 10}}>Temporada {R.temp} encerrada</T>
      <Frase tam={18} partes={[`${nomeC(rc)} terminou em `, {b: `${R.pos}º na Série ${R.div}`}, ` com ${R.pts} pontos.`,
        ...(sub ? [" ", {b: "Acesso à Série A!"}] : cai ? [" ", {b: "Rebaixado para a Série B."}] : caiC ? [" ", {b: "Rebaixado para a Série C."}] : [])]} />
      <Frase style={estilos.p} partes={["Campeão da Série A: ", {sw: R.campA}, {b: nomeC(R.campA)}, " · Campeão da Série B: ", {sw: R.campB}, {b: nomeC(R.campB)}]} />
      {po ? <Frase style={estilos.p} partes={["Playoff de acesso: ", {sw: po.hi}, `${nomeC(po.hi)} `, {b: `${po.aH} × ${po.aL}`}, ` ${nomeC(po.lo)}`, {sw: po.lo}, ` no placar somado. ${po.txt}`,
        ...(po.subiu ? [] : [" ", {b: `${nomeC(rc)} não subiu.`}])]} /> : null}
      <View style={estilos.p}>
        <Frase partes={["Sobem: ", ...clubes(R.promovidos), "."]} />
        <Frase partes={["Caem da A: ", ...clubes(R.rebaixados), "."]} />
        {R.sobemC ? <Frase partes={["Caem para a Série C (um ano fora das competições): ", ...clubes(R.caemB), "."]} /> : null}
        {R.sobemC ? <Frase partes={["Voltam da Série C: ", ...clubes(R.sobemC), "."]} /> : null}
      </View>
      {R.campC ? <Frase style={estilos.p} partes={[`Campeão da ${NOMES.copa}: `, {sw: R.campC}, {b: nomeC(R.campC)}, R.copa ? ` · ${nomeC(rc)} na Copa: ${R.copa.toLowerCase()}` : ""]} /> : null}
      <Diretoria R={R} />
      <Financas R={R} />
      <Premios R={R} d={R.div} />
      <Premios R={R} d={R.div === "A" ? "B" : "A"} />
      <T muted style={estilos.p}>Antes da próxima temporada: as promessas crescem, a faixa de cada jogador se aproxima do nível do time, quem sobe ganha um pouco de força e quem cai perde um pouco, quem fez 40 anos renasce como jovem e abre a pré-temporada, com 10 dias de janela de transferências. Cartões e lesões zeram.</T>
    </Cartao>
  );
}

/** as metas da diretoria (cumpridas ou não), a confiança e os convites de outros clubes */
function Diretoria({R}: {R: Resumo}) {
  const G = useJogo()!, c = useCores(), D = R.dir; if (!D) return null;
  const conv = G.fase === "fim" ? G.conv ?? [] : [];
  const meta = (rot: string, txt: string, ok: boolean | null, k: number) => (
    <View key={rot} style={[estilos.meta, {borderTopColor: c.line, borderTopWidth: k ? 1 : 0}]} accessible accessibilityLabel={`${rot}: ${txt}, ${ok ? "cumprida" : "não cumprida"}`}>
      <T tam={15} peso={800} centro cor={ok ? c.win : c.loss} style={{width: 22}}>{ok ? "✓" : "✗"}</T>
      <T tam={15} style={{flex: 1, lineHeight: 22}}><T tam={15} peso={700}>{rot}:</T> {txt}</T>
    </View>
  );
  return (
    <View>
      <Titulo>Diretoria</Titulo>
      <View style={estilos.metas}>
        {meta("Campeonato", D.metas.liga, D.liga, 0)}
        {D.metas.copa ? meta(NOMES.copa, D.metas.copa, D.copa, 1) : null}
        {meta("Finanças", D.metas.fin, D.fin, 2)}
      </View>
      <T style={[estilos.p8, conv.length ? {marginBottom: 16} : null]}>Confiança da diretoria: <T peso={700}>{D.conf}</T> de 100 ({confTxt(D.conf)}).{conv.length ? ` Você recebeu ${conv.length === 1 ? "um convite" : `${conv.length} convites`}:` : ""}</T>
      {conv.map(s => <Convite key={s} s={s} />)}
    </View>
  );
}
/** um clube que oferece o cargo: camisa, divisão, posição, força do time, caixa e o botão de assumir */
function Convite({s}: {s: Sigla}) {
  const G = useJogo()!, c = useCores(), rol = useRolagem(), d = divDe(G, s), info = `Série ${d}${(G.tab?.[s]?.j || 0) ? ` · ${posAtual(G, s)}º lugar` : ""} · força ${virg1(forcaTime(G, s))} · caixa de ${reais(G.cx[s] ?? 0)}`;
  // assumir: muda de clube e abre a aba principal da fase, do alto
  const assumir = () => { agir(G => { if (assumirClube(G, s)) { limpar("passo"); UI.aba = abaPadrao(); } }); rol.topo(); };
  return (
    <View style={[estilos.ofc, {borderTopColor: c.line}]}>
      <Camisa s={s} tam={40} />
      <View style={{flex: 1, minWidth: 0}} accessible accessibilityLabel={`${nomeC(s)}, ${info}`}>
        <T peso={700}>{nomeC(s)}</T>
        <T tam={13} muted>{info}</T>
      </View>
      <Botao pri peq testID={`assumir-${s}`} rotulo={`Assumir ${nomeC(s)}`} onPress={assumir} style={{minHeight: 42, paddingHorizontal: 14}}>
        <Text style={[estilos.assumir, {color: FIXAS.accTxt}]}>Assumir</Text>
      </Botao>
    </View>
  );
}

/** premiação, bônus do patrocínio, o balanço da temporada e os contratos que terminam */
function Financas({R}: {R: Resumo}) {
  const G = useJogo()!, c = useCores(), b = R.fin; if (!b) return null;
  const venc = contratosVencendo(G), pat = R.pat as (Resumo["pat"] & {bonus?: number}) | null | undefined, {rec, des, sal} = totaisBalanco(b);
  // bônus do patrocínio: o contrato de meta (jogos antigos guardavam só o bônus) ou um contrato com bônus
  let bonus: Parte[] = [];
  if (pat?.bon == null) { if (pat?.obj) bonus = [`Bônus do patrocínio (${pat.n}, meta de ${OBJ_TXT[pat.obj]}): `, pat.bonus ? {b: mi(pat.bonus)} : "meta não cumprida", "."]; }
  else if (PAT_BONUS.has(pat.t)) bonus = [`Bônus do patrocínio (${pat.n}, ${PAT_TIPOS[pat.t].toLowerCase()}): `, pat.bon ? {b: mi(pat.bon)} : "nenhum",
    `${pat.obj ? `; meta de ${OBJ_TXT[pat.obj]} ${pat.ok ? "cumprida" : "não cumprida"}` : pat.tit ? `; ${pat.ok ? "título conquistado" : "sem o título"}` : ""}.`];
  const linhas: [string, number, ("tot" | "pos" | "neg")?][] = [["Cota de TV", b.tv], ["Patrocínio", b.pat || 0], ["Bilheteria", b.bil], ["Premiação", b.prem], ["Vendas", b.vend], ["Receitas", rec, "tot"],
    ["Salários e multas", b.sal], ["Custos do clube", b.cus || 0], ["Manutenção", b.man || 0], ...(b.inv ? [["Investimentos", b.inv] as [string, number]] : []), ["Compras", b.comp],
    ["Despesas", des, "tot"], ["Saldo", sal, sal < 0 ? "neg" : "pos"], ["Caixa no fim", b.cx, "tot"]];
  return (
    <View>
      <Titulo>Finanças</Titulo>
      <Frase style={estilos.p} partes={[`Premiação pelo ${R.pos}º lugar${R.div === "B" && R.promovidos.includes(G.clube) ? " e pelo acesso" : ""}: `, {b: mi(R.premio ?? 0)}, "."]} />
      {bonus.length ? <Frase style={estilos.p} partes={bonus} /> : null}
      <View style={[estilos.bal, SOMBRA, {backgroundColor: c.bg}]}>
        {linhas.map(([rot, v, cl]) => {
          const forte = !!cl, cor = cl === "neg" ? c.loss : cl === "pos" ? c.win : undefined;
          return (
            <View key={rot} style={[estilos.balLin, {borderTopColor: c.line}]} accessible accessibilityLabel={`${rot}: ${mi(v)}`}>
              <T tam={14.5} peso={forte ? 700 : undefined} style={{flex: 1, lineHeight: 22}}>{rot}</T>
              <T tam={14.5} peso={forte ? 700 : undefined} num cor={cor} style={{lineHeight: 22}}>{mi(v)}</T>
            </View>
          );
        })}
      </View>
      {venc.length ? (
        <Aviso style={{marginTop: 16}}>{`${conta(venc.length, "contrato termina", "contratos terminam")} agora: ${venc.slice(0, 6).map(p => p.n).join(", ")}${venc.length > 6 ? ` e mais ${venc.length - 6}` : ""}. Renove na aba Mercado antes de seguir para a próxima temporada (a resposta sai na hora), ou ${venc.length === 1 ? "ele vira agente livre" : "eles viram agentes livres"}.`}</Aviso>
      ) : null}
    </View>
  );
}

const POS: Record<Setor, string> = {G: "Goleiro", D: "Defesa", M: "Meio-campo", A: "Ataque"};
/** prêmios de uma série (craque, revelação, artilheiro, garçom) e a seleção do campeonato */
function Premios({R, d}: {R: Resumo; d: Div}) {
  const c = useCores(), P: PremiosSerie | undefined = R.premios?.[d]; if (!P) return null;
  const itens = ([["Craque", P.craque, (v: number) => "média " + virg(v.toFixed(2))], ["Revelação", P.rev, (v: number) => "média " + virg(v.toFixed(2))],
    ["Artilheiro", P.art, (v: number) => v + " gols"], ["Garçom", P.gar, (v: number) => v + " assistências"]] as const).filter(x => x[1]);
  return (
    <View>
      <Titulo>Prêmios da Série {d}</Titulo>
      <View style={{marginTop: 6}}>
        {itens.map(([rot, x, un], k) => {
          const det = `${nomeC(x![1])}${x![2] != null ? ` · ${un(x![2])}` : ""}`;
          return (
            <View key={rot} style={[estilos.prem, {borderTopColor: c.line, borderTopWidth: k ? 1 : 0}]} accessible accessibilityLabel={`${rot}: ${x![0]}, ${det}`}>
              <T muted style={{width: 100, lineHeight: 24}}>{rot}</T>
              <View style={{flex: 1, minWidth: 0}}><T peso={700} style={{lineHeight: 24}}>{x![0]}</T><T tam={13} muted style={{lineHeight: 20}}>{det}</T></View>
            </View>
          );
        })}
      </View>
      {P.sel.length ? (
        <View style={{marginTop: 10}}>
          <T tam={14} peso={700}>Seleção do campeonato</T>
          {(["G", "D", "M", "A"] as const).map(s => {
            const xs = P.sel.filter(x => x[2] === s); if (!xs.length) return null;
            return (
              <T key={s} tam={14} style={{marginVertical: 4, lineHeight: 21}}>
                <T tam={14} muted>{POS[s]}:</T> {xs.map((x, i) => <T key={i} tam={14}>{i ? ", " : ""}{x[0]} <T tam={11.5} muted>({nomeC(x[1])})</T></T>)}
              </T>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  p: {marginTop: 16},
  p8: {marginTop: 8},
  metas: {marginTop: 6, marginBottom: 8},
  meta: {flexDirection: "row", gap: 6, paddingVertical: 7},
  ofc: {flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: 1},
  bal: {marginTop: 12, borderRadius: 18, paddingTop: 2, paddingBottom: 6, paddingHorizontal: 10},
  balLin: {flexDirection: "row", alignItems: "center", paddingVertical: 5, paddingHorizontal: 2, borderTopWidth: 1},
  prem: {flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 8},
  assumir: {fontFamily: titulo(800), fontSize: 15, letterSpacing: 0.15}
});
