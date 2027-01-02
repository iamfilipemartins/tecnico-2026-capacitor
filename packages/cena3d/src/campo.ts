// O campinho ao vivo em 3D: o campo visto da lateral, como na TV, com os 22, o árbitro, a bola, os dois gols, os bancos e a
// torcida. Onde cada time joga, quem tem a bola e os chutes vêm do motor (@jogo/motor/campo); as jogadas entre um quadro e
// outro (os passes, a marcação, as defesas) saem de jogadas.ts; aqui eles viram corpos em movimento, e a câmera acompanha a
// bola. Numa substituição, a cena vai para a lateral (troca.ts) e o jogo espera. Num cartão ou numa lesão, a câmera chega perto: a
// falta, a queda e o árbitro, que mostra o cartão. Um gol ou uma grande chance acontece aqui mesmo (lance.ts), com a rede e a comemoração.
// Mundo: x e z são o x e o y do campinho (100 × 64, o mandante à esquerda), y para cima. Depois do intervalo, os times trocam de lado: o mundo fica
// como está, e o que gira meia-volta é o estádio, com a câmera, o sol, os bancos e o radar (virado).
import {BoxGeometry, Color, ConeGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, RingGeometry, Scene, SphereGeometry, Vector3, type BufferGeometry, type DataTexture, type Material} from "three";
import {CAMPINHO, type QuadroVivo} from "@jogo/motor/campo";
import type {Escritor} from "@jogo/motor/escrever";
import type {Inicio, Roteiro} from "@jogo/motor/replay";
import type {Id, Lado} from "@jogo/motor/tipos";
import {angulo, type Vista} from "./angulos.ts";
import {aparenciaDe, type Aparencia} from "./aparencia.ts";
import {criarArena, criarRadar, type NoRadar} from "./arena.ts";
import {pintarBola, pintarCamisa, pintarPlaca} from "./camisa.ts";
import {criarJogador, type Jogador} from "./corpo.ts";
import {criarGol, mix, type Gol, type P3} from "./estadio.ts";
import type {Maos} from "./goleiro.ts";
import {noChao} from "./chao.ts";
import {noDrible, pedaladas, porCima} from "./drible.ts";
import {criarJogo, type Atleta, type CasoNoCampo, type JogoDoCampo, type TemposDoCaso} from "./jogadas.ts";
import {criarLance, type Lance} from "./lance.ts";
import {novaProcura} from "./livre.ts";
import {APITA, CHAMA, LAMENTA, MOSTRA, RECLAMA, alcancar, alturaDe, assentar, comemora, deCima, emPe, erguendo, naEspera, posar, segurando, sofre, type Gesto} from "./movimento.ts";
import type {Veste} from "./opcoes.ts";
import {ABAIXA, ABRE, APONTA, HORA, abaixado, aponta, deBracosAbertos, lugarDoJuiz, reclama, type Penalti} from "./penalti.ts";
import {NA_ESPERA, SOLTO, andar, criarMemoria, criarPassada, marcha, peNaBola, suavizar, type Corpo as NoChao, type Guia, type Memoria, type Passada} from "./passada.ts";
import {giro, lim, mistura, suave, type Postura} from "./postura.ts";
import {filmar} from "./rede.ts";
import type {Barulho} from "./trilha.ts";
import {BEIRA, QUARTO, encenarTroca, type CenaDaTroca, type Dupla} from "./troca.ts";

export type {CasoNoCampo, TemposDoCaso} from "./jogadas.ts";
export type {Dupla} from "./troca.ts";
/** quantas unidades do campo vale 1 m (100 são 105 m), o raio da bola (um terço maior que o de verdade, para se ver no celular) e o
 *  gol, de 7,32 × 2,44 m */
export const MEDIDAS_CAMPO = {corpo: 0.95, bola: 0.14, gol: 6.95, trave: 2.32} as const;
const {larg: W, alt: H} = CAMPINHO, {corpo: E, bola: RB}: {corpo: number; bola: number} = MEDIDAS_CAMPO, MEIO = H / 2;

export interface OpcoesCampo {
  /** largura dividida pela altura */
  proporcao: number;
  /** os dois times (h, a) e os goleiros deles (gh, ga) */
  vestes: {h: Veste; a: Veste; gh: Veste; ga: Veste};
  /** as cores da torcida de cada time */
  torcida: {h: string[]; a: string[]};
  /** o número da camisa de cada jogador */
  numero(id: Id): number | null | undefined;
  /** a aparência de cada um, pelo id; sem ela, a sorteada */
  aparencia?(id: Id): Aparencia;
  /** o tamanho do mapa de sombras */
  sombra?: number;
  /** faz o corpo também de quem está fora da tela (para conferir os movimentos); senão, só o de quem aparece */
  todos?: boolean;
}
export interface Campo3D {
  cena: Scene;
  camera: PerspectiveCamera;
  /** o quadro do minuto. corte: todos já aparecem no lugar (saída de bola, volta de um replay); senão, o jogo segue */
  jogada(q: QuadroVivo, corte: boolean): void;
  /** a cena das substituições: o jogo para, ela passa em dur segundos e o jogo volta de onde estava. Um quadro novo a encerra
   *  antes, e uma lista vazia também. Quem entra já deve estar no quadro do minuto */
  troca(l: readonly Dupla[], dur: number): void;
  /** a cena das substituições está na tela */
  readonly trocando: boolean;
  /** anda dt segundos (parado, é só não chamar) */
  passo(dt: number): void;
  /** quem está com a bola (ou a quem ela vai) e onde fica o nome dele na tela (0 a 1), embaixo dos pés */
  nome(): {id: Id; x: number; y: number} | null;
  /** a deixa: o jogo vai, em até dur segundos, para o começo da cena de um lance. Com o roteiro dele, o lance acontece aqui mesmo, assim que a
   *  bola chega: depois de um gol, o campinho espera a saída de bola (um corte); depois de uma chance perdida, o jogo segue */
  levaAte(i: Inicio, dur: number, rot?: Roteiro, escreve?: Escritor): void;
  /** o lance já começou há s segundos (a tela acabou de abrir, ou alguém pulou a deixa): um corte, com todos no lugar deles */
  encena(rot: Roteiro, s?: number): void;
  /** o lance de levaAte (ou de encena): há quantos segundos o roteiro dele começou (null: a bola, ou alguém, ainda está a caminho), quando a
   *  bola entra (ou a chance se perde) e se ele já acabou. null: não há nenhum */
  readonly lance: {rot: Roteiro; s: number | null; tGol: number; acabou: boolean} | null;
  /** a chance perdida acaba já, e o jogo segue */
  pulaLance(): void;
  /** o replay: o gol que acabou de acontecer aqui, no instante s do roteiro dele, visto de trás do gol, só com quem estava na jogada. null: volta a
   *  mostrar o jogo */
  repete(s: number | null): void;
  /** a deixa em curso: se a cena já pode abrir e, na bola parada, o que houve (null: nenhuma) */
  readonly deixa: JogoDoCampo["deixa"];
  /** um cartão ou uma lesão acontece no campo: a jogada vai até a falta (ou a queda), o jogo para, o árbitro chega e mostra o cartão, e a
   *  bola volta a rolar. null: acaba já o que está em curso */
  ocorre(c: CasoNoCampo | null, tempos?: TemposDoCaso): void;
  /** depois de um cartão: a falta já pode ser cobrada, em até dur segundos de bola rolando (assim que ela é batida, caso volta a null) */
  cobra(dur: number): void;
  /** o caso em curso: o jogo já parou? Numa expulsão, ele já deixou o campo? (null: nenhum) */
  readonly caso: {parou: boolean; saiu: boolean} | null;
  /** o que fez barulho desde a última vez (a lista se esvazia): os toques na bola, os chutes, as defesas e os apitos (trilha.ts) */
  ouvir(): Barulho[];
  /** a bola ainda está no círculo central, à espera da saída */
  readonly noMeio: boolean;
  /** as jogadas e o corpo de cada um, para quem confere os movimentos */
  readonly jogo: JogoDoCampo;
  corpo(id: Id): Jogador | null;
  /** num aparelho que não acompanha: a sombra com menos pontos, refeita num quadro sim e noutro não */
  sombraLeve(leve: boolean): void;
  livrar(): void;
}

