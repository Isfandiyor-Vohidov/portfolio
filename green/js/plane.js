// Бумажный самолётик, он же знак V: вылетает из гор на мониторе, чертит линии у заголовков
// и садится на кнопку Telegram. Рисуется в маленьком холсте, который ездит по странице.
const { sin, cos, min, max, abs, hypot, exp, PI } = Math;
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ease = t => t * t * (3 - 2 * t), smooth = (a, b, x) => ease(clamp((x - a) / (b - a)));
const add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = hypot(...a) || 1; return a.map(x => x / l); }, lerp = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
// Кривая через две точки с заданными направлениями
const curve = (a, ta, b, tb, t) => a.map((_, i) => (2 * t ** 3 - 3 * t * t + 1) * a[i] + (t ** 3 - 2 * t * t + t) * ta[i] + (3 * t * t - 2 * t ** 3) * b[i] + (t ** 3 - t * t) * tb[i]);

/* Сложенный лист: нос, два крыла, киль. В разрезе это буква V */
const nose = [0, 0, 1], keel = [0, -.27, -.7], L = [[-.74, .2, -.82], [-.06, .05, -.6]], R = [[.74, .2, -.82], [.06, .05, -.6]];
const FACES = [[nose, L[1], L[0], 1], [nose, R[0], R[1], 0], [nose, keel, L[1], 1], [nose, R[1], keel, 0]];

const VS = `#version 300 es
in vec3 p, n; in float c; uniform mat3 uR; uniform vec4 uG; uniform float uK; uniform bool uFlat; out vec3 vN, vP; out float vC, vG;
void main(){
  if(uFlat){ gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); return; }
  vec3 q = uR*p; float w = 1.-q.z/7.; vN = uR*n; vP = p; vC = c; vG = dot(uG.xyz, p)+uG.w; gl_Position = vec4(q.xy*uK, -q.z*.2*w, w);
}`;
const FS = `#version 300 es
precision highp float; in vec3 vN, vP; in float vC, vG; uniform vec3 uEdge[4]; uniform vec4 uInk; uniform vec2 uShape[4]; uniform float uA, uNight, uBlur; uniform bool uFlat; out vec4 o;
void main(){
  // тень: расстояние до контура листа, край тем мягче, чем выше полёт
  if(uFlat){ vec2 p = gl_FragCoord.xy; float d = 1e9, s = 1.; for(int i=0,j=3;i<4;j=i,i++){ vec2 e = uShape[j]-uShape[i], w = p-uShape[i], b = w-e*clamp(dot(w,e)/dot(e,e),0.,1.); d = min(d, dot(b,b)); bvec3 c = bvec3(p.y >= uShape[i].y, p.y < uShape[j].y, e.x*w.y > e.y*w.x); if(all(c) || all(not(c))) s = -s; } o = vec4(uInk.rgb, 1.)*uInk.a*smoothstep(uBlur, -uBlur, s*sqrt(d)); return; }
  // пока самолётик за стеклом, видно только то, что попадает в экран монитора
  if(vG < 0.) for(int i=0;i<4;i++) if(dot(uEdge[i], vec3(gl_FragCoord.xy, 1.)) < 0.) discard;
  vec3 n = normalize(vN); if(n.z < 0.) n = -n; float t = clamp(vP.z*.5+.5, 0., 1.);
  vec3 k = mix(mix(vec3(.05,.50,.12), vec3(.03,.33,.07), t), mix(vec3(.38,.78,.19), vec3(.72,.94,.28), t), vC);
  float l = .70+.42*max(0., dot(n, normalize(vec3(-.45,.7,.55)))), h = pow(max(0., dot(n, normalize(vec3(-.3,.45,.84)))), 26.);
  k = k*l+vec3(.9,1.,.8)*h*.20; k = mix(k, k*vec3(1.12,1.25,1.12)+vec3(0.,.05,.02), uNight); o = vec4(k, 1.)*uA;
}`;

