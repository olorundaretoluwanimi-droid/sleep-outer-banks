// Outer Banks sleep film: the picture runs to just past the voice; then the 60-s storm loop (?loop=1) carries the ambience (looped + darkened in finish.yml).
// Shots are placed from audio/timeline.json (beat start times in the final soundtrack).
import * as THREE from 'three';
import { Pipe } from './post.js';
import { dispose } from './stage.js';
import { ss, clamp } from './lib.js';
import { outside, inside } from './banks.js';

const Q = new URLSearchParams(location.search), SSAA = +(Q.get('ssaa') || 1), LOOP = Q.has('loop');
const TLJ = await (await fetch('audio/timeline.json')).json();
const b = TLJ.beats, VE = TLJ.voice_end, PIC = VE + 30;
// [beat, [shot id, state] ...]: each beat's time is shared evenly between its shots
const DUSK = { mood: 'dusk', shut: 'open' }, NIGHT = { mood: 'night', shut: 'closed', lit: 1, rain: 1 };
const BEATS = [
  [0, ['out:row', { ...DUSK, rain: .1 }]],
  [1, ['out:row', { ...DUSK, rain: .1 }], ['out:sea', { ...DUSK, rain: .15 }], ['out:near', { ...DUSK, rain: .15 }]],
  [2, ['out:porch', { ...DUSK, rain: .35 }], ['out:near', { ...DUSK, shut: 'closed', rain: .5 }], ['out:row', { ...DUSK, shut: 'closed', rain: .6, lit: .0 }]],
  [3, ['in:lamp', { fire: .0 }], ['in:fire', {}], ['in:wide', {}]],
  [4, ['in:table', { soup: 1, radio: 1 }], ['in:wide', { radio: 1 }], ['in:table', { soup: 0, radio: 1 }]],
  [5, ['in:chair', { ruth: 1 }], ['in:fire', { ruth: 1 }], ['in:chair', { ruth: 1 }]],
  [6, ['out:near', { ...NIGHT }], ['in:chair', { ruth: 1 }], ['out:sea', { ...NIGHT }], ['in:fire', { ruth: 1 }]],
  [7, ['in:wide', { lamp: .45, fire: .6 }], ['in:bed', { lamp: .3, fire: .5 }], ['out:storm', { ...NIGHT, lit: .6, loop: 1 }]],
];
const SHOTS = [];
BEATS.forEach(([k, ...shots]) => { const a = b[k] - (k ? 3 : b[0]), e = k < 7 ? b[k + 1] - 3 : VE - 20; shots.forEach(([id, st], i) => SHOTS.push({ id, st, start: a + (e - a) * i / shots.length })); });
SHOTS[SHOTS.length - 1].start = Math.min(SHOTS[SHOTS.length - 1].start, VE - 60);
const plan = LOOP ? [{ id: 'out:storm', st: { ...NIGHT, lit: .6, loop: 1 }, start: 0, end: 60 }] : SHOTS;
const DUR = LOOP ? 60 : PIC;
plan.forEach((s, i) => { s.end = i + 1 < plan.length ? plan[i + 1].start : DUR; });
window.TIMELINE = plan.map(s => [s.id, +s.start.toFixed(1)]);

const FROM = Q.has('from') ? +Q.get('from') : 0, TO = Q.has('to') ? +Q.get('to') : DUR;
window.DUR = +(TO - FROM).toFixed(3);
const BUILD = { out: outside, in: inside };
const DISS = 3;

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(SSAA); renderer.setSize(1920, 1080, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const pipe = new Pipe(renderer, 1920, 1080, SSAA);

const live = new Map();
function get(i) { if (!live.has(i)) { const p = plan[i]; live.set(i, BUILD[p.id.split(':')[0]]({ ...p.st, view: p.id.split(':')[1], T0: p.start, dur: p.end - p.start })); } return live.get(i); }
function gc(keep) { for (const [i, s] of live) if (!keep.includes(i)) { dispose(s.S.scene); live.delete(i); } }
function draw(i, t, target) { const s = get(i); s.update(t); pipe.shot(s.S.scene, s.S.cam, s.post(), target); return s.grade(); }

function R(t) {
  let i = plan.findIndex(p => t >= p.start && t < p.end); if (i < 0) i = plan.length - 1;
  const p = plan[i], tl = t - p.start;
  let g, mixB = 0;
  if (i > 0 && tl < DISS) { draw(i - 1, t, pipe.rtA); g = draw(i, t, pipe.rtB); mixB = ss(tl / DISS); gc([i - 1, i]); }
  else { g = draw(i, t, pipe.rtA); gc([i]); }
  pipe.final({ ...g, mixB, fade: (g.fade ?? 1) * (LOOP ? 1 : ss(clamp(t / 4))) });
}
window.render = t => R(FROM + t);
window.READY = true;
