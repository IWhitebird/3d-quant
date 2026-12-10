# 3D Quant

**Quant trading math you can see.** Interactive 3D scenes that make the core ideas behind trading systems click in a few seconds, for beginners and for people who already know the formulas.

![Random price paths scene](docs/preview.jpg)

Every scene has sliders that reshape the picture as you drag, one headline number, "try this" buttons that walk you through the key insight, and the matching Python call.

## Scenes

| # | Scene | What you see |
|:-:|---|---|
| 01 | **Bayes' rule** | 10,000 people as tiles. With a rare illness and a 99% accurate test, a positive result is only 50% likely to be real. |
| 02 | **Correlation and PCA** | A cloud of three-stock returns that stretches from a ball into a cigar as correlation rises, and diversification disappears. |
| 03 | **Gradient descent** | A ball stepping down a loss bowl: smooth, zig-zagging, or blowing up, depending on the step size. |
| 04 | **Random price paths** | A hundred possible futures of one stock, and why the typical outcome sits below the average (volatility drag). |
| 05 | **Black-Scholes** | The value of a call option for every stock price and time to expiry, switchable to each Greek. |
| 06 | **Kelly sizing** | Long-run growth for every bet size: even with an edge, betting too big loses. |

## Run it

Requires [Bun](https://bun.sh).

```bash
bun install
bun start        # dev server, opens the browser
```

| Command | What it does |
|---|---|
| `bun dev` | Dev server with hot reload |
| `bun start` | Same, and opens the browser |
| `bun run build` | Production build into `dist/` |
| `bun run preview` | Serve the production build locally |
| `bun test` | Unit tests for the math |
| `bun run lint` | ESLint |

The build uses relative paths, so `dist/` can be hosted from any static host or sub-path.

## Project layout

```
index.html              page shell
src/
  main.js               panels, controls, scene switching, render loop
  stage.js              renderer, bloom, camera, lights, floor
  kit.js                shared drawing helpers: surfaces, thick lines, labels, markers
  math.js               the quant math and number formatting
  theme.js              the palette, every colour in one place
  styles.css            UI styles, film grain
  scenes/               one file per scene, registered in scenes/index.js
tests/math.test.js      reference values for the math
```

### Adding a scene

Create `src/scenes/your-scene.js` and add it to `src/scenes/index.js`. A scene is a plain object:

```js
export default {
  id: 'my-scene', n: '07', nav: 'Dock label', level: 'Level 5 · Time series',
  title: 'The one-line takeaway',
  tex: String.raw`y = f(x)`,            // KaTeX
  plain: 'Plain-language explanation.',
  cam: [3.2, 2.4, 4.0],                 // starting camera position
  controls: [{ key: 'x', label: 'A slider', min: 0, max: 1, step: 0.01, value: 0.5, fmt: v => v.toFixed(2) }],
  tries: [{ label: 'Push it to the limit', set: { x: 1 }, note: 'What the viewer should notice.' }],
  init(group) {                         // build objects once...
    return (params, time, reveal, dt) => { /* ...then update them in place every frame */ };
  },
  read(params) {                        // numbers for the right-hand panel
    return { hero: { v: '42', k: 'what this number means' }, rows: [], code: 'python_call()' };
  },
};
```

`params` are eased toward the slider values, so shapes morph instead of jumping. `reveal` runs from 0 to 1 when the scene opens and drives the build-up animation.

## Credits

The formulas, level structure and reference values follow [quant-trading-math](https://github.com/51bodila/quant-trading-math) by @51bodila (MIT): 10 levels, 50 formulas, with tested Python. The numbers shown here are checked against the same values in `tests/math.test.js`.

Built with [three.js](https://threejs.org), [KaTeX](https://katex.org) and [Vite](https://vite.dev).

## License

MIT. See [LICENSE](LICENSE). Educational material, not financial advice.
