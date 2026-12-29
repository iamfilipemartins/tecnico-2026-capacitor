// Aba Carreira: a diretoria (confiança, metas da temporada e convites de outros clubes), os resultados e destaques da
// temporada, a campanha rodada a rodada, o histórico do clube, as regras e as opções (salvar e abrir jogos, código do
// jogo, trocar de clube, importar elencos). E a tela de demissão, com as propostas de outros clubes.
// Versão web: pCar, dirHTML, ofertaClube e pDem em diretoria.js; destaquesTime e historicoHTML em painel.js.
import {useEffect, useRef, useState} from "react";
import {Platform, Pressable, Share, StyleSheet, View, useWindowDimensions, type ViewInstance} from "react-native";
import {router} from "expo-router";
import Svg, {Path} from "react-native-svg";
import {NOMES} from "@dados";
import {ANO0, REPLAY_GOL} from "@jogo/motor/data/base";
import {BASE, setBASE} from "@jogo/motor/estado";
import {ORDEM_REPLAYS, REPLAYS, assumirClube, escolherCampinho, escolherReplay} from "@jogo/motor/comandos";
// o app ainda não mostra as cenas das grandes chances: a opção "gols e grandes chances" aparece como "todos os gols"
import {divDe, forcaTime} from "@jogo/motor/engine/temporada";
import {reais, virg1} from "@jogo/motor/engine/propostas";
import {doC} from "@jogo/motor/engine/pretemporada";
import {confTxt, posAtual} from "@jogo/motor/engine/diretoria";
import {conta, temporadaTela} from "@jogo/motor/consultas";
import {nomeC} from "@jogo/motor/texto";
import type {Jogo, Sigla} from "@jogo/motor/tipos";
import {agir, avisar, depoisDeDesenhar, useJogo} from "../../jogo";
import {ligaSom, somLigado} from "../../plataforma/som";
import {UI, abaPadrao, limpar} from "../../ui";
import {useRolagem} from "../../rolagem";
import {JOGO} from "../../marca";
import {SV, codigoDoJogo, mudarSv, salvarJogo} from "../../salvos";
import {Botao, Camisa, Cartao, Detalhes, Secao, Seletor, T} from "../../componentes";
import {texto, useCores, useTinta} from "../../tema";
import {Regras} from "../regras/Regras";
import {Campanha} from "./Campanha";
import {CampoTexto, ColarCodigo, ListaJogos, Recado} from "./Salvos";
import {destaquesTime, historico, importarCSV, metaStatus, nivelConf, type EstadoMeta} from "./logica";

const AMARELO = "#e0b000";
const milhar = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const recado = (m: string) => mudarSv(s => { s.msg = m; });

/** assume outro clube (demitido ou convidado) e volta ao topo da aba principal */
function useAssumir() {
  const rol = useRolagem();
  return (s: Sigla) => { agir(G => { if (assumirClube(G, s)) { limpar("passo"); UI.aba = abaPadrao(); UI.ficha = null; UI.fichaCmp = null; } }); rol.topo(); };
}

export function TelaCarreira() {
  const G = useJogo();
  if (!G) return <View />;
  return (
    <View>
      <DiretoriaCartao G={G} />
      <Temporada G={G} />
      <Campanha G={G} />
      <Historico G={G} />
      <ComoJogar />
      <Opcoes G={G} />
    </View>
  );
}

