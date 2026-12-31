/* Biostorm · Grafik-Bühne mit PixiJS (WebGL)

   Aufbau eines Bilds:
   1. Die Welt (Hintergrund, Wände, Figuren, Schüsse) wird in ein Pixelraster von 480x320 Spielpixeln
      gezeichnet. Jedes Spielpixel besteht aus PXS x PXS echten Pixeln, Sprites sind entsprechend feiner.
      Ergebnis: eine Render-Textur (GX.rt), scharf hochskaliert ohne Weichzeichnen.
   2. Darüber liegt die Lichtschicht in voller Bildschirmauflösung: weiche, additive Lichter an Schüssen,
      Triebwerken, Explosionen und Boss-Kernen.
   3. Nachbearbeitung (nur Grafik "Modern"): Bloom (helle Stellen glühen), Druckwellen und Hitzeflimmern,
      Farb-Look mit Vignette und leichter Farbverschiebung am Rand.

   Gezeichnet wird wie bisher Bild für Bild ("immediate mode"): GX.img, GX.rect usw. holen sich Sprites
   aus einem Vorrat und stellen sie in Aufrufreihenfolge auf die Bühne. Am Bildende rendert GX.end().

   Doppelklick (file://): Geladene PNG-Dateien sperrt der Browser dort für die Grafikkarte. Darum kommen
   die Bilder beim Doppelklick aus assets/packed.js (Data-URLs, siehe js/assets.js). */

/** Größe der Welt in Spielpixeln. Die Spiellogik rechnet in 960x640, lx() halbiert. */
const LW = 480,
  LH = 320;
/** Pixeldichte: so viele echte Pixel je Spielpixel und Richtung (Sprites werden so viel feiner erzeugt). */
const PXS = 2;
/** WebGL-Leinwand der Welt (liegt unter dem Text-Overlay #g). */
const lc = document.getElementById('lo');

/** Zustand der Grafik-Bühne. */
const GX = {
  ready: false, // Renderer fertig eingerichtet
  failed: false, // WebGL nicht verfügbar
  lightGain: 1.5, // Grundhelligkeit aller Lichter
  mute: false, // Lichter und Verzerrung kurz aussetzen (z. B. während der Boss sich dreht)
  modern: true, // Grafik "Modern" (Licht, Bloom, Flimmern) oder "Klassisch"
  renderer: null,
  // Bühne fürs Bild: Welt-Bild, Bloom, Lichter
  stage: new PIXI.Container(),
  // Welt in Spielpixeln, wird in rt gerendert
  world: new PIXI.Container(),
  // Lichtschicht in Spielpixel-Koordinaten, aber in voller Auflösung
  lights: new PIXI.Container(),
  rt: PIXI.RenderTexture.create({ width: LW, height: LH, resolution: PXS, scaleMode: 'nearest' }),
  // Vorräte für Sprites, Gruppen, Lichter und Mode-7-Böden
  pool: [],
  used: 0,
  groupPool: [],
  groupsUsed: 0,
  lightPool: [],
  lightsUsed: 0,
  m7Pool: [],
  m7Used: 0,
  parent: null, // aktuelle Gruppe, in die gezeichnet wird
  stack: [], // offene Gruppen (GX.group / GX.endGroup)
  waves: [], // Druckwellen dieses Bilds
  heats: [], // Hitzeflimmern dieses Bilds
  shakeX: 0, // Bildschirmbeben in Spielpixeln
  shakeY: 0,
  tint: [1, 1, 1], // Farbstich des Sektors für den Farb-Look
  time: 0
};

/** Gespeicherte Grafikeinstellung laden (Standard: Modern). */
try {
  GX.modern = localStorage.getItem('biostorm-gfx') !== 'classic';
} catch (e) {}

/** Schaltet zwischen Grafik "Modern" und "Klassisch" um und merkt sich die Wahl. */
function toggleGfx() {
  GX.modern = !GX.modern;
  try {
    localStorage.setItem('biostorm-gfx', GX.modern ? 'modern' : 'classic');
  } catch (e) {}
}

