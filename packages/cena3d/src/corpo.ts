// O corpo dos jogadores: uma malha contínua com esqueleto (os joelhos, os cotovelos e a cintura dobram sem emenda), nas
// proporções de um atleta de 1,82 m. A forma do corpo muda com o porte, e a da cabeça (cabeca.ts), com o cabelo e a barba; as
// cores e a altura são de cada um (aparencia.ts).
import {Bone, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, MeshDepthMaterial, MeshStandardMaterial, Skeleton, SkinnedMesh, Uint16BufferAttribute, type DataTexture} from "three";
import type {Aparencia, Porte} from "./aparencia.ts";
import {malhaCabeca} from "./cabeca.ts";
import {an, LUGAR, Malha, OSSOS, ZONAS, type Osso, type Zona} from "./malha.ts";
import type {Corte} from "@jogo/motor/camisa";
import {LARGURA, malhaCamisa, poeGola} from "./tronco.ts";

export {PERNA} from "./malha.ts";
// o resto do corpo: o pescoço, a gola, os braços, as mãos (ou as luvas), o calção, as pernas, as meias e as chuteiras
function malhaCorpo(luvas: boolean, corte: Corte, porte: Porte, leve: boolean) {
  const m = new Malha(leve, LARGURA[porte]);
  poeGola(m, corte);
  // o calção: a cintura e as duas pernas dele, largas, com a barra solta na metade da coxa
  m.tubo([an(0, 0.74, -0.002, 0.02, 0.03, ["quadril"], 2.4), an(0, 0.765, -0.002, 0.035, 0.052, ["quadril"], 2.4), an(0, 0.8, -0.003, 0.055, 0.072, ["quadril"], 2.6), an(0, 0.845, -0.005, 0.12, 0.094, ["quadril"], 2.6), an(0, 0.885, -0.005, 0.166, 0.108, ["quadril"], 2.3), an(0, 0.93, -0.004, 0.164, 0.114, ["quadril"], 2.3), an(0, 1, 0, 0.158, 0.11, ["quadril", "coluna", 0.4], 2.3)], 24, "calcao");
  for (const [s, E] of [[1, "E"], [-1, "D"]] as const) {
    const cx = `coxa${E}` as Osso, jo = `joelho${E}` as Osso, pe = `pe${E}` as Osso, om = `ombro${E}` as Osso, co = `cotovelo${E}` as Osso, pu = `punho${E}` as Osso, z: Zona = luvas ? "luva" : "pele";
    m.tubo([an(s * 0.077, 0.93, -0.004, 0.083, 0.098, ["quadril", cx, 0.35], 2.7), an(s * 0.084, 0.86, -0.006, 0.096, 0.114, ["quadril", cx, 0.7], 2.7), an(s * 0.091, 0.78, -0.002, 0.104, 0.112, [cx], 2.6), an(s * 0.102, 0.69, 0.002, 0.096, 0.108, [cx], 2.3), an(s * 0.105, 0.605, 0.005, 0.098, 0.111, [cx]), an(s * 0.105, 0.6, 0.005, 0.094, 0.102, [cx]), an(s * 0.103, 0.65, 0.004, 0.085, 0.095, [cx])], 16, "calcao");
    // a lista do lado do calção
    const fora = s > 0 ? 0 : Math.PI, o = leve ? 0.0035 : 0.0015; m.tubo([an(s * (0.084 + o), 0.86, -0.006, 0.096, 0.114, ["quadril", cx, 0.7], 2.7), an(s * (0.091 + o), 0.78, -0.002, 0.104, 0.112, [cx], 2.6), an(s * (0.102 + o), 0.69, 0.002, 0.096, 0.108, [cx], 2.3), an(s * (0.105 + o), 0.6045, 0.005, 0.098, 0.111, [cx])], leve ? 12 : 4, "lista", {de: fora - 0.15, ate: fora + 0.15});
    // a coxa, o joelho e a panturrilha (a barriga da perna para trás)
    m.tubo([an(s * 0.097, 0.82, 0, 0.082, 0.09, [cx]), an(s * 0.099, 0.7, 0.006, 0.077, 0.084, [cx]), an(s * 0.1, 0.61, 0.008, 0.067, 0.073, [cx]), an(s * 0.1, 0.56, 0.009, 0.059, 0.064, [cx, jo, 0.15]), an(s * 0.1, 0.525, 0.012, 0.056, 0.06, [cx, jo, 0.35]), an(s * 0.1, 0.495, 0.013, 0.055, 0.059, [cx, jo, 0.6]), an(s * 0.1, 0.465, 0.007, 0.052, 0.055, [cx, jo, 0.85]), an(s * 0.1, 0.42, -0.004, 0.052, 0.056, [jo])], 16, "pele");
    m.tubo([an(s * 0.1, 0.438, -0.001, 0.0535, 0.0565, [jo]), an(s * 0.1, 0.44, -0.001, 0.059, 0.062, [jo]), an(s * 0.1, 0.41, -0.006, 0.06, 0.064, [jo])], 16, "punhoMeia");
    // as duas listras do meião
    for (const y of [0.391, 0.373]) { const k = (0.41 - y) / 0.06, a = (dy: number) => an(s * 0.1005, y + dy, -0.006 - 0.012 * k, 0.0595 + 0.0024 * k, 0.0642 + 0.0048 * k, [jo]); m.tubo([a(0.0045), a(-0.0045)], 16, "punhoMeia"); }
    m.tubo([an(s * 0.1, 0.41, -0.006, 0.0585, 0.063, [jo]), an(s * 0.101, 0.35, -0.018, 0.061, 0.068, [jo]), an(s * 0.102, 0.29, -0.019, 0.056, 0.062, [jo]), an(s * 0.102, 0.22, -0.014, 0.045, 0.049, [jo]), an(s * 0.102, 0.15, -0.012, 0.037, 0.042, [jo]), an(s * 0.102, 0.105, -0.012, 0.037, 0.043, [jo, pe, 0.4]), an(s * 0.102, 0.07, -0.01, 0.037, 0.045, [pe])], 16, "meia");
    // a chuteira: do calcanhar ao bico, e a sola
    const f = (zz: number, y: number, rx: number, ry: number) => an(s * (0.104 + Math.max(0, zz) * 0.1), y, zz, rx, ry, [pe], 2.3);
    m.tubo([f(-0.082, 0.05, 0.012, 0.018), f(-0.072, 0.053, 0.03, 0.038), f(-0.045, 0.056, 0.038, 0.044), f(-0.005, 0.056, 0.04, 0.045), f(0.04, 0.05, 0.041, 0.038), f(0.085, 0.041, 0.045, 0.029), f(0.13, 0.036, 0.046, 0.024), f(0.165, 0.034, 0.037, 0.02), f(0.185, 0.032, 0.018, 0.012)], 14, "chuteira", {eixo: "z", ini: true, fim: true});
    m.tubo([f(-0.08, 0.016, 0.02, 0.009), f(-0.04, 0.014, 0.037, 0.012), f(0.03, 0.014, 0.036, 0.01), f(0.1, 0.014, 0.046, 0.011), f(0.16, 0.016, 0.037, 0.01), f(0.183, 0.022, 0.016, 0.006)], 12, "sola", {eixo: "z", ini: true, fim: true});
    // o braço: o bíceps, o cotovelo, o antebraço e o punho
    m.tubo([an(s * 0.193, 1.4, -0.006, 0.046, 0.052, [om]), an(s * 0.202, 1.29, -0.006, 0.045, 0.051, [om]), an(s * 0.208, 1.22, -0.006, 0.042, 0.047, [om]), an(s * 0.213, 1.165, -0.009, 0.037, 0.04, [om, co, 0.2]), an(s * 0.215, 1.135, -0.011, 0.036, 0.038, [om, co, 0.5]), an(s * 0.217, 1.1, -0.009, 0.038, 0.04, [om, co, 0.85]),
      an(s * 0.219, 1.05, -0.006, 0.039, 0.042, [co]), an(s * 0.221, 0.98, -0.003, 0.033, 0.036, [co]), an(s * 0.222, 0.915, 0, 0.025, 0.028, [co, pu, 0.2]), an(s * 0.222, 0.88, 0.001, 0.022, 0.028, [co, pu, 0.7])], 14, "pele");
    // a mão: a palma, o polegar e os quatro dedos, um pouco fechados
    const g = luvas ? 1.35 : 1, X = s * 0.222;
    if (luvas) m.tubo([an(X, 0.93, 0, 0.033, 0.036, [co, pu, 0.3]), an(X, 0.88, 0.001, 0.034, 0.038, [pu])], 12, "luva");
    m.tubo([an(X, 0.89, 0.001, 0.02 * g, 0.026 * g, [pu]), an(X, 0.86, 0.004, 0.0185 * g, 0.036 * g, [pu], 2.4), an(X, 0.825, 0.006, 0.0175 * g, 0.043 * g, [pu], 2.6), an(X - s * 0.002, 0.795, 0.006, 0.0155 * g, 0.041 * g, [pu], 2.6)], 12, z, {fim: true});
    // de longe, os dedos juntos
    if (leve) { m.tubo([an(X - s * 0.002, 0.8, 0.006, 0.0145 * g, 0.04 * g, [pu], 2.6), an(X - s * 0.012, 0.745, 0.006, 0.011 * g, 0.034 * g, [pu], 2.4), an(X - s * 0.02, 0.718, 0.006, 0.007 * g, 0.02 * g, [pu])], 12, z, {fim: true}); continue; }
    for (let d = 0; d < 4; d++) { const zd = 0.006 + (d - 1.5) * 0.0205 * g, c = [0.07, 0.08, 0.076, 0.06][3 - d] * (luvas ? 1.1 : 1), r = 0.0098 * g; m.tubo([an(X - s * 0.002, 0.805, zd, r, r, [pu]), an(X - s * 0.005, 0.795 - c * 0.5, zd, r, r, [pu]), an(X - s * 0.017, 0.795 - c * 0.85, zd, r * 0.92, r * 0.92, [pu]), an(X - s * 0.024, 0.795 - c, zd, r * 0.55, r * 0.55, [pu])], 7, z, {fim: true}); }
    m.tubo([an(X - s * 0.004, 0.865, 0.026 * g, 0.011 * g, 0.013 * g, [pu]), an(X - s * 0.009, 0.835, 0.045 * g, 0.0115 * g, 0.0125 * g, [pu]), an(X - s * 0.014, 0.805, 0.053 * g, 0.0105 * g, 0.0105 * g, [pu]), an(X - s * 0.017, 0.785, 0.054 * g, 0.006 * g, 0.006 * g, [pu])], 8, z, {fim: true});
  }
  return m;
}

