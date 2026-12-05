/* 第 6 幕「释 · 使用方法」暖象牙影棚 3D 透视次抛瓶层（仅位于 film-ai/，只读复用 ../film/assets/ 下的 3D 模型与 Three.js）。
   在 s7 → s5（57.25s–70.35s）无缝叠盖原视频实拍片段，以暖金象牙光影衔接前后 AI 画面，彻底消除实拍画质断层与字幕穿帮。 */
window.SEG7_3D = (function () {
  'use strict';
  const F = window.FILM, THREE = window.THREE, T3X = window.T3X;
  if (!F || !THREE || !T3X || !window.FILM_AMP) {
    return { build: () => Promise.resolve(), render: () => {}, ready: () => false };
  }

  const FPS = F.fps, W = 1920, H = 1080;
  const K = {};
  for (const k in F.cueFrames) K[k] = F.cueFrames[k] / FPS;
  K.ringGrip = K.s7 + 0.6;
  K.shake3 = K.shake2;
  K.powderHit = K.pressBottom + 1.45;
  const T0 = K.s7, END = K.s5;
  const A_SCALE = 1.25, MM = 0.001 * A_SCALE, CYMM = 31.8, GAP = 3.6;
  const PRESS_A = K.pressContact, PRESS_B = K.pressBottom;
  const CUT_IN = PRESS_B + 0.25;
  const SEC_OUT = K.shake2 + 0.45, SEC_CLOSE = SEC_OUT + 0.35;
  const SNAP_SHOT = SEC_CLOSE + 0.1;
  const DROP_SHOT = K.snap + 0.55;
  const TAB_A = 0.05;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sat = (v) => clamp(v, 0, 1);
  const smooth = (a, b, x) => { const u = sat((x - a) / (b - a)); return u * u * (3 - 2 * u); };
  const inOut = (x) => 0.5 - 0.5 * Math.cos(Math.PI * sat(x));
  const out3 = (x) => 1 - Math.pow(1 - sat(x), 3);
  const lerp = (a, b, k) => a + (b - a) * k;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const lerpV = (a, b, k) => a.clone().lerp(b, k);
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a += 0x6D2B79F5;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pressDepth(t) {
    if (t <= PRESS_A) return 0;
    if (t >= PRESS_B) return 1;
    const k = (t - PRESS_A) / (PRESS_B - PRESS_A);
    return 0.88 * inOut(Math.min(k / 0.92, 1)) + 0.12 * Math.pow(sat((k - 0.92) / 0.08), 2);
  }

  function orient(axisDir, frontDir) {
    const Y = axisDir.clone().normalize();
    const Z = frontDir.clone().sub(Y.clone().multiplyScalar(frontDir.dot(Y))).normalize();
    const X = Y.clone().cross(Z);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  }
  // 按官方教程：安瓶竖直、银色尾盖朝下，略带透视倾角
  const Q_DIAG = orient(V(-0.12, 1, 0.1), V(0.22, 0, 1));
  const Q_STAND = orient(V(0, 1, 0), V(0, 0, 1));
  const Q_POUR = orient(V(0.35, -1, 0.1), V(0, 0, 1));
  const PRESS_DIR = V(0.05, -0.012, 0.12).normalize(), PRESS_D = 0.085 * 1.08;

  // 暖象牙/香槟光影背景 shader（衔接 AI 宣传片暖白美学）
  const quadVS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  // 背景直接采样底层影片（AI 生成的早春虚焦背景板），保证三维安瓶与实拍光影同源
  const bgFS = `
    uniform sampler2D uTex; uniform float uLift, uSeed; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
    void main(){
      vec3 c = texture2D(uTex, vUv).rgb;
      vec2 p = (vUv - vec2(0.64, 0.50)) * vec2(1.55, 1.0);
      float spot = exp(-dot(p, p) * 1.35);
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, vec3(l), 0.45 * uLift);
      c = mix(c, vec3(0.985, 0.972, 0.948), (0.55 + 0.2 * spot) * uLift);
      c += (h(gl_FragCoord.xy) - 0.5) * 0.006;
      gl_FragColor = vec4(c, 1.0);
    }`;
  const flashFS = `
    uniform vec2 uC; uniform float uA, uR; varying vec2 vUv;
    void main(){
      vec2 p = (vUv - uC) * vec2(1.7778, 1.0);
      float d = length(p) / uR;
      float g = exp(-d * d * 2.5) + 0.35 * exp(-pow((d - 1.0) * 6.0, 2.0));
      gl_FragColor = vec4(vec3(1.0, 0.94, 0.80) * g * uA, 1.0);
    }`;

  let isReady = false;
  let host, renderer, scene, cam, bgScene, bgMat, vidTex, ovScene, ovCam, flashMat;
  let arrowSvg, arrowG, ampG, off, model, base, head, headPivot, ringG, ringHalves, ringSlit;
  let body, cake, sealL, sealR, liqCapMat, liqMat, cloudMats = [], grains;
  let drop, dropMat, sDrop, satMat, bead, beadMat, thread, threadMat;
  const P1 = new THREE.Plane(), P2 = new THREE.Plane(), P3 = new THREE.Plane();

  const ampW = (x, y, z) => ampG.localToWorld(V(x * MM, (y - CYMM) * MM, z * MM));
  const proj = (v) => { const p = v.clone().project(cam); return [(p.x * 0.5 + 0.5) * W, (0.5 - p.y * 0.5) * H, p.z]; };

  async function build() {
    host = document.getElementById('s7-3d');
    if (!host) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      host.textContent = '';
      host.appendChild(canvas);

      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(1);
      renderer.setSize(W, H, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.96;
      renderer.autoClear = false;
      renderer.localClippingEnabled = true;

      const vc = document.createElement('canvas'); vc.width = W; vc.height = H;
      vidTex = new THREE.CanvasTexture(vc);
      vidTex.userData.src = document.getElementById('film');
      vidTex.colorSpace = THREE.NoColorSpace;
      vidTex.minFilter = vidTex.magFilter = THREE.LinearFilter;
      vidTex.generateMipmaps = false;
      bgMat = new THREE.ShaderMaterial({
        uniforms: { uTex: { value: vidTex }, uLift: { value: 0 }, uSeed: { value: 0 } },
        vertexShader: quadVS, fragmentShader: bgFS, depthTest: false, depthWrite: false
      });
      bgScene = new THREE.Scene();
      bgScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat));

      ovScene = new THREE.Scene();
      ovCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
      flashMat = new THREE.ShaderMaterial({
        uniforms: { uC: { value: new THREE.Vector2(0.5, 0.5) }, uA: { value: 0 }, uR: { value: 0.2 } },
        vertexShader: quadVS, fragmentShader: flashFS,
        blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true
      });
      ovScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), flashMat));

      scene = new THREE.Scene();
      cam = new THREE.PerspectiveCamera(30, W / H, 0.004, 20);

      // 只读复用 ../film/assets/env/studio.hdr 与 ampoule.glb
      const pm = new THREE.PMREMGenerator(renderer);
      const hdr = await new T3X.HDRLoader().loadAsync('../film/assets/env/studio.hdr');
      scene.environment = pm.fromEquirectangular(hdr).texture;
      hdr.dispose(); pm.dispose();
      scene.environmentIntensity = 0.95;

      // 浅色影棚三点布光：强化瓶身轮廓与金属尾盖层次
      scene.add(new THREE.HemisphereLight(0xfffaf2, 0xcabaa4, 0.85));
      const key = new THREE.DirectionalLight(0xfff6e8, 2.0);
      key.position.set(-0.6, 1.1, 0.9); scene.add(key);
      const rim = new THREE.DirectionalLight(0xd8e2ee, 1.45);
      rim.position.set(0.8, 0.5, -1.0); scene.add(rim);
      const fill = new THREE.DirectionalLight(0xe2d2be, 0.75);
      fill.position.set(-0.9, -0.4, 0.5); scene.add(fill);

      const loader = new T3X.GLTFLoader().setMeshoptDecoder(T3X.MeshoptDecoder);
      const gA = await loader.loadAsync('../film/assets/models/ampoule.glb');

      const NS = 'http://www.w3.org/2000/svg';
      arrowSvg = document.createElementNS(NS, 'svg');
      arrowSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      arrowSvg.setAttribute('class', 's7-arrow');
      host.appendChild(arrowSvg);
      arrowG = document.createElementNS(NS, 'g');
      arrowSvg.appendChild(arrowG);
      for (let i = 0; i < 3; i++) {
        const pth = document.createElementNS(NS, 'path');
        pth.setAttribute('d', 'M-26 -16 L0 0 L-26 16');
        pth.setAttribute('transform', `translate(${-i * 26} 0)`);
        arrowG.appendChild(pth);
      }

      ampG = new THREE.Group(); scene.add(ampG);
      off = new THREE.Group(); off.position.y = -CYMM * MM; ampG.add(off);
      model = gA.scene; window.FILM_AMP.apply(model); model.scale.multiplyScalar(A_SCALE); off.add(model);

      const meshes = [];
      model.traverse((o) => { if (o.isMesh) meshes.push(o); });
      for (const o of meshes) {
        o.frustumCulled = false;
        if (/inner_essence/i.test(o.name)) { o.visible = false; continue; }
        o.material = o.material.clone();
        o.material.clippingPlanes = [P1, P2];
        o.material.clipIntersection = true;
        o.material.side = THREE.DoubleSide;
        // 浅色背景下微调磨砂壳对比，使外轮廓与剖面内壁层次更清晰
        o.material.onBeforeCompile = (sh) => {
          sh.fragmentShader = sh.fragmentShader.replace(
            '#include <color_fragment>',
            '#include <color_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb *= 0.68;'
          );
        };
        o.material.customProgramCacheKey = () => 's7-ai-shell';
      }

      const find = (re) => meshes.find((o) => re.test(o.name));
      base = find(/push_base/i);
      const headM = find(/tapered_head/i);
      headPivot = new THREE.Group(); headPivot.position.set(0, 40.4, 0); headM.parent.add(headPivot);
      head = new THREE.Group(); head.position.set(0, -40.4, 0); headPivot.add(head); head.add(headM);

      body = new THREE.Group(); body.scale.setScalar(MM); off.add(body);
      const cut = (m) => { m.clippingPlanes = [P1, P2]; m.clipIntersection = true; return m; };
      const cap = (m) => { m.clippingPlanes = [P3]; m.side = THREE.DoubleSide; return m; };

      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(4.75, 4.75, GAP + 1.2, 64, 1, true),
        cut(new THREE.MeshStandardMaterial({ color: 0xf2f1ee, roughness: 0.38, metalness: 0, side: THREE.DoubleSide }))
      );
      sleeve.position.y = 7.6 - (GAP + 1.2) / 2;
      body.add(sleeve);
      // 中间连接段与上方瓶身同为磨砂材质（官方实物）
      const shellM = find(/reservoir_shell/i), cartM = find(/lower_cartridge/i);
      if (shellM && cartM) { cartM.material = shellM.material.clone(); cut(cartM.material); }
      if (shellM) { sleeve.material = cut(shellM.material.clone()); sleeve.material.side = THREE.DoubleSide; }

      // 安全拉环
      ringG = new THREE.Group(); body.add(ringG);
      const ringMat = new THREE.MeshStandardMaterial({ color: 0xf6f5f1, roughness: 0.4, metalness: 0, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
      const R_IN = 5.62, R_OUT = 5.9, NOTCH_W = 0.45, NOTCH_D = 0.14, SLIT = 0.06;
      const rOut = (phi) => {
        const d = Math.atan2(Math.sin(phi - TAB_A), Math.cos(phi - TAB_A));
        const k = Math.abs(d) < NOTCH_W ? 0.5 + 0.5 * Math.cos(Math.PI * d / NOTCH_W) : 0;
        return R_OUT - NOTCH_D * k;
      };
      const halfShape = (p0, p1) => {
        const sh = new THREE.Shape(), n = 90, P = (r, f) => [r * Math.cos(f), -r * Math.sin(f)];
        sh.moveTo(...P(R_IN, p0));
        for (let i = 0; i <= n; i++) { const f = p0 + (p1 - p0) * i / n; sh.lineTo(...P(rOut(f), f)); }
        for (let i = n; i >= 0; i--) { const f = p0 + (p1 - p0) * i / n; sh.lineTo(...P(R_IN, f)); }
        return sh;
      };
      const HINGE = TAB_A + Math.PI, hx = 5.27 * Math.cos(HINGE), hz = 5.27 * Math.sin(HINGE);
      ringHalves = [[TAB_A + SLIT, HINGE - 0.01], [HINGE + 0.01, TAB_A + 2 * Math.PI - SLIT]].map(([p0, p1], i) => {
        const g = new THREE.ExtrudeGeometry(halfShape(p0, p1), { depth: GAP - 0.24, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.06, bevelSegments: 1, curveSegments: 8 });
        const m = new THREE.Mesh(g, ringMat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(-hx, 7.6 - GAP + 0.12, -hz);
        const piv = new THREE.Group(); piv.position.set(hx, 0, hz); piv.add(m); ringG.add(piv);
        piv.userData.dir = i ? -1 : 1;
        return piv;
      });
      ringSlit = new THREE.Mesh(new THREE.BoxGeometry(0.9, GAP - 0.1, 0.16), new THREE.MeshBasicMaterial({ color: 0xb9b4aa }));
      ringSlit.position.set(5.2 * Math.cos(TAB_A), 7.6 - GAP / 2, 5.2 * Math.sin(TAB_A));
      ringSlit.rotation.y = -TAB_A;
      ringG.add(ringSlit);

      // 冻干粉块、封膜、精华液与剖面高亮边框（浅底优化：香槟灰内腔 + 金色切口边 + 温润粉块）
      const powderCol = 0xfaf3e6;
      cake = new THREE.Group(); body.add(cake);
      const cakeMat = new THREE.MeshStandardMaterial({ color: powderCol, roughness: 0.92, metalness: 0 });
      const cakeM = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 1, 48), cut(cakeMat)); cake.add(cakeM);
      const cakeC = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 1), cap(cakeMat.clone())); cake.add(cakeC);
      cake.userData = { m: cakeM, c: cakeC };

      const sealMat = new THREE.MeshStandardMaterial({ color: 0xd0c6b8, roughness: 0.35, metalness: 0.35, side: THREE.DoubleSide });
      const half = (sgn) => {
        const g = new THREE.Group(); g.position.set(sgn * 5.0, 7.4, 0);
        const m = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.4, 9.6), cut(sealMat.clone()));
        m.position.x = -sgn * 2.5; g.add(m); body.add(g); return g;
      };
      sealL = half(-1); sealR = half(1);

      liqMat = cut(new THREE.MeshPhysicalMaterial({ color: 0xe6edf2, roughness: 0.06, transmission: 0.92, thickness: 9, ior: 1.33, transparent: true }));
      body.add(new THREE.Mesh(window.FILM_AMP.innerLathe(14.6, 40.2, 0.7, 64), liqMat));

      liqCapMat = cap(new THREE.MeshStandardMaterial({
        color: 0xb6cad8, roughness: 0.14, metalness: 0,
        emissive: 0xdbe6ee, emissiveIntensity: 0.16,
        transparent: true, opacity: 0.48, depthWrite: false
      }));
      body.add(new THREE.Mesh(window.FILM_AMP.sectionGeometry(14.6, 40.2, 0.7), liqCapMat));

      const men = new THREE.Mesh(
        new THREE.PlaneGeometry(9.6, 0.35),
        cap(new THREE.MeshBasicMaterial({ color: 0xb8894a, transparent: true, opacity: 0.72 }))
      );
      men.position.y = 14.75; body.add(men);

      const rimMat = cap(new THREE.MeshBasicMaterial({ color: 0xb8894a, transparent: true, opacity: 0.9, toneMapped: false }));
      for (const [x, y0, y1] of [[5.5, 0.4, 7.6], [5.4, 7.6, 14.18], [-5.5, 0.4, 7.6], [-5.4, 7.6, 14.18]]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, y1 - y0), rimMat);
        m.position.set(x, (y0 + y1) / 2, 0.01); body.add(m);
      }
      for (const sd of [1, -1]) {
        const m = new THREE.Mesh(window.FILM_AMP.rimGeometry(14.0, window.FILM_AMP.NECK, 0.42, sd), rimMat);
        m.position.z = 0.01; body.add(m);
      }

      const back = new THREE.Mesh(
        new THREE.PlaneGeometry(9.2, 33),
        cap(new THREE.MeshBasicMaterial({ color: 0x8a7d6d, transparent: true, opacity: 0.26, depthWrite: false }))
      );
      back.position.set(0, 23.8, -1.6); body.add(back);

      // 溶解云雾
      const cloudFS = `uniform float uA, uSeed; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){ vec2 p = vUv - .5; float r = length(p * vec2(1., .6)) * 2.;
          float v = n(vUv * 6. + uSeed) * .6 + n(vUv * 13. - uSeed) * .4;
          float a = smoothstep(1., .2, r) * smoothstep(.25, .75, v) * uA; gl_FragColor = vec4(vec3(1.0, .96, .88), a); }`;
      for (let i = 0; i < 3; i++) {
        const m = new THREE.ShaderMaterial({
          uniforms: { uA: { value: 0 }, uSeed: { value: i * 3.1 } },
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: cloudFS, transparent: true, depthWrite: false, clippingPlanes: [P3], side: THREE.DoubleSide
        });
        const q = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 12), m);
        q.position.set(0, 20, 0.05 + i * 0.02); q.renderOrder = 4; body.add(q);
        cloudMats.push(m);
      }

      // 下落冻干微粒
      const rand = rng(7071), N = 520, gGeo = new THREE.IcosahedronGeometry(1, 0);
      grains = new THREE.InstancedMesh(
        gGeo,
        new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.82, metalness: 0, emissive: 0xd9b884, emissiveIntensity: 0.22 }),
        N
      );
      grains.frustumCulled = false; grains.renderOrder = 5; body.add(grains);
      grains.userData.g = [];
      for (let i = 0; i < N; i++) {
        const r = 4.3 * Math.sqrt(rand()), th = rand() * Math.PI * 2, y0 = 1.2 + rand() * 5.6;
        const big = i < 40;
        const ta = big ? K.powderHit - rand() * 0.12 : lerp(CUT_IN + 0.9, K.powderHit, Math.pow(rand(), 0.55));
        grains.userData.g.push({
          x: r * Math.cos(th), z: r * Math.sin(th) * 0.35 + 0.4, y0,
          s: big ? 0.55 + rand() * 0.5 : 0.18 + rand() * 0.32, ta,
          dx: (rand() - 0.5) * 7, dz: (rand() - 0.5) * 1.5, sink: 1.5 + rand() * 3.5,
          rx: rand() * 6, ry: rand() * 6
        });
      }

      // 浅色影棚下高通透香槟金液滴 shader
      dropMat = new THREE.ShaderMaterial({
        uniforms: { uNeck: { value: 0 }, uL: { value: 1.6 }, uA: { value: 1 } },
        transparent: true, depthWrite: false,
        vertexShader: `uniform float uNeck, uL; varying vec3 vW, vN;
          vec3 df(vec3 p) { float h = smoothstep(-0.25, 1.0, p.y); h *= h; float k = mix(1.0, 0.34, uNeck * h);
            return vec3(p.x * k, p.y + uNeck * uL * h * h, p.z * k); }
          void main() { vec3 n = normalize(position), t1 = normalize(abs(n.y) > 0.99 ? cross(n, vec3(1., 0., 0.)) : cross(n, vec3(0., 1., 0.))), t2 = cross(n, t1);
            vec4 q = modelMatrix * vec4(df(n), 1.), a = modelMatrix * vec4(df(normalize(n + 0.02 * t1)), 1.), b = modelMatrix * vec4(df(normalize(n + 0.02 * t2)), 1.);
            vN = normalize(cross(a.xyz - q.xyz, b.xyz - q.xyz)); vW = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }`,
        fragmentShader: `uniform float uA; varying vec3 vW, vN;
          void main() { vec3 V = normalize(cameraPosition - vW), N = normalize(vN); if (dot(N, V) < 0.) N = -N;
            float c = clamp(dot(N, V), 0., 1.), F = 0.06 + 0.94 * pow(1. - c, 2.2);
            vec3 R = reflect(-V, N);
            float spec = pow(max(dot(R, normalize(vec3(-0.45, 0.8, 0.55))), 0.), 64.) * 1.45 + pow(max(dot(R, normalize(vec3(0.7, 0.35, 0.6))), 0.), 20.) * 0.35;
            float caust = smoothstep(0.1, -0.9, N.y) * smoothstep(0.15, 0.75, c) * 0.55;
            vec3 body = mix(vec3(0.68, 0.56, 0.42), vec3(0.95, 0.88, 0.74), c);
            vec3 col = body * (0.62 + 0.25 * c) + vec3(1.0, 0.95, 0.84) * caust + vec3(1.0, 0.99, 0.96) * spec;
            gl_FragColor = vec4(col, clamp(0.32 + 0.56 * F + caust * 0.25 + spec, 0., 0.96) * uA); }`
      });
      drop = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 54), dropMat); drop.frustumCulled = false; drop.renderOrder = 5; scene.add(drop);
      satMat = dropMat.clone(); sDrop = new THREE.Mesh(drop.geometry, satMat); sDrop.frustumCulled = false; sDrop.renderOrder = 5; scene.add(sDrop);
      beadMat = dropMat.clone(); bead = new THREE.Mesh(drop.geometry, beadMat); bead.frustumCulled = false; bead.renderOrder = 5; scene.add(bead);
      threadMat = dropMat.clone(); threadMat.uniforms.uNeck.value = 0;
      thread = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true), threadMat);
      thread.frustumCulled = false; thread.renderOrder = 5; thread.visible = false; scene.add(thread);

      renderer.compile(scene, cam);
      isReady = true;
    } catch (err) {
      console.warn('SEG7_3D fallback to video:', err);
      isReady = false;
    }
  }

  function ampPose(t) {
    let q, p;
    if (t < CUT_IN) {
      q = Q_DIAG.clone();
      p = V(0, 0.01 + 0.004 * Math.sin((t - T0) * 1.3), 0);
    } else if (t < SNAP_SHOT) {
      q = Q_DIAG.clone();
      p = V(0, 0.01 + 0.004 * Math.sin((t - T0) * 1.3), 0);
      let a = 0;
      for (const s of [K.shake1, K.shake2, K.shake3]) {
        const d = t - s;
        if (d > 0 && d < 1.0) a += 0.2 * Math.sin(d * Math.PI * 2 / 0.42) * Math.exp(-d * 4.2);
      }
      q = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a * 0.8).multiply(q);
      p.x += -Math.sin(a) * 0.012; p.y += Math.sin(a) * 0.006;
    } else if (t < DROP_SHOT) {
      q = Q_STAND.clone(); p = V(0, 0, 0);
    } else {
      q = Q_STAND.clone().slerp(Q_POUR, inOut((t - DROP_SHOT) / 0.5));
      p = V(0, 0.022, 0);
    }
    return { q, p };
  }

  function camAt(t) {
    if (t < CUT_IN) {
      const k0 = inOut((t - T0) / 1.3);
      const wT = ampW(0, 16, 0), wP = wT.clone().add(V(0.03, 0.05, 0.24));
      const sT = ampW(0, 27, 0), sP = sT.clone().add(V(0.01, 0.015, 0.3));
      let tgt = lerpV(sT, wT, k0), pos = lerpV(sP, wP, k0);
      const kr = inOut((t - (T0 + 0.45)) / 1.1), rT = ampW(0, 6.4, 0), rP = rT.clone().add(V(0.012, 0.055, 0.115));
      tgt = lerpV(tgt, rT, kr); pos = lerpV(pos, rP, kr);
      const kc = inOut((t - (K.ringOff + 0.3)) / 1.8);
      const cT = ampW(0, 6, 0), cP = cT.clone().add(V(0.05, 0.06, 0.16));
      tgt = lerpV(tgt, cT, kc); pos = lerpV(pos, cP, kc);
      const kp = inOut((t - (PRESS_A - 0.7)) / 0.95);
      const pT = ampW(0, 1.0, 0), pP = pT.clone().add(PRESS_DIR.clone().multiplyScalar(PRESS_D));
      return { pos: lerpV(pos, pP, kp), tgt: lerpV(tgt, pT, kp) };
    }
    if (t < SNAP_SHOT) {
      const k = inOut((t - (CUT_IN + 0.15)) / (K.powderHit - 0.2 - CUT_IN));
      const k2 = inOut((t - K.powderHit) / 1.6);
      const tgt = ampW(0, lerp(1.0, 11, k) + 13 * k2, 0);
      return { pos: tgt.clone().add(PRESS_DIR.clone().multiplyScalar(PRESS_D * lerp(1, 1.45, k) * lerp(1, 1.75, k2))), tgt };
    }
    if (t < DROP_SHOT) {
      const tgt = ampW(0, 38, 0);
      return { pos: tgt.clone().add(V(0.0, 0.04, 0.27)), tgt };
    }
    const kd = inOut((t - DROP_SHOT) / (K.dropLand - DROP_SHOT));
    // 液滴脱落后镜头下摇并拉远，瓶口与下落液滴同框，避免画面只剩瓶尖
    const kb = inOut((t - K.dropLand) / (END - K.dropLand));
    const tgt = ampW(0, 40.6, 0).add(V(0, lerp(0.012, -0.006, kd) - 0.045 * kb, 0));
    return { pos: tgt.clone().add(V(0.02, 0.03, 0.38).multiplyScalar(lerp(1, 0.36, kd) * lerp(1, 2.3, kb))), tgt };
  }

  function render(t) {
    if (!isReady || !host) return;
    const vis = smooth(T0 - 0.25, T0 + 0.2, t) * (1 - smooth(END - 0.35, END + 0.15, t));
    host.style.opacity = vis.toFixed(3);
    host.style.visibility = vis > 0.002 ? 'visible' : 'hidden';
    if (vis <= 0.002) return;

    const tc = clamp(t, T0, END - 1e-4);
    const ap = ampPose(tc);
    ampG.position.copy(ap.p); ampG.quaternion.copy(ap.q); ampG.updateMatrixWorld(true);

    const pd = pressDepth(tc);
    base.position.y = -GAP + GAP * pd;

    // 一撕：整圈白色保护环从凹口撑开，整体从细杆上拉下并离场（银色尾盖保留，下一步再推）
    const rk = sat((tc - (K.ringOff - 0.15)) / 1.25);
    ringG.visible = rk < 1;
    ringG.position.set(0, 0, 0); ringG.rotation.set(0, 0, 0); ringG.scale.setScalar(1);
    const open = smooth(K.ringOff - 0.9, K.ringOff - 0.15, tc) * 0.55;
    for (const h of ringHalves) h.rotation.y = -h.userData.dir * open;
    ringSlit.visible = open < 0.08;
    if (rk > 0 && rk < 1) {
      const e = inOut(rk), dx = -Math.cos(TAB_A), dz = -Math.sin(TAB_A), f = smooth(0.45, 1, rk);
      ringG.position.set(dx * 34 * e, -9 * f * f, dz * 34 * e + 6 * f);
      ringG.rotation.set(0.5 * f, 0, -0.35 * f);
    }

    const ck = tc >= CUT_IN - 0.15 && tc < SEC_CLOSE
      ? inOut((tc - (CUT_IN - 0.15)) / 0.5) * (1 - inOut((tc - SEC_OUT) / (SEC_CLOSE - SEC_OUT)))
      : 0;
    const R_CUT = 5.6 * MM, sx = ck > 0.001 ? lerp(-R_CUT, R_CUT, ck) : -1e3;
    P1.set(V(0, 0, -1), 0).applyMatrix4(ampG.matrixWorld);
    P2.set(V(1, 0, 0), -sx).applyMatrix4(ampG.matrixWorld);
    P3.set(V(-1, 0, 0), sx).applyMatrix4(ampG.matrixWorld);
    const inSec = ck > 0.001;

    const c = camAt(tc);
    cam.position.copy(c.pos); cam.lookAt(c.tgt); cam.updateMatrixWorld();
    const vx = -400 * smooth(T0, T0 + 1.1, tc);
    if (vx) cam.setViewOffset(W, H, vx, 0, W, H); else cam.clearViewOffset();
    cam.updateProjectionMatrix();

    const sk = smooth(K.snap - 0.06, K.snap + 0.12, tc), sa = sat((tc - K.snap - 0.1) / 0.5);
    headPivot.rotation.z = -0.5 * sk - 0.8 * sa;
    headPivot.position.set(lerp(0, 18, sa * sa), 40.4 + lerp(0, 12, sa), 0);
    headPivot.visible = tc < DROP_SHOT;
    ampG.updateMatrixWorld(true);

    const relA = CUT_IN + 0.2;
    const left = 1 - smooth(relA, K.powderHit - 0.35, tc);
    const cy0 = 1.0, cy1 = 1.0 + 5.8 * left;
    cake.visible = left > 0.01;
    cake.position.y = (cy0 + cy1) / 2 + base.position.y;
    cake.userData.m.scale.y = cy1 - cy0;
    cake.userData.c.scale.y = cy1 - cy0;

    const seal = smooth(PRESS_B - 0.05, PRESS_B + 0.5, tc);
    sealL.rotation.z = -seal * 1.25; sealR.rotation.z = seal * 1.25;
    sealL.visible = sealR.visible = inSec;

    const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), SV = V(1, 1, 1), PV = V(0, 0, 0);
    const SURF = 14.75, G = 9;
    grains.userData.g.forEach((g, i) => {
      const fall = Math.sqrt(2 * (SURF - g.y0) / G), ti = g.ta - fall;
      let y = g.y0, x = g.x, z = g.z, s = g.s;
      if (tc > ti && tc < g.ta) {
        const k = (tc - ti) / fall; y = g.y0 + (SURF - g.y0) * (1 - (1 - k) * (1 - k));
      } else if (tc >= g.ta) {
        const d = tc - g.ta;
        y = SURF + g.sink * (1 - Math.exp(-d * 0.8)) * 2.2 + 3 * sat(d / 4);
        x += g.dx * (1 - Math.exp(-d * 0.7)); z += g.dz * (1 - Math.exp(-d * 0.7));
        s *= 1 - smooth(0.3, 2.0, d) * (0.3 + 0.7 * smooth(K.shake1 - 0.2, K.shake2 + 0.5, tc));
      }
      if (tc < ti) { y = g.y0 + base.position.y; if (y > cy1 + 0.2 + base.position.y) s = 0; }
      SV.setScalar(Math.max(s, 1e-4));
      PV.set(x, y, z);
      E.set(g.rx + tc * 0.8, g.ry + tc * 0.5, 0); Q.setFromEuler(E);
      grains.setMatrixAt(i, M4.compose(PV, Q, SV));
    });
    grains.instanceMatrix.needsUpdate = true;
    grains.visible = inSec;

    const mixK = smooth(K.shake1, K.shake2 + 0.5, tc);
    const bloom = smooth(K.powderHit - 0.2, K.powderHit + 0.5, tc);
    cloudMats.forEach((m, i) => {
      m.uniforms.uA.value = 0.62 * bloom * (1 - 0.65 * mixK);
      m.uniforms.uSeed.value = i * 3.1 + tc * (0.2 + mixK * 2);
    });
    liqCapMat.color.setRGB(lerp(0.71, 0.88, mixK), lerp(0.79, 0.84, mixK), lerp(0.85, 0.76, mixK));
    liqCapMat.opacity = lerp(0.32, 0.48, mixK);

    // 滴落精华液滴
    drop.visible = false; sDrop.visible = false; bead.visible = false; thread.visible = false;
    dropMat.uniforms.uA.value = 1;
    const DR = 0.003;
    if (tc >= DROP_SHOT) {
      const mouth = ampW(0, 40.6, 0), tGrow = DROP_SHOT + 0.3, tDet = K.dropLand, OOZE = 0.85;
      const sag = (tt) => 3.2 * DR * Math.pow(smooth(tDet - OOZE, tDet, tt), 1.6);
      const hang = (s, nk) => s * (1 + nk * 0.9) * 0.92;
      if (tc < tDet) {
        const k = smooth(tGrow, tDet - OOZE, tc), nk = smooth(tDet - OOZE - 0.3, tDet - 0.2, tc);
        const s0 = DR * (0.35 + 0.65 * k);
        const wob = (1 + 0.03 * Math.sin(tc * 9) * (1 - nk)) * (1 + 0.1 * k + 0.06 * nk);
        drop.visible = tc > tGrow; drop.scale.set(s0 / wob, s0 * wob, s0 / wob);
        dropMat.uniforms.uNeck.value = 0.2 + 0.7 * nk; dropMat.uniforms.uL.value = 0.5 + 0.4 * nk;
        const sg = sag(tc);
        const yTop = -hang(drop.scale.y, nk) + drop.scale.y * (1 + dropMat.uniforms.uNeck.value * dropMat.uniforms.uL.value) * 0.92 - sg;
        drop.position.copy(mouth).add(V(0, -hang(drop.scale.y, nk) - sg, 0));
        if (sg > DR * 0.05) {
          const len = Math.max(0.0001, -yTop + DR * 0.15), tr = DR * lerp(0.3, 0.1, smooth(0, 3.2 * DR, sg));
          thread.visible = true; thread.scale.set(tr, len, tr);
          thread.position.copy(mouth).add(V(0, -len / 2 + DR * 0.1, 0));
        }
      } else {
        const d = tc - tDet, y0 = -hang(DR * 1.16, 1) - sag(tDet);
        const w = Math.exp(-d * 8) * Math.cos(d * 24);
        dropMat.uniforms.uNeck.value = 0.9 * (1 - smooth(0, 0.18, d)); dropMat.uniforms.uL.value = 0.9;
        drop.visible = true; drop.scale.set(DR * (1 - 0.06 * w), DR * (1 + 0.1 * w), DR * (1 - 0.06 * w));
        drop.position.copy(mouth).add(V(0, y0 - 0.014 * d - 0.5 * 0.034 * d * d, 0));
        dropMat.uniforms.uA.value = 1 - smooth(1.6, 2.05, d);
        if (d < 0.25) {
          const yTop = y0 + DR * 1.8, len = Math.max(0.0001, (-yTop + DR * 0.15) * (1 - smooth(0, 0.14, d))), tr = DR * 0.1;
          thread.visible = len > DR * 0.05; thread.scale.set(tr, len, tr);
          thread.position.copy(mouth).add(V(0, -len / 2 + DR * 0.1, 0));
        }
        if (d < 1.6) {
          sDrop.visible = d > 0.08; satMat.uniforms.uNeck.value = 0;
          const sr = DR * 0.22 * smooth(0.08, 0.16, d) * (1 - smooth(1.2, 1.6, d));
          sDrop.scale.set(sr, sr, sr);
          sDrop.position.copy(mouth).add(V(0, y0 + DR * 2.2 - 0.009 * Math.max(0, d - 0.08) - 0.5 * 0.03 * Math.pow(Math.max(0, d - 0.08), 2), 0));
        }
        const rk2 = smooth(0.02, 0.25, d) * (1 - smooth(0.25, 0.9, d));
        bead.visible = true; beadMat.uniforms.uNeck.value = 0; beadMat.uniforms.uL.value = 0.6;
        const br = DR * 0.38 * rk2;
        bead.scale.set(br, br, br);
        bead.position.copy(mouth).add(V(0, -br * 0.75, 0));
      }
    }

    // 暖金背景与按压/掰断微光
    bgMat.uniforms.uLift.value = smooth(T0, T0 + 1.07, tc);
    bgMat.uniforms.uSeed.value = (Math.floor(tc * FPS) % 97) * 0.37;
    const fl = Math.exp(-Math.max(0, tc - PRESS_B) * 9) * (tc >= PRESS_B - 1e-6 ? 1 : 0)
      + 0.55 * Math.exp(-Math.max(0, tc - K.snap) * 10) * (tc >= K.snap ? 1 : 0);
    const fp = proj(ampW(0, tc < K.snap ? 6 : 40.5, 0));
    flashMat.uniforms.uC.value.set(fp[0] / W, 1 - fp[1] / H);
    flashMat.uniforms.uA.value = 0.38 * fl;
    flashMat.uniforms.uR.value = 0.075;

    const vEl = vidTex.userData.src;
    if (vEl && vEl.readyState >= 2) { vidTex.image.getContext('2d').drawImage(vEl, 0, 0, W, H); vidTex.needsUpdate = true; }
    renderer.clear();
    renderer.render(bgScene, cam);
    renderer.render(scene, cam);
    renderer.render(ovScene, ovCam);

    // 按压金色引导箭头
    const aA = smooth(K.ringOff + 0.7, PRESS_A - 0.1, tc) * (1 - smooth(PRESS_B + 0.1, PRESS_B + 0.45, tc));
    const pa = proj(ampW(0, base.position.y - 1.2, 0)), pb = proj(ampW(0, base.position.y + 12, 0));
    const dxs = pb[0] - pa[0], dys = pb[1] - pa[1], dl = Math.hypot(dxs, dys) || 1, ux = dxs / dl, uy = dys / dl;
    const bob = 14 * Math.sin(tc * 7) * (1 - smooth(PRESS_A - 0.2, PRESS_A, tc));
    arrowG.setAttribute('transform', `translate(${(pa[0] - ux * (36 + bob)).toFixed(1)} ${(pa[1] - uy * (36 + bob)).toFixed(1)}) rotate(${(Math.atan2(uy, ux) * 180 / Math.PI).toFixed(2)})`);
    arrowSvg.style.opacity = aA.toFixed(3);
  }

  return { build, render, ready: () => isReady };
})();
