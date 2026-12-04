/**
 * Биет үсгийн хаягийн 3D харагдац (three.js + opentype.js) — React-аас хамааралгүй.
 * Зөвхөн «Биет үсэг» хуудсанд dynamic import-оор ачаална (нүүр хуудас, бусад хуудсанд орохгүй).
 * Үнэ энд бодохгүй — үнийг SignBuilder каталогийн мөрөөр гаргана.
 */
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import opentype, { type Font, type Path } from 'opentype.js'

/** Гэрэлтэх хэсэг: нүүр, ар (хананд тусах туяа), хажуу, хүрээ */
export type LitPart = 'face' | 'halo' | 'side' | 'frame'
/** Гэрлийн эффект: тогтмол, RGB солигдох, анивчих, үсэг ээлжлэн асах */
export type LightEffect = 'static' | 'rgb' | 'pulse' | 'chase'
export type SignFont = 'roboto' | 'montserrat' | 'oswald'
export type SignWeight = 'bold' | 'thin'
export type SignState = {
  rows: Array<{ text: string; h: number }>
  lit: LitPart[]
  /** Гэрлийн өнгө */
  light: string
  /** Их биеийн (хажуу, гэрэлгүй нүүр, хүрээ) өнгө */
  side: string
  effect: LightEffect
  /** Хүрээтэй эсэх */
  frame: boolean
  /** Үсгийн хайрцгийн гүн, см (0 = өндрөөс автоматаар) */
  depth: number
  weight: SignWeight
  font: SignFont
  night: boolean
  logoSvg: string | null
  /** Логоны өндөр, см (SignBuilder-ийн лого хэмжээнээс) */
  logoH: number
}

const WEIGHT: Record<SignFont, Record<SignWeight, number>> = {
  roboto: { bold: 900, thin: 400 },
  montserrat: { bold: 800, thin: 400 },
  oswald: { bold: 700, thin: 400 },
}
const fontFiles = (f: SignFont, w: SignWeight) => ['cyrillic', 'cyrillic-ext', 'latin'].map((sub) => `${f}-${sub}-${WEIGHT[f][w]}-normal`)
const fontCache: Record<string, Promise<Font[]>> = {}
function loadFont(name: SignFont, weight: SignWeight) {
  const key = `${name}-${weight}`
  fontCache[key] ??= Promise.all(fontFiles(name, weight).map(async (f) => opentype.parse(await (await fetch(`/sign-fonts/${f}.woff`)).arrayBuffer())))
  return fontCache[key]
}
/** Тухайн үсэгтэй фонтыг сонгоно (Ү, Ө нь cyrillic-ext файлд). Аль ч фонтод байхгүй бол null — дөрвөлжин зурахгүй */
const pick = (fonts: Font[], ch: string) => fonts.find((f) => f.charToGlyphIndex(ch) > 0) || null

/** opentype зам → THREE.Shape[] (y-ийг дээш эргүүлнэ) */
function pathToShapes(path: Path) {
  const sp = new THREE.ShapePath()
  for (const c of path.commands) {
    if (c.type === 'M') sp.moveTo(c.x, -c.y)
    else if (c.type === 'L') sp.lineTo(c.x, -c.y)
    else if (c.type === 'C') sp.bezierCurveTo(c.x1, -c.y1, c.x2, -c.y2, c.x, -c.y)
    else if (c.type === 'Q') sp.quadraticCurveTo(c.x1, -c.y1, c.x, -c.y)
  }
  return sp.toShapes(false)
}

/** Нэг мөр — том үсгийн өндөр = heightCm */
function lineShapes(fonts: Font[], text: string, heightCm: number) {
  const base = fonts[0]
  const os2 = (base.tables as { os2?: { sCapHeight?: number } }).os2
  const capRatio = (os2?.sCapHeight || base.unitsPerEm * 0.7) / base.unitsPerEm
  const size = heightCm / capRatio
  const glyphs: THREE.Shape[][] = []
  let x = 0
  for (const ch of text) {
    const f = pick(fonts, ch)
    if (!f) { x += size * 0.5; continue }
    if (ch.trim()) glyphs.push(pathToShapes(f.getPath(ch, x, 0, size)))
    x += f.getAdvanceWidth(ch, size) + size * 0.02
  }
  return { glyphs, width: x }
}

