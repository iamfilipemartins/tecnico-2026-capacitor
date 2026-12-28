// O campinho ao vivo em 3D: o campo inteiro visto da lateral, como na TV, com os 22, a bola, os dois gols e a torcida. Onde
// cada um deve estar e quem tem a bola vem do motor (@jogo/motor/campo); daqui sai o caminho até lá: todos correm no seu
// passo, a bola vai de pé em pé e a câmera a acompanha. O relógio do jogo anda depressa demais para um passe de verdade,
// então a jogada tem o ritmo dela: quando acaba, a seguinte é a do minuto em que o jogo está.
// Mundo: x e z são o x e o y do campinho (100 × 64, o mandante à esquerda), y para cima.
import {BoxGeometry, BufferGeometry, Color, ConeGeometry, DirectionalLight, Float32BufferAttribute, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, PerspectiveCamera, Quaternion, RingGeometry, Scene, SphereGeometry, Vector3, type Material} from "three";
import {CAMPINHO, type NoCampo, type QuadroCampo} from "@jogo/motor/campo";
import type {Id, Lado} from "@jogo/motor/tipos";
import {pintarBola, pintarCamisa, pintarGrama, pintarTorcida, type Camisa} from "./camisa.ts";
import {aparenciaDe, criarJogador, type Jogador} from "./corpo.ts";
import {Chao, criarGol, mix} from "./estadio.ts";
import {chutando, emPe, naEspera, noChute, posar, voltaDaCorrida} from "./movimento.ts";
import {giro, lim, suave} from "./postura.ts";

/** quantas unidades do campo vale 1 m do corpo (maior que o de verdade, para se ver no celular), o raio da bola e o gol */
export const MEDIDAS_CAMPO = {corpo: 2.25, bola: 0.46, gol: 11, trave: 4.9} as const;
const {larg: W, alt: H} = CAMPINHO, {corpo: E, bola: RB}: {corpo: number; bola: number} = MEDIDAS_CAMPO, MEIO = H / 2;
/** quanto dura uma jogada (s), no mínimo; quanto a bola fica parada na saída; o tempo entre armar o passe e a bola sair do pé */
const JOGADA = 1.15, SAIDA = 0.5, ARMA = 0.24;
/** a distância (unidades) a que dois corpos ficam um do outro */
const PERTO = 2.1;

/** o que cada um veste: a camisa, o calção, as meias e a gola */
export interface Veste {camisa: Camisa; calcao: string; meia: string; gola: string}
export interface OpcoesCampo {
  /** largura dividida pela altura */
  proporcao: number;
  /** os dois times (h, a) e os goleiros deles (gh, ga) */
  vestes: {h: Veste; a: Veste; gh: Veste; ga: Veste};
  /** as cores da torcida de cada time */
  torcida: {h: string[]; a: string[]};
  /** o número da camisa de cada jogador */
  numero(id: Id): number | null | undefined;
  /** o tamanho do mapa de sombras */
  sombra?: number;
}
export interface Campo3D {
  cena: Scene;
  camera: PerspectiveCamera;
  /** o quadro do minuto. corte: todos já aparecem no lugar (saída de bola, volta de um replay); senão, vão até lá quando a
   *  jogada em curso acaba */
  jogada(q: QuadroCampo, corte: boolean): void;
  /** anda dt segundos; false quando está tudo parado (não precisa desenhar de novo) */
  passo(dt: number): boolean;
  /** quem está com a bola (ou a quem ela vai) e onde fica o nome dele na tela (0 a 1), embaixo dos pés */
  nome(): {id: Id; x: number; y: number} | null;
  livrar(): void;
}

interface Gente {id: Id; l: Lado; s: NoCampo["s"]; j: Jogador; x: number; z: number; vx: number; vz: number; dir: number; fase: number; ax: number; az: number; sai: boolean; marca: string; sinal: Mesh | Group | null; chute: {t: number; dir: number; forca: number; direita: boolean} | null; solta(): void}

