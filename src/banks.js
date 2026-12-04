// Outer Banks, December 1952: the cottage row on the beach (outside) and the cottage room (inside).
// E.view picks the camera; E.mood ('dusk' | 'night'), E.rain (0..1), E.ruth, E.lamp/E.fire levels set the state.
// E.loop: every motion repeats exactly every 60 s (the ambience loop).
import * as THREE from 'three';
import { sheet, skyPanel } from './paper.js';
import { stage, aim } from './stage.js';
import { mulberry, lerp, TAU, ss, seg, eio, vnoise } from './lib.js';
import { PAPER, tint, cut } from './world.js';
import { glowDisc, band } from './shots.js';

const L = 60;   // loop length (s)
const per = (t, n) => Math.sin(TAU * n * t / L);
const flick = (t, loop) => loop ? 1 + .025 * per(t, 23) * per(t, 9) + .015 * per(t, 41) : 1 + .03 * (vnoise(t * 2.1) - .5) + .02 * Math.sin(t * 2.3) * Math.sin(t * 1.1);
function rain(S, U, o) {   // periodic rain slits; P / v must divide 60 s for the loop
  const P = .36;
  const m = S.add(sheet({ U, w: o.w ?? .9, h: P * 2, x: o.x || 0, z: o.z, trans: o.trans ?? .6, shadow: false, recv: false, ppm: o.ppm ?? 2600, finish: { grain: false, rim: 0, under: 0 },
    draw: x => { x.strokeStyle = PAPER; x.lineCap = 'round'; const R = mulberry(o.seed);
      for (let i = 0; i < o.n; i++) { const u = (R() - .5) * (o.w ?? .9), y0 = (R() - .5) * P, l = o.len * (.6 + R() * .8); x.lineWidth = o.lw * (.7 + R() * .6);
        for (const dy of [-P, 0, P]) { x.beginPath(); x.moveTo(u, y0 + dy); x.lineTo(u + l * .22, y0 + dy - l); x.stroke(); } } } }));
  return { m, set(t, k) { m.position.y = .18 - ((t * o.v + o.seed * .07) % P); m.visible = k > .02; tint(m, o.col, o.k * k); } };
}
const cam = (V, view, k, t, S, still) => { const v = V[view]; const p = v[0].map((a, i) => lerp(a, v[1][i], eio(k))); aim(S.cam, p, t, { hand: still ? 0 : .0004, handF: .2 }); return p[2] - p[5]; };

// Ruth: one cut-paper outline everywhere — headscarf knotted under the chin, long coat (outside) or cardigan and skirt (inside). No face.
export function ruth(x, px, py, h, pose) {
  const s = h / .1; x.save(); x.translate(px, py); x.scale(s, s); x.fillStyle = PAPER; x.strokeStyle = PAPER; x.lineCap = 'round';
  if (pose === 'sit') {   // seated in profile facing right, book on the lap
    x.beginPath(); x.ellipse(.004, .062, .0085, .0095, 0, 0, TAU); x.fill();                                 // head
    x.beginPath(); x.moveTo(-.006, .066); x.quadraticCurveTo(.002, .078, .012, .066); x.lineTo(.008, .052); x.lineTo(-.004, .05); x.closePath(); x.fill();   // scarf
    x.beginPath(); x.moveTo(-.01, .052); x.quadraticCurveTo(-.016, .03, -.014, .012); x.lineTo(.03, .01); x.lineTo(.034, .0); x.lineTo(.04, -.03); x.lineTo(.03, -.03); x.lineTo(.024, .0); x.lineTo(-.012, .0); x.lineTo(-.016, .01); x.lineTo(.0, .05); x.closePath(); x.fill();
    x.lineWidth = .005; x.beginPath(); x.moveTo(.0, .042); x.quadraticCurveTo(.012, .022, .024, .02); x.stroke();   // arm to the book
    x.save(); x.translate(.026, .02); x.rotate(-.5); x.fillRect(-.008, -.001, .016, .003); x.restore();
  } else {   // standing, facing left; 'reach' lifts one arm to the shutter above
    x.beginPath(); x.ellipse(0, .09, .008, .009, 0, 0, TAU); x.fill();
    x.beginPath(); x.moveTo(-.0095, .094); x.quadraticCurveTo(0, .105, .0095, .094); x.lineTo(.006, .078); x.lineTo(-.002, .074); x.lineTo(-.007, .08); x.closePath(); x.fill();   // scarf with its knot
    x.beginPath(); x.moveTo(-.008, .078); x.lineTo(.008, .078); x.lineTo(.012, .05); x.lineTo(.016, .012); x.lineTo(-.016, .012); x.lineTo(-.012, .05); x.closePath(); x.fill();   // coat
    x.fillRect(-.008, 0, .005, .013); x.fillRect(.003, 0, .005, .013);
    x.lineWidth = .0048;
    if (pose === 'reach') { x.beginPath(); x.moveTo(-.006, .072); x.lineTo(-.016, .1); x.lineTo(-.018, .118); x.stroke(); x.beginPath(); x.moveTo(.006, .072); x.lineTo(.012, .045); x.stroke(); }
    else { x.beginPath(); x.moveTo(-.007, .072); x.lineTo(-.011, .045); x.stroke(); x.beginPath(); x.moveTo(.007, .072); x.lineTo(.011, .045); x.stroke(); }
  }
  x.restore();
}