// ---------- diretoria: confiança, metas e convites ----------
function DiretoriaCartao({G}: {G: Jogo}) {
  const c = useCores(), assumir = useAssumir(), D = G.dir;
  if (!D) return null;
  const n = Math.round(D.conf), lv = nivelConf(n), fim = G.fase === "fim" && !!G.resumo?.dir && G.resumo.temp === D.temp, R = fim ? G.resumo!.dir! : null, st = fim ? null : metaStatus(G, D);
  const res = (ok: boolean | null): EstadoMeta => ok ? ["ok", "cumprida"] : ["no", "não cumprida"];
  const corConf = lv === "alto" ? c.win : lv === "medio" ? AMARELO : c.loss;
  const metas: [string, string, EstadoMeta][] = [["Campeonato", D.liga.txt, R ? res(R.liga) : st!.liga]];
  if (D.copa) metas.push([`${NOMES.copa}`, D.copa.txt, R ? res(R.copa) : st!.copa ?? ["", ""]]);
  metas.push(["Finanças", D.fin.txt, R ? res(R.fin) : st!.fin]);
  const conv = G.conv?.length && G.fase === "fim" ? G.conv : null;
  return (
    <Cartao style={{marginTop: 14}} testID="diretoria">
      <T v="h2">Diretoria</T>
      <View style={estilos.conf} accessible accessibilityLabel={`Confiança da diretoria: ${n} de 100, ${confTxt(n)}`}>
        <T style={[estilos.confN, lv === "baixo" || lv === "critico" ? {color: c.loss} : null]}>{n}</T>
        <T v="mini" tam={13.5} muted style={{flex: 1}}>confiança da diretoria, de 100{"\n"}{confTxt(n)}{!fim && D.ult ? ` · última rodada: ${D.ult > 0 ? "+" : ""}${virg1(D.ult)}` : ""}</T>
      </View>
      <View style={[estilos.barra, {backgroundColor: c.line}]}><View style={[estilos.barraP, {width: `${Math.max(0, Math.min(100, n))}%`, backgroundColor: corConf}]} /></View>
      <T v="h3" tam={16} style={estilos.h3}>Metas da temporada {D.temp}</T>
      <View style={{marginTop: 0, marginBottom: 8}}>
        {metas.map(([rot, txt, s], k) => (
          <View key={rot} style={[estilos.meta, k ? {borderTopColor: c.line, borderTopWidth: 1} : null]} accessible accessibilityLabel={`${rot}: ${txt}. ${s[1]}`}>
            <T peso={800} centro style={{width: 22, color: s[0] === "ok" ? c.win : s[0] === "no" ? c.loss : s[0] === "md" ? AMARELO : c.muted}}>{s[0] === "ok" ? "✓" : s[0] === "no" ? "✗" : "•"}</T>
            <View style={{flex: 1}}>
              <T v="peq" tam={15}><T v="peq" tam={15} peso={700}>{rot}:</T> {txt}</T>
              {s[1] ? <T v="mini" tam={13} muted style={{marginTop: 2}}>{s[1]}</T> : null}
            </View>
          </View>
        ))}
      </View>
      <T muted style={{marginTop: 8}}>A confiança sobe e desce com os resultados (contra o esperado pela força dos times), com a posição diante da meta e com o caixa. A partir da rodada 12, abaixo de 12, a diretoria demite. No fim da temporada, abaixo de 20, ela não renova; acima de 75, com a meta do campeonato cumprida, clubes maiores podem fazer convites.</T>
      {conv ? (
        <View testID="convites">
          <T v="h3" tam={16} style={estilos.h3}>Convites</T>
          <T style={{marginBottom: 12}}>Pela boa temporada, {conv.length === 1 ? "um clube quer" : "estes clubes querem"} você como técnico. Aceitando, você começa a pré-temporada no clube novo; os convites valem até você seguir para a pré-temporada.</T>
          {conv.map(s => <OfertaClube key={s} G={G} s={s} testID={`conv-assumir-${s}`} aoAssumir={assumir} />)}
        </View>
      ) : null}
    </Cartao>
  );
}

/** um clube que oferece o cargo: camisa, divisão, posição, força do time e caixa */
function OfertaClube({G, s, testID, aoAssumir}: {G: Jogo; s: Sigla; testID: string; aoAssumir: (s: Sigla) => void}) {
  const c = useCores(), d = divDe(G, s), info = `Série ${d}${(G.tab?.[s]?.j || 0) ? ` · ${posAtual(G, s)}º lugar` : ""} · força ${virg1(forcaTime(G, s))} · caixa de ${reais(G.cx[s] ?? 0)}`;
  return (
    <View style={[estilos.ofc, {borderTopColor: c.line}]}>
      <View style={{width: 44, alignItems: "center"}}><Camisa s={s} tam={40} /></View>
      <View style={{flex: 1}} accessible accessibilityLabel={`${nomeC(s)}: ${info}`}>
        <T peso={700}>{nomeC(s)}</T>
        <T v="mini" tam={13} muted>{info}</T>
      </View>
      <Botao pri peq testID={testID} rotulo={`Assumir o ${nomeC(s)}`} onPress={() => aoAssumir(s)}>Assumir</Botao>
    </View>
  );
}