// o gramado com as faixas e as linhas
function gramado() {
  const c = new Chao(0.16), A = new Color("#38a262"), B = new Color("#2f9156"), F = new Color("#27794a"), {area: [ax, ay], pequena: [px, py], marca, raio} = CAMPINHO;
  c.ret(-60, -50, 160, -3, 0, F); c.ret(-60, H + 3, 160, H + 40, 0, F); c.ret(-60, -3, -3, H + 3, 0, F); c.ret(W + 3, -3, 160, H + 3, 0, F);
  for (let i = 0; i < 12; i++) { const a = i ? i * W / 12 : -3, b = i < 11 ? (i + 1) * W / 12 : W + 3; c.ret(a, -3, b, H + 3, 0, i % 2 ? A : B); }
  c.lin(0, 0, W, 0); c.lin(0, H, W, H); c.lin(0, 0, 0, H); c.lin(W, 0, W, H); c.lin(W / 2, 0, W / 2, H); c.arco(W / 2, MEIO, raio, 0, 2 * Math.PI); c.arco(W / 2, MEIO, 0.35, 0, 2 * Math.PI);
  const ab = Math.acos((ax - marca) / raio);
  for (const [X, s] of [[(v: number) => v, 1], [(v: number) => W - v, -1]] as const) {
    for (const [d, l] of [[ax, ay], [px, py]] as const) { c.lin(X(0), MEIO - l / 2, X(d), MEIO - l / 2); c.lin(X(0), MEIO + l / 2, X(d), MEIO + l / 2); c.lin(X(d), MEIO - l / 2, X(d), MEIO + l / 2); }
    c.arco(X(marca), MEIO, 0.3, 0, 2 * Math.PI); if (s > 0) c.arco(X(marca), MEIO, raio, -ab, ab); else c.arco(X(marca), MEIO, raio, Math.PI - ab, Math.PI + ab);
  }
  c.arco(0, 0, 1.3, 0, Math.PI / 2); c.arco(W, 0, 1.3, Math.PI / 2, Math.PI); c.arco(0, H, 1.3, -Math.PI / 2, 0); c.arco(W, H, 1.3, Math.PI, 1.5 * Math.PI);
  return c.geometria();
}
// uma arquibancada: um plano inclinado, de a a b no chão (na direção que a torcida ocupa) e subindo para trás (nx, nz)
function arquibancada(ax: number, az: number, bx: number, bz: number, nx: number, nz: number) {
  const g = new BufferGeometry(), fundo = 34, alto = 24, comp = Math.hypot(bx - ax, bz - az), p = [[ax, 1.4, az], [bx, 1.4, bz], [bx + nx * fundo, alto, bz + nz * fundo], [ax + nx * fundo, alto, az + nz * fundo]], u = comp / 40, v = 2;
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], UV = [[0, 0], [u, 0], [u, v], [0, v]]; for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); uv.push(...UV[i]); nor.push(-nx * 0.5, 0.86, -nz * 0.5); }
  g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new Float32BufferAttribute(uv, 2)); g.setAttribute("normal", new Float32BufferAttribute(nor, 3)); return g;
}