// one shingled cottage on pilings: porch with rail, low hipped roof, brick chimney. win: [[u,v,w,h]] relative to the wall's lower-left.
function cottageShape(x, cx, gy, s, o = {}) {
  const W = .07 * s, H = .032 * s, P = .014 * s, y0 = gy + P;
  for (let u = -W / 2 - .006 * s; u <= W / 2 + .007 * s; u += .0105 * s) x.fillRect(cx + u, gy - .02, .0022 * s, P + .02);   // pilings
  x.fillRect(cx - W / 2 - .008 * s, y0, W + .016 * s, .003 * s);                       // porch deck
  x.fillRect(cx - W / 2, y0, W, H);                                                     // walls
  x.fillRect(cx - W / 2 - .008 * s, y0 + .0115 * s, W + .016 * s, .0016 * s);           // porch rail
  for (let u = -W / 2 - .008 * s; u <= W / 2 + .008 * s; u += .006 * s) x.fillRect(cx + u, y0, .0008 * s, .0115 * s);
  x.beginPath(); x.moveTo(cx - W / 2 - .012 * s, y0 + H); x.lineTo(cx - W / 2 + .012 * s, y0 + H + .02 * s); x.lineTo(cx + W / 2 - .012 * s, y0 + H + .02 * s); x.lineTo(cx + W / 2 + .012 * s, y0 + H); x.closePath(); x.fill();   // hipped roof
  x.fillRect(cx + W * .28, y0 + H + .008 * s, .007 * s, .018 * s);                        // chimney
  return { W, H, y0 };
}