// ---------- temporada: resultados e destaques ----------
const RES = {V: "vitória", E: "empate", D: "derrota"} as const;
function Temporada({G}: {G: Jogo}) {
  const c = useCores(), jogos = G.camp.filter(x => x.r), d = destaquesTime(G), n = (r: "V" | "E" | "D") => jogos.filter(x => x.r === r).length;
  return (
    <Cartao style={estilos.sec} testID="temporada">
      <T v="h2">Temporada {temporadaTela(G)}</T>
      {jogos.length ? (
        <>
          <View style={estilos.camp} accessibilityLabel="Resultados da temporada">
            {jogos.map((x, k) => (
              <View key={k} style={[estilos.res, {backgroundColor: x.r === "V" ? c.win : x.r === "E" ? c.draw : c.loss}]} accessible
                accessibilityLabel={`${RES[x.r!]} por ${x.gp} a ${x.gc}, ${x.casa ? "em casa" : "fora"}, contra ${nomeC(x.adv)}`}>
                <T v="mini" tam={13} peso={700} cor="#fff">{x.r}</T>
              </View>
            ))}
          </View>
          <T muted style={{marginTop: 14}}>{conta(n("V"), "vitória", "vitórias")}, {conta(n("E"), "empate", "empates")} e {conta(n("D"), "derrota", "derrotas")}.</T>
        </>
      ) : <T muted style={{marginTop: 10}}>Nenhum jogo ainda.</T>}
      {d.art || d.mais ? (
        <View style={{marginTop: 12}}>
          {d.art ? <Destaque rot="Artilheiro" nome={d.art.n} valor={`${d.gols} gol${d.gols === 1 ? "" : "s"}`} /> : null}
          {d.mais ? <Destaque rot="Mais jogos" nome={d.mais.n} valor={`${(d.mais.j || 0) + (d.mais.kj || 0)} jogo${(d.mais.j || 0) + (d.mais.kj || 0) === 1 ? "" : "s"}`} /> : null}
        </View>
      ) : null}
    </Cartao>
  );
}
/** uma linha de destaque (rótulo, nome, número), como .dest da versão web; na grama ou na súmula */
function Destaque({rot, nome, valor, icone}: {rot?: string; nome: string; valor: string; icone?: string}) {
  const t = useTinta();
  return (
    <View style={[estilos.dest, {borderTopColor: t.line}]} accessible accessibilityLabel={`${rot ?? ""} ${nome}: ${valor}`}>
      {icone ? <T style={{width: 104}} importantForAccessibility="no">{icone}</T> : <T muted style={{width: 104}}>{rot}</T>}
      <T peso={700} style={{flex: 1}}>{nome}</T>
      <T muted num>{valor}</T>
    </View>
  );
}

