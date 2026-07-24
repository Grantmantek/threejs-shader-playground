# threejs-shader-playground

Write a GLSL fragment shader in the browser and watch it run. Uniform sliders,
compile errors shown inline (no blank screen), and a share button that puts the
whole thing in the URL.

**Live demo:** _add your GitHub Pages / Vercel link here_

![Demo](docs/demo.gif)

## Features

- Live editor (CodeMirror) — your code runs a quarter-second after you stop typing
- Three uniform sliders wired to `u1`, `u2`, `u3`
- Real driver compile errors printed under the editor; the last working shader
  stays on screen
- "Copy share link" encodes your code + slider values into the URL
- Built-in uniforms: `uTime`, `uResolution`, plus `vUv` and `fragColor`

## Prerequisites

- Node 20 or newer

## Install

```bash
npm install
npm run dev
```

## Usage

You write the body of a fragment shader. These are declared for you:

```glsl
uniform float uTime;      // seconds since load
uniform vec2  uResolution; // canvas size in pixels
uniform float u1, u2, u3;  // the three sliders (0..1)
in vec2 vUv;               // 0..1 across the quad
out vec4 fragColor;        // your output color
```

Type into the editor, drag the sliders, then hit **Copy share link** to save or
send a snapshot.

## Config

| What | Where | Notes |
| --- | --- | --- |
| Starting shader | `DEFAULT_SHADER` in `src/main.ts` | Shown when there's no URL state. |
| Available uniforms | `FRAG_HEADER` in `src/main.ts` | Add more and declare matching sliders. |
| Slider range | the slider setup loop | Defaults to 0..1, step 0.01. |
| Debounce | `setTimeout(..., 250)` | How long after a keystroke it recompiles. |

## Fork this

1. Add a uniform: declare it in `FRAG_HEADER`, add it to `uniforms`, and add a
   slider in the loop that sets `uniforms.<name>.value`.
2. Swap `DEFAULT_SHADER` for your own starter effect.
3. Want a texture? Add a `sampler2D` uniform and load an image into it.
4. Replace `docs/demo.gif` and drop your live link at the top.

## License

MIT — see [LICENSE](LICENSE).