/* ---------- Farben ---------- */

/** Zwischenspeicher für gxColor. */
const GX_COLORS = new Map();
/**
 * Wandelt eine CSS-Farbe ('#rgb', '#rgba', '#rrggbb', '#rrggbbaa', 'rgb(...)', 'rgba(...)')
 * in { n: Farbwert 0xRRGGBB, a: Deckkraft 0..1 } um.
 */
function gxColor(c) {
  let r = GX_COLORS.get(c);
  if (r) return r;
  r = { n: 0xffffff, a: 1 };
  if (c[0] == '#') {
    let h = c.slice(1);
    if (h.length <= 4) h = [...h].map(ch => ch + ch).join('');
    r.n = parseInt(h.slice(0, 6), 16);
    if (h.length == 8) r.a = parseInt(h.slice(6, 8), 16) / 255;
  } else {
    const m = c.match(/[\d.]+/g) || [255, 255, 255];
    r.n = ((+m[0] & 255) << 16) | ((+m[1] & 255) << 8) | (+m[2] & 255);
    if (m.length > 3) r.a = +m[3];
  }
  GX_COLORS.set(c, r);
  return r;
}

/* ---------- Texturen ---------- */

/** Textur je Bildquelle (Canvas oder Bild). */
const GX_TEX = new WeakMap();
/** Teil-Texturen (Ausschnitte) je Quelle, Schlüssel "x,y,w,h". */
const GX_FRAMES = new WeakMap();

/**
 * Liefert die Pixi-Textur zu einer Bildquelle. src._res sagt, wie viele echte Pixel ein
 * Spielpixel hat (fein erzeugte Sprites: PXS). Fehlt der Wert bei einem geladenen Sprite,
 * gilt 1. dyn = Inhalt ändert sich jedes Bild (dann neu hochladen).
 */
function gxTex(src, dyn) {
  if (!src) return null;
  if (src instanceof PIXI.Texture) return src;
  let t = GX_TEX.get(src);
  if (!t) {
    const isImg = typeof HTMLImageElement != 'undefined' && src instanceof HTMLImageElement;
    if (isImg && !(src.complete && src.naturalWidth)) return null; // Bild noch nicht geladen
    const res = src._res || 1,
      w = (isImg ? src.naturalWidth : src.width) / res,
      h = (isImg ? src.naturalHeight : src.height) / res,
      opts = { resource: src, resolution: res, width: w, height: h, scaleMode: src._smooth ? 'linear' : 'nearest' };
    const source = isImg ? new PIXI.ImageSource(opts) : new PIXI.CanvasSource(opts);
    t = new PIXI.Texture({ source });
    GX_TEX.set(src, t);
  } else if (dyn) t.source.update();
  return t;
}

/** Ausschnitt (sx, sy, sw, sh in Spielpixeln) einer Bildquelle als eigene Textur (zwischengespeichert). */
function gxFrame(src, sx, sy, sw, sh) {
  const base = gxTex(src);
  if (!base) return null;
  let m = GX_FRAMES.get(src);
  if (!m) GX_FRAMES.set(src, (m = new Map()));
  const key = sx + ',' + sy + ',' + sw + ',' + sh;
  let t = m.get(key);
  if (!t) {
    t = new PIXI.Texture({ source: base.source, frame: new PIXI.Rectangle(sx, sy, sw, sh) });
    m.set(key, t);
  }
  return t;
}

/** Erzeugt ein Canvas der Größe w x h und malt mit fn(g) hinein. smooth = weich skalieren. */
function gxCanvas(w, h, fn, smooth) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  fn(c.getContext('2d'));
  c._smooth = !!smooth;
  return c;
}