export function fly({ scene, desk, night, landed }) {
  const sky = document.createElement('div'), c = document.createElement('canvas'); sky.className = 'sky'; sky.ariaHidden = 'true'; sky.append(c);
  const g = c.getContext('webgl2', { alpha: true, antialias: true }); if (!g) return;
  const dpr = min(devicePixelRatio, 2), S = 300; c.width = c.height = S * dpr; document.body.append(sky);
  const p = g.createProgram(); [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]].forEach(([t, s]) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); g.attachShader(p, x); }); g.linkProgram(p);
  if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
  const u = n => u[n] ??= g.getUniformLocation(p, n), data = new Float32Array(FACES.flatMap(([a, b, d, k]) => { const n = norm(cross(add(b, a, -1), add(d, a, -1))); return [a, b, d].flatMap(v => [...v, ...n, k]); }));
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW);
  [['p', 3, 0], ['n', 3, 12], ['c', 1, 24]].forEach(([n, k, o]) => { const i = g.getAttribLocation(p, n); g.enableVertexAttribArray(i); g.vertexAttribPointer(i, k, g.FLOAT, false, 28, o); });
  g.useProgram(p); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.viewport(0, 0, c.width, c.height);

  /* ---------- Маршрут: точки страницы, направления и к какой прокрутке самолётик должен там быть ---------- */
  const rules = [...document.querySelectorAll('.rule')], dock = document.querySelector('.dock'), icon = dock.querySelector('svg'), drawn = rules.map(() => 0);
  const box = e => { let x = 0, y = 0; for (let o = e; o; o = o.offsetParent) { x += o.offsetLeft; y += o.offsetTop; } return { x, y, w: e.offsetWidth, h: e.offsetHeight }; };
  let way, keys, home, spot, deskBox, W;
  const build = () => {
    W = document.documentElement.clientWidth; const V = innerHeight, small = W <= 960, pad = box(rules[0].closest('.head')).x, edge = pad * .48, k = small ? 21 : 27, up = pad > 52 ? 50 : 18, rim = { k: min(k * 1.19, max(11, (pad - 4) / 1.5)) }, list = []; keys = [];
    // точка: x, y, высота над страницей, размер, поворот к зрителю
    const go = (x, y, h, tx, ty, o = {}) => list.push({ p: [x, y, h, o.k || k * (1 + h / 260), o.face || 0], t: [tx, ty], ...o });
    deskBox = box(desk); const D = deskBox;
    home = small ? { x: D.x + D.w * .255, y: D.y + D.h * .17 } : { x: D.x + D.w * .29, y: D.y + D.h * .115 };
    go(home.x, home.y, 70, -.55, .84, { k: small ? clamp(W * .1, 40, 62) : clamp(W * .045, 46, 74), face: 1, at: 0 });
    rules.forEach((r, i) => {
      const b = box(r), head = box(r.previousElementSibling), y = b.y + b.h / 2 - 5, back = i % 2, d = back ? -1 : 1, a = back ? b.x + b.w : b.x, z = back ? b.x : b.x + b.w - (small ? 30 : 0), dip = min(60, b.w * .3), side = back ? W - edge : edge, out = back ? edge : W - edge;
      if (i) go(side, y - 150, up, 0, 1, { ...rim, at: y - V * .95 });
      if (back) go(a - dip, y, 7, -1, 0, { at: y - V * .85, rule: i }); else { go(a - 6, y - 40, 34, .7, .7); go(a + dip, y, 7, 1, 0, { at: y - V * .85, rule: i }); }
      go(z - d * (back ? dip : 0), y, 7, d, 0, { at: y - V * .62, end: i });
      if (back) { go(z + dip - 8, y - 14, 16, -.5, -.86); go(z - 34, y - head.h * .5 - 38, 46, -1, -.1); go(edge + 6, y - head.h * .5 - 16, 50, -.45, .9, rim); } else if (b.x + b.w < W - pad - 60) go(z + 90, y - 58, 44, 1, -.05);
      go(out, y + 90, up, 0, 1, { ...rim, at: y - V * .40 });
    });
    const I = box(dock); spot = { x: I.x + parseFloat(getComputedStyle(dock).paddingLeft) + icon.clientWidth / 2, y: I.y + I.h / 2 };
    const h2 = box(document.querySelector('.end h2')), last = document.documentElement.scrollHeight - V;
    if (rules.length % 2) { go(W - edge, h2.y - 190, up, 0, 1, { ...rim, at: h2.y - V }); go(W * .62, h2.y - 74, 60, -1, 0); go(h2.x + h2.w * .4, h2.y - 48, 60, -1, 0); }
    go(edge, mix(h2.y, spot.y, .55), up, 0, 1, { ...rim, at: min(spot.y - V * .92, last - 60) }); go(spot.x, spot.y, 0, .8, -.6, { k: 10.5, face: -1, at: min(spot.y - V * .77, last - 4), dock: 1 });
    // кривая по точкам и длина пути
    way = []; let len = 0;
    list.forEach((q, i) => {
      if (i) { const o = list[i - 1], d = hypot(q.p[0] - o.p[0], q.p[1] - o.p[1]), n = max(6, d / 14 | 0), f = min(d * 1.05, 520), a = norm([...o.t, 0]), b = norm([...q.t, 0]); for (let j = 1; j <= n; j++) { const t = j / n, [x, y] = curve(o.p.slice(0, 2), [a[0] * f, a[1] * f], q.p.slice(0, 2), [b[0] * f, b[1] * f], t), e = way.at(-1); len += hypot(x - e[0], y - e[1]); way.push([x, y, ...lerp(o.p.slice(2), q.p.slice(2), ease(t)), len]); } } else way.push([...q.p, 0]);
      if (q.at !== undefined) keys.push([max(q.at, keys.length ? keys.at(-1)[0] + 1 : 0), len]);
      if (q.rule !== undefined) drawn[q.rule] = { ...drawn[q.rule], a: len, back: rules.indexOf(rules[q.rule]) % 2 }; if (q.end !== undefined) drawn[q.end].b = len; if (q.dock) keys.end = len;
    });
    rules.forEach((r, i) => { r.classList.toggle('left', i % 2 === 1); drawn[i].x = box(r).x; drawn[i].w = r.offsetWidth; });
  };
  const goal = () => { const y = scrollY; let i = keys.findIndex(k => k[0] > y); if (i < 0) return keys.at(-1)[1]; if (!i) return 0; const [a, s] = keys[i - 1], [b, t] = keys[i]; return mix(s, t, (y - a) / (b - a)); };
  const spotAt = s => { let a = 0, b = way.length - 1; while (b - a > 1) { const m = a + b >> 1; way[m][5] <= s ? a = m : b = m; } const p = way[a], q = way[b]; return lerp(p, q, clamp((s - p[5]) / (q[5] - p[5] || 1))); };

  /* ---------- Поза: место на странице, размер, куда смотрит нос и где верх ---------- */
  let s = 0, v = 0, way1 = 1, angle = 2.4, bank = 0, intro = 0, alpha = 0, last = 0, on = false, down = false;
  const HOME = { f: norm([-.54, -.40, .74]), u: norm([.06, .85, .50]) }, ICON = { f: norm([.72, .62, .30]), u: norm([-.45, .10, .88]) };
  const pose = () => {
    const [x, y, h, k, face] = spotAt(s), f = [cos(angle), -sin(angle), clamp(h / 400, 0, .2)], r = cross(f, norm([0, .5, .86])), top = add(norm([0, .5, .86]), r, bank);
    const to = face < 0 ? ICON : HOME, w = ease(abs(face)); return { x, y, h: h * (1 - w * .2), k, f: norm(lerp(f, to.f, w)), u: norm(lerp(top, to.u, w)), a: 1 - smooth(.93, 1, -face) };
  };
  // Вылет: место на экране и глубина за стеклом. Летит из-за вершин на зрителя, проходит стекло и сворачивает к заголовку
  const OUT = [[.75, .30, 34], [-.75, .62, 0], [-3.9, 1.30, -5.2]], VIA = [[-.5, 1.1, -52], [-1.9, .1, -13], [-3.6, -.4, -2]];
  const path = t => scene.world(t < .58 ? curve(OUT[0], VIA[0], OUT[1], VIA[1].map(x => x * 1.38), t / .58) : curve(OUT[1], VIA[1], OUT[2], VIA[2], (t - .58) / .42));
  const outPose = t => {
    const w = path(t), D = deskBox, P = scene.project(w), Q = scene.project([w[0], w[1] + .1, w[2]]), size = .56 * smooth(0, .15, t);
    return { x: D.x + P[0] * D.w, y: D.y + P[1] * D.h, h: 0, k: (P[1] - Q[1]) * D.h * 10 * size, f: norm(add(path(t + .012), w, -1)), u: norm([sin(t * 8) * .5 * (1 - t), 1, .1]), a: 1, w, size, glass: t < .7 };
  };

  const draw = q => {
    const { f, u: up } = q, r = norm(cross(up, f)), t = cross(f, r), M = [...r, ...t, ...f], k = q.k / (S / 2);
    c.style.translate = `${(q.x - S / 2).toFixed(2)}px ${(q.y - S / 2).toFixed(2)}px`;
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.uniformMatrix3fv(u('uR'), false, M); g.uniform1f(u('uNight'), night() ? 1 : 0); g.uniform1f(u('uA'), q.a * alpha);
    // плоскость стекла в осях самолётика и четыре стороны экрана в точках холста
    if (q.glass) {
      const { o, n } = scene.glass, D = deskBox, Q = scene.quad().map(([x, y]) => [(D.x + x * D.w - q.x + S / 2) * dpr, (S / 2 - (D.y + y * D.h - q.y)) * dpr]);
      g.uniform4f(u('uG'), dot(n, r) * q.size, dot(n, t) * q.size, dot(n, f) * q.size, dot(n, add(q.w, o, -1))); g.uniform3fv(u('uEdge'), Q.flatMap(([x, y], i) => { const [X, Y] = Q[(i + 1) % 4]; return [y - Y, X - x, x * Y - X * y]; }));
    } else g.uniform4f(u('uG'), 0, 0, 0, 1);
    // тень ложится правее и ниже: чем выше полёт, тем она дальше и мягче
    if (q.h > .5) {
      g.disable(g.DEPTH_TEST); g.uniform1i(u('uFlat'), 1); g.uniform4f(u('uInk'), ...(night() ? [0, .01, .02, .8] : [.06, .08, .20, .42]).map((x, i) => i < 3 ? x : x * q.a * alpha * (1 - min(q.h, 90) / 140))); g.uniform1f(u('uBlur'), (2 + q.h * .26) * dpr);
      g.uniform2fv(u('uShape'), [nose, L[0], [0, .05, -.6], R[0]].flatMap(([x, y, z]) => [0, 1].map(i => (S / 2 + (r[i] * x + t[i] * y + f[i] * z) * q.k * .94 + (i ? -q.h * .72 : q.h * .42)) * dpr))); g.drawArrays(g.TRIANGLES, 0, 3);
    }
    g.enable(g.DEPTH_TEST); g.uniform1i(u('uFlat'), 0); g.uniform1f(u('uK'), k); g.drawArrays(g.TRIANGLES, 0, 12);
  };
  const lines = () => rules.forEach((r, i) => { const d = drawn[i], f = s <= d.a - 1 ? 0 : clamp(((d.back ? d.x + d.w - spotAt(s)[0] : spotAt(s)[0] - d.x)) / d.w), k = s >= d.b - 1 ? 1 : f; if (k > (d.k || 0)) { d.k = k; r.style.setProperty('--drawn', k.toFixed(4)); } });
  const land = yes => { if (yes === down) return; down = yes; dock.classList.toggle('landed', yes); landed?.(yes); };

  const tick = now => {
    const dt = min((now - last) / 1000, .1); last = now; alpha = min(1, alpha + dt * 3); let q, busy = false;
    if (intro < 1) {
      intro = min(1, intro + dt / 2.9); q = outPose(intro); const m = smooth(.60, 1, intro), e = pose();
      scene.state.wind = .012 + .05 * smooth(.35, .55, intro) * smooth(1, .7, intro); scene.state.shade = [q.w[0], q.w[2], .55, .42 * smooth(.58, .68, intro) * smooth(.95, .74, intro)];
      if (m > 0) q = { ...q, x: mix(q.x, e.x, m), y: mix(q.y, e.y, m), k: mix(q.k, e.k, m), h: e.h * m * m, f: norm(lerp(q.f, e.f, m)), u: norm(lerp(q.u, e.u, m)), size: q.size, glass: q.glass && m < .02 };
      busy = true; if (scrollY > innerHeight * .25) intro = 1; if (intro === 1) sky.classList.add('idle');
    } else {
      const t = goal(), w = 4.6 + min(abs(t - s) / 700, 4); v += (w * w * (t - s) - 2.2 * w * v) * dt; s = clamp(s + v * dt, 0, way.at(-1)[5]);
      const e = spotAt(max(0, s - 3)), z = spotAt(s + 3); if (abs(t - s) > 40) way1 = t < s ? -1 : 1; const want = Math.atan2(z[1] - e[1], z[0] - e[0]) + (way1 < 0 ? PI : 0), turn = Math.atan2(sin(want - angle), cos(want - angle));
      angle += turn * (1 - exp(-dt * 9)); bank += (clamp(turn * 1.5, -.9, .9) - bank) * (1 - exp(-dt * 6)); q = pose(); lines();
      busy = abs(t - s) > .4 || abs(v) > 2 || abs(turn) > .02 || abs(bank) > .02 || alpha < 1; const at = s > keys.end - 5; land(at); if (at) q.a = 0;
    }
    draw(q); if (busy) requestAnimationFrame(tick); else on = false;
  };
  const wake = () => { if (!on && !document.hidden) { on = true; last = performance.now(); requestAnimationFrame(tick); } };

  build(); rules.forEach(r => r.style.setProperty('--drawn', 0)); dock.classList.add('waits');
  if (scrollY > innerHeight * .25) { intro = 1; s = goal(); sky.classList.add('idle'); }
  addEventListener('scroll', wake, { passive: true }); document.addEventListener('visibilitychange', wake);
  new ResizeObserver(() => { const k = way.at(-1)[5]; build(); s *= way.at(-1)[5] / k; wake(); }).observe(document.body);
  wake(); return { wake };
}