// ---------- as cores e o jogador ----------
export interface Uniforme {textura: DataTexture; calcao: string; /** a lista do lado do calção */ lista?: string; meia: string; /** a barra e as listras do meião */ punho?: string; gola: string; /** a borda de dentro da gola */ vivo?: string; corte?: Corte; luva?: string}

interface Forma {g: BufferGeometry; zona: number[]; tom: number[]}
const guardadas = new Map<string, Forma>();
const guarda = (ch: string, faz: () => Forma) => { let v = guardadas.get(ch); if (!v) guardadas.set(ch, v = faz()); return v; }, malha = (ch: string, faz: () => Malha) => guarda(ch, () => { const m = faz(); return {g: m.geometria(), zona: m.zona, tom: m.tom}; });
const corpoDe = (luva: boolean, corte: Corte, porte: Porte, leve: boolean) => malha(`corpo${luva}${corte}${porte}${leve}`, () => malhaCorpo(luva, corte, porte, leve)), camisaDe = (porte: Porte, corte: Corte, leve: boolean) => malha(`camisa${porte}${corte}${leve}`, () => malhaCamisa(porte, corte, leve));
// (a cabeça já no lugar dela, com o corpo de pé)
const cabecaDe = (a: Aparencia, leve: boolean) => guarda(`cabeca${a.cabelo}${a.barba}${a.faixa}${leve}`, () => { const m = malhaCabeca(a.cabelo, a.barba, a.faixa, leve), g = m.geometria(), [, x, y, z] = LUGAR.cabeca; g.translate(x, y + 0.115, z + 0.012); return {g, zona: m.zona, tom: m.tom}; });
// de longe, o corpo e a cabeça numa malha só: à parte, a cabeça custava mais dois desenhos por jogador em cada quadro. Há muitas combinações: só as
// últimas ficam guardadas
const inteiros = new Map<string, Forma>(), INTEIROS = 64;
function inteiro(luva: boolean, corte: Corte, a: Aparencia) {
  const ch = `${luva}${corte}${a.porte}${a.cabelo}${a.barba}${a.faixa}`, ja = inteiros.get(ch); inteiros.delete(ch); if (inteiros.size >= INTEIROS) inteiros.delete(inteiros.keys().next().value!);
  const c = corpoDe(luva, corte, a.porte, true), k = cabecaDe(a, true), junta = (nome: string) => [...c.g.getAttribute(nome).array, ...k.g.getAttribute(nome).array], faz = (): Forma => {
    const g = new BufferGeometry(); for (const [nome, t] of [["position", 3], ["normal", 3], ["uv", 2], ["skinWeight", 4]] as const) g.setAttribute(nome, new Float32BufferAttribute(junta(nome), t));
    g.setAttribute("skinIndex", new Uint16BufferAttribute(junta("skinIndex"), 4)); g.setIndex([...c.g.getIndex()!.array, ...Array.from(k.g.getIndex()!.array, v => v + c.zona.length)]); return {g, zona: [...c.zona, ...k.zona], tom: [...c.tom, ...k.tom]};
  }, v = ja ?? faz(); inteiros.set(ch, v); return v;
}
/** as formas de que estes jogadores precisam, uma função para cada: feitas aos poucos antes da primeira cena, ela abre na hora */
export function formas(gente: readonly {ap: Aparencia; corte: Corte; luva: boolean}[], leve = false): (() => void)[] {
  const l = new Map<string, () => void>();
  for (const {ap, corte, luva} of gente) { l.set(`a${ap.porte}${corte}`, () => { camisaDe(ap.porte, corte, leve); }); l.set(`b${luva}${corte}${ap.porte}`, () => { corpoDe(luva, corte, ap.porte, leve); }); l.set(`c${ap.cabelo}${ap.barba}${ap.faixa}`, () => { cabecaDe(ap, leve); }); }
  if (leve) for (const {ap, corte, luva} of gente) l.set(`i${luva}${corte}${ap.porte}${ap.cabelo}${ap.barba}${ap.faixa}`, () => { inteiro(luva, corte, ap); });
  return [...l.values()];
}
// a mesma forma (compartilhada) com as cores de cada um
function pintada({g, zona, tom}: Forma, cores: Record<Zona, string>) {
  const n = new BufferGeometry(), c = ZONAS.map(z => new Color(cores[z])), v = new Float32Array(zona.length * 3);
  const p = c[0]; zona.forEach((z, i) => { const k = tom[i], q = c[z]; v[i * 3] = p.r + (q.r - p.r) * k; v[i * 3 + 1] = p.g + (q.g - p.g) * k; v[i * 3 + 2] = p.b + (q.b - p.b) * k; });
  for (const k of ["position", "normal", "uv", "skinIndex", "skinWeight"]) n.setAttribute(k, g.getAttribute(k));
  n.setAttribute("color", new Float32BufferAttribute(v, 3)); n.setIndex(g.getIndex());
  return n;
}
// a sombra deles tem um material próprio: com o do three, que serve a todos, ele refaria as contas ao passar do que não tem esqueleto para quem tem
const naSombra = new MeshDepthMaterial();
export interface Jogador {raiz: Group; ossos: Record<Osso, Bone>; livrar(): void}
/** um jogador de pé na origem, em metros (leve: para ser visto de longe). O grupo raiz se põe no campo; os ossos fazem os movimentos (movimento.ts) */
export function criarJogador(ap: Aparencia, un: Uniforme, leve = false): Jogador {
  const raiz = new Group(), ossos = {} as Record<Osso, Bone>, lista = OSSOS.map(o => { const b = new Bone(); b.name = o; ossos[o] = b; return b; });
  for (const o of OSSOS) { const [pai, x, y, z] = LUGAR[o], p = pai ? LUGAR[pai] : null; ossos[o].position.set(x - (p?.[1] ?? 0), y - (p?.[2] ?? 0), z - (p?.[3] ?? 0)); (pai ? ossos[pai] : raiz).add(ossos[o]); }
  raiz.updateMatrixWorld(true);
  const pele = new Color(ap.pele), mistura = (cor: string, k: number) => "#" + pele.clone().lerp(new Color(cor), k).getHexString();
  const cores: Record<Zona, string> = {pele: ap.pele, calcao: un.calcao, lista: un.lista ?? un.calcao, meia: un.meia, punhoMeia: un.punho ?? un.calcao, chuteira: ap.chuteira, sola: "#23252a", gola: un.gola, vivo: un.vivo ?? un.gola, luva: un.luva ?? "#f4f4f4", olho: "#ddd6cd", palpebra: mistura("#1a0f0a", 0.6), iris: "#1d130d", boca: mistura("#8c2f2c", 0.42), sobrancelha: mistura(ap.corBarba, 0.8), barba: mistura(ap.corBarba, 0.85), cabelo: ap.corCabelo, faixa: "#f3f3f0"};
  const corte = un.corte ?? "redonda", corpo = pintada(leve ? inteiro(!!un.luva, corte, ap) : corpoDe(!!un.luva, corte, ap.porte, leve), cores), cab = leve ? null : pintada(cabecaDe(ap, leve), cores), cam = camisaDe(ap.porte, corte, leve).g;
  const mCorpo = new MeshStandardMaterial({vertexColors: true, roughness: 0.72, side: DoubleSide}), mCam = new MeshStandardMaterial({map: un.textura, roughness: 0.85, side: DoubleSide});
  const esq = new Skeleton(lista);
  // (a cabeça também tem o esqueleto: com o mesmo material numa malha com ele e noutra sem, o three refaria as contas do material a cada quadro)
  for (const [g, m] of [[corpo, mCorpo], [cab, mCorpo], [cam, mCam]] as const) if (g) { const s = new SkinnedMesh(g, m); s.bind(esq); s.castShadow = true; s.receiveShadow = g !== cab; s.customDepthMaterial = naSombra; s.frustumCulled = false; raiz.add(s); }
  raiz.scale.setScalar(ap.altura);
  return {raiz, ossos, livrar() { corpo.dispose(); cab?.dispose(); mCorpo.dispose(); mCam.dispose(); esq.dispose(); }};
}