/** Weiche runde Lichtquelle (Mitte hell, außen 0), weiß, wird eingefärbt. */
const GX_LIGHT = gxCanvas(
  64,
  64,
  g => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    r.addColorStop(0.6, 'rgba(255,255,255,0.15)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  },
  true
);
/** Gefüllte Kreisscheibe (pixelig), weiß, wird eingefärbt. */
const GX_DISC = gxCanvas(64, 64, g => {
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(32, 32, 32, 0, TAU);
  g.fill();
});

/** Zwischenspeicher für Farbverläufe, Schlüssel = Art + Farbstopps. */
const GX_GRADS = new Map();
/**
 * Verlaufs-Textur: kind 'v' senkrecht, 'h' waagerecht, 'r' radial.
 * stops = [[0, '#farbe'], [1, '#farbe'], ...] wie bei addColorStop.
 */
function gxGrad(kind, stops) {
  const key = kind + JSON.stringify(stops);
  let c = GX_GRADS.get(key);
  if (!c) {
    const S = kind == 'r' ? 128 : 256;
    c = gxCanvas(
      kind == 'v' ? 1 : S,
      kind == 'h' ? 1 : S,
      g => {
        const gr =
          kind == 'r'
            ? g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
            : kind == 'v'
              ? g.createLinearGradient(0, 0, 0, S)
              : g.createLinearGradient(0, 0, S, 0);
        for (const [o, col] of stops) gr.addColorStop(o, col);
        g.fillStyle = gr;
        g.fillRect(0, 0, S, S);
      },
      true
    );
    c._grad = true; // Kennung für Verläufe (Schatten und Überzüge der Bosse lassen sie weg, js/bossshow.js)
    GX_GRADS.set(key, c);
  }
  return c;
}

/* ---------- Bild-für-Bild-Zeichnen ---------- */

/** Holt das nächste Sprite aus dem Vorrat und hängt es an die aktuelle Gruppe an. */
function gxSprite(tex) {
  let s = GX.pool[GX.used];
  if (!s) GX.pool.push((s = new PIXI.Sprite()));
  GX.used++;
  s.texture = tex;
  s.anchor.set(0, 0);
  s.scale.set(1, 1);
  s.rotation = 0;
  s.alpha = 1;
  s.tint = 0xffffff;
  s.blendMode = 'normal';
  s.visible = true;
  GX.parent.addChild(s);
  return s;
}

/**
 * Zeichnet eine Bildquelle bei (x, y) in Spielpixeln (linke obere Ecke).
 * Optionen: w/h Zielgröße, a Deckkraft, tint Farbe ('#rrggbb'), add additiv (leuchtend),
 * flip waagerecht spiegeln, frame [sx, sy, sw, sh] Ausschnitt, dyn Inhalt jedes Bild neu hochladen.
 */
function gxImg(src, x, y, o = {}) {
  const tex = o.frame ? gxFrame(src, ...o.frame) : gxTex(src, o.dyn);
  if (!tex) return null;
  const s = gxSprite(tex);
  const w = o.w ?? tex.width,
    h = o.h ?? tex.height;
  s.scale.set((w / tex.width) * (o.flip ? -1 : 1), h / tex.height);
  s.position.set(o.flip ? x + w : x, y);
  if (o.a != null) s.alpha = o.a;
  if (o.tint) s.tint = gxColor(o.tint).n;
  if (o.add) s.blendMode = 'add';
  return s;
}

/** Gefülltes Rechteck in Spielpixeln. col = CSS-Farbe (Deckkraft darin wird übernommen), a zusätzliche Deckkraft. */
function gxRect(x, y, w, h, col, a = 1, add) {
  const c = gxColor(col),
    s = gxSprite(PIXI.Texture.WHITE);
  s.position.set(x, y);
  s.scale.set(w / PIXI.Texture.WHITE.width, h / PIXI.Texture.WHITE.height);
  s.tint = c.n;
  s.alpha = c.a * a;
  if (add) s.blendMode = 'add';
  return s;
}

/** Gerade Linie der Breite w von (x0, y0) nach (x1, y1). */
function gxLine(x0, y0, x1, y1, w, col, a = 1, add) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 0.01) return null;
  const s = gxRect(x0, y0, len, w, col, a, add);
  s.anchor.set(0, 0.5);
  s.rotation = Math.atan2(y1 - y0, x1 - x0);
  return s;
}