export function criarCampo(op: OpcoesCampo): Campo3D {
  const cena = new Scene(), livres: {dispose(): void}[] = [], guarda = <T extends {dispose(): void}>(v: T) => { livres.push(v); return v; }; cena.background = new Color("#0d2a1c");
  const camera = new PerspectiveCamera(24, op.proporcao, 4, 320), ponha = (g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => { const o = new Mesh(guarda(g), guarda(m)); o.position.set(x, y, z); cena.add(o); return o; };
  cena.add(new HemisphereLight("#f4f8ff", "#4a7a55", 1.5));
  const sol = new DirectionalLight("#fff3dc", 2.5), S = op.sombra ?? 1024; sol.castShadow = true; sol.shadow.mapSize.set(S, S); Object.assign(sol.shadow.camera, {left: -40, right: 40, top: 40, bottom: -40, near: 10, far: 170}); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.05; cena.add(sol, sol.target);
  ponha(gramado(), new MeshLambertMaterial({vertexColors: true, map: guarda(pintarGrama())})).receiveShadow = true;
  // as placas em volta do campo, nas cores do mandante, e a torcida: a do mandante em quase tudo, a do visitante num canto
  const [c1, c2 = c1] = op.torcida.h, placa = (x: number, z: number, lx: number, lz: number, cor: string) => { ponha(new BoxGeometry(lx, 1.5, lz), new MeshLambertMaterial({color: cor}), x, 0.75, z); };
  for (let i = 0; i < 10; i++) placa(5 + i * 10, -4.5, 9.8, 0.3, i % 2 ? c2 : c1);
  for (const x of [-7, W + 7]) for (let i = 0; i < 6; i++) placa(x, 5.4 + i * 10.6, 0.3, 10.4, i % 2 ? c2 : c1);
  const deCasa = new MeshLambertMaterial({map: guarda(pintarTorcida(op.torcida.h))}), deFora = new MeshLambertMaterial({map: guarda(pintarTorcida(op.torcida.a))});
  ponha(arquibancada(-8, -7, 76, -7, 0, -1), deCasa); ponha(arquibancada(76.4, -7, W + 8, -7, 0, -1), deFora); ponha(arquibancada(-10, H + 6, -10, -6, -1, 0), deCasa); ponha(arquibancada(W + 10, -6, W + 10, H + 6, 1, 0), deFora);
  for (const [x, r] of [[0, Math.PI / 2], [W, -Math.PI / 2]] as const) { const g = criarGol({p0: -MEDIDAS_CAMPO.gol / 2, p1: MEDIDAS_CAMPO.gol / 2, alt: MEDIDAS_CAMPO.trave, teto: 1.6, fundo: 3.4}, 0.16); g.grupo.position.set(x, 0, MEIO); g.grupo.rotation.y = r; cena.add(g.grupo); livres.push({dispose: g.livrar}); }
  const bola = ponha(new SphereGeometry(RB, 20, 14), new MeshStandardMaterial({map: guarda(pintarBola()), roughness: 0.4, emissive: "#ffffff", emissiveIntensity: 0.12})); bola.castShadow = true;
  // o anel no chão, em volta de quem está com a bola
  const anel = ponha(new RingGeometry(1.25, 1.55, 28).rotateX(-Math.PI / 2), new MeshBasicMaterial({color: "#ffffff", transparent: true, opacity: 0.55, depthWrite: false}), 0, 0.05, 0);

  // ---------- quem está em campo ----------
  const pinta = {h: pintarCamisa(op.vestes.h.camisa, 128), a: pintarCamisa(op.vestes.a.camisa, 128), gh: pintarCamisa(op.vestes.gh.camisa, 128), ga: pintarCamisa(op.vestes.ga.camisa, 128)};
  const gente = new Map<Id, Gente>(), sinais: Record<string, () => Mesh | Group> = {
    am: () => cartao("#f2c94c"), vm: () => cartao("#e03b3b"),
    ent: () => new Mesh(new ConeGeometry(0.75, 1.3, 4), new MeshBasicMaterial({color: "#5fd38a"})),
    les: () => { const g = new Group(), m = new MeshBasicMaterial({color: "#ff4d4d"}); g.add(new Mesh(new BoxGeometry(1.7, 0.6, 0.3), m), new Mesh(new BoxGeometry(0.6, 1.7, 0.3), m)); return g; }};
  const cartao = (cor: string) => new Mesh(new BoxGeometry(1.05, 1.5, 0.12), new MeshBasicMaterial({color: cor}));
  const semSinal = (g: Gente) => { if (!g.sinal) return; cena.remove(g.sinal); g.sinal.traverse(o => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as Material).dispose(); } }); g.sinal = null; };
  const entra = (n: NoCampo, x: number, z: number): Gente => {
    const gol = n.s === "G", k = gol ? (n.l === "h" ? "gh" : "ga") : n.l, v = op.vestes[k], textura = pinta[k](op.numero(n.id)), j = criarJogador(aparenciaDe(n.id), {textura, calcao: v.calcao, meia: v.meia, gola: v.gola, luva: gol ? "#eef1f3" : undefined}, true);
    j.raiz.scale.multiplyScalar(E); cena.add(j.raiz);
    const g: Gente = {id: n.id, l: n.l, s: n.s, j, x, z, vx: 0, vz: 0, dir: n.l === "h" ? Math.PI / 2 : -Math.PI / 2, fase: n.id * 1.7 % 6.28, ax: n.x, az: n.y, sai: false, marca: "", sinal: null, chute: null, solta() { semSinal(g); cena.remove(j.raiz); j.livrar(); textura.dispose(); }};
    gente.set(n.id, g); return g;
  };
  // ---------- a jogada ----------
  let atual: QuadroCampo | null = null, seguinte: QuadroCampo | null = null, t = 0, ini = 0, dono: Id | null = null, foco = W / 2, focoZ = MEIO, perto = 0;
  // a bola: no pé do dono, ou no ar, de (x, z) até o pé de quem recebe (ou até um ponto)
  let voo: {x: number; z: number; t: number; dur: number; alto: number; de: Id | null; para: Id | null; px: number; pz: number} | null = null;
  const B = {x: W / 2, y: RB, z: MEIO}, q1 = new Quaternion(), eixo = new Vector3(), v = new Vector3();
  // até a bola sair do pé, quem está com ela é quem vai passar
  const comBola = () => { const id = voo?.de != null && t < voo.t ? voo.de : dono; return id != null ? gente.get(id) ?? null : null; };
  const noPe = (g: Gente) => { const d = (0.42 + 0.3 * Math.abs(Math.sin(g.fase)) * lim(Math.hypot(g.vx, g.vz) / 8)) * E; return [g.x + Math.sin(g.dir) * d, g.z + Math.cos(g.dir) * d] as const; };
  const elenco = (q: QuadroCampo, corte: boolean) => {
    const vem = new Set<Id>();
    for (const n of q.jog) {
      vem.add(n.id); let g = gente.get(n.id);
      // a formação pode mudar o setor de alguém no meio do jogo; quem vai para o gol troca de camisa
      if (g && (g.s === "G") !== (n.s === "G")) { g.solta(); gente.delete(n.id); g = entra(n, g.x, g.z); }
      g ??= corte ? entra(n, n.x, n.y) : entra(n, n.x, H + 5);
      g.s = n.s; g.sai = false; const m = n.marca ?? "";
      if (g.marca !== m) { semSinal(g); g.marca = m; if (m) { g.sinal = sinais[m](); cena.add(g.sinal); } }
    }
    // quem não está mais no jogo vai embora pela lateral
    for (const g of gente.values()) if (!vem.has(g.id)) { if (corte) { g.solta(); gente.delete(g.id); } else { g.sai = true; g.az = H + 7; } }
  };
  // dois no mesmo lugar (o atacante e quem o marca): cada um fica de um lado, em vez de se empurrarem sem parar
  const afasta = () => {
    const l = [...gente.values()].filter(g => !g.sai);
    for (let n = 0; n < 8; n++) l.forEach((a, i) => { for (const b of l.slice(i + 1)) {
      let ex = a.ax - b.ax, ez = a.az - b.az, e = Math.hypot(ex, ez); if (e >= PERTO + 0.3) continue;
      if (e < 0.01) { ex = Math.sin(a.id); ez = Math.cos(a.id); e = 1; }
      const f = (PERTO + 0.3 - Math.min(e, PERTO)) / 2; a.ax += ex / e * f; a.az += ez / e * f; b.ax -= ex / e * f; b.az -= ez / e * f;
    } });
  };
  const comeca = (q: QuadroCampo, corte: boolean) => {
    atual = q; ini = t;
    for (const n of q.jog) { const g = gente.get(n.id); if (!g) continue; g.ax = n.x; g.az = n.y; if (corte) { g.x = n.x; g.z = n.y; g.vx = g.vz = 0; g.chute = null; g.dir = n.l === "h" ? Math.PI / 2 : -Math.PI / 2; } }
    if (!corte) afasta();
    const novo = q.bola.dono != null && gente.has(q.bola.dono) ? q.bola.dono : null;
    if (corte) { dono = novo; voo = null; const d = novo != null ? gente.get(novo)! : null; [B.x, B.z] = d && q.lance[0] !== "s" ? noPe(d) : [q.bola.x, q.bola.y]; B.y = RB; foco = B.x; focoZ = B.z; perto = q.ataque ? 1 : 0; return; }
    if (novo === dono && novo != null) return;
    // o passe: quem tem a bola arma e bate; ela vai para o pé de quem recebe, rasteira de perto e por cima de longe
    const de = dono != null ? gente.get(dono) : null, r = novo != null ? gente.get(novo)! : null, px = r ? r.ax : q.bola.x, pz = r ? r.az : q.bola.y, d = Math.hypot(px - B.x, pz - B.z), dir = Math.atan2(px - B.x, pz - B.z);
    const sai = de && !voo ? ARMA : 0; if (de && sai) de.chute = {t: t + sai, dir, forca: lim(d / 14, 0.6, 1.6), direita: de.id % 5 !== 0};
    voo = {x: B.x, z: B.z, t: t + sai, dur: lim(d / 34, 0.32, 0.85), alto: d > 20 ? Math.min(6, (d - 16) * 0.2) : 0, de: sai ? dono : null, para: novo, px, pz}; dono = novo;
  };
  const passo = (dt: number) => {
    t += dt;
    if (seguinte && !voo && t - ini >= (atual?.lance[0] === "s" ? SAIDA : JOGADA)) { const q = seguinte; seguinte = null; if (q.lance !== atual?.lance) comeca(q, false); }
    let mexe = !!voo || !!seguinte && seguinte.lance !== atual?.lance;
    const lista = [...gente.values()], com = voo ? voo.para : dono;
    // cada um corre até o seu lugar: acelera, freia ao chegar e desvia de quem está no caminho
    for (const g of lista) {
      const rapido = g.sai ? 13 : g.id === com ? 15 : g.s === "G" ? 7 : 11; let ax = g.ax, az = g.az;
      if (g.s === "G" && !g.sai) az = mix(az, MEIO + lim((B.z - MEIO) * 0.22, -4, 4), 0.6);
      const dx = ax - g.x, dz = az - g.z, d = Math.hypot(dx, dz), vm = Math.min(rapido, d * 2.6), k = 1 - Math.exp(-dt * 6), ux = d > 0.01 ? dx / d : 0, uz = d > 0.01 ? dz / d : 0;
      g.vx += (ux * vm - g.vx) * k; g.vz += (uz * vm - g.vz) * k;
      for (const o of lista) { if (o === g) continue; const ex = g.x - o.x, ez = g.z - o.z, e = Math.hypot(ex, ez); if (e < PERTO && e > 0.001) { const f = (PERTO - e) * 5 * dt; g.x += ex / e * f; g.z += ez / e * f; } }
      g.x += g.vx * dt; g.z += g.vz * dt;
      const vel = Math.hypot(g.vx, g.vz), corre = suave((vel / E - 0.5) / 1.4), bolaDir = Math.atan2(B.x - g.x, B.z - g.z), parado = g.id === dono && !voo ? (g.l === "h" ? Math.PI / 2 : -Math.PI / 2) : bolaDir;
      let alvo = g.s === "G" ? bolaDir : parado + giro(Math.atan2(g.vx, g.vz) - parado) * corre;
      if (g.chute) { const u = t - g.chute.t; if (u > 0.55) g.chute = null; else alvo = alvo + giro(g.chute.dir - alvo) * suave((u + ARMA) / 0.14) * (1 - suave((u - 0.2) / 0.3)); }
      const vira = giro(alvo - g.dir); g.dir += vira * (1 - Math.exp(-dt * (g.chute ? 20 : 9)));
      g.fase += vel / E * dt / voltaDaCorrida(vel / E) * Math.PI * 2;
      if (vel > 0.25 || Math.abs(vira) > 0.05 || g.chute) mexe = true;
      if (g.sai && g.z > H + 5) { g.solta(); gente.delete(g.id); }
    }
    // a bola
    const x0 = B.x, z0 = B.z;
    if (voo) {
      const r = voo.para != null ? gente.get(voo.para) : null, [px, pz] = r ? noPe(r) : [voo.px, voo.pz], u = (t - voo.t) / voo.dur;
      if (u < 0) { const d = lista.find(g => g.chute); if (d) { const [x, z] = noPe(d), k = 1 - Math.exp(-dt * 14); B.x += (x - B.x) * k; B.z += (z - B.z) * k; } voo.x = B.x; voo.z = B.z; }
      else { const k = Math.min(1, u), s = 1 - (1 - k) ** 1.35; B.x = mix(voo.x, px, s); B.z = mix(voo.z, pz, s); B.y = RB + voo.alto * 4 * k * (1 - k); if (u >= 1) { voo = null; B.y = RB; } }
    } else if (dono != null && gente.has(dono) && atual?.lance[0] !== "s") { const [x, z] = noPe(gente.get(dono)!), k = 1 - Math.exp(-dt * 16); B.x += (x - B.x) * k; B.z += (z - B.z) * k; }
    B.x = lim(B.x, 0.6, W - 0.6);
    const ax = B.x - x0, az = B.z - z0, anda = Math.hypot(ax, az); if (anda > 1e-4) bola.quaternion.premultiply(q1.setFromAxisAngle(eixo.set(az / anda, 0, -ax / anda), Math.min(0.9, anda / RB)));
    // a câmera vai atrás da bola e chega mais perto no ataque
    const kc = 1 - Math.exp(-dt * 2.2), fx = lim(B.x + (atual?.ataque ? (atual.posse === "h" ? 6 : -6) : 0), 22, W - 22); if (Math.abs(fx - foco) > 0.3) mexe = true;
    // num lançamento, ela não deixa a bola sair da tela
    const beira = mix(17, 12.5, perto); foco += (fx - foco) * kc; foco = lim(lim(foco, B.x - beira, B.x + beira), 16, W - 16); focoZ += (B.z - focoZ) * kc; perto += ((atual?.ataque ? 1 : 0) - perto) * kc; desenha(); return mexe;
  };
  const desenha = () => {
    for (const g of gente.values()) {
      const vel = Math.hypot(g.vx, g.vz) / E; let p = g.s === "G" ? naEspera(Math.min(vel, 3), g.fase) : emPe(vel, g.fase);
      if (g.chute) p = chutando(p, t - g.chute.t, g.chute.forca, g.chute.direita);
      g.j.raiz.position.set(g.x, 0, g.z); g.j.raiz.rotation.y = g.dir; posar(g.j, p);
      if (g.sinal) { g.sinal.position.set(g.x, 2.15 * E + 0.9, g.z); g.sinal.quaternion.copy(camera.quaternion); if (g.marca === "ent") g.sinal.position.y += 0.1; }
    }
    bola.position.set(B.x, B.y, B.z);
    const d = comBola(); anel.visible = !!d; if (d) anel.position.set(d.x, 0.05, d.z);
    const dist = mix(80, 60, perto), alt = mix(29, 25, perto) * Math.PI / 180, z = mix(mix(MEIO - 1, focoZ, 0.25), mix(MEIO, focoZ, 0.45), perto);
    camera.position.set(mix(W / 2, foco, 0.72), Math.sin(alt) * dist, z + Math.cos(alt) * dist); camera.lookAt(foco, 0, z); camera.updateMatrixWorld();
    sol.target.position.set(foco, 0, z); sol.position.set(foco - 34, 72, z + 40);
  };
  return {cena, camera, passo,
    jogada(q, corte) {
      const c = corte || !atual; elenco(q, c);
      if (c) { seguinte = null; comeca(q, true); desenha(); } else if (q.lance !== atual!.lance) seguinte = q;
    },
    nome() {
      const g = comBola(); if (!g) return null;
      v.set(g.x, 0, g.z + 1.1).project(camera); return Math.abs(v.x) > 0.98 || Math.abs(v.y) > 0.98 ? null : {id: g.id, x: v.x / 2 + 0.5, y: 0.5 - v.y / 2};
    },
    livrar() { for (const g of gente.values()) g.solta(); gente.clear(); for (const l of livres) l.dispose(); sol.shadow.map?.dispose(); }
  };
}