// ---------- histórico do clube ----------
function Historico({G}: {G: Jogo}) {
  const c = useCores(), largo = useWindowDimensions().width > 600, {H, tit, art, campanha} = historico(G);
  if (!H.length && !art.length) return null;
  const th = (t: string, st?: object) => <T v="mini" tam={13} peso={600} muted style={[estilos.cel, st]}>{t}</T>;
  return (
    <Secao titulo="Histórico" testID="historico">
      {tit.length ? <View>{tit.map(([n, anos]) => <Destaque key={n} icone="🏆" nome={`${anos.length}× ${n}`} valor={anos.join(", ")} />)}</View>
        : <T muted>Nenhum título ainda.</T>}
      {H.length ? (
        <Cartao style={estilos.tw}>
          <View style={[estilos.tr, {borderBottomColor: c.ink, borderBottomWidth: 2}]}>
            {th("Ano", {width: 50})}{th("Campanha", {flex: 1})}{th("Copa", {flex: 1.2})}{largo ? th("Campeão da A", {flex: 1}) : null}
          </View>
          {H.map(r => (
            <View key={r.temp} style={[estilos.tr, {borderBottomColor: c.line}]} accessible accessibilityLabel={`${r.temp}: ${r.clube && r.clube !== G.clube ? `${nomeC(r.clube)}, ` : ""}${campanha(r)}. Copa: ${r.copa || "–"}. Campeão da A: ${nomeC(r.campA)}`}>
              <T v="peq" tam={13.5} style={[estilos.cel, {width: 50}]}>{r.temp}</T>
              <T v="peq" tam={13.5} style={[estilos.cel, {flex: 1}]}>{r.clube && r.clube !== G.clube ? `${nomeC(r.clube)}: ` : ""}{campanha(r)}</T>
              <T v="peq" tam={13.5} style={[estilos.cel, {flex: 1.2}]}>{r.copa || "–"}</T>
              {largo ? <T v="peq" tam={13.5} style={[estilos.cel, {flex: 1}]}>{nomeC(r.campA)}</T> : null}
            </View>
          ))}
        </Cartao>
      ) : null}
      {art.length ? (
        <>
          <T v="h3" style={{marginTop: 26}}>Maiores artilheiros do clube</T>
          <Cartao style={estilos.tw}>
            {art.map(([n, g], i) => (
              <View key={i} style={[estilos.tr, {borderBottomColor: c.line}]} accessible accessibilityLabel={`${i + 1}º, ${n}: ${g} gols`}>
                <T v="peq" tam={13.5} peso={700} num direita style={[estilos.cel, {width: 30}]}>{i + 1}</T>
                <T v="peq" tam={13.5} style={[estilos.cel, {flex: 1}]}>{n}</T>
                <T v="peq" tam={13.5} num style={estilos.cel}><T v="peq" tam={13.5} peso={700}>{g}</T> gols</T>
              </View>
            ))}
          </Cartao>
          <T v="mini" tam={13} muted style={{marginTop: 12}}>Gols pelo clube no campeonato e na Copa, nas temporadas encerradas.</T>
        </>
      ) : null}
    </Secao>
  );
}

// ---------- regras (abre e fecha) ----------
function ComoJogar() {
  const [aberto, setAberto] = useState(false), c = useCores();
  return (
    <Cartao style={estilos.sec}>
      <Pressable testID="car-regras" accessibilityRole="button" aria-expanded={aberto} onPress={() => setAberto(!aberto)} style={estilos.regrasCab}>
        <T v="h2" accessibilityRole="text">Como jogar</T>
        <T muted peso={700} style={{flex: 1}}>regras do jogo</T>
        <Svg width={16} height={16} viewBox="0 0 16 16" style={{transform: [{rotate: aberto ? "180deg" : "0deg"}]}}>
          <Path d="M3 6l5 5 5-5" stroke={c.muted} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Pressable>
      {/* as regras são uma súmula: aqui ela se encaixa na de fora, sem margem */}
      {aberto ? <View style={{marginHorizontal: -16, marginBottom: -16, marginTop: -14}}><Regras /></View> : null}
    </Cartao>
  );
}