/**
 * Ар гэрлийн туяа: үсгийн дүрсийг 2D canvas-д зурж, олон түвшний бүдгэрүүлэлтээр (жижигрүүлээд томруулах —
 * бүх хөтөч дээр ажиллана) ханан дээр тусах зөөлөн гэрэл болгоно.
 */
function haloTexture(tris: Float32Array[], box: THREE.Box2, ppc: number) {
  const w = Math.max(2, Math.ceil((box.max.x - box.min.x) * ppc))
  const h = Math.max(2, Math.ceil((box.max.y - box.min.y) * ppc))
  const sil = document.createElement('canvas'); sil.width = w; sil.height = h
  const g = sil.getContext('2d')!
  g.fillStyle = '#fff'
  for (const pos of tris) {
    g.beginPath()
    for (let i = 0; i < pos.length; i += 9) {
      for (let v = 0; v < 3; v++) {
        const x = (pos[i + v * 3] - box.min.x) * ppc
        const y = (box.max.y - pos[i + v * 3 + 1]) * ppc
        if (v === 0) g.moveTo(x, y); else g.lineTo(x, y)
      }
      g.closePath()
    }
    g.fill()
  }
  const out = document.createElement('canvas'); out.width = w; out.height = h
  const o = out.getContext('2d')!
  o.globalCompositeOperation = 'lighter'
  o.imageSmoothingEnabled = true
  // [бууруулах коэф, тод байдал] — ойрын хурц гэрэл + алс тархсан туяа
  for (const [k, a] of [[3, 1], [6, 1], [12, 0.95], [24, 0.85], [48, 0.7], [96, 0.5]] as const) {
    const sw = Math.max(1, Math.round(w / k)), sh = Math.max(1, Math.round(h / k))
    const t = document.createElement('canvas'); t.width = sw; t.height = sh
    const tg = t.getContext('2d')!
    tg.imageSmoothingEnabled = true
    tg.drawImage(sil, 0, 0, sw, sh)
    o.globalAlpha = a
    o.drawImage(t, 0, 0, w, h)
  }
  const tex = new THREE.CanvasTexture(out)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export class SignScene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(35, 1, 1, 20000)
  private controls: OrbitControls
  private composer: EffectComposer
  private bloom: UnrealBloomPass
  private hemi = new THREE.HemisphereLight(0xdfe8ff, 0x8a7f74, 1.2)
  private sun = new THREE.DirectionalLight(0xffffff, 2.2)
  private wallMat: THREE.MeshStandardMaterial
  private signGroup = new THREE.Group()
  /** Үсэг бүрийн материал (эффект үсэг тус бүрээр өөр өнгө/гэрэлтэй байж болно) */
  private parts: Array<{ face: THREE.MeshStandardMaterial; side: THREE.MeshStandardMaterial; frame?: boolean }> = []
  private tmp = new THREE.Color()
  private haloMat = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  private glowLight = new THREE.PointLight(0xffffff, 0, 0, 1.6)
  private bbox = new THREE.Box3()
  private st: SignState | null = null
  private buildId = 0
  private raf = 0
  private running = false
  private ro: ResizeObserver
  /** Хэмжээ өөрчлөгдөхөд (см) */
  onSize?: (w: number, h: number) => void

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.shadowMap.enabled = true

    const c = this.controls = new OrbitControls(this.camera, canvas)
    c.enableDamping = true
    c.enablePan = false
    c.minPolarAngle = Math.PI * 0.25; c.maxPolarAngle = Math.PI * 0.62
    c.minAzimuthAngle = -Math.PI * 0.38; c.maxAzimuthAngle = Math.PI * 0.38

    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.25, 0.7)
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())

    this.sun.position.set(-300, 500, 600)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    Object.assign(this.sun.shadow.camera, { left: -800, right: 800, top: 400, bottom: -400, near: 10, far: 3000 })
    this.scene.add(this.hemi, this.sun, this.signGroup, this.glowLight)

    // Фасад — бүдүүлэг өнгөлгөөтэй хана
    const tc = document.createElement('canvas'); tc.width = tc.height = 512
    const g = tc.getContext('2d')!
    g.fillStyle = '#8a8580'; g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 9000; i++) { const v = 110 + Math.random() * 40; g.fillStyle = `rgba(${v},${v - 4},${v - 8},.25)`; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2) }
    g.strokeStyle = 'rgba(60,55,50,.35)'; g.lineWidth = 2
    for (let y = 0; y < 512; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke() }
    const tex = new THREE.CanvasTexture(tc); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(8, 4); tex.colorSpace = THREE.SRGBColorSpace
    this.wallMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(2400, 1200), this.wallMat)
    wall.receiveShadow = true
    this.scene.add(wall)

    this.ro = new ResizeObserver(() => { this.resize(); this.fit() })
    this.ro.observe(canvas.parentElement!)
    this.resize()
  }

  /** Төлөв солигдоход: геометр хэрэгтэй бол дахин барина, үгүй бол зөвхөн өнгө/гэрэл */
  async update(next: SignState) {
    const prev = this.st
    this.st = next
    const geo = !prev || prev.font !== next.font || prev.weight !== next.weight || prev.depth !== next.depth || prev.frame !== next.frame
      || prev.logoSvg !== next.logoSvg || prev.logoH !== next.logoH || JSON.stringify(prev.rows) !== JSON.stringify(next.rows)
    if (geo) await this.build()
    else this.applyLook()
  }

  start() { if (!this.running) { this.running = true; this.loop() } }
  stop() { this.running = false; cancelAnimationFrame(this.raf) }

  /** Одоогийн харагдацын PNG */
  snapshot(): Promise<Blob> {
    this.composer.render()
    return new Promise((res, rej) => this.canvas.toBlob((b) => (b ? res(b) : rej(new Error('snapshot'))), 'image/png'))
  }

  dispose() {
    this.stop()
    this.ro.disconnect()
    this.controls.dispose()
    this.clearSign()
    this.composer.dispose()
    this.renderer.dispose()
  }

  private loop = () => {
    if (!this.running) return
    this.controls.update()
    if (this.st && this.st.effect !== 'static') this.applyLights(performance.now() / 1000)
    this.composer.render()
    this.raf = requestAnimationFrame(this.loop)
  }

  private resize() {
    const r = this.canvas.parentElement!.getBoundingClientRect()
    if (!r.width || !r.height) return
    this.renderer.setSize(r.width, r.height, false)
    this.composer.setSize(r.width, r.height)
    this.bloom.setSize(r.width, r.height)
    this.camera.aspect = r.width / r.height
    this.camera.updateProjectionMatrix()
  }

  private fit() {
    const size = this.bbox.getSize(new THREE.Vector3())
    const w = Math.max(size.x, 100), h = Math.max(size.y, 60)
    const t = Math.tan((this.camera.fov * Math.PI) / 360)
    const dist = Math.max(w / (2 * t * this.camera.aspect), h / (2 * t)) * 1.35
    this.controls.maxDistance = dist * 2.5
    this.controls.minDistance = dist * 0.35
    this.camera.position.set(dist * 0.28, dist * 0.06, dist)
    this.controls.target.set(0, 0, 0)
  }

  private applyLook() {
    const s = this.st
    if (!s) return
    const night = s.night
    this.scene.background = new THREE.Color(night ? 0x05070d : 0xbcd2e8)
    this.hemi.intensity = night ? 0.3 : 1.2
    this.sun.intensity = night ? 0 : 2.2
    this.wallMat.color.set(night ? 0x6a655f : 0xffffff)
    this.renderer.toneMappingExposure = night ? 1.0 : 1.05
    this.applyLights(performance.now() / 1000)
  }

  /** Эффектийн өнгө: RGB бол үсэг бүр солонгын давалгаагаар, бусад нь сонгосон өнгө */
  private colorAt(i: number, t: number, out: THREE.Color) {
    const s = this.st!
    if (s.effect === 'rgb') return out.setHSL((t * 0.12 + i * 0.045) % 1, 1, 0.55)
    return out.set(s.light)
  }

  /** Эффектийн гэрлийн хүч 0..1 */
  private gainAt(i: number, n: number, t: number) {
    const e = this.st!.effect
    if (e === 'pulse') return 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 3.2))
    if (e === 'chase') {
      // Үсгүүд ээлжлэн асаж дүүрээд, хэсэг бүгд асаалттай байгаад дахин эхэлнэ
      const step = Math.floor(t * 7) % (n + 8)
      return i < step ? 1 : 0.06
    }
    return 1
  }

  private applyLights(t: number) {
    const s = this.st
    if (!s) return
    const night = s.night
    const on = (p: LitPart) => s.lit.includes(p)
    const letters = this.parts.filter((p) => !p.frame).length
    let li = 0
    for (const p of this.parts) {
      const i = p.frame ? 0 : li++
      const c = this.colorAt(i, t, this.tmp)
      const k = p.frame ? (s.effect === 'chase' ? 1 : this.gainAt(0, letters, t)) : this.gainAt(i, letters, t)
      const faceOn = p.frame ? on('frame') : on('face')
      const sideOn = p.frame ? on('frame') : on('side')
      // Нүүр
      if (faceOn) {
        p.face.color.copy(c).lerp(new THREE.Color(0xffffff), 0.35); p.face.metalness = 0
        p.face.emissive.copy(c); p.face.emissiveIntensity = (night ? 1.05 : 0.18) * k
      } else {
        p.face.color.set(s.side); p.face.metalness = 0.6; p.face.emissiveIntensity = 0
      }
      // Хажуу (акрил хажуутай үсэг)
      if (sideOn) {
        p.side.color.copy(c); p.side.metalness = 0
        p.side.emissive.copy(c); p.side.emissiveIntensity = (night ? 0.9 : 0.15) * k
      } else {
        p.side.color.set(s.side); p.side.metalness = 0.75; p.side.emissiveIntensity = 0
      }
    }
    const c0 = this.colorAt(0, t, this.tmp)
    const g0 = s.effect === 'chase' ? 1 : this.gainAt(0, letters, t)
    this.haloMat.color.copy(c0).multiplyScalar(g0)
    const halo = night && on('halo')
    this.signGroup.traverse((o) => { if (o.userData.halo) o.visible = halo })
    const any = s.lit.length > 0
    this.glowLight.color.copy(c0)
    const wide = Math.max(1, this.bbox.getSize(new THREE.Vector3()).x / 300)
    this.glowLight.intensity = night && any ? (halo ? 1100 : 450) * wide * g0 : 0
    this.bloom.strength = night && any ? (halo ? 1.1 : on('side') || on('frame') ? 0.6 : 0.45) : 0
  }

  private clearSign() {
    for (const c of [...this.signGroup.children]) {
      this.signGroup.remove(c)
      c.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
    }
    for (const p of this.parts) { p.face.dispose(); p.side.dispose() }
    this.parts = []
  }

  private async build() {
    const id = ++this.buildId
    const s = this.st!
    const fonts = await loadFont(s.font, s.weight)
    if (id !== this.buildId) return
    this.clearSign()

    const rows = s.rows.filter((r) => r.text.trim() && r.h > 0)
    const built = rows.map((r) => ({ ...lineShapes(fonts, r.text, r.h), h: r.h }))
    const gap = 0.45
    const textH = built.reduce((a, r) => a + r.h, 0) + built.slice(0, -1).reduce((a, r) => a + gap * r.h, 0)
    const maxW = Math.max(0, ...built.map((r) => r.width))

    let logo: { shapes: THREE.Shape[]; k: number; b: THREE.Box2; w: number; h: number } | null = null
    if (s.logoSvg) {
      try {
        const shapes = new SVGLoader().parse(s.logoSvg).paths.flatMap((p) => SVGLoader.createShapes(p))
        const b = new THREE.Box2()
        for (const sh of shapes) for (const pt of sh.getPoints()) b.expandByPoint(pt)
        const sz = b.getSize(new THREE.Vector2())
        const h = s.logoH > 0 ? s.logoH : Math.max(textH, 40)
        const k = h / Math.max(sz.y, 1)
        if (shapes.length) logo = { shapes, k, b, w: sz.x * k, h }
      } catch { /* буруу SVG — логогүйгээр */ }
    }
    const pad = logo ? logo.w + (built[0]?.h || logo.h) * 0.5 : 0
    const fullW = pad + maxW

    const haloTris: Float32Array[] = []
    const addExtrude = (shapes: THREE.Shape[], depth: number, transform: (g: THREE.BufferGeometry) => void, frame = false) => {
      if (!shapes.length) return
      const geo = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments: 10 })
      transform(geo)
      geo.computeVertexNormals()
      const part = { face: new THREE.MeshStandardMaterial({ roughness: 0.35 }), side: new THREE.MeshStandardMaterial({ metalness: 0.75, roughness: 0.32 }), frame }
      this.parts.push(part)
      const mesh = new THREE.Mesh(geo, [part.face, part.side])
      mesh.castShadow = true
      this.signGroup.add(mesh)
      const flat = new THREE.ShapeGeometry(shapes, 6)
      transform(flat)
      const idx = flat.index
      const pos = flat.getAttribute('position')
      const arr = new Float32Array((idx ? idx.count : pos.count) * 3)
      for (let i = 0; i < arr.length / 3; i++) { const j = idx ? idx.getX(i) : i; arr[i * 3] = pos.getX(j); arr[i * 3 + 1] = pos.getY(j); arr[i * 3 + 2] = 0 }
      flat.dispose()
      haloTris.push(arr)
    }

    let y = textH / 2
    for (const r of built) {
      y -= r.h
      const depth = s.depth > 0 ? s.depth : Math.min(15, Math.max(6, r.h * 0.22))
      const x0 = -fullW / 2 + pad + (maxW - r.width) / 2
      for (const g of r.glyphs) addExtrude(g, depth, (geo) => geo.translate(x0, y, 4))
      y -= gap * r.h
    }
    if (logo) {
      const { shapes, k, b, h } = logo
      // SVG-ийн y доош тул эргүүлнэ
      addExtrude(shapes, s.depth > 0 ? s.depth : 8, (geo) => { geo.translate(-b.min.x, -b.max.y, 0); geo.scale(k, -k, 1); geo.translate(-fullW / 2, h / 2, 4) })
    }

    this.bbox = new THREE.Box3()
    for (const o of this.signGroup.children) this.bbox.expandByObject(o)
    // Хүрээ: үсгийн эргэн тойронд дугуйрсан өнцөгтэй тууз (LED эсвэл энгийн)
    if (s.frame && !this.bbox.isEmpty()) {
      const h0 = built[0]?.h || logo?.h || 40
      const mg = Math.max(8, h0 * 0.4), tw = Math.max(2.5, h0 * 0.07), r = Math.max(4, h0 * 0.25)
      const x0 = this.bbox.min.x - mg, y0 = this.bbox.min.y - mg, x1 = this.bbox.max.x + mg, y1 = this.bbox.max.y + mg
      const rr = (sh: THREE.Shape | THREE.Path, a: number, b: number, c: number, d: number, rad: number) => {
        sh.moveTo(a + rad, b); sh.lineTo(c - rad, b); sh.quadraticCurveTo(c, b, c, b + rad); sh.lineTo(c, d - rad)
        sh.quadraticCurveTo(c, d, c - rad, d); sh.lineTo(a + rad, d); sh.quadraticCurveTo(a, d, a, d - rad); sh.lineTo(a, b + rad); sh.quadraticCurveTo(a, b, a + rad, b)
      }
      const outer = new THREE.Shape(); rr(outer, x0, y0, x1, y1, r)
      const hole = new THREE.Path(); rr(hole, x0 + tw, y0 + tw, x1 - tw, y1 - tw, Math.max(1, r - tw))
      outer.holes.push(hole)
      addExtrude([outer], Math.max(3, Math.min(8, tw * 1.5)), (geo) => geo.translate(0, 0, 4), true)
      this.bbox = new THREE.Box3()
      for (const o of this.signGroup.children) this.bbox.expandByObject(o)
    }
    if (haloTris.length && !this.bbox.isEmpty()) {
      const size0 = this.bbox.getSize(new THREE.Vector3())
      const m = Math.max(25, Math.min(90, (built[0]?.h || 40) * 1.1))
      const box = new THREE.Box2(new THREE.Vector2(this.bbox.min.x - m, this.bbox.min.y - m), new THREE.Vector2(this.bbox.max.x + m, this.bbox.max.y + m))
      const ppc = Math.min(4, 2048 / (size0.x + 2 * m))
      const tex = haloTexture(haloTris, box, ppc)
      const bw = box.max.x - box.min.x, bh = box.max.y - box.min.y
      this.haloMat.map?.dispose()
      this.haloMat.map = tex
      this.haloMat.needsUpdate = true
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), this.haloMat)
      plane.position.set(box.min.x + bw / 2, box.min.y + bh / 2, 0.4)
      plane.userData.halo = true
      plane.renderOrder = 1
      this.signGroup.add(plane)
    }
    const size = this.bbox.getSize(new THREE.Vector3())
    this.glowLight.position.set(0, 0, Math.max(60, size.x * 0.25))
    this.fit()
    this.applyLook()
    this.onSize?.(Math.round(size.x), Math.round(size.y))
  }
}
