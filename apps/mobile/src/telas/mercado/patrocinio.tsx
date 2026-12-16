// Patrocínio (as três ofertas até a rodada 1, ou o contrato assinado com o andamento do bônus) e os contratos que terminam
// no fim da temporada. Versão web: patHTML e contratosHTML em mercado.js; .mpat e .vence em 07-jogo.css.
import {StyleSheet, View} from "react-native";
import {classificacao} from "@jogo/motor/engine/tabela";
import {divDe, forcaTime} from "@jogo/motor/engine/temporada";
import {r1} from "@jogo/motor/engine/mercado";
import {virg1} from "@jogo/motor/engine/propostas";
import {PAT_TIPOS, assinarPat, descPat, valoresPat} from "@jogo/motor/engine/patrocinio";
import {vencendo} from "@jogo/motor/engine/pretemporada";
import {conta, mi} from "@jogo/motor/consultas";
import type {Jogo} from "@jogo/motor/tipos";
import {Botao, Cartao, T} from "../../componentes";
import {useCores} from "../../tema";
import {fazer, mudarMv} from "./estado";
import {B, Bt} from "./comuns";

export function Patrocinio({G}: {G: Jogo}) {
  const c = useCores(), P = G.pat;
  if (!P) return null;
  if (P.ok) {
    const o = P.ok, pos = classificacao(G, divDe(G, G.clube)).findIndex(x => x.s === G.clube) + 1, vits = G.camp.filter(x => x.r === "V").length, gols = G.camp.reduce((a, x) => a + (x.gp || 0), 0);
    // o andamento do bônus do contrato
    const st = o.bonus || o.tit ? (G.rod ? ` Hoje: ${pos}º lugar.` : "") : o.vit ? ` ${conta(vits, "vitória", "vitórias")} até agora: ${mi(r1(vits * o.vit))} de bônus.`
      : o.gol ? ` ${conta(gols, "gol", "gols")} no campeonato até agora: ${mi(r1(gols * o.gol))} de bônus.` : o.fase ? ` Bônus da Copa até agora: ${mi(o.bon || 0)}.`
      : o.luvas ? " As luvas já entraram no caixa." : o.ate ? (o.ano2 ? ` Segunda temporada do contrato, com o valor de ${o.ate - 1} travado.` : ` Vale também para ${o.ate}, com o mesmo valor.`) : "";
    return (
      <Cartao style={{marginTop: 26}} testID="merc-pat">
        <T v="h3" tam={18} aria-level={2} style={{marginBottom: 6}}>Patrocínio {P.temp}</T>
        <T v="peq"><B>{o.n}</B>{o.auto ? " (ficou a oferta fixa, sem escolha até a rodada 1)" : ""}: {descPat(o, mi)}. A parte fixa é paga a cada rodada.{st}</T>
      </Cartao>
    );
  }
  // o mercado de patrocínio do ano: aquecido, estável ou em baixa
  const clima = P.clima == null ? "" : P.clima >= 1.08 ? `Mercado de patrocínio aquecido em ${P.temp}: propostas uns ${Math.round((P.clima - 1) * 100)}% acima do normal. `
    : P.clima <= 0.92 ? `Mercado de patrocínio em baixa em ${P.temp}: propostas uns ${Math.round((1 - P.clima) * 100)}% abaixo do normal. ` : `Mercado de patrocínio estável em ${P.temp}. `;
  return (
    <Cartao style={{marginTop: 26}} testID="merc-pat">
      <T v="h3" tam={18} aria-level={2} style={{marginBottom: 6}}>Patrocínio {P.temp}</T>
      <T v="peq" muted>{clima}Escolha antes da rodada 1. As ofertas acompanham a força do time titular (hoje {virg1(forcaTime(G, G.clube))}): reforços aumentam o valor. Sem escolha, fica a oferta de valor fixo.</T>
      {P.of.map((o, k) => (
        <View key={k} style={[estilos.pof, {borderTopColor: c.line}, k === 0 && {marginTop: 10}]}>
          <View style={{flex: 1}}>
            <T v="mini" peso={700} muted style={{marginBottom: 1}}>{PAT_TIPOS[o.t] || ""}</T>
            <T peso={700}>{o.n}</T>
            <T v="peq" tam={13.5} muted style={{marginTop: 2}}>{descPat(valoresPat(G, o), mi)}</T>
          </View>
          <Bt pri tamPri={17} testID={`merc-pat-${k}`} rotulo={`Assinar com ${o.n}`} onPress={() => fazer(G => assinarPat(G, k))}>Assinar</Bt>
        </View>
      ))}
    </Cartao>
  );
}
/** contratos que terminam no fim da temporada: da rodada 30 até a virada, um quadro para abrir a renovação */
export function Contratos({G}: {G: Jogo}) {
  if (!((G.fase === "liga" && G.rod >= 30) || ["playoff", "final", "fim"].includes(G.fase))) return null;
  const v = vencendo(G), k = v.length; if (!k) return null;
  const env = new Set((G.neg || []).filter(x => x.t === "renova" && (x.st === "env" || x.st === "contra")).map(x => x.id));
  return (
    <Cartao style={{marginTop: 26}} testID="merc-vence">
      <T v="h3" tam={20} aria-level={2}>{k === 1 ? "1 contrato termina" : `${k} contratos terminam`} no fim da temporada</T>
      <T muted style={{marginTop: 6, marginBottom: 10}}>Renove ou {k === 1 ? "ele vira agente livre" : "eles viram agentes livres"} quando a temporada acabar. Toque no nome para abrir a renovação.</T>
      <View style={estilos.venceL}>
        {v.map(p => (
          <Botao key={p.id} peq testID={`merc-renov-${p.id}`} style={estilos.venceB} rotulo={`Renovar com ${p.n}`}
            onPress={() => mudarMv(m => { m.aba = "elenco"; m.sel = p.id; m.conf = null; m.pre = null; m.rolar = true; })}>
            <View>
              <T peso={700}>{p.n}</T>
              <T v="mini" muted>{p.pos} · {Math.round(p.ce)}{env.has(p.id) ? " · proposta enviada" : ""}</T>
            </View>
          </Botao>
        ))}
      </View>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  pof: {flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: 1},
  venceL: {flexDirection: "row", flexWrap: "wrap", gap: 8},
  venceB: {alignItems: "flex-start", paddingVertical: 8}
});