// ---------- opções: salvar e abrir jogos, código, trocar de clube, importar elencos ----------
function Opcoes({G}: {G: Jogo}) {
  const rol = useRolagem(), lista = useRef<ViewInstance>(null), rolar = useRef(false);
  const [codigo, setCodigo] = useState(""), [csv, setCsv] = useState(""), [impMsg, setImpMsg] = useState("");
  useEffect(() => { if (rolar.current && SV.lista) { rolar.current = false; rol.rolarAte(lista, "meio"); } });
  const salvarAqui = async () => { recado("Salvando…"); await salvarJogo(); };
  const gerar = () => void depoisDeDesenhar(() => {
    try { const k = codigoDoJogo(G); setCodigo(k); recado(`Código gerado: ${milhar(k.length)} caracteres.`); } catch (_) { recado("Não consegui gerar o código."); }
  });
  // copiar: no app, pelo menu de compartilhar (que tem "Copiar"); no navegador, a área de transferência
  const copiar = async () => {
    const falhou = "Não consegui copiar o código aqui. Prefira o arquivo do jogo.";
    if (Platform.OS === "web") { try { await navigator.clipboard.writeText(codigo); recado("Código copiado."); } catch (_) { recado(falhou); } return; }
    try { const r = await Share.share({message: codigo}); if (r.action === Share.sharedAction) recado("Código pronto: ele foi para onde você escolheu (copiar, mensagem…)."); }
    catch (_) { recado(falhou); }
  };
  const importar = () => {
    const r = importarCSV(csv);
    if (typeof r === "string") { setImpMsg(r); return; }
    setImpMsg(""); if (!SV.baseAntes) SV.baseAntes = BASE;
    setBASE(r); rol.topo(); mudarSv(s => { s.msg = ""; s.apagar = null; }); router.push({pathname: "/", params: {trocar: "1"}});
  };
  const aoAbrir = () => rol.topo();
  return (
    <Cartao style={estilos.sec} testID="opcoes">
      <T v="h2">Opções</T>
      <T v="peq" tam={15} style={{marginTop: 6}}>Carreira <T v="peq" tam={15} peso={700} num style={{letterSpacing: 0.5}}>{G.cid || ""}</T></T>
      <T muted style={{marginTop: 4}}>Progresso salvo neste aparelho.</T>
      <View style={estilos.tools}>
        <Botao pri testID="car-salvar" onPress={() => void salvarAqui()}>Salvar jogo</Botao>
        <Botao testID="car-abrir" expandido={!!SV.lista} onPress={() => { rolar.current = !SV.lista; mudarSv(s => { s.lista = !s.lista; s.apagar = null; s.msg = ""; }); }}>Abrir jogo salvo</Botao>
        <Botao testID="car-trocar" onPress={() => { rol.topo(); mudarSv(s => { s.msg = ""; s.apagar = null; }); router.push({pathname: "/", params: {trocar: "1"}}); }}>Novo jogo / trocar de clube</Botao>
      </View>
      <T muted>Salvar jogo guarda esta carreira na lista de jogos salvos e no arquivo “{JOGO.arquivo} {G.cid || ""}.json” do aparelho (para abrir na outra versão ou em outro aparelho); salvar de novo substitui os dois. O botão com o disquete, ao lado do Jogar, faz o mesmo de qualquer aba. Abrir outro jogo ou começar um novo guarda antes o atual na lista.</T>
      <Recado />
      {SV.lista ? <View ref={lista} collapsable={false}><ListaJogos aoAbrir={aoAbrir} /></View> : null}
      <View style={{marginTop: 16, gap: 4}}>
        <T v="peq" tam={14} peso={600} muted>Som</T>
        <Seletor<number> testID="car-som" rotulo="Som" valor={somLigado() ? 1 : 0} opcoes={[{v: 1, rot: "Ligado"}, {v: 0, rot: "Desligado"}]} aoMudar={v => { ligaSom(v === 1); avisar(); }} />
        <T muted style={{marginTop: 4}}>A torcida, a bola e o apito durante a partida ao vivo. Vale para este aparelho; na partida, o botão do alto-falante faz o mesmo.</T>
      </View>
      {REPLAY_GOL ? (
        <View style={{marginTop: 16, gap: 4}}>
          <T v="peq" tam={14} peso={600} muted>Replay</T>
          <Seletor<number> testID="car-replay" rotulo="Replay" valor={G.rep || 0} opcoes={ORDEM_REPLAYS.map(v => ({v, rot: REPLAYS[v]}))} aoMudar={v => agir(G => escolherReplay(G, v))} />
          <T muted style={{marginTop: 4}}>A jogada do gol, com as camisas no campinho, durante a partida ao vivo; com as grandes chances, também a defesa do goleiro, a bola na trave, a chance perdida e a bola tirada em cima da linha. Um toque na cena pula; na velocidade 4x ela não aparece.</T>
          <T v="peq" tam={14} peso={600} muted style={{marginTop: 12}}>Campinho ao vivo</T>
          <Seletor<number> testID="car-campo" rotulo="Campinho ao vivo" valor={G.semCampo ? 0 : 1} opcoes={[{v: 1, rot: "Ligado"}, {v: 0, rot: "Desligado"}]} aoMudar={v => agir(G => escolherCampinho(G, v === 1))} />
          <T muted style={{marginTop: 4}}>O campo inteiro abaixo do placar, com os 22 em campo, a bola e os cartões, lesões e trocas do momento. Mostra quem tem a posse e quem pressiona; os lances entre os gols são ilustrativos.</T>
        </View>
      ) : null}
      <View style={{marginTop: 8}}>
        <Detalhes resumo="Usar um código em vez do arquivo" testID="car-cod">
          <T muted style={{marginBottom: 8}}>O código é um texto longo: copie tudo, sem cortar, e cole na outra versão.</T>
          <View style={[estilos.tools, {marginTop: 0}]}>
            <Botao testID="car-codigo" onPress={gerar}>Gerar código do jogo</Botao>
            <Botao testID="car-copiar" disabled={!codigo} onPress={() => void copiar()}>Copiar código</Botao>
          </View>
          <CampoTexto valor={codigo} so dica="O código aparece aqui." testID="expTxt" alto={140} />
          <T v="h3" tam={17} style={{marginTop: 26}}>Carregar um código</T>
          <ColarCodigo aoAbrir={aoAbrir} />
        </Detalhes>
        <Detalhes resumo="Importar elencos (CSV da página de força)" testID="car-csv">
          <T>Cole aqui o resultado copiado na página “Força dos elencos {ANO0}” (botão “Copiar resultado”). Um novo jogo começa com esses elencos.</T>
          <CampoTexto valor={csv} aoMudar={setCsv} testID="imp" />
          <View style={estilos.tools}>
            <Botao testID="importar" onPress={importar}>Usar estes elencos</Botao>
            {impMsg ? <T muted style={{flexShrink: 1}}>{impMsg}</T> : null}
          </View>
        </Detalhes>
      </View>
      <T v="mini" tam={13} muted style={{marginTop: 26}}>{NOMES.txt.cred}</T>
    </Cartao>
  );
}

