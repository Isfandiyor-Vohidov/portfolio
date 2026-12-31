// Стол, монитор, кружка и растение. Готовых 3D-моделей нет: каждая деталь собрана из «листов»,
// то есть сеток f(u, v) → точка. У каждого листа своё место в картах света img/light-*.webp.
// Единица длины 10 см, столешница лежит на y = 0, x вправо, z к зрителю.
const { sin, cos, tan, PI, min, max, abs, pow, sign, ceil } = Math, TAU = 2 * PI;

export const MAT = { desk: 0, black: 1, mug: 2, pot: 3, leaf: 4, stem: 5, soil: 6, cloth: 7 };
export const LIGHT = 1536;
// Камера смотрит прямо; кадр 1356 × 990, horizon — высота горизонта в доле кадра сверху, focus — в ширинах кадра
export const VIEW = { eye: [0, 1.12, 13], focus: 1.234, horizon: .606, aspect: 1356 / 990 };
export const SCREEN = { w: 5.5, h: 3.094, yaw: -.56, tilt: .23, at: [.15, 0, 0], y: 2.68, z: .36 };
export const DESK = { yaw: -.6, at: [-.63, 0, 1.07] }, MUG = [1.9, 0, 3.75], POT = [3.52, 0, 2.6];

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => mul(a, 1 / (Math.sqrt(dot(a, a)) || 1));
const steps = n => Array.from({ length: n + 1 }, (_, i) => i / n);
const random = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// Поворот вокруг вертикали и сдвиг; у экрана ещё наклон назад
export const turn = (yaw, [x, y, z]) => p => [p[0] * cos(yaw) + p[2] * sin(yaw) + x, p[1] + y, -p[0] * sin(yaw) + p[2] * cos(yaw) + z];
const stand = turn(SCREEN.yaw, SCREEN.at), ct = cos(SCREEN.tilt), st = sin(SCREEN.tilt);
export const screenPoint = ([x, y, z]) => stand([x, SCREEN.y + y * ct + z * st, SCREEN.z - y * st + z * ct]);