/** Gefüllte Kreisscheibe mit Radius r um (x, y). */
function gxCircle(x, y, r, col, a = 1, add) {
  const c = gxColor(col),
    s = gxImg(GX_DISC, x - r, y - r, { w: r * 2, h: r * 2, add });
  s.tint = c.n;
  s.alpha = c.a * a;
  return s;
}

/** Ellipsen-Linie aus einzelnen Pixeln (Mitte x/y, Radien rx/ry). */
function gxRing(x, y, rx, ry, col, a = 1) {
  const n = Math.max(24, Math.ceil((rx + ry) * 2.2));
  for (let k = 0; k < n; k++) {
    const t = (k / n) * TAU;
    gxRect(Math.round(x + Math.cos(t) * rx), Math.round(y + Math.sin(t) * ry), 1, 1, col, a);
  }
}

/** Kubische Bezier-Kurve als Pixellinie (wie bezierCurveTo): p0 Start, p1/p2 Stützpunkte, p3 Ende. */
function gxBezier(p0, p1, p2, p3, col, a = 1) {
  const n = 24;
  let px = p0[0],
    py = p0[1];
  for (let k = 1; k <= n; k++) {
    const t = k / n,
      u = 1 - t,
      x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
    gxLine(px, py, x, y, 1, col, a);
    px = x;
    py = y;
  }
}

/** Fläche mit Farbverlauf: kind 'v' (oben nach unten), 'h' (links nach rechts) oder 'r' (radial, Fläche = Kreis). */
function gxGradRect(kind, x, y, w, h, stops, a = 1, add) {
  return gxImg(gxGrad(kind, stops), x, y, { w, h, a, add });
}

/** Radialer Verlauf um (x, y) mit Radius r (wie createRadialGradient von 0 bis r). */
function gxRadial(x, y, r, stops, a = 1, add) {
  return gxGradRect('r', x - r, y - r, r * 2, r * 2, stops, a, add);
}

/**
 * Öffnet eine Gruppe mit eigener Verschiebung, Drehung und Größe (wie save/translate/rotate/scale).
 * o: x/y Position, px/py Drehpunkt, rot Drehung, scale Größe, a Deckkraft, filters Pixi-Filter.
 * Mit gxEndGroup schließen.
 */
function gxGroup(o = {}) {
  let c = GX.groupPool[GX.groupsUsed];
  if (!c) GX.groupPool.push((c = new PIXI.Container()));
  GX.groupsUsed++;
  c.removeChildren();
  c.position.set(o.x || 0, o.y || 0);
  c.pivot.set(o.px || 0, o.py || 0);
  c.rotation = o.rot || 0;
  c.scale.set(o.scale ?? 1);
  c.alpha = o.a ?? 1;
  c.filters = o.filters || null; // z. B. Alpha-Filter für flache Schatten (js/bossshow.js)
  GX.parent.addChild(c);
  GX.stack.push(GX.parent);
  GX.parent = c;
  return c;
}
/** Schließt die zuletzt geöffnete Gruppe. */
function gxEndGroup() {
  GX.parent = GX.stack.pop() || GX.world;
}

/* ---------- Licht und Verzerrung (nur Grafik "Modern") ---------- */

/**
 * Weiches Licht bei (x, y) in Spielpixeln: Radius r, Farbe col, Stärke a.
 * Wird additiv in voller Auflösung über die Pixelwelt gelegt.
 */
function gxGlow(x, y, r, col, a = 1) {
  if (!GX.modern || GX.mute || a <= 0.01) return;
  let s = GX.lightPool[GX.lightsUsed];
  if (!s) {
    GX.lightPool.push((s = new PIXI.Sprite(gxTex(GX_LIGHT))));
    s.anchor.set(0.5);
    s.blendMode = 'add';
  }
  GX.lightsUsed++;
  s.position.set(x, y);
  s.scale.set((r * 2) / 64);
  s.rotation = 0;
  s.tint = gxColor(col).n;
  s.alpha = Math.min(1, a * GX.lightGain);
  GX.lights.addChild(s);
}

