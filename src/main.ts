import * as THREE from "three";
import { EditorView, basicSetup } from "codemirror";
import { cpp } from "@codemirror/lang-cpp";

/**
 * A live GLSL fragment-shader playground.
 *
 * You write the body of a fragment shader on the left. Your uniforms (uTime,
 * uResolution, u1..u3) are declared for you. Edits compile as you type; compile
 * errors show up under the editor instead of blanking the screen. The current
 * code + slider values live in the URL, so a link reproduces exactly what you
 * see.
 */

const DEFAULT_SHADER = `void main() {
  vec2 p = vUv - 0.5;
  p.x *= uResolution.x / uResolution.y;

  float d = length(p);
  float rings = 0.5 + 0.5 * sin(d * (10.0 + u1 * 40.0) - uTime * 2.0);
  float ang = atan(p.y, p.x);
  float petals = 0.5 + 0.5 * sin(ang * (3.0 + u2 * 8.0) + uTime);

  vec3 col = mix(
    vec3(0.30, 0.55, 0.95),
    vec3(0.55, 0.30, 0.95),
    rings * petals
  );
  col += u3 * 0.3 * vec3(0.2, 0.9, 0.9) * petals;

  fragColor = vec4(col, 1.0);
}`;

// Declarations prepended to whatever you type, so the editor stays clean.
const FRAG_HEADER = `precision highp float;
uniform float uTime;
uniform vec2 uResolution;
uniform float u1;
uniform float u2;
uniform float u3;
in vec2 vUv;
out vec4 fragColor;
`;

const VERT = `in vec3 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 1.0);
}`;

// ---- state from the URL (or defaults) --------------------------------------

type SavedState = { code: string; u: [number, number, number] };

function readUrl(): SavedState {
  try {
    if (location.hash.length > 1) {
      const json = decodeURIComponent(escape(atob(location.hash.slice(1))));
      const parsed = JSON.parse(json) as SavedState;
      if (typeof parsed.code === "string" && Array.isArray(parsed.u)) return parsed;
    }
  } catch {
    // fall through to defaults
  }
  return { code: DEFAULT_SHADER, u: [0.4, 0.3, 0.2] };
}

const initial = readUrl();

// ---- three.js: a full-screen quad ------------------------------------------

const canvas = document.getElementById("view") as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
const camera = new THREE.Camera();

const uniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(1, 1) },
  u1: { value: initial.u[0] },
  u2: { value: initial.u[1] },
  u3: { value: initial.u[2] },
};

const material = new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3,
  uniforms,
  vertexShader: VERT,
  fragmentShader: FRAG_HEADER + initial.code,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function resize() {
  const w = canvas.clientWidth || 1;
  const h = canvas.clientHeight || 1;
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
}
new ResizeObserver(resize).observe(canvas);

// ---- compile check ----------------------------------------------------------
// Compile the fragment source in a throwaway WebGL2 context so we can show the
// real driver error message instead of a blank canvas.

const checkCanvas = document.createElement("canvas");
const checkGl = checkCanvas.getContext("webgl2");

function compileError(code: string): string | null {
  if (!checkGl) return null; // if we can't check, just let three try
  const shader = checkGl.createShader(checkGl.FRAGMENT_SHADER);
  if (!shader) return null;
  checkGl.shaderSource(shader, "#version 300 es\n" + FRAG_HEADER + code);
  checkGl.compileShader(shader);
  const ok = checkGl.getShaderParameter(shader, checkGl.COMPILE_STATUS);
  const log = ok ? null : checkGl.getShaderInfoLog(shader);
  checkGl.deleteShader(shader);
  return log && log.trim() ? log.trim() : null;
}

const logEl = document.getElementById("log") as HTMLElement;

function apply(code: string) {
  const err = compileError(code);
  if (err) {
    logEl.textContent = err;
    return; // keep the last good shader on screen
  }
  logEl.textContent = "";
  material.fragmentShader = FRAG_HEADER + code;
  material.needsUpdate = true;
}

// ---- editor -----------------------------------------------------------------

let debounce = 0;
const editor = new EditorView({
  doc: initial.code,
  extensions: [
    basicSetup,
    cpp(), // GLSL is close enough to C for highlighting
    EditorView.updateListener.of((v) => {
      if (!v.docChanged) return;
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => apply(editor.state.doc.toString()), 250);
    }),
  ],
  parent: document.getElementById("editor") as HTMLElement,
});

apply(initial.code);

// ---- uniform sliders --------------------------------------------------------

const uniformsEl = document.getElementById("uniforms") as HTMLElement;
(["u1", "u2", "u3"] as const).forEach((name, i) => {
  const row = document.createElement("div");
  row.className = "uniform";

  const label = document.createElement("label");
  label.textContent = name;
  label.htmlFor = name;

  const range = document.createElement("input");
  range.type = "range";
  range.id = name;
  range.min = "0";
  range.max = "1";
  range.step = "0.01";
  range.value = String(initial.u[i]);

  const out = document.createElement("output");
  out.textContent = Number(range.value).toFixed(2);

  range.addEventListener("input", () => {
    const val = Number(range.value);
    uniforms[name].value = val;
    out.textContent = val.toFixed(2);
  });

  row.append(label, range, out);
  uniformsEl.appendChild(row);
});

// ---- share link -------------------------------------------------------------

const shareBtn = document.getElementById("share") as HTMLButtonElement;
shareBtn.addEventListener("click", async () => {
  const state: SavedState = {
    code: editor.state.doc.toString(),
    u: [uniforms.u1.value, uniforms.u2.value, uniforms.u3.value],
  };
  const hash = btoa(unescape(encodeURIComponent(JSON.stringify(state))));
  const url = `${location.origin}${location.pathname}#${hash}`;
  location.hash = hash;
  try {
    await navigator.clipboard.writeText(url);
    shareBtn.textContent = "Copied!";
    window.setTimeout(() => (shareBtn.textContent = "Copy share link"), 1200);
  } catch {
    shareBtn.textContent = "Copy failed";
    window.setTimeout(() => (shareBtn.textContent = "Copy share link"), 1200);
  }
});

// ---- loop -------------------------------------------------------------------

resize();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  uniforms.uTime.value = clock.getElapsedTime();
  renderer.render(scene, camera);
});
