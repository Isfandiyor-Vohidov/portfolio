// Первый экран: 3D-телефон в дыму. Пока библиотека грузится, на его месте стоит картинка img/phone.webp.
const canvas = document.querySelector('.hero canvas'), still = document.querySelector('.still');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = matchMedia('(max-width: 760px)');

if (!navigator.connection?.saveData) start().catch(() => canvas.remove());

async function start() {
  // Сначала вся страница, потом тяжёлая 3D-библиотека: на медленной сети текст не ждёт
  if (document.readyState !== 'complete') await new Promise(done => addEventListener('load', done, { once: true }));
  const THREE = await import('./lib/three.module.min.js');
  const picture = new THREE.TextureLoader().loadAsync(canvas.dataset.screen);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  scene.environment = studio();

  // Телефон
  const W = 1.62, H = W * 1125 / 520, bodyW = W + 0.13, bodyH = H + 0.13;
  const steel = new THREE.MeshStandardMaterial({ color: 0xaeb3b8, metalness: 1, roughness: 0.22 });
  const phone = new THREE.Group();
  const body = new THREE.ExtrudeGeometry(plate(bodyW, bodyH, 0.27), { depth: 0.13, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 5, curveSegments: 24 });
  body.translate(0, 0, -0.065);
  phone.add(new THREE.Mesh(body, steel));
  const frame = new THREE.Mesh(new THREE.ShapeGeometry(plate(bodyW, bodyH, 0.27), 24), new THREE.MeshBasicMaterial({ color: 0x050506 }));
  frame.position.z = 0.0915; phone.add(frame);
  const face = new THREE.ShapeGeometry(plate(W, H, 0.21), 24), p = face.attributes.position;
  for (let i = 0; i < p.count; i++) face.attributes.uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H + 0.5);
  const map = await picture;
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const screen = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  screen.position.z = 0.093; phone.add(screen);
  const shine = new THREE.Mesh(face, new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.04, transparent: true, opacity: 0.05, envMapIntensity: 3 }));
  shine.position.z = 0.096; phone.add(shine);
  for (const [y, h] of [[0.75, 0.3], [0.3, 0.5]]) {
    const key = new THREE.Mesh(new THREE.BoxGeometry(0.03, h, 0.05), steel);
    key.position.set(bodyW / 2 + 0.03, y, 0); phone.add(key);
  }

  const back = smoke(-1.4, 1, 11, 7), fore = smoke(1.1, 0.95, 8, 3.4);
  fore.position.y = -1.95;
  const all = new THREE.Group(); all.add(back, phone, fore); scene.add(all);
  const rim = new THREE.DirectionalLight(0xff9a55, 7); rim.position.set(4, 3, -2); scene.add(rim);

  // Тема: в светлой дым пастельный
  const theme = () => { for (const s of [back, fore]) s.material.uniforms.day.value = document.documentElement.dataset.theme === 'light' ? 1 : 0; };
  theme(); addEventListener('theme', () => { theme(); renderer.render(scene, camera); });

  // Кадр
  const mouse = { x: 0, y: 0 }, look = { x: 0, y: 0 };
  addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; });
  let ratio = Math.min(devicePixelRatio, narrow.matches ? 1.5 : 1.75), seen = false, id = 0, last = 0, slow = 0, pause = 0, time = 0;
  // Пока страница едет, сцена стоит: вся видеокарта отдана прокрутке
  addEventListener('scroll', () => { pause = performance.now() + 160; }, { passive: true });
  const pose = t => {
    look.x += (mouse.x - look.x) * 0.05; look.y += (mouse.y - look.y) * 0.05;
    phone.rotation.set(0.06 + look.y * 0.3, -0.42 + Math.sin(t * 0.45) * 0.09 + look.x * 0.6, 0.13);
    phone.position.y = Math.sin(t * 0.7) * 0.05;
    back.material.uniforms.t.value = t + 20; fore.material.uniforms.t.value = t + 60;
    renderer.render(scene, camera);
  };
  const tick = ms => {
    // На слабом устройстве снижаем чёткость, чтобы движение осталось плавным
    const gap = ms - last; last = ms;
    if (ms < pause) { id = seen ? requestAnimationFrame(tick) : 0; return; }
    time += Math.min(gap, 100) / 1000;
    slow = gap > 26 && gap < 200 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 25 && ratio > 0.8) { ratio *= 0.75; slow = 0; size(); }
    pose(time);
    id = seen ? requestAnimationFrame(tick) : 0;
  };
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight, far = 9.6;
    if (!w || !h) return;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.position.set(0, 0, far); camera.updateProjectionMatrix();
    // 3D-телефон встаёт ровно туда, где стоит картинка: место и размер задаёт только CSS
    const at = still.getBoundingClientRect(), box = canvas.getBoundingClientRect(), unit = Math.tan(14 * Math.PI / 180) * far * 2 / h, k = at.height * unit / 4.787;
    all.position.set((at.left + at.width / 2 - box.left - w / 2) * unit, (box.top + h / 2 - at.top - at.height / 2) * unit - 0.05 * k, 0);
    all.scale.setScalar(1.06 * k);
    if (!id) pose(0);
  };
  size();
  await renderer.compileAsync(scene, camera);
  canvas.addEventListener('webglcontextlost', () => { seen = false; document.querySelector('.hero').classList.remove('live'); });
  const resize = new ResizeObserver(size); resize.observe(canvas);
  if (!calm) {
    const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !id) { last = performance.now(); id = requestAnimationFrame(tick); } });
    watch.observe(canvas);
  }
  document.querySelector('.hero').classList.add('live');

  function plate(w, h, r) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2, q = Math.PI / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -q, 0);
    s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, q);
    s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, q, q * 2);
    s.lineTo(x, y + r); s.absarc(x + r, y + r, r, q * 2, q * 3);
    return s;
  }

  // Светящиеся панели, которые отражаются в металле
  function studio() {
    const room = new THREE.Scene(); room.background = new THREE.Color(0x050607);
    for (const [x, y, z, w, h, ...light] of [[-5, 3, -2, 1.2, 9, 7.7, 7.2, 9.9], [5, 2, -3, 1.6, 9, 16, 8, 3.9], [0, 7, 1, 6, 2, 5.2, 4.9, 4.5], [-3, -1, 7, 2, 5, 0.5, 0.4, 0.4]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...light), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    }
    const maker = new THREE.PMREMGenerator(renderer), light = maker.fromScene(room, 0.01).texture;
    maker.dispose();
    return light;
  }

  function smoke(z, power, w, h) {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, day: { value: 0 }, power: { value: power } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform float t,power,day;
        float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
        float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<${narrow.matches ? 4 : 5};i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
        void main(){
          vec2 p=u*vec2(4.2,3.),q=vec2(fbm(p+t*.04),fbm(p+vec2(5.2,1.3)-t*.03));
          float f=fbm(p+q*2.4+vec2(t*.03,-t*.05)),edge=smoothstep(1.,.15,length((u-.5)*vec2(2.,2.1)));
          // Сверху ночной фиолетовый, снизу закат
          float k=smoothstep(.78,.2,u.y+(q.x-.5)*.55-(u.x-.5)*.35);
          vec3 c=mix(vec3(.50,.40,.72),mix(vec3(1.12,.48,.46),vec3(1.38,.64,.24),smoothstep(.45,1.,k)),k);
          vec3 l=mix(vec3(.74,.66,.93),mix(vec3(1.,.74,.68),vec3(1.,.70,.44),smoothstep(.45,1.,k)),k);
          gl_FragColor=vec4(mix(c*(.34+1.05*f*f),mix(l,vec3(1.,.98,.96),smoothstep(.35,.85,f)*.75),day),smoothstep(.3,.8,f)*edge*power);
        }`,
    });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); s.position.z = z;
    return s;
  }
}