/** Langgezogenes Licht entlang einer Linie (Strahlen, Laser): Breite w. */
function gxGlowLine(x0, y0, x1, y1, w, col, a = 1) {
  if (!GX.modern || GX.mute) return;
  const len = Math.hypot(x1 - x0, y1 - y0);
  gxGlow((x0 + x1) / 2, (y0 + y1) / 2, 1, col, a);
  const s = GX.lightPool[GX.lightsUsed - 1];
  if (!s) return;
  s.scale.set((len + w * 2) / 64, (w * 2) / 64);
  s.rotation = Math.atan2(y1 - y0, x1 - x0);
}

/** Druckwelle bei (x, y): age 0..1 (Fortschritt), size maximaler Radius, k Stärke. Höchstens 8 je Bild. */
function gxWave(x, y, age, size, k = 1) {
  if (GX.modern && !GX.mute && GX.waves.length < 8) GX.waves.push([x, y, age, size, k]);
}

/** Hitzeflimmern um (x, y) mit Radius r und Stärke k (in Spielpixeln Versatz). Höchstens 8 je Bild. */
function gxHeat(x, y, r, k = 1) {
  if (GX.modern && !GX.mute && GX.heats.length < 8) GX.heats.push([x, y, r, k]);
}

/* ---------- Shader ---------- */

/** Standard-Vertex-Shader der Pixi-Filter (liefert vTextureCoord). */
const GX_VERT = `in vec2 aPosition;
out vec2 vTextureCoord;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;
void main(void) {
  vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
  gl_Position = vec4(position, 0.0, 1.0);
  vTextureCoord = aPosition * (uOutputFrame.zw * uInputSize.zw);
}`;

/** Erzeugt einen Filter aus Fragment-Shader und Uniforms { name: [Typ, Startwert] } plus Texturen. */
function gxFilter(name, frag, uniforms, textures = {}, opts = {}) {
  const u = {};
  for (const k in uniforms) {
    const [type, value, size] = uniforms[k];
    u[k] = size ? { type, value, size } : { type, value };
  }
  return new PIXI.Filter({
    glProgram: PIXI.GlProgram.from({ vertex: GX_VERT, fragment: frag, name }),
    resources: { gxu: u, ...textures },
    ...opts
  });
}

/**
 * Mode-7-Boden: berechnet für jedes Pixel, welcher Punkt der Bodenebene dort zu sehen ist
 * (Perspektive, Drehung, Zoom) und liest ihn aus der gekachelten Ebene. Gleiche Rechnung wie
 * früher Zeile für Zeile auf der CPU, jetzt pro Pixel auf der Grafikkarte.
 */
const GX_M7_FRAG = `precision highp float;
in vec2 vTextureCoord;
out vec4 finalColor;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform sampler2D uLayer;
uniform vec2 uLayerSize; // Größe der Ebene in Spielpixeln
uniform vec4 uCam;       // x Horizont-Höhe, y Abstand der unteren Bildzeile (z0), z Drehung, w Zoom
uniform float uOff;      // Scrollversatz in Bodenpixeln
uniform float uSide;     // seitlicher Versatz der Kamera in Bodenpixeln (rechts positiv)
uniform float uAlpha;
uniform float uOnce;     // 1 = Ebene liegt nur einmal auf dem Boden (nicht gekachelt)
uniform vec2 uView;      // Weltgröße (480, 320)
void main(void) {
  // Position im Bild in Spielpixeln (0..480, 0..320)
  vec2 q = vTextureCoord / (uOutputFrame.zw * uInputSize.zw);
  vec2 p = q * uView;
  // Abstand z dieser Bildzeile: z0² / (y - Horizont); unten gilt Maßstab 1
  float z = uCam.y * uCam.y / (p.y - uCam.x);
  float s = z / uCam.y;
  // Bodenpunkt relativ zur Kamera (unten Mitte): nach oben = weiter weg
  vec2 g = vec2((p.x - uView.x * 0.5) * s, -(z - uCam.y));
  // Drehung und Zoom der Kamera rückgängig machen
  float c = cos(uCam.z), sn = sin(uCam.z);
  vec2 l = vec2(c * g.x + sn * g.y, -sn * g.x + c * g.y) / uCam.w;
  // Ebene liegt mit ihrer Mitte über der Kamera und scrollt um uOff
  vec2 t = l - vec2(uView.x * 0.5 - uSide, uOff);
  vec2 k = t / uLayerSize;
  vec4 col = texture(uLayer, fract(k));
  if (uOnce > 0.5 && (k.x < 0.0 || k.x >= 1.0 || k.y < 0.0 || k.y >= 1.0)) col = vec4(0.0);
  finalColor = col * uAlpha;
}`;

