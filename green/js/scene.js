// Сцена первого экрана на чистом WebGL 2, без библиотек. Стол и предметы строит model.js,
// свет на них посчитан заранее и лежит в картах img/light-*.webp: день, свет экрана, ночь.
// На мониторе настоящая работа: сайт Profi Print, который сам листается от первого экрана к каталогу.
import { buildDesk, VIEW, SCREEN, MUG, screenPoint } from './model.js';

const FAR = 60, NEAR = .5, FOCUS_Z = .3;
const f3 = a => `vec3(${a.map(x => x.toFixed(4)).join(',')})`;

const NOISE = `
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i = floor(p), f = p-i; f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for(int i=0;i<5;i++){ s += a*noise(p); p = mat2(1.6,1.2,-1.2,1.6)*p; a *= .5; } return s; }
vec3 show(vec3 c){ c *= .42; c = c*(1.+c*.16)/(1.+c*.36); return pow(clamp(c,0.,1.), vec3(.4545)); }`;

const DESK_VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv; layout(location=3) in vec2 aLoc; layout(location=4) in float aMat;
uniform mat4 uCam; uniform vec2 uWind; out vec3 vP, vN; out vec2 vUv, vLoc; flat out float vM;
void main(){
  vec3 p = aPos;
  if(aMat >= 4. && aMat < 5.5){ float h = max(0., p.y-1.5); p.xz += vec2(sin(uWind.x*1.3+p.y*1.7+aMat*9.), cos(uWind.x*1.1+p.x*2.+aMat*7.)*.6)*h*h*uWind.y; }
  vP = p; vN = aNor; vUv = aUv; vLoc = aLoc; vM = aMat; gl_Position = uCam*vec4(p, 1.);
}`;

const DESK_FS = `#version 300 es
precision highp float; in vec3 vP, vN; in vec2 vUv, vLoc; flat in float vM; out vec4 o;
uniform sampler2D uDay, uGlow, uDark; uniform vec3 uEye; uniform float uNight; uniform vec4 uShade; uniform vec3 uTint; uniform vec2 uPx;
${NOISE}
// Отражения для листьев: окно слева сверху, светлая стена сзади, контровой свет справа
vec3 around(vec3 d){
  float k = exp(22.*(dot(d, normalize(vec3(-.74,.62,.30)))-1.)), r = exp(20.*(dot(d, normalize(vec3(.86,.34,-.38)))-1.));
  float day = mix(.25, 1., smoothstep(.6,-.5,d.z))*smoothstep(-.5,.5,d.y)+5.5*k+1.6*r;
  return mix(vec3(day), vec3(.35,.55,1.)*(.05+1.6*r)+uTint*.5*exp(6.*(dot(d, normalize(vec3(-.5,.2,.2)))-1.)), uNight);
}
// Знак V из двух лент, p в долях размера знака
vec2 mark(vec2 p){ float e = fwidth(p.x)*.9; vec2 q = vec2(abs(p.x), p.y); float s = q.x-(q.y+.5)*.5, w = .17; float k = smoothstep(w+e, w-e, abs(s-.02))*smoothstep(.5+e,.5-e,abs(p.y)); return vec2(k, step(0., p.x)); }
void main(){
  vec3 L = vec3(texture(uDay, vUv).r, texture(uGlow, vUv).r, texture(uDark, vUv).r); L *= L*vec3(2.6, 1.2, 1.6);
  vec3 light = L.x*vec3(1.,.992,.985)*(1.-uNight) + L.y*uTint + L.z*vec3(.34,.52,.86)*.50*uNight;
  vec3 n = normalize(vN), v = normalize(uEye-vP), c; float a = 1.;
  if(vM < .5){
    vec2 q = vec2(vLoc.x*16.6, vLoc.y*6.5); float side = step(n.y, .6);
    float grain = noise(q*vec2(9.,140.))*.5+noise(q*vec2(30.,420.))*.5;
    c = mix(vec3(.700,.680,.688), vec3(.40,.375,.385), side)*(.975+.05*grain)*light;
    c *= 1.-uShade.w*exp(-dot(vP.xz-uShade.xy, vP.xz-uShade.xy)/(uShade.z*uShade.z));
    // слева и снизу стол растворяется в странице
    vec2 e = gl_FragCoord.xy/uPx; a = smoothstep(.0,.21,e.x)*smoothstep(.0,.12,e.y);
  } else if(vM < 1.5){
    c = vec3(.090,.094,.106)*light;
    if(vN.z > .5 && vP.y > 1.02 && vP.y < 1.2){ vec3 q = vP-${f3(screenPoint([0, -SCREEN.h / 2 - .115, 0]))}; vec2 m = mark(vec2(dot(q, ${f3([Math.cos(SCREEN.yaw), 0, -Math.sin(SCREEN.yaw)])}), q.y)/.085); c = mix(c, vec3(.42,.46,.50)*light, m.x*.8); }
  }
  else if(vM < 2.5){
    c = vec3(.112,.115,.122)*light; vec3 q = vP-${f3(MUG)};
    if(q.z > 0. && length(q.xz) > .36 && length(q.xz) < .43){ vec2 m = mark(vec2(q.x+.04, q.y-.41)/.36); c = mix(c, mix(vec3(.74,.86,.80), vec3(.20,.72,.18), clamp(.42-(q.y-.41)*3.2, 0., 1.))*(.62+.38*m.y)*(.42+.55*light)*mix(1.,.35,uNight), m.x); }
  } else if(vM < 3.5){ c = vec3(.80,.788,.812)*light; }
  else if(vM < 4.5){
    float id = (vM-4.)*2.04, s = abs(vLoc.y-.5)*2., side = dot(n,v) < 0. ? -1. : 1.; n *= side;
    float rib = sin((vLoc.x*15.-s*3.6)*3.1416), mid = smoothstep(.10,.03,s);
    n = normalize(n+vec3(rib*.06, rib*.03, 0.)*smoothstep(1.,.5,s));
    vec3 g = mix(vec3(.045,.132,.018), vec3(.135,.300,.036), id*.7+.3*hash(vec2(id*91.,3.))); g *= .88+.12*rib; g = mix(g, vec3(.20,.36,.10), mid*.55); g = mix(g, g*vec3(1.25,1.18,1.1), side < 0. ? .5 : 0.);
    float F = .045+.6*pow(1.-max(0., dot(n,v)), 5.);
    c = g*light*1.4 + around(reflect(-v,n))*F*1.35*clamp(.15+dot(L, vec3(.8,0.,1.4*uNight)), 0., 1.);
  } else if(vM < 5.5){ c = vec3(.085,.170,.035)*light*1.4; }
  else if(vM < 6.5){ c = vP.y < 1. ? vec3(.060,.026,.010)*light+.02*light : vec3(.055,.034,.022)*(.5+noise(vP.xz*42.))*light; }
  else {
    c = vec3(.112,.115,.120)*(.93+.14*noise(vLoc*vec2(90.,220.)))*light;
    // маленькая колонка стоит за стеклом
    if(vP.x < -3.52){ c = mix(c, vec3(1.45,1.62,1.36)*mix(1.,.05,uNight), .42); a = .72; }
  }
  o = vec4(show(c), 1.)*a;
}`;

const GLASS_VS = `#version 300 es
uniform mat4 uCam; uniform vec3 uQuad[4]; out vec2 vS; void main(){ int i = gl_VertexID; vS = vec2(i == 1 || i == 3 ? 1. : 0., i > 1 ? 1. : 0.); gl_Position = uCam*vec4(uQuad[i], 1.); }`;

// На экране настоящий сайт Profi Print: первый экран и каталог одной лентой, uPage листает её
const WORLD = `
uniform sampler2D uHome, uWorks; uniform vec3 uE; uniform float uPage, uNight;
vec3 world(vec2 p, vec2 size){
  float k = .10/uE.z; vec2 u = (p*(1.+k)-uE.xy*k)/size.x; vec2 q = vec2(clamp(u.x+.5, .0015, .9985), clamp(size.y/size.x*.5-u.y, 0., 1.)+uPage), dx = dFdx(u)*vec2(1.,1.6), dy = dFdy(u)*vec2(1.,1.6);
  vec3 a = textureGrad(uHome, vec2(q.x, min(q.y/.625, .998)), dx, dy).rgb, b = textureGrad(uWorks, vec2(q.x, clamp(q.y/.625-1., .002, .998)), dx, dy).rgb;
  return (q.y < .625 ? a : b)*mix(1., .86, uNight);
}`;
const GLASS_FS = `#version 300 es
precision highp float; in vec2 vS; out vec4 o; uniform vec2 uSize;
${NOISE}${WORLD}
void main(){
  vec2 p = (vS-.5)*uSize; vec3 c = world(p, uSize);
  // блик от окна на стекле и лёгкая тень у рамки: видно, что мир начинается за стеклом
  float g = vS.x*.55-vS.y+uE.x*.05; c += vec3(1.)*(smoothstep(-.62,-.98,g)*.085+smoothstep(-.30,-.34,g)*smoothstep(-.52,-.46,g)*.035)*(1.-uNight*.8);
  vec2 b = min(vS, 1.-vS)*uSize; c *= .72+.28*smoothstep(0.,.10,min(b.x,b.y)); c += (hash(gl_FragCoord.xy)-.5)/255.;
  o = vec4(c, 1.);
}`;

// Лента стоит на первом экране, плавно едет к каталогу, стоит там и возвращается
const glide = x => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (x * 6 - 15) + 10); };
const page = t => { t %= 17; return .6875 * (glide((t - 6) / 2) - glide((t - 14.5) / 2)); };

export async function createScene(canvas, { still = false, night = 0, base = '' } = {}) {
  const g = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: still });
  if (!g) throw new Error('webgl2');
  // Включить до сборки шейдеров: тогда видеокарта собирает их в стороне и страница не замирает
  const parallel = g.getExtension('KHR_parallel_shader_compile'), pause = () => new Promise(r => setTimeout(r, 16));
  const shader = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s; };
  const program = (vs, fs) => { const p = g.createProgram(), a = shader(g.VERTEX_SHADER, vs), b = shader(g.FRAGMENT_SHADER, fs); g.attachShader(p, a); g.attachShader(p, b); g.linkProgram(p); const u = {}; return { p, a, b, u: n => u[n] ??= g.getUniformLocation(p, n) }; };
  const picture = async src => createImageBitmap(await (await fetch(base + src)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const texture = (unit, img, format) => {
    const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t);
    g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE);
    g.texImage2D(g.TEXTURE_2D, 0, format === g.RED ? g.R8 : g.RGBA8, format, g.UNSIGNED_BYTE, img);
    if (format !== g.RED) g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, format === g.RED ? g.LINEAR : g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  };
  const desk = program(DESK_VS, DESK_FS), glass = program(GLASS_VS, GLASS_FS);
  const [day, glow, dark, home, works] = await Promise.all(['light-day', 'light-screen', 'light-night', 'profi-home', 'profi-works'].map(n => picture(`img/${n}.webp`)));
  for (const [i, img] of [day, glow, dark, home, works].entries()) { texture(i, img, i < 3 ? g.RED : g.RGBA); img.close(); await pause(); }
  if (parallel) while (![desk, glass].every(x => g.getProgramParameter(x.p, parallel.COMPLETION_STATUS_KHR))) await pause();
  for (const x of [desk, glass]) if (!g.getProgramParameter(x.p, g.LINK_STATUS)) throw new Error(g.getShaderInfoLog(x.a) + g.getShaderInfoLog(x.b) + g.getProgramInfoLog(x.p));

  const m = buildDesk(), mesh = g.createVertexArray(), empty = g.createVertexArray();
  g.bindVertexArray(mesh);
  [[m.pos, 3], [m.nor, 3], [m.uv, 2], [m.loc, 2], [m.mat, 1]].forEach(([data, n], i) => { g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW); g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 0, 0); });
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, m.idx, g.STATIC_DRAW);

  // Экран: углы и собственные оси, чтобы перевести глаз в его координаты
  const [hw, hh] = [SCREEN.w / 2, SCREEN.h / 2], quad = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => screenPoint([x * hw, y * hh, .004]));
  const o = screenPoint([0, 0, 0]), axis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(a => screenPoint(a).map((x, i) => x - o[i]));
  const local = e => axis.map(a => a.reduce((s, x, i) => s + x * (e[i] - o[i]), 0));
  const cam = new Float32Array(16);
  const s = { eye: [...VIEW.eye], night, time: 0, wind: .012, shade: [0, 0, 1, 0] };

  // Глаз сдвигается, а плоскость монитора остаётся на месте кадра
  const look = () => {
    const [x, y, z] = s.eye, f = 2 * VIEW.focus, fy = f * VIEW.aspect, sx = (x - VIEW.eye[0]) / (z - FOCUS_Z), sy = (y - VIEW.eye[1]) / (z - FOCUS_Z), h = 1 - 2 * VIEW.horizon;
    cam.set([f, 0, 0, 0, 0, fy, 0, 0, -f * sx, -fy * sy - h, -(FAR + NEAR) / (FAR - NEAR), -1, f * (-x + sx * z), fy * (-y + sy * z) + h * z, z * (FAR + NEAR) / (FAR - NEAR) - 2 * FAR * NEAR / (FAR - NEAR), z]);
  };
  // Точка сцены → доли кадра
  const project = ([x, y, z]) => { const w = cam[3] * x + cam[7] * y + cam[11] * z + cam[15]; return [(cam[0] * x + cam[4] * y + cam[8] * z + cam[12]) / w * .5 + .5, .5 - (cam[1] * x + cam[5] * y + cam[9] * z + cam[13]) / w * .5, w]; };

  g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.enable(g.DEPTH_TEST); g.clearColor(0, 0, 0, 0);
  const render = () => {
    look(); g.viewport(0, 0, canvas.width, canvas.height); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    g.useProgram(desk.p); g.bindVertexArray(mesh); g.uniformMatrix4fv(desk.u('uCam'), false, cam); g.uniform3fv(desk.u('uEye'), s.eye); g.uniform1i(desk.u('uDay'), 0); g.uniform1i(desk.u('uGlow'), 1); g.uniform1i(desk.u('uDark'), 2);
    g.uniform1f(desk.u('uNight'), s.night); g.uniform2f(desk.u('uWind'), s.time, s.wind); g.uniform4fv(desk.u('uShade'), s.shade); g.uniform2f(desk.u('uPx'), canvas.width, canvas.height);
    const k = s.night; g.uniform3f(desk.u('uTint'), .50 + .55 * k, .44 + .36 * k, .48 + .34 * k);
    g.drawElements(g.TRIANGLES, m.idx.length, g.UNSIGNED_INT, 0);
    g.useProgram(glass.p); g.bindVertexArray(empty); g.uniformMatrix4fv(glass.u('uCam'), false, cam); g.uniform3fv(glass.u('uQuad'), quad.flat()); g.uniform2f(glass.u('uSize'), SCREEN.w, SCREEN.h); g.uniform1i(glass.u('uHome'), 3); g.uniform1i(glass.u('uWorks'), 4);
    g.uniform3fv(glass.u('uE'), local(s.eye)); g.uniform1f(glass.u('uPage'), page(s.time)); g.uniform1f(glass.u('uNight'), s.night);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  };
  look();
  // Точка, которую видно в месте x, y экрана на глубине d за стеклом (отрицательная глубина перед стеклом)
  const far = local(VIEW.eye), world = ([x, y, d]) => { const k = d / far[2]; return screenPoint([x * (1 + k) - far[0] * k, y * (1 + k) - far[1] * k, -d]); };
  return { state: s, render, project, world, glass: { o, n: axis[2] }, quad: () => [quad[0], quad[1], quad[3], quad[2]].map(project) };
}