// d — во сколько раз дробить сетку мельче: 1 для страницы, больше для расчёта света
export function buildSheets(d = 1) {
  const sheets = [], sheet = (mat, us, vs, w, h, f, n) => sheets.push({ mat, us, vs, w, h, f, n });

  // Коробка со скруглёнными рёбрами радиуса r; q — плотность карты света, cuts — деления по высоте, чтобы её можно было согнуть
  const axes = { front: [0, 1, 1, 1, 2, 1], back: [0, -1, 1, 1, 2, -1], right: [2, -1, 1, 1, 0, 1], left: [2, 1, 1, 1, 0, -1], top: [0, 1, 2, -1, 1, 1], bottom: [0, 1, 2, 1, 1, -1] };
  const edge = (a, r) => { const m = steps(3 * d).map(j => a - r + r * tan(PI / 4 * j)); return [...m.map(x => -x).reverse(), ...m].map(x => (x / a + 1) / 2); };
  const box = (mat, put, w, h, depth, r, faces, q = 1, cuts = 1) => {
    const half = [w / 2, h / 2, depth / 2];
    for (const name of faces.split(' ')) {
      const [ui, us, vi, vs, ni, ns] = axes[name], a = half[ui], b = half[vi];
      const core = (u, v) => {
        const p = []; p[ui] = us * (2 * u - 1) * a; p[vi] = vs * (2 * v - 1) * b; p[ni] = ns * half[ni];
        const inner = p.map((x, i) => min(max(x, r - half[i]), half[i] - r));
        return [inner, norm(sub(p, inner))];
      };
      const tall = edge(b, r), vv = [...tall.slice(0, 3 * d), ...steps(cuts * (cuts > 1 ? d : 1)).map(t => tall[3 * d] + (tall[3 * d + 1] - tall[3 * d]) * t), ...tall.slice(3 * d + 2)];
      sheet(mat, edge(a, r), vv, 2 * a * q, 2 * b * q, (u, v) => { const [c, n] = core(u, v); return put(add(c, mul(n, r))); }, (u, v) => { const [c, n] = core(u, v); return norm(sub(put(add(c, mul(n, r + .001))), put(add(c, mul(n, r))))); });
    }
  };

  // Тело вращения: профиль из точек [радиус, высота, скругление]
  const lathe = (mat, put, points, nu, q = 1) => {
    const line = [];
    points.forEach(([r, y, f], i) => {
      if (!f) return line.push([r, y]);
      const a = points[i - 1], b = points[i + 1], la = Math.hypot(a[0] - r, a[1] - y), lb = Math.hypot(b[0] - r, b[1] - y);
      const A = [r + (a[0] - r) * f / la, y + (a[1] - y) * f / la], B = [r + (b[0] - r) * f / lb, y + (b[1] - y) * f / lb];
      for (const t of steps(5 * d)) line.push([0, 1].map(j => (1 - t) * (1 - t) * A[j] + 2 * t * (1 - t) * [r, y][j] + t * t * B[j]));
    });
    const len = [0]; for (let i = 1; i < line.length; i++) len[i] = len[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    const all = len.at(-1), wide = max(...line.map(p => p[0]));
    sheet(mat, steps(nu * d), len.map(x => x / all), TAU * wide * q, all * q, (u, v) => {
      let i = 1; while (i < len.length - 1 && len[i] < v * all) i++;
      const t = (v * all - len[i - 1]) / (len[i] - len[i - 1]), r = line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, y = line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t;
      return put([r * sin(TAU * u), y, r * cos(TAU * u)]);
    });
  };

  // Трубка вдоль линии c(t): a — полуширина вдоль up, b — поперёк
  const tube = (mat, c, a, b, nu, nv, len, q, up) => sheet(mat, steps(nu * d), steps(nv * d), len * q, PI * (a + b) * q, (u, v) => {
    const t = norm(sub(c(u + .004), c(u - .004))), s = norm(cross(t, up)), n = cross(s, t), x = cos(TAU * v), y = -sin(TAU * v);
    return add(c(u), add(mul(n, a * x), mul(s, b * y)));
  });

  // Столешница
  box(MAT.desk, p => turn(DESK.yaw, DESK.at)(add(p, [.3, -.12, 0])), 16.6, .24, 6.5, .03, 'top front', 1);

  // Монитор: панель, утолщение сзади, изогнутая ножка и подставка
  box(MAT.black, p => screenPoint(add(p, [0, -.065, -.07])), SCREEN.w + .22, SCREEN.h + .33, .13, .055, 'front back left right top bottom', .6);
  box(MAT.black, p => screenPoint(add(p, [0, -.2, -.26])), 3.2, 1.9, .3, .12, 'back left right top bottom', .4);
  const bend = .3, flat = .16, arc = bend * PI / 2, tall = 1.9, long = flat + arc + tall;
  const neck = ([x, y, z]) => {
    const l = y + long / 2, a = min(max((l - flat) / bend, 0), PI / 2 - .12), over = l - flat - a * bend;
    const [cy, cz, my, mz] = l < flat ? [.062, .1 - l, 0, -1] : [.062 + bend * (1 - cos(a)) + over * sin(a), .1 - flat - bend * sin(a) - over * cos(a), sin(a), -cos(a)];
    return stand([x, cy - z * mz, cz + z * my]);
  };
  box(MAT.black, neck, 1.0, long, .1, .035, 'front back left right', 1, 36);
  box(MAT.black, p => stand(add(p, [0, .045, .1])), 2.55, .09, 1.8, .04, 'top front back left right', 1.2);

  // Колонки
  box(MAT.cloth, turn(-.5, [-3.12, .74, -.75]), .58, 1.48, .6, .07, 'front back left right top', .8);
  box(MAT.cloth, turn(-.5, [-3.95, .37, -1.05]), .76, .74, .6, .07, 'front back left right top', .8);

  // Кружка с кофе

  // Горшок с землёй
  const pot = p => add(p, POT);
  lathe(MAT.pot, pot, [[.4, .01], [.51, .01, .06], [.6, 1.48, .025], [.55, 1.48, .025], [.53, 1.22]], 56, 1.5);
  lathe(MAT.soil, pot, [[.545, 1.36], [0, 1.4]], 24, .8);

  // Растение: прямые стебли, крупные глянцевые листья сидят на них по спирали
  const rnd = random(29);
  const leaf = (base, dir, face, len, wide, bend, id) => {
    const up0 = cross(norm(cross(dir, face)), dir);
    const at = u => add(base, add(mul(dir, len * u), mul(up0, len * (.1 * sin(PI * u) - bend * u * u))));
    const half = u => wide * (u < .07 ? .09 + u * .4 : .118 + .882 * pow(max(sin(PI * pow((u - .07) / .93, .82)), 0), .86)) * (u > .985 ? .12 : 1) * (1 - .12 * u);
    const across = [0, .1, .24, .38, .47, .5, .53, .62, .76, .9, 1];
    sheet(MAT.leaf + id, steps(11 * d), d > 1 ? across.flatMap((x, i, a) => i ? [(x + a[i - 1]) / 2, x] : [x]) : across, len * 1.35, wide * 3, (u, v) => {
      const s = 1 - 2 * v, t = norm(sub(at(u + .004), at(u - .004))), side = norm(cross(t, face)), up = cross(side, t), k = half(u);
      return add(at(u), add(mul(side, s * k), mul(up, (.3 * abs(s) - .1 * s * s) * k + .012 * sin(u * 11 + id * 60) * s * s)));
    });
  };
  const stems = [[.35, .1, 2.0], [2.2, .2, 1.78], [3.6, .24, 1.9], [5.0, .22, 1.62], [5.9, .34, 1.45], [1.2, .34, 1.3], [2.9, .46, 1.12], [.1, .3, 1.66]];
  for (const [a, out, len] of stems) {
    const o = [cos(a), 0, sin(a)];
    const c = t => pot(add([o[0] * .16, 1.34, o[2] * .16], add(mul(o, out * len * t * (.4 + .6 * t)), [0, len * t, 0])));
    tube(MAT.stem, c, .03, .03, 12, 6, len, .5, [.3, 0, 1]);
    const n = Math.round(2.2 + len * 2.1);
    for (let j = 0; j < n; j++) {
      const last = j === n - 1, t = last ? .985 : .34 + .58 * j / (n - 1), T = norm(sub(c(t + .02), c(t - .02))), g = a + 1.1 + j * 2.4;
      let r = [cos(g), 0, sin(g) * .75], open = last ? .14 : .62 + .4 * (1 - t) + .12 * rnd();
      // Лист не должен проходить сквозь монитор: такие поворачиваем к зрителю
      const tip = add(c(t), r), wall = (tip[0] - SCREEN.at[0]) * sin(SCREEN.yaw) + (tip[2] - SCREEN.at[2]) * cos(SCREEN.yaw);
      if (wall < 1.1 && tip[0] < 3.2) r = norm(add(r, [.45, 0, .8]));
      const dir = norm(add(T, mul(r, open))), face = norm(add(mul(r, -.55), add(mul(T, open), [-.25, .2, .8])));
      leaf(c(t), dir, face, (last ? 1 : .9 + .2 * rnd()) * (.84 + .16 * len / 2), .22 + .035 * rnd(), last ? .05 : .1 + .2 * rnd(), rnd() * .49);
    }
  }
  return sheets;
}

// Раскладка листов по карте света: полками, от высоких к низким
function pack(sheets) {
  const order = sheets.map((s, i) => i).sort((a, b) => sheets[b].h - sheets[a].h || a - b);
  const put = k => {
    let x = 1, y = 1, row = 0;
    for (const i of order) {
      const s = sheets[i], w = max(3, ceil(s.w * k)), h = max(3, ceil(s.h * k));
      if (w + 2 > LIGHT) return false;
      if (x + w + 1 > LIGHT) { x = 1; y += row + 2; row = 0; }
      if (y + h + 1 > LIGHT) return false;
      s.at = [x, y, w, h]; x += w + 2; row = max(row, h);
    }
    return true;
  };
  let lo = 20, hi = 160;
  for (let i = 0; i < 12; i++) { const k = (lo + hi) / 2; if (put(k)) lo = k; else hi = k; }
  put(lo);
  return lo;
}

// Точка и нормаль листа
export function sample(s, u, v) {
  const e = .003, p = s.f(u, v);
  if (s.n) return [p, s.n(u, v)];
  let n = cross(sub(s.f(u + e, v), s.f(u - e, v)), sub(s.f(u, v + e), s.f(u, v - e)));
  if (dot(n, n) < 1e-18) { const m = v < .5 ? v + .02 : v - .02; n = cross(sub(s.f(u + e, m), s.f(u - e, m)), sub(s.f(u, m + e), s.f(u, m - e))); }
  return [p, norm(n)];
}

export function buildDesk(d = 1) {
  const sheets = buildSheets(d), scale = pack(sheets), pos = [], nor = [], uv = [], loc = [], mat = [], idx = [];
  for (const s of sheets) {
    const [x, y, w, h] = s.at, first = mat.length, nu = s.us.length;
    for (const v of s.vs) for (const u of s.us) {
      const [p, n] = sample(s, u, v);
      pos.push(...p); nor.push(...n); loc.push(u, v); mat.push(s.mat);
      uv.push((x + .5 + u * (w - 1)) / LIGHT, (y + .5 + v * (h - 1)) / LIGHT);
    }
    for (let j = 0; j < s.vs.length - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = first + j * nu + i, b = a + nu; idx.push(a, a + 1, b + 1, a, b + 1, b); }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), loc: new Float32Array(loc), mat: new Float32Array(mat), idx: new Uint32Array(idx), sheets, scale };
}