/** Nachbearbeitung: Druckwellen, Hitzeflimmern, Farbverschiebung am Rand, Farb-Look und Vignette. */
const GX_POST_FRAG = `precision highp float;
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uInputClamp;
uniform float uTime;
uniform vec2 uView;       // Weltgröße in Spielpixeln
uniform vec4 uWave[8];    // x, y, Fortschritt 0..1, maximaler Radius
uniform float uWaveK[8];  // Stärke je Druckwelle
uniform float uWaveN;
uniform vec4 uHeat[8];    // x, y, Radius, Stärke
uniform float uHeatN;
uniform vec3 uTint;       // Farbstich des Sektors
uniform float uVig;       // Stärke der Vignette
uniform float uAberr;     // Farbverschiebung am Rand (Spielpixel)
void main(void) {
  vec2 frame = uOutputFrame.zw * uInputSize.zw; // Texturbereich des Bilds
  vec2 q = vTextureCoord / frame;               // 0..1 über das ganze Bild
  vec2 p = q * uView;                           // in Spielpixeln
  vec2 off = vec2(0.0);
  // Druckwellen: ein Ring läuft nach außen und schiebt das Bild dort radial weg
  for (int i = 0; i < 8; i++) {
    if (float(i) >= uWaveN) break;
    vec4 w = uWave[i];
    vec2 d = p - w.xy;
    float dist = length(d);
    float r = w.w * w.z;
    float band = (dist - r) / (6.0 + 10.0 * w.z);
    if (abs(band) < 1.0 && dist > 0.001) {
      float k = (1.0 - band * band) * (1.0 - w.z) * uWaveK[i];
      off += d / dist * k * 3.0;
    }
  }
  // Hitzeflimmern: kleine wellige Verschiebung, außen schwächer
  for (int i = 0; i < 8; i++) {
    if (float(i) >= uHeatN) break;
    vec4 h = uHeat[i];
    float f = 1.0 - length(p - h.xy) / h.z;
    if (f > 0.0) {
      f *= f;
      off += vec2(sin(p.y * 0.9 + uTime * 11.0 + h.x), cos(p.x * 0.7 + uTime * 9.0 + h.y)) * f * h.w;
    }
  }
  vec2 uv = (p - off) / uView * frame;
  // Leichte Farbverschiebung zum Rand hin (wie bei einer Linse)
  vec2 ab = (q - 0.5) * uAberr / uView * frame;
  vec2 lo = uInputClamp.xy, hi = uInputClamp.zw;
  vec4 base = texture(uTexture, clamp(uv, lo, hi));
  float r = texture(uTexture, clamp(uv + ab, lo, hi)).r;
  float b = texture(uTexture, clamp(uv - ab, lo, hi)).b;
  vec3 col = vec3(r, base.g, b);
  // Farb-Look: etwas mehr Kontrast und Sättigung, Schatten leicht in Sektorfarbe
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(lum), col, 1.12);
  col = (col - 0.5) * 1.06 + 0.5;
  col += uTint * (1.0 - lum) * 0.035;
  // Vignette: Ränder abdunkeln
  vec2 vq = (q - 0.5) * vec2(1.15, 1.0);
  col *= 1.0 - uVig * smoothstep(0.3, 0.85, length(vq));
  finalColor = vec4(max(col, 0.0), base.a);
}`;

