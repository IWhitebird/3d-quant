# 3D Quant

![3D Quant: quant trading math you can see](public/og.jpg)

**Quant trading math you can see.** Fifty interactive 3D scenes, one for each core formula behind trading systems, grouped into ten levels from probability to machine learning. Built for beginners, useful for people who already know the formulas.

**Live: [iwhitebird.github.io/3d-quant](https://iwhitebird.github.io/3d-quant/)**

![Random price paths scene](docs/preview.jpg)

Every scene has sliders that reshape the picture as you drag, one headline number, "try this" buttons that walk you through the key insight, and the matching Python call.

## Scenes

Ten levels, five formulas each. The levels and numbering follow [quant-trading-math](https://github.com/51bodila/quant-trading-math).

**Level 1 · Probability** — the language of uncertainty

| # | Formula | The takeaway |
|:-:|---|---|
| 1.1 | Bayes' rule | A positive test is not the whole story |
| 1.2 | Expectation | Averages simply add up |
| 1.3 | Variance | Variance is the average squared miss |
| 1.4 | Total expectation | A trade is worth its balance point |
| 1.5 | Distributions | Three shapes that randomness keeps taking |

**Level 2 · Statistics** — is it real or is it noise?

| # | Formula | The takeaway |
|:-:|---|---|
| 2.1 | Standard error | More data narrows the average, slowly |
| 2.2 | Sharpe t-stat | A good Sharpe ratio still has to last |
| 2.3 | OLS regression | The best-fit sheet is a hedge recipe |
| 2.4 | Correlation, R² | Correlation sees straight lines, and nothing else |
| 2.5 | Multiple testing | Test enough ideas and some will pass by luck |

**Level 3 · Linear algebra** — how everything moves together

| # | Formula | The takeaway |
|:-:|---|---|
| 3.1 | Covariance | The table behind every risk model |
| 3.2 | Portfolio variance | Mix two risky things and the risk does not add up |
| 3.3 | PCA | When everything moves together, you own one bet |
| 3.4 | Conditioning | Near-twin assets make the optimiser go wild |
| 3.5 | Shrinkage | A little bias buys a lot of stability |

**Level 4 · Calculus and optimization** — find the best decision

| # | Formula | The takeaway |
|:-:|---|---|
| 4.1 | Taylor expansion | Up close, every curve is a slope and a bend |
| 4.2 | Gradient descent | Walk downhill, but mind your step size |
| 4.3 | Lagrange | The best split of a fixed budget |
| 4.4 | Mean-variance | A 1% change of mind can flip the whole portfolio |
| 4.5 | Jensen | Big swings eat your growth |

**Level 5 · Time series** — markets have memory, sometimes

| # | Formula | The takeaway |
|:-:|---|---|
| 5.1 | Log returns | Log returns add up, simple returns do not |
| 5.2 | Autocorrelation | Does today say anything about tomorrow? |
| 5.3 | Stationarity | Prices wander off, spreads come home |
| 5.4 | Cointegration | Tied together: how fast does the gap close? |
| 5.5 | GARCH | Calm follows calm, storms follow storms |

**Level 6 · Stochastic calculus** — the math of random paths

| # | Formula | The takeaway |
|:-:|---|---|
| 6.1 | Random walk | Distance grows with the square root of time |
| 6.2 | Brownian motion | Square the wiggles and they add up to time |
| 6.3 | GBM price paths | One stock, a hundred possible futures |
| 6.4 | Itô's lemma | Shake a curve and its average drifts |
| 6.5 | Gambler's ruin | A fair game gives you start ÷ target, no more |

**Level 7 · Derivatives** — pricing the future

| # | Formula | The takeaway |
|:-:|---|---|
| 7.1 | Black-Scholes | What an option is worth, everywhere at once |
| 7.2 | Put-call parity | A call and a put are locked together |
| 7.3 | The Greeks | One option, four ways to react |
| 7.4 | Implied vol | Every option price hides a volatility |
| 7.5 | Gamma P&L | Big moves pay, quiet days cost |

**Level 8 · Portfolio and risk** — how much to bet, how much you can lose

| # | Formula | The takeaway |
|:-:|---|---|
| 8.1 | CAPM | Alpha is the return the market cannot explain |
| 8.2 | Fama-French | Much of what looks like alpha is a tilt you can buy |
| 8.3 | Sharpe ratio | Sharpe: how fast skill pulls away from luck |
| 8.4 | Kelly sizing | Even with an edge, betting too big loses |
| 8.5 | VaR and drawdown | How much can you lose on a bad day? |

**Level 9 · Microstructure** — where the edge leaks out

| # | Formula | The takeaway |
|:-:|---|---|
| 9.1 | Spread and mid | Every round trip pays the spread |
| 9.2 | Book imbalance | The price leans toward the shorter queue |
| 9.3 | Market impact | Four times the size, only twice the push |
| 9.4 | VWAP and TWAP | A fill is only good or bad against a benchmark |
| 9.5 | Market making | Long? Quote lower. Short? Quote higher. |

**Level 10 · Research and ML** — the art of not fooling yourself

| # | Formula | The takeaway |
|:-:|---|---|
| 10.1 | Backtest biases | A great backtest can be a leak |
| 10.2 | Walk-forward | Test only on what comes next |
| 10.3 | Deflated Sharpe | Beat the best that luck can do |
| 10.4 | Precision, recall | Be right more often, or catch more winners |
| 10.5 | Regimes (HMM) | The market has moods you cannot see |

## Run it

Requires [Bun](https://bun.sh).

```bash
bun install
bun start        # dev server on http://localhost:11000, opens the browser
```

| Command | What it does |
|---|---|
| `bun dev` | Dev server with hot reload, on port 11000 |
| `bun start` | Same, and opens the browser |
| `bun run build` | Production build into `dist/` |
| `bun run preview` | Serve the production build locally |
| `bun run typecheck` | Type-check everything (the build does this first) |
| `bun test` | Unit tests for the math |
| `bun run lint` | ESLint |

The build uses relative paths, so `dist/` can be hosted from any static host or sub-path. Every push to `main` is built and published to GitHub Pages by `.github/workflows/pages.yml`.

In the app: the dock at the bottom picks a level (1 to 10) and a formula, ☰ opens an index of all fifty, and the ← → keys step through them. Every scene has its own link (`#kelly`, `#garch`, ...).

## Project layout

```
index.html              page shell
src/
  main.ts               panels, controls, navigation, scene switching, render loop
  stage.ts              renderer, bloom, camera, lights, floor
  kit.ts                shared drawing helpers: surfaces, lines, labels, markers, bars, dots, ribbons, path bundles
  math.ts               shared numeric core (normal distribution, seeded random numbers, solver) and number formatting
  theme.ts              the palette, every colour in one place
  scene.ts              what a scene and a level are: the types every scene is checked against
  styles.css            UI styles, film grain
  qtmath/               the formulas themselves: TypeScript ports of the reference Python, one file per level
  scenes/
    index.ts            the registry: imports the ten levels
    01-probability/     one folder per level: an index.ts listing its scenes, and one file per formula
    ...
    10-research-ml/
tests/                  reference values for the math, one file per level
```

### Adding a scene

Create `src/scenes/<level>/your-scene.ts` and add it to that level's `index.ts`. A scene is a plain object passed through `defineScene`:

```ts
import { defineScene } from '../../scene';

export default defineScene({
  id: 'my-scene', ref: '5.6', nav: 'Dock label',   // id is the link (#my-scene), ref the formula number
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
});
```

`params` is typed from the scene's own `controls`: a slider is a `number`, a switch is one of its options, and a mistyped key in a "try this" is a compile error. The values are eased toward the sliders, so shapes morph instead of jumping. `reveal` runs from 0 to 1 when the scene opens and drives the build-up animation. The model sits in a box with x and z from -1 to 1 and height from 0 to 1.

House rules for the look: big shapes are matte (`makeBars`, `T.matte`), only thin lines glow, vermilion means a loss, a danger or "you are here", and all text in the scene goes through `label()`.

## Credits

The formulas, level structure and reference values follow [quant-trading-math](https://github.com/51bodila/quant-trading-math) by @51bodila (MIT): 10 levels, 50 formulas, with tested Python. The numbers shown here are checked against the same values in `tests/`, and each scene's "Same number in Python" panel is a call into that package.

Built with [three.js](https://threejs.org), [KaTeX](https://katex.org), [Vite](https://vite.dev) and TypeScript.

## License

MIT. See [LICENSE](LICENSE). Educational material, not financial advice.