// ——— outside: sky, sea with surf, dunes, the row of cottages, dune grass in front, rain ———
export function outside(E) {
  const night = E.mood === 'night', loop = !!E.loop;
  const S = stage({ light: [.03, -.01, -.1], lightR: .14, lightCol: night ? '#8a9ad0' : '#b8c0d8', key: night ? .7 : 1.0, keyCol: night ? '#b4c2f0' : '#d8dcea', amb: night ? .16 : .28, ambCol: night ? '#3a4a80' : '#5a6488', floor: .3, keyPos: [-.05, .3, .3], keyTarget: [0, -.03, -.09], keyAngle: 1.0 });
  const { U } = S;
  S.add(skyPanel({ w: 1.0, h: .5, z: -.145, stops: night ? [[0, '#03061a'], [.55, '#0a1232'], [1, '#141e46']] : [[0, '#2a3450'], [.6, '#4a5574'], [1, '#6c7690']], stars: 0 }));
  const clouds = [0, 1, 2].map(j => S.add(sheet({ U, w: 1.0, h: .2, y: .11 - j * .022, z: -.139 + j * .002, trans: .9, shadow: false, ppm: 2200, draw: x => { x.fillStyle = PAPER; const R = mulberry(31 + j);
    x.beginPath(); x.moveTo(-.5, .1); x.lineTo(-.5, -.01); for (let u = -.5; u < .5; u += .035 + R() * .04) { const r = .014 + R() * .02; x.arc(u + r, -.01, r, Math.PI, 0, true); } x.lineTo(.5, .1); x.closePath(); x.fill(); } })));
  // the sea: a slate band to the horizon, and three rows of cream surf that roll in and fade
  const SEA = .0;
  const sea = S.add(sheet({ U, w: 1.0, h: .36, z: -.132, trans: .4, ppm: 2400, draw: x => { x.fillStyle = PAPER; x.fillRect(-.5, -.18, 1, .18 + SEA); } }));
  const surf = [0, 1, 2].map(j => S.add(sheet({ U, w: 1.0, h: .06, y: SEA - .008 - j * .009, z: -.13 + j * .0015, trans: .7, shadow: false, ppm: 4000, finish: { rim: 0, under: 0 }, draw: x => { x.fillStyle = PAPER; const R = mulberry(50 + j);
    for (let u = -.5; u < .5; u += .03 + R() * .05) { const l = .02 + R() * .05; x.beginPath(); x.moveTo(u, 0); for (let k = 0; k <= 20; k++) x.lineTo(u + l * k / 20, .0012 * Math.sin(k * .9 + j)); x.lineTo(u + l, -.0011); x.lineTo(u, -.0011); x.closePath(); x.fill(); } } })));
  const dunesBack = S.add(sheet({ U, w: 1.0, h: .36, z: -.118, trans: .3, ppm: 3000, draw: x => { x.fillStyle = PAPER; band(x, -.5, .5, u => -.022 + .006 * Math.sin(u * 9 + 1) + .003 * Math.sin(u * 27)); } }));
  // the row: Ruth's cottage (front, centre) and the empty ones beyond it down the beach, all shuttered
  const RX = .02, GY = -.05, RS = 1;
  const others = [[-.21, -.028, .55], [-.12, -.03, .62], [.16, -.031, .64], [.25, -.03, .55], [.33, -.029, .48]];
  const row = S.add(sheet({ U, w: 1.0, h: .36, z: -.108, trans: .1, ppm: 4200, draw: x => { x.fillStyle = PAPER;
    for (const [cx, gy, s] of others) { const c = cottageShape(x, cx, gy, s); cut(x, () => { x.lineWidth = .0004; for (let r = 1; r < 5; r++) { x.beginPath(); x.moveTo(cx - c.W / 2, c.y0 + r * c.H / 5); x.lineTo(cx + c.W / 2, c.y0 + r * c.H / 5); x.stroke(); } }); }
    band(x, -.5, .5, u => -.036 + .004 * Math.sin(u * 11), -.18); } }));
  // Ruth's cottage: its windows glow when the lamp is lit; shutters propped (dusk, early) or closed
  const wins = [[-.026, .009, .012, .013], [.012, .009, .012, .013]];
  const home = S.add(sheet({ U, w: .2, h: .14, x: RX, y: GY + .03, z: -.098, trans: .08, glow: 2.4, glowCol: '#ffbf6a', ppm: 7000, glowRes: 1,
    draw: x => { x.translate(-RX, -(GY + .03)); x.fillStyle = PAPER; const c = cottageShape(x, RX, GY, RS);
      cut(x, () => { x.lineWidth = .0005; for (let r = 1; r < 6; r++) { x.beginPath(); x.moveTo(RX - c.W / 2, c.y0 + r * c.H / 6); x.lineTo(RX + c.W / 2, c.y0 + r * c.H / 6); x.stroke(); } });
      x.save(); x.fillStyle = '#c8a070'; for (const [u, v, w, h] of wins) x.fillRect(RX + u, c.y0 + v, w, h); x.restore();
      cut(x, () => { for (const [u, v, w, h] of wins) { x.fillRect(RX + u + w / 2 - .0004, c.y0 + v, .0008, h); } });
      x.fillRect(RX - .004, c.y0, .009, .02); },
    glowDraw: g => { g.fillStyle = '#000'; g.fillRect(-.1, -.07, .2, .14); g.translate(-RX, -(GY + .03)); g.fillStyle = '#fff'; for (const [u, v, w, h] of wins) g.fillRect(RX + u, GY + .014 + v, w, h); } }));
  const y0 = GY + .014;
  // top-hinged shutters over the two front windows: propped out on a stick, or down and latched
  const shut = wins.map(([u, v, w, h]) => { const m = S.add(sheet({ U, w: w + .003, h: h + .002, x: RX + u + w / 2, y: y0 + v + h / 2, z: -.0965, ay: (h + .002) / 2, trans: .05, ppm: 9000, draw: x => { x.fillStyle = PAPER; x.fillRect(-(w + .003) / 2, -(h + .002) / 2, w + .003, h + .002); cut(x, () => { x.lineWidth = .0004; for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(-(w + .003) / 2, -(h + .002) / 2 + k * (h + .002) / 4); x.lineTo((w + .003) / 2, -(h + .002) / 2 + k * (h + .002) / 4); x.stroke(); } }); } })); tint(m, '#22382c'); return m; });
  const winFlare = S.add(glowDisc(.035, '#ffcf8a'));
  // the porch close-up: a big wall section with one shutter Ruth lowers, the open doorway glowing behind her
  let porch = null;
  if (E.view === 'porch') {
    const PZ = -.07, DX = .07;
    const wall = S.add(sheet({ U, w: .5, h: .3, x: 0, y: .02, z: PZ - .012, trans: .1, glow: 2.2, glowCol: '#ffc477', ppm: 4200, glowRes: 1,
      draw: x => { x.fillStyle = PAPER; x.fillRect(-.25, -.08, .5, .25);
        cut(x, () => { x.lineWidth = .0007; for (let yy = -.07; yy < .17; yy += .011) { x.beginPath(); x.moveTo(-.25, yy); x.lineTo(.25, yy); x.stroke(); const R = mulberry(Math.round(yy * 1000) + 99); for (let u = -.25; u < .25; u += .012 + R() * .01) { x.beginPath(); x.moveTo(u, yy); x.lineTo(u, yy + .011); x.stroke(); } } x.fillRect(-.06, .0, .05, .055); });
        x.save(); x.fillStyle = '#c8a070'; x.fillRect(DX, -.08, .045, .095); x.restore(); },
      glowDraw: g => { g.fillStyle = '#000'; g.fillRect(-.25, -.15, .5, .3); g.fillStyle = '#fff'; g.fillRect(DX, -.1, .045, .095); } }));
    const frame = S.add(sheet({ U, w: .08, h: .08, x: -.035, y: .047, z: PZ - .011, trans: .05, ppm: 9000, draw: x => { x.strokeStyle = PAPER; x.lineWidth = .003; x.strokeRect(-.025, -.0275, .05, .055); x.fillStyle = PAPER; x.fillRect(-.0012, -.0275, .0024, .055); } }));
    const big = S.add(sheet({ U, w: .056, h: .06, x: -.035, y: .047, z: PZ - .009, ay: .03, trans: .05, ppm: 7000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.028, -.03, .056, .06); cut(x, () => { x.lineWidth = .0006; for (let k = 1; k < 6; k++) { x.beginPath(); x.moveTo(-.028, -.03 + k * .01); x.lineTo(.028, -.03 + k * .01); x.stroke(); } }); } }));
    const stick = S.add(sheet({ U, w: .004, h: .05, x: -.035, y: .03, z: PZ - .004, trans: .05, ppm: 9000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.0012, -.025, .0024, .05); } }));
    const deck = S.add(sheet({ U, w: .5, h: .3, z: PZ - .002, trans: .06, ppm: 3500, draw: x => { x.fillStyle = PAPER; x.fillRect(-.25, -.15, .5, .07); x.fillRect(-.25, -.03, .5, .004); for (let u = -.25; u < .25; u += .014) x.fillRect(u, -.08, .002, .05);
      for (const [u, w] of [[-.17, .022], [.17, .02]]) { x.beginPath(); x.moveTo(u - .004, -.02); x.lineTo(u + .004, -.02); x.lineTo(u + w * .25, -.074); x.lineTo(u - w * .25, -.074); x.closePath(); x.fill(); } } }));   // rail and balusters
    const fig = S.add(sheet({ U, w: .08, h: .14, x: -.025, y: -.07, z: PZ + .004, trans: .02, ppm: 8000, draw: x => ruth(x, 0, -.07, .105, 'reach') }));
    const front = S.add(sheet({ U, w: .6, h: .3, z: -.02, trans: .03, ppm: 2600, draw: x => { x.fillStyle = PAPER; band(x, -.3, .3, u => -.105 + .006 * Math.sin(u * 8), -.15); } }));
    tint(wall, '#4a4e58'); tint(frame, '#1c1e24'); tint(big, '#2a4434'); tint(stick, '#3a2a1c'); tint(deck, '#262830'); tint(fig, '#0a0c14'); tint(front, '#05060c');
    porch = { wall, big, stick };
  }
  // the front: a dark dune with sea oats, all leaning inland (left), swaying a little
  const grass = S.add(sheet({ U, w: 1.0, h: .36, z: -.045, trans: .04, ppm: 4500, draw: x => { x.fillStyle = PAPER; x.strokeStyle = PAPER; x.lineCap = 'round';
    band(x, -.5, .5, u => -.1 + .014 * Math.sin(u * 5 + 1.4) + .004 * Math.sin(u * 19), -.18); const R = mulberry(77);
    for (let i = 0; i < 260; i++) { const u = (R() - .5), b = -.1 + .014 * Math.sin(u * 5 + 1.4) + .004 * Math.sin(u * 19) - .002, l = .02 + R() * .03; x.lineWidth = .0008 + R() * .0006;
      x.beginPath(); x.moveTo(u, b); x.quadraticCurveTo(u - l * .1, b + l * .6, u - l * .4, b + l); x.stroke(); if (R() < .3) { x.beginPath(); x.ellipse(u - l * .4, b + l, .0016, .005, .9, 0, TAU); x.fill(); } } } }));
  const rains = [rain(S, U, { z: -.112, seed: 3, n: 1000, len: .012, lw: .00035, v: .06, col: '#9aa8d0', k: .7, trans: .7 }),
                 rain(S, U, { z: -.075, seed: 7, n: 520, len: .018, lw: .0005, v: .09, col: '#8a98c8', k: .6, trans: .6 }),
                 rain(S, U, { z: -.03, seed: 11, n: 100, len: .03, lw: .0008, v: .12, col: '#6a78a8', k: .4, trans: .45 })];
  const sky = night ? ['#33406e', '#283460', '#1e284e'] : ['#5a6482', '#4e5876', '#444e6c'];
  clouds.forEach((m, j) => tint(m, sky[j])); tint(sea, night ? '#141c3a' : '#3a465e'); surf.forEach(m => tint(m, night ? '#8a94b4' : '#c8ccd4'));
  tint(dunesBack, night ? '#1a2244' : '#5a6070'); tint(row, night ? '#121834' : '#4a5064'); tint(home, night ? '#0e1430' : '#3e4458'); tint(grass, night ? '#04060e' : '#14182a');
  const V = {
    row: [[-.02, .0, .5, .0, -.02, -.1], [.0, -.004, .44, .01, -.022, -.1]],
    near: [[.03, -.01, .32, RX, GY + .03, -.1], [.024, -.012, .28, RX, GY + .03, -.1]],
    porch: [[-.02, .0, .3, -.02, .0, -.08], [-.03, -.004, .26, -.03, .002, -.08]],
    storm: [[.02, -.008, .36, RX, GY + .028, -.1], [.02, -.008, .36, RX, GY + .028, -.1]],
    sea: [[.06, .01, .34, .08, -.004, -.13], [.08, .008, .3, .09, -.006, -.13]],
  };
  return {
    S,
    update(t) {
      const k = loop ? 0 : seg(t, E.T0 - 2.4, E.T0 + E.dur);
      const lit = (E.lit ?? 0) * flick(t, loop), propped = E.shut === 'open' ? 1 : 0;
      home.material.userData.u.uGlowLit.value = lit; winFlare.position.set(RX - .002, y0 + .015, -.096); winFlare.userData.set(.28 * lit);
      U.uLight.value.set(RX, y0 + .015, -.1); U.uLit.value = .75 + .15 * Math.min(1, lit);
      shut.forEach(m => { m.rotation.x = -1.05 * propped; });
      if (porch) {   // Ruth lowers the big shutter over the first 18 s of the shot, then it stays latched
        const d = ss(seg(t, E.T0 + 4, E.T0 + 22)); porch.big.rotation.x = -1.0 * (1 - d); porch.stick.visible = d < .05;
        porch.wall.material.userData.u.uGlowLit.value = .9 * flick(t, loop);
      }
      clouds.forEach((m, j) => { m.position.x = loop ? .006 * per(t, 1) * (j - 1) : (j - 1) * .006 + t * .00012 * (j ? 1 : -1) % .02; });
      surf.forEach((m, j) => { const ph = loop ? (t / 12 + j / 3) % 1 : (t / 12 + j / 3) % 1; m.position.y = SEA - .008 - j * .009 - .006 * ph; tint(m, night ? '#8a94b4' : '#c8ccd4', Math.sin(Math.PI * ph) * (night ? .8 : 1)); });
      grass.position.x = .0015 * (loop ? per(t, 3) : Math.sin(t * .3));
      rains.forEach(r => r.set(t, E.rain ?? 0));
      this._f = cam(V, E.view, k, t, S, loop);
      this._fade = E.fadeAt ? 1 - .85 * ss(seg(t, E.fadeAt, E.fadeAt + 30)) : 1;
    },
    post() { return { focus: this._f, aper: 5, maxCoc: 4, bloom: { strength: .3, radius: .55, threshold: 1.1 } }; },
    grade() { return { expo: night ? .95 : 1.0, vig: .5, sat: .95, contrast: .1, lift: [0, .004, .016], gain: [1, 1, 1.02], fade: this._fade }; },
  };
}