/** Bloom Schritt 1: nur helle Stellen behalten (danach weichgezeichnet und additiv darübergelegt). */
const GX_BRIGHT_FRAG = `precision highp float;
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform float uThreshold;
uniform float uIntensity;
void main(void) {
  vec4 c = texture(uTexture, vTextureCoord);
  float l = max(c.r, max(c.g, c.b));
  float k = smoothstep(uThreshold, 1.0, l) * uIntensity;
  finalColor = vec4(c.rgb * k, k);
}`;

/* ---------- Bühne aufbauen ---------- */

/** Welt-Bild (scharf hochskaliert), Bloom-Kopie und Lichtschicht. */
GX.view = new PIXI.Sprite(GX.rt);
GX.bloom = new PIXI.Sprite(GX.rt);
GX.bloom.blendMode = 'add';
GX.stage.addChild(GX.view, GX.bloom, GX.lights);
GX.parent = GX.world;

/** Filter anlegen (die Programme werden erst beim ersten Rendern übersetzt). */
GX.brightFilter = gxFilter(
  'biostorm-bright',
  GX_BRIGHT_FRAG,
  { uThreshold: ['f32', 0.5], uIntensity: ['f32', 1.25] },
  {},
  { resolution: 0.5 }
);
GX.blurFilter = new PIXI.BlurFilter({ strength: 10, quality: 4, resolution: 0.5 });
GX.bloom.filters = [GX.brightFilter, GX.blurFilter];
GX.postFilter = gxFilter('biostorm-post', GX_POST_FRAG, {
  uTime: ['f32', 0],
  uView: ['vec2<f32>', new Float32Array([LW, LH])],
  uWave: ['vec4<f32>', new Float32Array(32), 8],
  uWaveK: ['f32', new Float32Array(8), 8],
  uWaveN: ['f32', 0],
  uHeat: ['vec4<f32>', new Float32Array(32), 8],
  uHeatN: ['f32', 0],
  uTint: ['vec3<f32>', new Float32Array([0, 0, 0])],
  uVig: ['f32', 0.42],
  uAberr: ['f32', 0.8]
});

/** WebGL-Renderer starten (asynchron). Bis er bereit ist, bleibt die Welt schwarz. */
PIXI.autoDetectRenderer({
  canvas: lc,
  width: Math.max(1, cv.width),
  height: Math.max(1, cv.height),
  preference: 'webgl',
  antialias: false,
  background: '#000000',
  resolution: 1,
  autoDensity: false,
  powerPreference: 'high-performance',
  // Unbenutzte Texturen erst nach etwa 5 Minuten (statt 1 Minute) vom Grafikspeicher werfen: Der Ladebildschirm
  // lädt alle Sprites vor (js/loader.js), sie sollen nicht schon während einer Minute im Menü wieder verschwinden
  textureGCMaxIdle: 60 * 60 * 5
})
  .then(r => {
    GX.renderer = r;
    GX.ready = true;
  })
  .catch(err => {
    console.error('WebGL nicht verfügbar:', err);
    GX.failed = true;
    padToast = { t: 30, s: 'WebGL nicht verfügbar: Grafikkarte oder Browser blockiert' };
  });

/** Beginnt ein neues Bild: Vorräte zurücksetzen, Bühne leeren. */
function gxBegin() {
  GX.world.removeChildren();
  GX.lights.removeChildren();
  GX.used = GX.groupsUsed = GX.lightsUsed = GX.m7Used = 0;
  GX.parent = GX.world;
  GX.stack.length = 0;
  GX.waves.length = 0;
  GX.heats.length = 0;
  GX.shakeX = GX.shakeY = 0;
}

/** Schreibt Druckwellen und Hitze in die Uniforms des Nachbearbeitungs-Filters. */
function gxPostUniforms() {
  const u = GX.postFilter.resources.gxu.uniforms;
  u.uTime = GX.time;
  GX.waves.forEach((w, i) => {
    u.uWave.set([w[0], w[1], w[2], w[3]], i * 4);
    u.uWaveK[i] = w[4];
  });
  u.uWaveN = GX.waves.length;
  GX.heats.forEach((h, i) => u.uHeat.set(h, i * 4));
  u.uHeatN = GX.heats.length;
  const tint = gxColor(PAL.rim);
  u.uTint[0] = ((tint.n >> 16) & 255) / 255;
  u.uTint[1] = ((tint.n >> 8) & 255) / 255;
  u.uTint[2] = (tint.n & 255) / 255;
}