// ---------- demitido: a escolha do clube novo (o jogo só continua depois dela) ----------
export function TelaDemissao() {
  const G = useJogo(), c = useCores(), assumir = useAssumir(), X = G?.dem;
  if (!G || !X) return <View />;
  return (
    <Cartao style={{marginTop: 14}} testID="demissao">
      <T v="h2" cor={c.loss}>Você foi demitido</T>
      <T style={{marginTop: 10}}>{X.quando === "meio" ? `Depois da rodada ${X.rod}, a diretoria ${doC(X.de)} perdeu a confiança no seu trabalho (${X.conf} de 100) e encerrou o contrato.`
        : X.quando === "queda" ? `Com a queda para a Série C, a diretoria ${doC(X.de)} encerrou o seu contrato: o clube passa a temporada ${X.temp + 1} fora das competições.`
        : `A diretoria ${doC(X.de)} decidiu não renovar o seu contrato depois da temporada ${X.temp} (confiança de ${X.conf} de 100).`}</T>
      <T style={{marginTop: 14, marginBottom: 12}}>Estes clubes querem você como técnico. Escolha um para continuar{X.quando === "meio" ? " a temporada" : ""}:</T>
      {X.ofs.map(s => <OfertaClube key={s} G={G} s={s} testID={`dem-assumir-${s}`} aoAssumir={assumir} />)}
      <T muted style={{marginTop: 14}}>No clube novo, a diretoria define metas de acordo com o elenco e a posição de hoje, e a confiança recomeça em 60.</T>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  sec: {marginTop: 26},
  h3: {marginTop: 14, marginBottom: 6},
  conf: {flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8},
  confN: {fontFamily: texto(800), fontSize: 40, lineHeight: 44, fontVariant: ["tabular-nums"]},
  barra: {height: 8, borderRadius: 4, marginTop: 8, overflow: "hidden"},
  barraP: {height: 8, borderRadius: 4},
  meta: {flexDirection: "row", gap: 6, paddingVertical: 7},
  ofc: {flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: 1},
  camp: {flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 8},
  res: {width: 28, height: 28, borderRadius: 6, alignItems: "center", justifyContent: "center"},
  dest: {flexDirection: "row", alignItems: "baseline", gap: 10, paddingVertical: 8, borderTopWidth: 1},
  tw: {marginTop: 12, paddingTop: 2, paddingHorizontal: 10, paddingBottom: 6},
  tr: {flexDirection: "row", alignItems: "center", borderBottomWidth: 1},
  cel: {paddingVertical: 8, paddingHorizontal: 5},
  regrasCab: {flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44},
  tools: {flexDirection: "row", flexWrap: "wrap", gap: 10, alignItems: "center", marginVertical: 14}
});