// ——— inside: board walls, two closed green shutters, the brick fireplace, the table with lamp, soup, teapot and radio, the armchair, the daybed ———
export function inside(E) {
  const S = stage({ light: [-.12, -.06, -.1], lightR: .2, lightCol: '#ffb870', key: .5, keyCol: '#ffd8b0', amb: .14, ambCol: '#5a4030', floor: .22, keyPos: [-.05, .3, .3], keyTarget: [0, -.03, -.09], keyAngle: 1.1 });
  const { U } = S;
  const FX = -.12, FY = -.07, TX = .08, TY = -.085;
  const wall = S.add(sheet({ U, w: 1.0, h: .4, z: -.112, trans: .25, ppm: 3000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.5, -.2, 1, .4); cut(x, () => { x.lineWidth = .0006; for (let u = -.5; u < .5; u += .016) { x.beginPath(); x.moveTo(u, -.2); x.lineTo(u, .2); x.stroke(); } }); } }));
  const shutters = S.add(sheet({ U, w: 1.0, h: .4, z: -.108, trans: .05, ppm: 4000, draw: x => { x.fillStyle = PAPER; for (const u of [.02, .2]) { x.fillRect(u, -.02, .07, .08); }
    cut(x, () => { x.lineWidth = .0006; for (const u of [.02, .2]) for (let k = 1; k < 8; k++) { x.beginPath(); x.moveTo(u, -.02 + k * .01); x.lineTo(u + .07, -.02 + k * .01); x.stroke(); } }); } }));
  const frames = S.add(sheet({ U, w: 1.0, h: .4, z: -.106, trans: .05, ppm: 4000, draw: x => { x.strokeStyle = PAPER; x.lineWidth = .004; for (const u of [.02, .2]) x.strokeRect(u, -.02, .07, .08); x.fillStyle = PAPER; for (const u of [.02, .2]) x.fillRect(u - .006, -.026, .082, .006);
    x.fillRect(.13, .035, .05, .003); x.fillRect(.135, .038, .01, .014); x.fillRect(.15, .038, .008, .01); x.fillRect(.162, .038, .012, .018); } }));   // window frames, and a shelf with jars and books
  // the fireplace: firebox opening (fire glows behind), brick chimney breast with cut mortar lines
  const fire = S.add(sheet({ U, w: .08, h: .06, x: FX, y: FY + .012, z: -.104, trans: .5, glow: 3.0, glowCol: '#ff9a40', ppm: 7000, glowRes: 1, shadow: false,
    draw: x => { x.fillStyle = '#c8783a'; const R = mulberry(4); for (let i = 0; i < 9; i++) { const u = -.025 + i * .006, h = .012 + R() * .016; x.beginPath(); x.moveTo(u - .005, -.02); x.quadraticCurveTo(u - .004, -.02 + h * .6, u + R() * .003, -.02 + h); x.quadraticCurveTo(u + .004, -.02 + h * .5, u + .005, -.02); x.closePath(); x.fill(); } },
    glowDraw: g => { g.fillStyle = '#000'; g.fillRect(-.04, -.03, .08, .06); g.fillStyle = '#fff'; const R = mulberry(4); for (let i = 0; i < 9; i++) { const u = -.025 + i * .006, h = .012 + R() * .016; g.beginPath(); g.moveTo(u - .005, -.02); g.quadraticCurveTo(u - .004, -.02 + h * .6, u + R() * .003, -.02 + h); g.quadraticCurveTo(u + .004, -.02 + h * .5, u + .005, -.02); g.closePath(); g.fill(); } } }));
  const logs = S.add(sheet({ U, w: .08, h: .03, x: FX, y: FY - .003, z: -.1025, trans: .05, ppm: 9000, draw: x => { x.fillStyle = PAPER; x.save(); x.rotate(.12); x.beginPath(); x.roundRect(-.024, -.003, .048, .006, .003); x.fill(); x.restore(); x.save(); x.rotate(-.15); x.beginPath(); x.roundRect(-.022, .001, .044, .005, .0025); x.fill(); x.restore(); } }));
  const brick = S.add(sheet({ U, w: .2, h: .4, x: FX, y: .0, z: -.1, trans: .12, ppm: 4500, draw: x => { x.fillStyle = PAPER; x.fillRect(-.055, -.2, .11, .4); x.fillRect(-.07, FY + .038, .14, .006);
    cut(x, () => { x.beginPath(); x.moveTo(-.03, FY - .012); x.lineTo(-.03, FY + .02); x.quadraticCurveTo(0, FY + .036, .03, FY + .02); x.lineTo(.03, FY - .012); x.closePath(); x.fill();
      x.lineWidth = .0006; for (let r = 0, yy = -.2; yy < .2; yy += .007, r++) { if (yy > FY - .013 && yy < FY + .045) continue; x.beginPath(); x.moveTo(-.055, yy); x.lineTo(.055, yy); x.stroke(); for (let u = -.055 + (r % 2) * .008; u < .055; u += .016) { x.beginPath(); x.moveTo(u, yy); x.lineTo(u, yy + .007); x.stroke(); } } }); } }));
  const fireFlare = S.add(glowDisc(.09, '#ff9e50'));
  // armchair by the hearth, Ruth in it with the quilt and the guest book (when E.ruth)
  const chair = S.add(sheet({ U, w: .1, h: .1, x: -.04, y: -.095, z: -.085, trans: .08, ppm: 7000, draw: x => { x.fillStyle = PAPER; x.beginPath(); x.roundRect(-.03, -.03, .06, .022, .006); x.fill(); x.beginPath(); x.roundRect(-.034, -.03, .014, .075, .007); x.fill(); x.beginPath(); x.roundRect(.022, -.03, .012, .04, .005); x.fill(); x.fillRect(-.028, -.045, .004, .016); x.fillRect(.024, -.045, .004, .016); } }));
  const her = S.add(sheet({ U, w: .1, h: .12, x: -.044, y: -.1, z: -.083, trans: .02, ppm: 8000, draw: x => ruth(x, 0, -.012, .085, 'sit') }));
  const quilt = S.add(sheet({ U, w: .08, h: .06, x: -.04, y: -.104, z: -.0815, trans: .35, ppm: 9000, draw: x => { const C = ['#5a6a8a', '#b8a060', '#c8c0b0', '#8a4a3a', '#6a7a6a']; let i = 0;
    for (let yy = -.02; yy < .012; yy += .008) for (let u = -.028; u < .026; u += .008) { x.fillStyle = C[i++ % 5]; x.fillRect(u, yy, .0078, .0078); }
    x.globalCompositeOperation = 'destination-in'; x.beginPath(); x.moveTo(-.028, .012); x.quadraticCurveTo(0, .02, .018, .008); x.lineTo(.026, -.022); x.lineTo(-.03, -.022); x.closePath(); x.fill(); } }));
  // the table: oil lamp (glows), bowl of soup with steam, brown teapot, the little radio with its amber dial
  const table = S.add(sheet({ U, w: .16, h: .08, x: TX, y: TY, z: -.07, trans: .1, ppm: 7000, draw: x => { x.fillStyle = PAPER; x.fillRect(-.06, .006, .12, .006); x.fillRect(-.055, -.035, .005, .041); x.fillRect(.05, -.035, .005, .041); } }));
  const lamp = S.add(sheet({ U, w: .03, h: .06, x: TX - .035, y: TY + .04, z: -.068, trans: .35, glow: 2.6, glowCol: '#ffc070', ppm: 12000, glowRes: 1,
    draw: x => { x.fillStyle = PAPER; x.beginPath(); x.ellipse(0, -.022, .008, .004, 0, 0, TAU); x.fill(); x.fillRect(-.002, -.022, .004, .01); x.beginPath(); x.ellipse(0, -.01, .006, .004, 0, 0, TAU); x.fill();
      x.save(); x.fillStyle = '#d8b080'; x.beginPath(); x.moveTo(-.003, -.006); x.quadraticCurveTo(-.0085, .004, -.0035, .012); x.lineTo(-.0025, .022); x.lineTo(.0025, .022); x.lineTo(.0035, .012); x.quadraticCurveTo(.0085, .004, .003, -.006); x.closePath(); x.fill(); x.restore(); },
    glowDraw: g => { g.fillStyle = '#000'; g.fillRect(-.015, -.03, .03, .06); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, .0, .0016, .0045, 0, 0, TAU); g.fill(); g.globalAlpha = .45; g.beginPath(); g.moveTo(-.003, -.006); g.quadraticCurveTo(-.0085, .004, -.0035, .012); g.lineTo(-.0025, .022); g.lineTo(.0025, .022); g.lineTo(.0035, .012); g.quadraticCurveTo(.0085, .004, .003, -.006); g.closePath(); g.fill(); } }));
  const lampFlare = S.add(glowDisc(.07, '#ffc88a'));
  const things = S.add(sheet({ U, w: .12, h: .05, x: TX + .015, y: TY + .025, z: -.069, trans: .1, ppm: 12000, draw: x => { x.fillStyle = PAPER;
    x.beginPath(); x.moveTo(-.02, -.012); x.quadraticCurveTo(-.019, -.02, -.012, -.02); x.lineTo(-.006, -.02); x.quadraticCurveTo(.001, -.02, .002, -.012); x.closePath(); x.fill();   // bowl
    x.beginPath(); x.ellipse(.014, -.013, .007, .0065, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(.02, -.013); x.lineTo(.027, -.006); x.lineTo(.0255, -.005); x.lineTo(.019, -.01); x.fill(); x.fillRect(.0125, -.0068, .003, .002);   // teapot
    x.beginPath(); x.roundRect(.032, -.02, .022, .016, .003); x.fill(); cut(x, () => { x.beginPath(); x.arc(.047, -.012, .0035, 0, TAU); x.fill(); x.lineWidth = .0004; for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(.035, -.017 + k * .0025); x.lineTo(.041, -.017 + k * .0025); x.stroke(); } }); } }));   // radio
  const dial = S.add(sheet({ U, w: .012, h: .012, x: TX + .062, y: TY + .013, z: -.0695, trans: .6, glow: 2.2, glowCol: '#ffb860', ppm: 14000, glowRes: 1, shadow: false, draw: x => { x.fillStyle = '#c89050'; x.beginPath(); x.arc(0, 0, .0035, 0, TAU); x.fill(); }, glowDraw: g => { g.fillStyle = '#000'; g.fillRect(-.006, -.006, .012, .012); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, .0035, 0, TAU); g.fill(); } }));
  const steamW = [0, 1, 2].map(i => S.add(sheet({ U, w: .012, h: .03, x: TX + .006, y: TY + .02, z: -.0688 + i * .0003, trans: .9, shadow: false, recv: false, ppm: 12000, finish: { grain: false, rim: 0, under: 0 }, draw: c => { c.strokeStyle = PAPER; c.lineWidth = .0008; c.lineCap = 'round'; c.beginPath(); for (let k = 0; k <= 30; k++) { const yy = -.014 + k * .001, xx = .0025 * Math.sin(yy * 260 + i * 2); k ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); } })));
  // the daybed under the right-hand window
  const bed = S.add(sheet({ U, w: .16, h: .06, x: .24, y: -.088, z: -.09, trans: .12, ppm: 6000, draw: x => { x.fillStyle = PAPER; x.beginPath(); x.roundRect(-.07, -.012, .14, .018, .004); x.fill(); x.fillRect(-.068, -.03, .005, .02); x.fillRect(.063, -.03, .005, .02); x.beginPath(); x.ellipse(-.05, .011, .014, .006, 0, 0, TAU); x.fill(); } }));
  const floor = S.add(sheet({ U, w: 1.0, h: .4, z: -.05, trans: .25, ppm: 3000, draw: x => { x.fillStyle = PAPER; band(x, -.5, .5, () => -.128, -.2); cut(x, () => { x.lineWidth = .0005; for (let i = 0; i < 4; i++) { const yy = -.133 - i * .015; x.beginPath(); x.moveTo(-.5, yy); x.lineTo(.5, yy); x.stroke(); } }); } }));
  const front = S.add(sheet({ U, w: 1.0, h: .4, z: -.025, trans: .03, ppm: 2500, draw: x => { x.fillStyle = PAPER; band(x, -.5, .5, u => -.178 + .002 * Math.sin(u * 7), -.2); } }));
  tint(wall, '#6a4a2c'); tint(shutters, '#26402e'); tint(frames, '#1e120a'); tint(brick, '#5a2a1c'); tint(logs, '#2a1a10'); tint(chair, '#3a2418'); tint(her, '#120a08'); quilt.material.color.setScalar(.75);
  tint(table, '#2a1a0e'); tint(lamp, '#4a3420'); tint(things, '#2e2420'); tint(bed, '#3e3024'); tint(floor, '#7a5634'); tint(front, '#0a0604');
  her.visible = quilt.visible = !!E.ruth;
  const V = {
    wide: [[.02, .0, .5, .02, -.03, -.1], [.03, -.006, .43, .03, -.034, -.1]],
    lamp: [[TX - .02, TY + .02, .22, TX - .035, TY + .04, -.07], [TX - .028, TY + .016, .18, TX - .035, TY + .04, -.07]],
    fire: [[FX + .03, FY + .02, .26, FX, FY + .015, -.1], [FX + .02, FY + .015, .21, FX, FY + .012, -.1]],
    table: [[TX + .02, TY + .015, .22, TX + .02, TY + .025, -.07], [TX + .028, TY + .012, .18, TX + .025, TY + .025, -.07]],
    chair: [[-.03, -.06, .3, -.07, -.08, -.09], [-.04, -.065, .25, -.07, -.082, -.09]],
    bed: [[.18, -.05, .32, .2, -.075, -.09], [.2, -.055, .27, .22, -.078, -.09]],
  };
  return {
    S,
    update(t) {
      const k = seg(t, E.T0 - 2.4, E.T0 + E.dur), fk = 1 + .12 * (vnoise(t * 3.1) - .5) + .06 * Math.sin(t * 7.3);
      const lampL = E.lamp ?? 1, fireL = E.fire ?? 1;
      fire.material.userData.u.uGlowLit.value = fireL * fk; fire.scale.y = .9 + .1 * fk * fireL; fireFlare.position.set(FX, FY + .01, -.099); fireFlare.userData.set(.55 * fireL * fk);
      lamp.material.userData.u.uGlowLit.value = lampL * flick(t); lampFlare.position.set(TX - .035, TY + .04, -.067); lampFlare.userData.set(.45 * lampL * flick(t));
      dial.material.userData.u.uGlowLit.value = E.radio ? 1 : 0; dial.visible = !!E.radio;
      U.uLight.value.set(lerp(FX, TX - .035, lampL / (lampL + fireL + .01)), -.05, -.1); U.uLit.value = .5 + .4 * Math.max(lampL, fireL * .8);
      steamW.forEach((m, i) => { const p = ((t / 7 + i / 3) % 1); m.position.set(TX + .006 + .002 * Math.sin(t * .4 + i), TY + .02 + .012 * p, -.0688 + i * .0003); const a = Math.sin(p * Math.PI) * (E.soup ? 1 : 0); m.visible = a > .02; tint(m, '#d8cfc0', a * .8); });
      this._f = cam(V, E.view, k, t, S, false);
      this._expo = .55 + .4 * Math.max(lampL, fireL * .8);
    },
    post() { return { focus: this._f, aper: 5, maxCoc: 4, bloom: { strength: .34, radius: .6, threshold: 1.1 } }; },
    grade() { return { expo: this._expo, vig: .58, sat: .95, contrast: .1, lift: [.006, .003, 0], gain: [1.02, 1, .95] }; },
  };
}