/** Schließt das Bild ab: Welt in die Pixel-Textur rendern, dann alles auf den Bildschirm. */
function gxEnd(dt) {
  GX.time += dt || 0;
  if (!GX.ready) return;
  const r = GX.renderer,
    w = Math.max(1, cv.width),
    h = Math.max(1, cv.height);
  if (r.width != w || r.height != h) r.resize(w, h);
  // 1. Welt in die Pixel-Textur
  r.render({ container: GX.world, target: GX.rt, clear: true, clearColor: [0, 0, 0, 1] });
  // 2. Auf den Bildschirm: Welt-Bild, Bloom und Lichter gleich groß, gemeinsam verschoben (Beben)
  const k = w / LW;
  for (const o of [GX.view, GX.bloom, GX.lights]) {
    o.scale.set(k);
    o.position.set(Math.round(GX.shakeX * k), Math.round(GX.shakeY * k));
  }
  GX.bloom.visible = GX.lights.visible = GX.modern;
  if (GX.modern) {
    gxPostUniforms();
    GX.stage.filters = [GX.postFilter];
  } else GX.stage.filters = null;
  r.render({ container: GX.stage, clear: true });
}

/* ---------- Mode-7-Boden ---------- */

/** Höhe des Horizonts über dem Bild: je stärker die Neigung, desto näher rückt er heran (höchstens 60 Pixel darüber). */
const gxHorizon = tilt => Math.min(-60, LH - (LH / Math.max(0.001, tilt)) * 0.9);

/**
 * Zeichnet die Ebene img als perspektivischen Boden über die ganze Welt.
 * off Scrollversatz in Bodenpixeln, tilt Neigung, rot Drehung, zoom Maßstab, a Deckkraft.
 */
function gxMode7(img, off, tilt, rot, zoom, a = 1, side = 0, once = false) {
  const tex = gxTex(img);
  if (!tex) return;
  let m = GX.m7Pool[GX.m7Used];
  if (!m) {
    const filter = gxFilter(
      'biostorm-mode7',
      GX_M7_FRAG,
      {
        uLayerSize: ['vec2<f32>', new Float32Array([LW, LH])],
        uCam: ['vec4<f32>', new Float32Array(4)],
        uOff: ['f32', 0],
        uSide: ['f32', 0],
        uAlpha: ['f32', 1],
        uOnce: ['f32', 0],
        uView: ['vec2<f32>', new Float32Array([LW, LH])]
      },
      { uLayer: tex.source },
      { resolution: PXS }
    );
    const sprite = new PIXI.Sprite(PIXI.Texture.WHITE);
    sprite.filters = [filter];
    GX.m7Pool.push((m = { sprite, filter }));
  }
  GX.m7Used++;
  const horizonY = gxHorizon(tilt),
    z0 = LH - horizonY;
  const res = m.filter.resources;
  res.uLayer = tex.source;
  const u = res.gxu.uniforms;
  u.uLayerSize[0] = tex.width;
  u.uLayerSize[1] = tex.height;
  u.uCam[0] = horizonY;
  u.uCam[1] = z0;
  u.uCam[2] = rot;
  u.uCam[3] = zoom;
  // Einzelbild: side meint die Lage der Kamera gegenüber seiner Mitte, off seine Oberkante; beides läuft nicht um
  u.uOnce = once ? 1 : 0;
  u.uOff = once ? off : off % tex.height;
  u.uSide = once ? side + (LW + tex.width) / 2 : side % tex.width;
  u.uAlpha = a;
  m.sprite.scale.set(LW / PIXI.Texture.WHITE.width, LH / PIXI.Texture.WHITE.height);
  GX.parent.addChild(m.sprite);
}