interface Corpo {id: Id; gol: boolean; j: Jogador; marca: string; sinal: Mesh | Group | null; mem: Memoria; /** quanto a bola está nas mãos dele (0 a 1) */ mao: number; solta(): void}
interface Indo {c: Corpo; x: number; z: number; dir: number; vx: number; vz: number; e: number; passos: Passada}

// a camisa do árbitro: a que mais se destaca das duas dos times (e dos goleiros)
const APITO = ["#f1e13c", "#23262b", "#2fb7d6", "#ef7d3a"];
// o quanto a câmera abre (graus), e a metade disso em tangente
const VISAO = 24, TAN = Math.tan(VISAO * Math.PI / 360);
// a força da mola que a leva atrás da bola, ao longo do campo e na largura (1/s), e o quanto a bola anda no quadro sem que ela saia do lugar
const SEGUE = 3.2, SEGUE_Z = 2.6, FOLGA = 5.8, FOLGA_Z = 2.4, ARRANQUE = 75;
const longe = (a: string, b: string) => { const p = new Color(a), q = new Color(b); return Math.hypot(p.r - q.r, p.g - q.g, p.b - q.b); };

export function criarCampo(op: OpcoesCampo): Campo3D {
  const cena = new Scene(), livres: {dispose(): void}[] = [], guarda = <T extends {dispose(): void}>(v: T) => { livres.push(v); return v; }; cena.background = new Color("#16302a");
  /** depois do intervalo, o estádio (e quem o vê) está do outro lado: lado é para onde a câmera fica (1: z maior), e T leva z do campo para a tela, e de volta */
  let virado = false, praCa = 1; const T = (z: number) => virado ? H - z : z, TX = (x: number) => virado ? W - x : x;
  const camera = new PerspectiveCamera(VISAO, op.proporcao, 4, 320), ponha = <G extends BufferGeometry, M extends Material>(g: G, m: M) => { const o = new Mesh(guarda(g), guarda(m)); cena.add(o); return o; };
  cena.add(camera, new HemisphereLight("#f3f7ff", "#5d8a58", 1.55));
  const sol = new DirectionalLight("#fff1d8", 2.6), S = op.sombra ?? 1024; sol.castShadow = true; sol.shadow.mapSize.set(S, S); Object.assign(sol.shadow.camera, {left: -25, right: 25, top: 27, bottom: -27, near: 10, far: 170}); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.03; cena.add(sol, sol.target);
  const arena = criarArena(op.torcida); cena.add(arena.grupo); livres.push({dispose: arena.livrar});
  const gols = [] as Gol[]; for (const [x, r] of [[0, Math.PI / 2], [W, -Math.PI / 2]] as const) { const g = criarGol({p0: -MEDIDAS_CAMPO.gol / 2, p1: MEDIDAS_CAMPO.gol / 2, alt: MEDIDAS_CAMPO.trave, fundo: 2 * E, m: E}, RB, 0.08 * E, true); g.grupo.position.set(x, 0, MEIO); g.grupo.rotation.y = r; cena.add(g.grupo); livres.push({dispose: g.livrar}); gols.push(g); }
  const bola = ponha(new SphereGeometry(RB, 20, 14), new MeshStandardMaterial({map: guarda(pintarBola()), roughness: 0.4, emissive: "#ffffff", emissiveIntensity: 0.16})); bola.castShadow = true;
  // o anel no chão, em volta de quem está com a bola
  const anel = ponha(new RingGeometry(0.62 * E, 0.74 * E, 32).rotateX(-Math.PI / 2), new MeshBasicMaterial({color: "#ffffff", transparent: true, opacity: 0.5, depthWrite: false})); anel.position.y = 0.03;
  // o radar fica no canto de baixo, preso à câmera
  const vista = 20 * TAN, radar = criarRadar(vista * op.proporcao * 0.23), folga = vista * 0.035; radar.grupo.position.set(vista * op.proporcao * (0.5 - 0.115) - folga, -vista / 2 + radar.alt / 2 + folga, -10); camera.add(radar.grupo); livres.push({dispose: radar.livrar});
  // no radar, as cores das camisas clareadas, para aparecerem no verde escuro
  const clara = (cor: string) => { const c = new Color(cor), k = {h: 0, s: 0, l: 0}; c.getHSL(k); return c.setHSL(k.h, k.s, Math.max(k.l, 0.6)); };
  const corDe = {h: clara(op.vestes.h.camisa.corpo), a: clara(op.vestes.a.camisa.corpo), bola: new Color("#ffffff"), aro: new Color("#07120c")};

  // ---------- os corpos ----------
  const cara = op.aparencia ?? aparenciaDe;
  const pinta = {h: pintarCamisa(op.vestes.h.camisa, 128), a: pintarCamisa(op.vestes.a.camisa, 128), gh: pintarCamisa(op.vestes.gh.camisa, 128), ga: pintarCamisa(op.vestes.ga.camisa, 128)};
  const corpos = new Map<Id, Corpo>(), indo: Indo[] = [], cartao = (cor: string) => new Mesh(new BoxGeometry(0.62, 0.88, 0.07), new MeshBasicMaterial({color: cor})), sinais: Record<string, () => Mesh | Group> = {
    am: () => cartao("#f2c94c"), vm: () => cartao("#e03b3b"),
    ent: () => new Mesh(new ConeGeometry(0.36, 0.65, 4), new MeshBasicMaterial({color: "#5fd38a"})),
    les: () => { const g = new Group(), m = new MeshBasicMaterial({color: "#ff4d4d"}); g.add(new Mesh(new BoxGeometry(1, 0.35, 0.18), m), new Mesh(new BoxGeometry(0.35, 1, 0.18), m)); return g; }};
  const semSinal = (c: Corpo) => { if (!c.sinal) return; cena.remove(c.sinal); c.sinal.traverse(o => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as Material).dispose(); } }); c.sinal = null; };
  const corpo = (id: Id, l: Lado, gol: boolean): Corpo => {
    const ja = corpos.get(id); if (ja && ja.gol === gol) return ja; ja?.solta();
    const k = gol ? (l === "h" ? "gh" : "ga") : l, v = op.vestes[k], ap = cara(id), textura = pinta[k](op.numero(id)), j = criarJogador(ap, {...v, textura, corte: v.camisa.corte, luva: gol ? "#eef1f3" : undefined}, true);
    j.raiz.scale.multiplyScalar(E); cena.add(j.raiz);
    // escondido, ele também não custa nada ao desenho (o three refaz as contas de todos os ossos a cada quadro)
    const contas = j.raiz.updateMatrixWorld; j.raiz.updateMatrixWorld = function (tudo) { if (this.visible) contas.call(this, tudo); };
    const c: Corpo = {id, gol, j, marca: "", sinal: null, mem: criarMemoria(), mao: 0, solta() { semSinal(c); cena.remove(j.raiz); j.livrar(); textura.dispose(); if (corpos.get(id) === c) corpos.delete(id); }}; corpos.set(id, c); return c;
  };
  // os dois árbitros: o do jogo e o da lateral, que só aparece com a placa
  const apito = [...APITO].sort((a, b) => Math.min(longe(b, op.vestes.h.camisa.corpo), longe(b, op.vestes.a.camisa.corpo)) - Math.min(longe(a, op.vestes.h.camisa.corpo), longe(a, op.vestes.a.camisa.corpo)))[0], preto = "#1c1f24", camisaApito = pintarCamisa({corpo: apito, mangas: apito, tinta: preto}, 64);
  const juiz = (n: number) => { const textura = guarda(camisaApito(null)), j = criarJogador(aparenciaDe(n), {textura, calcao: preto, meia: preto, gola: preto}, true); j.raiz.scale.multiplyScalar(E); cena.add(j.raiz); livres.push({dispose: j.livrar}); return j; };
  const arb = {j: juiz(3), x: W / 2 - 9, z: MEIO + 7, vx: 0, vz: 0, dir: Math.PI / 2, gira: 0, e: E * aparenciaDe(3).altura, passos: criarPassada(3), mem: criarMemoria()}, quarto = juiz(8), placa = ponha(new PlaneGeometry(1.2 * E, 0.6 * E), new MeshBasicMaterial({map: guarda(pintarPlaca(null, null))})); quarto.raiz.visible = placa.visible = false; placa.name = "placa";
  let numeros: DataTexture[] = [];
  // o cartão, na mão dele: maior que o de verdade, para se ver no celular
  const CORES = {am: new Color("#ffd23c"), vm: new Color("#e8312f")}, naMao = new Mesh(guarda(new BoxGeometry(0.17, 0.25, 0.012)), guarda(new MeshBasicMaterial({color: CORES.am}))); naMao.scale.setScalar(E); naMao.visible = false; naMao.name = "cartao"; cena.add(naMao);

  // ---------- o jogo ----------
  const jogo = criarJogo(MEDIDAS_CAMPO, (x, z, exato) => exato === "dentro" ? +!enquadra(x, z) : exato ? +!aparece(x, z) : fora(x, z), id => cara(id).altura, !op.todos, id => { const m = corpos.get(id)?.mem; return m?.ultima && jogo.tempo - m.quando < 0.2 ? m : null; }), q1 = new Quaternion(), eixo = new Vector3(), v = new Vector3(), antes = {x: W / 2, z: MEIO}; let foco = W / 2, focoZ = MEIO, vf = 0, vz = 0, perto = 0, abre = 0, zoom = 0, vPerto = 0, vAbre = 0, vZoom = 0, /* a bola está na beira de baixo do campo, a que a câmera mostra menos */ beira = 0, vBeira = 0, baixa = 0, vBaixa = 0, /* para onde ela aponta, e o quanto mostra a mais do lado do ataque */ mira = W / 2, miraZ = MEIO, lado = 0, troca: {c: CenaDaTroca; ritmo: number} | null = null, /* a rede em que a bola do lance bate */ rede: {gol: Gol; ir: ((s: number) => boolean) | null; de: Lance} | null = null;
  /** a que distância a câmera fica (perto do gol ela chega; num lançamento, abre), e meia largura do que ela mostra */
  const recuo = () => mix(mix(37, 31, perto) + 13 * abre, 13.5, zoom), meia = () => recuo() * TAN * op.proporcao;
  const olhaZ = () => mix(mix(MEIO - 3, focoZ, mix(0.68, 0.97, beira)), mix(MEIO - 1, focoZ, mix(0.75, 0.97, beira)), perto) * (1 - zoom) + (focoZ - 0.6) * zoom, inclina = () => mix(mix(mix(24, 21, perto), 15, zoom), 9.3, baixa) * Math.PI / 180;
  /** o quanto (x, z) está fora do que ela mostra: 0 na tela (e perto dela), 1 bem longe */
  const fora = (x: number, z: number) => { const a = inclina(), dz = olhaZ() - T(z), f = Math.max(4, recuo() + dz * Math.cos(a)) * TAN; return lim((Math.max(Math.abs(x - foco) - f * op.proporcao, (Math.abs(dz) * Math.sin(a) - f) / Math.sin(a)) - 5.5) / 6); };
  // e se quem está em (x, z) aparece, dos pés à cabeça
  const aparece = (x: number, z: number) => [0, 1.9 * E].some(y => { v.set(x, y, z).project(camera); return Math.abs(v.x) < 1.06 && Math.abs(v.y) < 1.02; });
  // e se ele está bem enquadrado, longe das beiras
  const enquadra = (x: number, z: number) => [0, 1.1 * E].every(y => { v.set(x, y, z).project(camera); return Math.abs(v.x) < 0.88 && Math.abs(v.y) < 0.88; });
  // quem não aparece não é desenhado (nem a sombra, que cai a menos de 1 m do pé), e o corpo dele não é calculado: os passos seguem em jogadas.ts
  const naTela = (x: number, z: number) => { if (op.todos) return true; v.set(x, 0.9 * E, z).applyMatrix4(camera.matrixWorldInverse); const alt = -v.z * TAN; return Math.abs(v.x) < alt * op.proporcao + 2.4 && Math.abs(v.y) < alt + 2.4; };
  const esconde = (c: Corpo) => { c.j.raiz.visible = false; if (c.sinal) c.sinal.visible = false; };
  // quem volta à tela depois de um tempo fora dela não traz o gesto de antes
  const volta = (m: Memoria) => { if (m.quando >= 0 && jogo.tempo - m.quando > 0.2) Object.assign(m, criarMemoria()); };
  const ponhaCorpo = (j: Jogador, x: number, z: number, dir: number, p: Postura, quadril?: [number, number], maos?: Maos, pes?: number, solo?: [number, number]) => { j.raiz.visible = true; j.raiz.position.set(x, 0, z); j.raiz.rotation.y = dir; posar(j, p, quadril, pes, solo?.[0]); if (solo) assentar(j, ...solo); if (maos) alcancar(j, maos); };
  // quem acabou de aparecer no lugar ainda não pisou nele, e o jogo pode estar parado (o intervalo começa na formação da saída de
  // bola): sem isto, os pés ficariam no canto do campo, com as pernas esticadas até lá
  const pisa = (g: NoChao & {e: number; passos: Passada}, jeito = SOLTO) => { if (g.passos.nova) andar(g.passos, g, g.e, 0, jogo.tempo, jeito); };
  /** o corpo de quem joga, no instante */
  const sente = (g: Atleta, p: Postura): Postura => {
    const q = jogo.noLance; if (!q?.foi) return p; const gol = !q.rot.fim || q.rot.fim === "gol", meu = g.l === q.l, u = q.s - q.tGol, i = g.id % 7, k = suave((u - 0.2 - i * 0.06) / 0.4) * (gol ? 1 : 1 - suave((u - 0.7) / 0.35)), v = Math.hypot(g.vx, g.vz); if (k <= 0 || (!gol && !meu)) return p;
    if (!gol || !meu) return mistura(p, gol ? sofre(i) : LAMENTA, k * (1 - 0.75 * suave((v - 0.35) / 1.1))); const r = mistura(p, comemora(i, u), k); return {...r, y: p.y + Math.max(0, Math.sin(u * 7 + i)) * 0.14 * k * (1 - suave((v - 0.6) / 0.6))};
  };
  const veste = (g: Atleta) => {
    const c = corpo(g.id, g.l, g.s === "G"), p = jogo.noLance, i = p ? p.ator(g.id) : -1;
    if (p && i >= 0) { if (!naTela(g.x, g.z)) { marca(c, g); return esconde(c); } const m = p.corpo(i); ponhaCorpo(c.j, m.x, m.z, m.dir, m.postura, m.quadril, m.maos, m.alt, m.solo); return sinal(c, g, m.x, m.z, 1 - 0.55 * (m.solo?.[0] ?? 0)); }
    if (!naTela(g.x, g.z) && g.acao?.tipo !== "defesa") { marca(c, g); return esconde(c); } volta(c.mem); const a = g.acao, agora = jogo.tempo, u = a ? agora - a.t : 0, solto = g.s === "G" && jogo.dono !== g && !g.hora && !g.prox && jogo.caso?.parou == null;
    if (a?.tipo === "defesa") {
      // no salto, o corpo inteiro é o de goleiro.ts; antes dele, um pulinho na espera
      const d = jogo.defesa(g); if (d) { const p = suavizar(c.mem, mistura(d.postura, naEspera(marcha(g.passos, g.dir)), d.volta), a, [1, 1], agora).postura; ponhaCorpo(c.j, d.x, d.z, d.dir, p, d.quadril && [d.quadril[0], d.quadril[1] * (1 - d.volta)], d.maos, mix(c.mem.alt, alturaDe(p), suave((agora - c.mem.t) / 0.2))); return sinal(c, g, d.x, d.z); }
    }
    const gesto: Gesto | null = a && a.tipo !== "defesa" && a.tipo !== "segura" ? {tipo: a.tipo, u, direita: a.direita, forca: a.tipo === "chute" ? a.forca : 1, jeito: a.tipo === "chute" ? a.jeito : undefined} : null, toque = g.prox && g.prox.t - agora < 0.14 ? g.prox : g.toque;
    const b = bola.position, dt = c.mem.quando < 0 ? 1 : agora - c.mem.quando, alto = a?.tipo === "segura" && !!a.alto, k = c.mao = lim(c.mao + (a?.tipo === "segura" ? 4 : jogo.fase === "voo" ? -14 : -5) * dt), pulo = a?.tipo === "defesa" ? 0.07 * Math.max(0, 1 - ((agora - a.ini + 0.1) / 0.13) ** 2) : 0;
    pisa(g, solto ? NA_ESPERA : SOLTO); const pen = jogo.penalti, abaixa = pen?.bate === g ? abaixado(pen, agora) : 0;
    // no drible, o corpo ginga; na pedalada, um pé passa por cima da bola
    const D = g.drible, noD = (p: Postura) => D ? mistura(p, noDrible(p, D, agora), suave((agora - D.ini) / 0.18) * (D.fim == null ? 1 : 1 - suave((agora - D.fim) / 0.25))) : p; let guia: Guia | null = null;
    if (D && !D.marca && D.fim == null) for (const q of pedaladas(D)) { const w = (agora - q.t) / 0.17; if (Math.abs(w) < 1) { const [x, f, y, k] = porCima(w), l = q.pe ? -1 : 1, S = Math.sin(g.dir), C = Math.cos(g.dir); guia = {pe: q.pe, x: b.x + (l * x * C + f * S) * g.e, y, z: b.z + (f * C - l * x * S) * g.e, k}; } }
    const {postura, alt} = emPe(g.passos, c.mem, g, g.e, agora, gesto, toque, a ?? (solto ? "espera" : null), p => pen && abaixa > 0 ? {...mistura(k > 0 ? segurando(p, k, alto) : p, ABAIXA, abaixa), y: p.y - 0.34 * abaixa} : k > 0 ? segurando(p, k, alto) : pen?.gol === g ? {...deCima(naEspera(p), ABRE, deBracosAbertos(pen, agora)), y: pulo} : solto ? {...naEspera(p), y: pulo} : protesta(g) > 0 ? deCima(p, RECLAMA, protesta(g)) : sente(g, noD(p)), guia);
    // no chão: o carrinho (com o pé na bola), a queda
    if (g.queda) {
      const q = g.queda.bola, S = Math.sin(g.dir), C = Math.cos(g.dir), local = ([x, y, z]: [number, number, number]): [number, number, number] => { const dx = (x - g.x) / g.e, dz = (z - g.z) / g.e; return [dx * C - dz * S, y, dx * S + dz * C]; }, h = noChao(g.queda, agora, q ? local(peNaBola(q, g.e, g.dir)) : null);
      if (h) { ponhaCorpo(c.j, g.x, g.z, g.dir, mistura(postura, h.postura, h.k), [h.alt, h.k], undefined, alt, [h.k, h.livre]); return sinal(c, g, g.x, g.z, 1 - 0.55 * h.k); }
    }
    ponhaCorpo(c.j, g.x, g.z, g.dir, postura, undefined, k > 0 ? {E: [[b.x, b.y, b.z], k], D: [[b.x, b.y, b.z], k], bola: 1} : undefined, alt); sinal(c, g, g.x, g.z);
  };
  /** a falta vai ser cobrada: 0, o cartão ainda está na tela; 1, já é a cobrança. Numa expulsão, o árbitro vai para a bola antes, e a
   *  câmera (ve), só quando ele deixa o campo */
  const naBola = (ve = false) => { const c = jogo.caso; if (!c?.bola || c.parou == null) return 0; const vm = c.tipo === "vm"; return ve && vm ? c.livre == null ? 0 : suave((jogo.tempo - c.livre) / 0.3) : suave((jogo.tempo - c.parou - c.cartao - (vm ? 1.6 : 0.75)) / 0.3); };
  /** o quanto g abre os braços para o árbitro: quem reclama e, depois do cartão, quem o levou */
  const protesta = (g: Atleta) => { const P = jogo.penalti, n = P?.reclamam?.indexOf(g) ?? -1; if (P && n >= 0) return reclama(P, jogo.tempo, n); const c = jogo.caso; if (!c || c.o !== g || c.parou == null || c.tipo === "les" || c.jeito === "simula") return 0; const u = jogo.tempo - c.parou, d = u - c.cartao; return c.jeito === "reclama" ? suave(u / 0.4) * (1 - 0.5 * suave(d / 0.4)) : Math.max(suave((u - 1.5) / 0.4) * (1 - suave((u - 2.1) / 0.4)), suave((d - 0.25) / 0.35) * (1 - suave((d - 1.1) / 0.4))); };
  /** no lance: a bola entrou, e há quanto tempo; quem marcou */
  const doGol = () => { const p = jogo.noLance; if (!p?.foi || (p.rot.fim && p.rot.fim !== "gol")) return null; const a = p.rot.atores.find(a => a.papel === "a")?.id; return {p, u: p.s - p.tGol, autor: (a != null && jogo.gente.get(a)) || null}; };
  /** a rede balança com a bola do lance; sem lance, ela volta ao lugar */
  // ---------- o replay do gol ----------
  let repetindo = false; const dentro = (p: Lance, [a, h, b]: P3): P3 => p.l === "h" ? [W - b, h, MEIO + a] : [b, h, MEIO - a];
  /** a câmera do replay: de onde cada tipo de gol se vê melhor (angulos.ts) */
  let visto: {p: Lance; em: (s: number) => Vista} | null = null;
  const filma = (p: Lance) => {
    if (visto?.p !== p) visto = {p, em: angulo(p.rot, p, op.proporcao)}; const v = visto.em(p.s), de = dentro(p, v.de), para = dentro(p, v.mira);
    lente(v.graus, 1); camera.position.set(...de); camera.lookAt(...para); camera.updateMatrixWorld(); sol.target.position.set(para[0], 0, para[2]); sol.position.set(para[0] - 34 * praCa, 72, para[2] + 40 * praCa);
  };
  /** a torcida e o banco: pulam com o gol do time deles e, de leve, com uma grande chance perdida */
  const vibram = {h: 0, a: 0, t: 0};
  const torce = (dt: number) => {
    const p = jogo.noLance, u = p?.foi ? p.s - p.tGol : -1, gol = !p?.rot.fim || p.rot.fim === "gol"; vibram.t += dt;
    for (const l of ["h", "a"] as const) { const alvo = u < 0 || p!.l !== l ? 0 : gol ? 1 : u < 0.8 ? 0.35 : 0; vibram[l] += lim(alvo - vibram[l], -dt * 0.9, dt * 3.5); } arena.vibra(vibram.h, vibram.a, vibram.t);
  };
  const lente = (graus: number, perto: number) => { camera.fov = graus; camera.near = perto; camera.updateProjectionMatrix(); };
  const desenhaReplay = (p: Lance) => {
    for (const o of corpos.values()) { o.j.raiz.visible = false; if (o.sinal) o.sinal.visible = false; } for (const g of indo) esconde(g.c); arb.j.raiz.visible = quarto.raiz.visible = placa.visible = anel.visible = naMao.visible = radar.grupo.visible = false;
    for (const g of jogo.gente.values()) { const i = p.ator(g.id); if (i < 0) continue; const m = p.corpo(i); ponhaCorpo(corpo(g.id, g.l, g.s === "G").j, m.x, m.z, m.dir, m.postura, m.quadril, m.maos, m.alt, m.solo); }
    const [x, y, z] = p.bola(), ax = x - antes.x, az = z - antes.z, n = Math.hypot(ax, az); if (n > 1e-4 && n < 2.5) bola.quaternion.premultiply(q1.setFromAxisAngle(eixo.set(az / n, 0, -ax / n), Math.min(0.9, n / RB))); antes.x = x; antes.z = z; bola.visible = true; bola.position.set(x, Math.max(RB, y), z);
    balanca(p); filma(p); { const k = suave((p.s - p.tGol) / 0.35); arena.vibra(p.l === "h" ? k : 0, p.l === "a" ? k : 0, p.s + 1); }
  };
  const balanca = (p = jogo.noLance) => {
    if (rede && rede.de !== p) { rede.gol.pano.volta(); rede.gol.mostra(); rede = null; }
    if (p && !rede) { const gol = gols[p.l === "h" ? 1 : 0]; rede = {gol, ir: p.naRede == null ? null : filmar(gol.pano, p.noGol, p.naRede - 0.02, p.dura), de: p}; } if (rede?.ir?.(rede.de.s)) rede.gol.mostra();
  };
  /** quem volta ao jogo depois de um lance traz a última postura dele */
  const voltam = () => { for (const [id, m] of jogo.saiu) { const c = corpos.get(id); if (c) Object.assign(c.mem, m.mem, {falta: null, chave: null, quando: c.j.raiz.visible ? jogo.tempo : -1, t: jogo.tempo}); } jogo.saiu.clear(); };
  // o cartão, a cruz ou a seta em cima da cabeça
  const marca = (c: Corpo, g: Atleta) => { if (c.marca !== g.marca) { semSinal(c); c.marca = g.marca; if (g.marca) { c.sinal = sinais[g.marca](); cena.add(c.sinal); } } };
  const sinal = (c: Corpo, g: Atleta, x: number, z: number, alto = 1) => {
    marca(c, g);
    if (c.sinal) { c.sinal.visible = true; const k = mix(1, 0.4, zoom); c.sinal.scale.setScalar(k); c.sinal.position.set(x, 2.15 * E * alto + 0.45 * k, z);  // com a câmera perto, menor
      c.sinal.quaternion.copy(camera.quaternion); }
  };
  /** num pênalti, ele corre até a marca, aponta para ela e depois se afasta para ver a cobrança */
  const noPenalti = (P: Penalti, dt: number) => {
    const u = jogo.tempo - P.t, [ax, jz] = lugarDoJuiz(P, u), az = P.marca[1] + (jz - P.marca[1]) * praCa, dx = ax - arb.x, dz = az - arb.z, d = Math.hypot(dx, dz), vm = Math.min(d * 2.2, (u < 4.1 ? 6.8 : 3.4) * (1 + 1.4 * fora(arb.x, arb.z))), k = 1 - Math.exp(-dt * 4);
    if (P.t < 0 && !arb.passos.nova && d > 3) { arb.x = ax; arb.z = az; arb.vx = arb.vz = 0; arb.passos.nova = true; }  // (um corte: ele já está lá)
    arb.vx += ((d ? dx / d * vm : 0) - arb.vx) * k; arb.vz += ((d ? dz / d * vm : 0) - arb.vz) * k; arb.x += arb.vx * dt; arb.z += arb.vz * dt;
    const w = Math.hypot(arb.vx, arb.vz) / E, b = u < 4.1 ? {x: P.marca[0], z: P.marca[1]} : jogo.bola, olha = Math.atan2(b.x - arb.x, b.z - arb.z); vira(arb, olha + giro(Math.atan2(arb.vx, arb.vz) - olha) * suave((w - 0.9) / 1.2), dt); anda(arb, dt); jogo.juiz.x = arb.x; jogo.juiz.z = arb.z;
  };
  // o árbitro corre atrás da jogada, por dentro, sem entrar no caminho da bola
  const apita = (dt: number) => {
    // num cartão ou numa lesão, ele corre até quem é o dono do caso, a tempo; longe da tela, um pouco mais depressa
    // na cobrança, ele fica ao lado da bola, longe da câmera
    const P = jogo.penalti; if (P) return noPenalti(P, dt);
    const c = jogo.caso, cobra = naBola() > 0.5, parou = c?.parou != null && !cobra, b = parou ? c!.o : jogo.bola, f = jogo.posse === "h" ? 1 : -1, perto = c && !parou && !cobra, ax = cobra ? lim(c!.bola![0] - f * 2, 3, W - 3) :  parou ? c!.o.x + c!.lado * c!.longe : perto ? c.x + Math.sign(arb.x - c.x || 1) * 4.6 : lim(b.x - f * 8, 12, W - 12), az = cobra ? c!.bola![1] + (T(c!.bola![1]) > 9 ? -6.5 : 6.5) * praCa : parou ? c!.o.z + (c!.longe > 2 ? -0.7 : 0.25) * praCa : perto ? lim(c.z + (c.z > MEIO ? -2.4 : 2.4), 3, H - 3) : lim(b.z + (b.z > MEIO ? -8 : 8), 8, H - 8), dx = ax - arb.x, dz = az - arb.z, d = Math.hypot(dx, dz), falta = parou ? Math.max(0.3, c!.parou! + c!.cartao - 0.75 - jogo.tempo) : 1,
      vm = cobra ? Math.min(d * 2, 4.8) : parou ? c!.jeito === "reclama" && d < 9 && jogo.tempo < c!.parou! + c!.cartao - 1 ? 0 : Math.min(d * 2.4, Math.max(5.6, d / falta) * (1 + 0.8 * fora(arb.x, arb.z)), 8 + 16 * fora(arb.x, arb.z)) : d < 2 ? 0 : Math.min(perto ? 7.8 * (1 + fora(arb.x, arb.z)) : 5.4 + Math.min(1.6, d / 14), (d - 1.6) * (perto ? 1.6 : 1)), k = 1 - Math.exp(-dt * 4);
    arb.vx += ((d ? dx / d * vm : 0) - arb.vx) * k; arb.vz += ((d ? dz / d * vm : 0) - arb.vz) * k;
    for (const g of jogo.gente.values()) { const ex = arb.x - g.x, ez = arb.z - g.z, e = Math.hypot(ex, ez); if (e < 1.5 && e > 0.01) { arb.x += ex / e * (1.5 - e) * 4 * dt; arb.z += ez / e * (1.5 - e) * 4 * dt; } }
    arb.x += arb.vx * dt; arb.z += arb.vz * dt; const w = Math.hypot(arb.vx, arb.vz) / E, olha = Math.atan2(b.x - arb.x, b.z - arb.z); vira(arb, olha + giro(Math.atan2(arb.vx, arb.vz) - olha) * suave((w - 0.9) / 1.2), dt); anda(arb, dt); jogo.juiz.x = arb.x; jogo.juiz.z = arb.z;
  };
  /** o corpo do árbitro: apita quando o jogo para, ergue o cartão (no segundo amarelo, um e depois o outro) ou chama o atendimento */
  const doJuiz = (): [((p: Postura) => Postura) | undefined, number, keyof typeof CORES] => {
    const P = jogo.penalti; if (P) {
      // apita a falta, aponta a marca e, com todos no lugar, autoriza
      const u = jogo.tempo - P.t, v = jogo.noLance?.s ?? -9, sopra = Math.max(suave((u - 0.05) / 0.18) * (1 - suave((u - 0.85) / 0.3)), suave((v + 0.22) / 0.18) * (1 - suave((v - 0.35) / 0.3))); return [p => deCima(deCima(p, APONTA, aponta(P, jogo.tempo)), APITA, sopra), 0, "am"];
    }
    const c = jogo.caso; if (!c || c.parou == null) return [undefined, 0, "am"]; const u = jogo.tempo - c.parou, s = u - c.cartao, les = c.tipo === "les", ini = c.seg ? -1.25 : -0.42, ergue = suave((s - ini) / 0.36) * (1 - suave((s - 1) / 0.4)), troca = c.seg ? suave((s + 0.5) / 0.14) * (1 - suave((s + 0.3) / 0.22)) : 0, v = c.apito == null ? -1 : jogo.tempo - c.apito, sopra = Math.max(suave(u / 0.18) * (1 - suave((u - 0.65) / 0.3)), suave(v / 0.18) * (1 - suave((v - 0.6) / 0.3)));
    return [p => deCima(deCima(p, APITA, sopra), les ? CHAMA : MOSTRA, ergue * (1 - 0.35 * troca)), les ? 0 : ergue, c.tipo === "vm" && (!c.seg || s > -0.38) ? "vm" : "am"];
  };
  // vira no ritmo de uma pessoa; e os passos de quem não é do jogo, em pedaços curtos
  const vira = (g: {dir: number; gira: number}, alvo: number, dt: number) => { g.gira += (lim(giro(alvo - g.dir) * 6, -5.5, 5.5) - g.gira) * (1 - Math.exp(-dt * 12)); g.dir += g.gira * dt; };
  const anda = (g: {x: number; z: number; dir: number; vx: number; vz: number; e: number; passos: Passada}, dt: number) => { const n = Math.max(1, Math.ceil(dt / 0.0175)); for (let i = 1; i <= n; i++) { const f = (i / n - 1) * dt; andar(g.passos, {...g, x: g.x + g.vx * f, z: g.z + g.vz * f}, g.e, dt / n); } };
  // quem saiu do jogo vai embora pela lateral dos bancos
  const embora = (dt: number) => {
    for (let i = indo.length - 1; i >= 0; i--) {
      // (o expulso que saiu pela outra lateral segue por ela, até sumir da tela)
      const g = indo[i], z = T(g.z), la = z > H, dz = ((la ? H + 9 : -6) - z) * praCa, dx = W / 2 + 3 * praCa - g.x, d = Math.hypot(dx, dz), k = 1 - Math.exp(-dt * 4); if (z < -3 || (la && (z > H + 8 || fora(g.x, g.z) > 0.5))) { g.c.solta(); indo.splice(i, 1); continue; }
      g.vx += (dx / d * 4.6 - g.vx) * k; g.vz += (dz / d * 4.6 - g.vz) * k; g.x += g.vx * dt; g.z += g.vz * dt; g.dir += lim(giro(Math.atan2(g.vx, g.vz) - g.dir) * (1 - Math.exp(-dt * 8)), -6 * dt, 6 * dt); anda(g, dt);
    }
  };
  // a mola da câmera: chega sem solavanco, na velocidade em que a bola vai; e, por mais longe que ela esteja, a câmera sai devagar (max: o
  // quanto a velocidade muda, no máximo, em um segundo)
  const mola = (x: number, vx: number, alvo: number, dt: number, w: number, max = 1e9) => { const a = lim(w * w * (alvo - x) - 2 * w * vx, -max, max), n = vx + a * dt; return [x + n * dt, n] as const; };
  const puxa = (m: number, x: number, d: number) => x > m + d ? x - d : x < m - d ? x + d : m;
  /** a câmera vai atrás da bola: ela mira onde a bola estará quando a mola chegar lá (e já sai no movimento de quem vai lançar), não
   *  corre atrás de idas e voltas curtas, e tudo o que muda nela (o lugar, a distância) muda aos poucos */
  const segue = (dt: number, corte: boolean) => {
    // na cobrança, ela abre para mostrar quem bate e para onde: perto do gol, a barreira também
    // num gol, primeiro a rede e, logo depois, quem marcou: cada vez mais perto e mais baixa, com a torcida ao fundo; no lance, ela já vem mais perto
    const festa = doGol(), deQuem = festa && festa.u > 0.5 && festa.autor ? festa.p.lugar(festa.p.ator(festa.autor.id)) : null, noLance = !!jogo.noLance, para = jogo.parada; const P = noLance && jogo.noLance!.foi ? null : jogo.penalti, uP = !P ? 0 : noLance ? 99 : jogo.tempo - P.t, c = jogo.caso, cobra = naBola(true) > 0, parou = c?.parou != null && !cobra, vai = parou && !!c!.o.embora, longe = cobra && jogo.posse === "h" ? W - c!.bola![0] : cobra ? c!.bola![0] : 99, f = jogo.posse === "h" ? 1 : -1,
      // no pênalti, primeiro a falta e o árbitro; depois a área inteira, que se esvazia; e, na hora de bater, do gol a quem vai bater
      fixo = P ? uP < 3.3 ? {x: mix(P.caiu?.x ?? P.marca[0], P.marca[0], 0.5), z: mix(P.caiu?.z ?? P.marca[1], P.marca[1], 0.5)} : {x: P.marca[0] + (P.l === "h" ? 1 : -1) * (uP < 7.6 ? 1.8 : 1.1), z: P.marca[1] + praCa} : cobra ? {x: c!.bola![0] + Math.min(longe < 36 ? 4.4 : 2.6, meia() * 0.45) * f, z: c!.bola![1]} : vai ? c!.o : parou ? {x: c!.o.x + c!.lado * c!.longe / 2, z: c!.cai ? mix(c!.o.z, c!.cai.z, 0.3) : c!.o.z} : deQuem ? {x: deQuem.x + deQuem.vx * 2 / SEGUE, z: deQuem.z + deQuem.vz * 2 / SEGUE_Z} : festa ? {x: festa.p.l === "h" ? W - 3 : 3, z: mix(MEIO, jogo.bola.z, 0.6)} :
        // no escanteio, o canto e a área; no lateral, a linha
        para?.tipo === "esc" ? {x: para.x - (para.l === "h" ? 1 : -1) * meia() * 0.3, z: mix(para.z, MEIO, 0.12)} : para?.tipo === "lat" ? {x: mix(jogo.bola.x, foco, 0.25), z: jogo.bola.z} : null, ap = !parou && jogo.perigo && !(P && uP < 7.6) ? 1 : 0, aa = parou ? 0 : P && uP >= 3.3 ? 0.4 : lim((jogo.vai - 18) / 18), l = meia(), alem = 3 + 2 * beira + 5 * suave((Math.abs(jogo.bola.x - W / 2) - 38) / 11), dentro = (x: number) => lim(x, l - alem, W - l + alem), naBeira = (z: number) => suave((z - MEIO - 17) / 10);
    if (corte) { lado = f * 2; foco = mira = dentro(fixo?.x ?? jogo.bola.x + lado); focoZ = miraZ = T(fixo?.z ?? jogo.bola.z); vf = vz = vPerto = vAbre = vZoom = vBeira = vBaixa = abre = zoom = baixa = 0; perto = ap; beira = naBeira(T(jogo.bola.z)); return; }
    lado += (f * (jogo.perigo ? 3.2 : 2) - lado) * (1 - Math.exp(-dt * 0.8));
    if (fixo) { mira = fixo.x; miraZ = T(fixo.z); } else { const sai = jogo.saindo; mira = puxa(mira, jogo.preve(2 / SEGUE)[0] + (sai ? 0 : lado), sai ? 1 : FOLGA); miraZ = puxa(miraZ, T(jogo.preve(2 / SEGUE_Z)[1]), sai ? 0.5 : FOLGA_Z); }
    const az = P ? uP < 3.3 ? 0.42 : 0 : vai ? 0.45 : parou ? 1 : cobra ? longe < 36 ? 0.12 : 0.4 : festa ? deQuem ? mix(0.55, 0.8, suave((festa.u - 0.5) / 1.7)) : 0.3 : noLance && ap ? 0.16 : 0;
    const ab = Math.max(naBeira(T(jogo.preve(0.4)[1])), para?.tipo === "esc" ? naBeira(T(para.z)) : 0);
    for (let r = dt; r > 0; r -= 0.02) { const h = Math.min(0.02, r); [beira, vBeira] = mola(beira, vBeira, ab, h, 3.2); [foco, vf] = mola(foco, vf, dentro(mira), h, SEGUE, ARRANQUE); [focoZ, vz] = mola(focoZ, vz, miraZ, h, SEGUE_Z, ARRANQUE); [perto, vPerto] = mola(perto, vPerto, ap, h, 2); [abre, vAbre] = mola(abre, vAbre, aa, h, aa > abre ? 2.2 : 1.6); [zoom, vZoom] = mola(zoom, vZoom, az, h, parou && !vai ? 3 : 2.6); [baixa, vBaixa] = mola(baixa, vBaixa, +!!deQuem, h, 2.2); }
  };
  /** de quem é o nome embaixo dos pés: no pênalti, quem caiu e, depois, quem vai bater; num cartão, quem o levou e, depois, quem vai bater a falta; senão, quem está com a bola */
  const emFoco = () => { const P = jogo.penalti; if (P && !jogo.noLance) return jogo.tempo - P.t < HORA.aponta[1] ? P.caiu : P.bate; const c = jogo.caso; return c?.parou == null ? jogo.dono ?? doGol()?.autor ?? null : naBola(true) > 0.5 ? c.bate : c.o; };
  const pontos: NoRadar[] = [];
  /** onde o ponto de cada um está no radar: ele não salta, nem quando quem está fora da tela já aparece perto dela */
  const noRadar = new Map<Id, {x: number; z: number}>(), segueNoRadar = (g: Atleta) => { const p = noRadar.get(g.id), dx = p ? g.x - p.x : 0, dz = p ? g.z - p.z : 0, d = Math.hypot(dx, dz); if (!p) noRadar.set(g.id, {x: g.x, z: g.z}); else { const k = d > 0.7 ? 0.7 / d + 0.02 : 1; p.x += dx * k; p.z += dz * k; } return noRadar.get(g.id)!; };
  // num aparelho que não acompanha, a sombra tem menos pontos e é refeita num quadro sim e noutro não
  let leve = false, vez = false;
  const desenha = () => {
    if (leve) sol.shadow.needsUpdate = vez = !vez;
    if (troca) return desenhaTroca(troca.c); if (repetindo && jogo.peca) return desenhaReplay(jogo.peca);
    const dist = recuo(), alt = inclina(), z = olhaZ();
    camera.position.set(mix(W / 2, foco, mix(0.8, 0.97, zoom)), Math.sin(alt) * dist, T(z + Math.cos(alt) * dist)); camera.lookAt(foco, 0.5 + 0.7 * baixa, T(z)); camera.updateMatrixWorld();
    sol.target.position.set(foco, 0, T(z)); sol.position.set(foco - 34 * praCa, 72, T(z + 40));
    const b = jogo.bola, ax = b.x - antes.x, az = b.z - antes.z, anda = Math.hypot(ax, az); if (anda > 1e-4 && anda < 2.5) bola.quaternion.premultiply(q1.setFromAxisAngle(eixo.set(az / anda, 0, -ax / anda), Math.min(0.9, anda / RB))); antes.x = b.x; antes.z = b.z;
    bola.visible = true; radar.grupo.visible = !(jogo.penalti && !jogo.noLance?.foi && jogo.tempo - jogo.penalti.t > 7.6); bola.position.set(b.x, b.y, b.z); quarto.raiz.visible = placa.visible = false;
    if (jogo.saiu.size) voltam(); balanca(); for (const g of jogo.gente.values()) veste(g);
    for (const g of indo) { if (!naTela(g.x, g.z)) { esconde(g.c); continue; } volta(g.c.mem); pisa(g); const p = emPe(g.passos, g.c.mem, g, g.e, jogo.tempo); ponhaCorpo(g.c.j, g.x, g.z, g.dir, p.postura, undefined, undefined, p.alt); }
    pisa(arb); const [gesto, mostra, cor] = doJuiz(), pa = emPe(arb.passos, arb.mem, arb, arb.e, jogo.tempo, null, null, null, gesto); naMao.visible = mostra > 0.35; naMao.material.color.copy(CORES[cor]); ponhaCorpo(arb.j, arb.x, arb.z, arb.dir, pa.postura, undefined, undefined, pa.alt);
    // o cartão fica de frente para a câmera
    if (naMao.visible) { arb.j.raiz.updateMatrixWorld(true); arb.j.ossos.punhoD.localToWorld(naMao.position.set(0, -0.2, 0)); naMao.quaternion.copy(camera.quaternion); }
    const d = emFoco(); anel.visible = !!d; if (d) anel.position.set(d.x, 0.03, d.z);
    pontos.length = 0; for (const g of jogo.gente.values()) if (g.marca !== "vm") { const {x, z} = segueNoRadar(g); pontos.push({x, z, cor: corDe.aro, raio: 2.9}, {x, z, cor: corDe[g.l], raio: 2.25}); } pontos.push({x: b.x, z: b.z, cor: corDe.aro, raio: 2.7}, {x: b.x, z: b.z, cor: corDe.bola, raio: 1.9}); radar.mostra(pontos);
  };
  // ---------- a substituição ----------
  const desenhaTroca = (c: CenaDaTroca) => {
    // a faixa de baixo do quadro fica para a tarja com os nomes, uma linha por troca
    const n = c.pares.length, k = c.tempo / c.dur, dist = (9.2 + (n - 1) * 0.93) * E, baixa = (0.25 + (n - 1) * 0.17) * E, x = BEIRA + (0.8 + (n - 1) * 0.31 + mix(-0.22, 0.22, k)) * E;
    camera.position.set(TX(x - 0.7 * E), 1.9 * E - baixa * 0.4, T(dist)); camera.lookAt(TX(x), 0.96 * E - baixa, T(-0.22 * E)); camera.updateMatrixWorld(); sol.target.position.set(TX(x), 0, T(0)); sol.position.set(TX(x - 34), 72, T(40));
    // (a cena dela tem os bancos em z = 0: depois do intervalo, ela gira com o estádio)
    const meia = virado ? Math.PI : 0, daqui = ([x, y, z]: P3): P3 => [TX(x), y, T(z)];
    // só quem está na troca aparece: a câmera está no meio do campo, e os outros ficariam na frente dela
    for (const o of corpos.values()) { o.j.raiz.visible = false; if (o.sinal) o.sinal.visible = false; } arb.j.raiz.visible = bola.visible = anel.visible = radar.grupo.visible = naMao.visible = false;
    for (const p of c.pares) for (const g of [p.sai, p.entra]) { const [mao, f] = g.mao, m = daqui(mao); ponhaCorpo(corpo(g.id, g.l, g.gol).j, TX(g.x), T(g.z), g.dir + meia, g.postura, undefined, f ? {E: [m, 0], D: [m, f], bola: 0} : undefined, g.alt); }
    const [i, sobe] = c.placa(), y = (QUARTO.placa - (1 - sobe) * 0.9) * E, zp = QUARTO.z + 0.24 * E; placa.visible = true; placa.position.set(TX(QUARTO.x), y, T(zp)); placa.rotation.set(-0.06, 0.08 + meia, 0, "YXZ"); (placa.material as MeshBasicMaterial).map = numeros[i];
    ponhaCorpo(quarto, TX(QUARTO.x), T(QUARTO.z), 0.08 + meia, erguendo(sobe), undefined, {E: [daqui([QUARTO.x + 0.45 * E, y - 0.22 * E, zp - 0.02]), 1], D: [daqui([QUARTO.x - 0.45 * E, y - 0.22 * E, zp - 0.02]), 1], bola: 0});
  };
  const fimDaTroca = () => {
    if (!troca) return; const {pares} = troca.c; troca = null; for (const p of pares) if (!jogo.gente.has(p.sai.id)) corpos.get(p.sai.id)?.solta();
    for (const t of numeros) t.dispose(); numeros = []; segue(0, true);
  };
  const repete = (s: number | null) => {
    const p = jogo.peca, vai = s != null && !!p?.rolando; if (vai !== repetindo) { repetindo = vai; if (!vai) { lente(VISAO, 4); if (p) p.ir(p.dura); } }
    if (vai) p!.ir(s!); desenha();
  };
  return {cena, camera, jogo, repete, corpo: id => corpos.get(id)?.j ?? null,
    get trocando() { return !!troca; },
    jogada(q, corte) {
      fimDaTroca(); if (repetindo) repete(null); const virou = !!q.virado !== virado, c = corte || !jogo.lance || virou, {foram} = jogo.quadro(q, c);
      // quem não está mais no jogo: no corte, some; senão, sai andando
      for (const g of foram) { const b = corpos.get(g.id); if (!b || jogo.gente.has(g.id)) continue; if (c) b.solta(); else { semSinal(b); indo.push({c: b, x: g.x, z: g.z, dir: g.dir, vx: g.vx, vz: g.vz, e: g.e, passos: g.passos}); } }
      if (virou) { virado = !virado; praCa = virado ? -1 : 1; arena.grupo.rotation.y = virado ? Math.PI : 0; arena.grupo.position.set(TX(0), 0, T(0)); radar.gira(virado); }
      if (c) { noRadar.clear(); while (indo.length) indo.pop()!.c.solta(); for (const m of [arb.mem, ...[...corpos.values()].map(b => b.mem)]) Object.assign(m, criarMemoria());  // e ninguém traz o gesto de antes
        arb.x = lim(jogo.bola.x - 7, 12, W - 12); arb.z = lim(jogo.bola.z + 8 * praCa, 8, H - 8); arb.vx = arb.vz = arb.gira = 0; arb.passos.nova = true; segue(0, true); antes.x = jogo.bola.x; antes.z = jogo.bola.z; } desenha();
    },
    troca(l, dur) {
      fimDaTroca(); if (!l.length) return desenha(); for (const d of l) { const i = indo.findIndex(g => g.c.id === d.sai.id); if (i >= 0) indo.splice(i, 1); }
      const c = encenarTroca(l, E, id => cara(id).altura); numeros = l.map(d => pintarPlaca(op.numero(d.sai.id), op.numero(d.entra.id))); troca = {c, ritmo: c.dur / dur}; c.passo(0.001); desenha();
    },
    levaAte(i, dur, rot, escreve) { fimDaTroca(); const faz = (rot: Roteiro) => criarLance(rot, i.parada != null, id => cara(id).altura); jogo.levaAte(i, dur, rot && faz(rot), rot && escreve && !i.parada ? novaProcura(escreve, e => faz(e.rot)) : null); },
    encena(rot, s = 0) { fimDaTroca(); jogo.jaNoLance(criarLance(rot, false, id => cara(id).altura), s); segue(0, true); antes.x = jogo.bola.x; antes.z = jogo.bola.z; },
    get lance() { const p = jogo.peca; return p && {rot: p.rot, s: p.rolando ? p.s : null, tGol: p.rot.tGol * p.rot.dur / 1000, acabou: jogo.feito}; }, pulaLance() { jogo.pulaLance(); },
    get deixa() { return jogo.deixa; },
    ocorre(c, tempos) { fimDaTroca(); jogo.ocorre(c, tempos); },
    cobra(dur) { jogo.cobra(dur); },
    get caso() { return jogo.caso && {parou: jogo.caso.parou != null, saiu: jogo.caso.livre != null}; },
    ouvir() { return jogo.barulhos.splice(0); },
    get noMeio() { return jogo.noMeio; },
    sombraLeve(v) { if (v === leve) return; leve = v; const s = sol.shadow; s.mapSize.setScalar(v ? Math.min(S, 512) : S); s.map?.dispose(); s.map = null; s.autoUpdate = !v; s.needsUpdate = true; },
    passo(dt) {
      if (!(dt > 0) || repetindo) return desenha();
      if (troca) { const {c, ritmo} = troca; for (let r = dt * ritmo; r > 0; r -= 0.02) c.passo(Math.min(0.02, r)); if (c.tempo >= c.dur) fimDaTroca(); desenha(); return; }
      const na = dt * jogo.pressa; jogo.passo(na); apita(na); embora(na); torce(dt); segue(dt, false); desenha();
    },
    nome() {
      const g = troca || repetindo ? null : emFoco(); if (!g) return null;
      v.set(g.x, 0, g.z + 0.75 * praCa).project(camera); return Math.abs(v.x) > 0.98 || Math.abs(v.y) > 0.98 ? null : {id: g.id, x: v.x / 2 + 0.5, y: 0.5 - v.y / 2};
    },
    livrar() { for (const c of [...corpos.values()]) c.solta(); for (const g of indo) g.c.solta(); indo.length = 0; for (const t of numeros) t.dispose(); for (const l of livres) l.dispose(); sol.shadow.map?.dispose(); }
  };
}
