import * as THREE from 'three'

function createAtlas(phrases) {
  const c = document.createElement('canvas')
  c.width = c.height = 2048
  const g = c.getContext('2d')
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#fff'
  phrases.slice(0, 256).forEach((p, i) => {
    let size = 44
    const font = () => (g.font = `600 ${size}px "Noto Sans", "Segoe UI", system-ui, sans-serif`)
    font()
    while (g.measureText(p.text).width > 244 && size > 12) { size -= 2; font() }
    g.fillText(p.text, (i % 8) * 256 + 128, Math.floor(i / 8) * 64 + 32)
  })
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 8
  return t
}

const vertexShader = /* glsl */`
  attribute vec3 aOpen, aClosed, aDir, aNormal, aColor;
  attribute vec4 aInfo; // gecikme, boyut, ifade, çiçekçik
  uniform float uAge, uTime, uScatter, uHover;
  varying vec2 vUv, vCell;
  varying vec3 vColor;
  varying float vFade;
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  void main() {
    float id = float(gl_InstanceID);
    vec3 r = vec3(hash(id), hash(id + 7.1), hash(id + 13.7)) - 0.5;
    float arrive = smoothstep(0.0, 1.0, (uAge - aInfo.x) / 2.6);
    float open = smoothstep(7.0, 10.5, uAge - aInfo.x * 0.25);
    vec3 target = mix(aClosed, aOpen, open);
    vec3 cloud = normalize(r) * (7.0 + hash(id + 3.0) * 9.0);
    float a = uTime * 0.12 + r.x * 3.0;
    cloud.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * cloud.xz;
    float away = max(1.0 - arrive, uScatter);
    vec3 p = mix(target, cloud, away);
    p += vec3(-p.z, 0.0, p.x) * sin(away * 3.1416) * 0.35; // girdap
    p += sin(uTime * 0.9 + r * 40.0) * (0.015 + away * 0.25);

    float loose = step(length(aNormal), 0.1); // serbest yazı: kameraya dönük
    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 along = mix(aDir, camRight, max(loose, away));
    vec3 across = normalize(mix(cross(aNormal + vec3(0.0, 0.0, 1e-4), aDir), camUp, max(loose, away)));
    float hot = step(abs(aInfo.w - uHover), 0.5);
    float size = aInfo.y * (1.0 + hot * 0.25);
    p += (normalize(along) * position.x + across * position.y) * size;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vUv = uv;
    vCell = vec2(mod(aInfo.z, 8.0), floor(aInfo.z / 8.0));
    vColor = aColor * (1.0 + hot * 0.8);
    vFade = clamp(1.5 + (mv.z + length(cameraPosition)) * 0.17, 0.4, 1.25) * (1.0 - away * 0.35);
  }
`

const fragmentShader = /* glsl */`
  uniform sampler2D uAtlas;
  varying vec2 vUv, vCell;
  varying vec3 vColor;
  varying float vFade;
  void main() {
    vec2 uv = vUv;
    if (!gl_FrontFacing) uv.x = 1.0 - uv.x;
    float a = texture2D(uAtlas, vec2((vCell.x + uv.x) / 8.0, 1.0 - (vCell.y + 1.0 - uv.y) / 32.0)).a;
    if (a < 0.2) discard;
    gl_FragColor = vec4(vColor * vFade * (0.6 + 0.4 * a), 1.0);
    #include <colorspace_fragment>
  }
`

export function createWordMesh(words, phrases) {
  const geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 0.25))
  geo.instanceCount = words.length
  const attr = (name, n, write) => {
    const data = new Float32Array(words.length * n)
    words.forEach((w, i) => write(w, data, i * n))
    geo.setAttribute(name, new THREE.InstancedBufferAttribute(data, n))
  }
  for (const [name, key] of [['aOpen', 'open'], ['aClosed', 'closed'], ['aDir', 'dir'], ['aNormal', 'normal'], ['aColor', 'color']])
    attr(name, 3, (w, d, o) => w[key].toArray(d, o))
  attr('aInfo', 4, (w, d, o) => d.set([w.delay, w.size, w.phrase % 256, w.floret], o))
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    vertexShader, fragmentShader, side: THREE.DoubleSide,
    uniforms: {
      uAtlas: { value: createAtlas(phrases) }, uAge: { value: 0 }, uTime: { value: 0 },
      uScatter: { value: 0 }, uHover: { value: -9 },
    },
  }))
  mesh.frustumCulled = false
  return mesh
}
