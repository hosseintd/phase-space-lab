# Kac ring

![Kac ring: blue and orange balls on a ring with marked edges](../assets/kac.png)

[Open in the lab](https://hosseintd.github.io/phase-space-lab/#kac)

## What you see

Blue and orange balls step round a ring. Fixed markers flip the colour of every ball that passes them. The rule is fully reversible, yet the colour difference decays steadily towards zero, at least for a while. The right panel shows the exact colour difference (solid) against a simple guess (dashed). This is a toy model by Mark Kac (1956).

## The model

$`N`$ sites on a ring (default 200), each holding one ball, blue or orange. A fraction $`\mu`$ of the $`N`$ edges between neighbouring sites carry a marker: $`M = \mathrm{round}(\mu N)`$ markers (default $`\mu = 0.1`$, so $`M = 20`$), placed at random once. At every step each ball moves one site clockwise, and a ball that crosses a marked edge changes colour. Everything starts blue. The colour difference is

```math
\Delta = \frac{N_{blue} - N_{orange}}{N}.
```

The balls are the particles of one single system, not an ensemble of copies.

## Why it happens

1. **The guess.** Assume that the colour of a ball arriving at an edge is independent of whether that edge is marked. (This is the analogue of Boltzmann's molecular chaos, the *Stosszahlansatz*.) Then $`N_{blue}(t+1) = (1-\mu)N_{blue}(t) + \mu N_{orange}(t)`$, and similarly for orange, so
   ```math
   \Delta(t+1) = (1-2\mu)\,\Delta(t) \quad\Rightarrow\quad \Delta(t) = (1-2\mu)^t\,\Delta(0),
   ```
   a steady decay to zero: an "H-theorem" for the ring.
2. **The exact facts.** The dynamics is deterministic and reversible: moving every ball anticlockwise undoes it. After $`N`$ steps every ball has passed every marker exactly once, so its colour has flipped $`M`$ times. If $`M`$ is even the ring is back at its start; if $`M`$ is odd every colour is reversed ($`\Delta = -1`$). After $`2N`$ steps it is always back.
3. So the guess cannot be exactly right. It fails because the markers are fixed: a ball's colour remembers which markers it has passed, so colour and markers become correlated.
4. Kac showed that, averaged over random layouts of the markers, $`(1-2\mu)^t`$ is exact for $`t < N`$ (when each edge is marked independently with probability $`\mu`$). For one large ring the actual curve stays close to it, with deviations of order $`1/\sqrt N`$, until the recurrence.
5. With the option **Re-draw markers at random every step**, the markers a ball meets are unrelated to its past. The guess then holds on average for all times, there is no recurrence, and reversing no longer retraces (the old markers are gone). Irreversibility enters through this randomness assumption, not through the mechanics.
6. Only whole numbers are involved, so reversal is exact at any time, unlike in the [hard-disk gas](hard-disks.md).

## Things to try

- Watch $`\Delta`$ follow the dashed guess down to zero, then keep going to step $`N`$.
- Reverse at any time: the ring retraces its steps exactly.
- Tick "Re-draw markers at random every step": the guess holds for good, and reversing no longer brings the colours back.

## Questions to think about

- How does the decay rate depend on $`\mu`$?
- What does the formula predict for $`\mu > 1/2`$? (The slider stops at 0.3.)
- How does the curve look for $`N = 50`$ compared with $`N = 1000`$?

## How the lab computes it

Exactly, with whole numbers only: each step moves every ball one site and flips the colour of those crossing a marker. Checks:
- $`N = 200`$, $`M = 20`$: back at the start after $`N`$ steps.
- $`N = 210`$, $`M = 21`$: all colours flipped after $`N`$ steps, back after $`2N`$.
- Reversing in the middle of a step retraces exactly.
- Averaged over 40 marker layouts ($`N = 2000`$, $`\mu = 0.05`$), $`\Delta`$ follows $`(1-2\mu)^t`$ for $`t \le 30`$ within 1.8 standard errors.
- With re-drawn markers, $`\Delta = 0.08`$ at step $`N`$: no return.

## Read more

Kardar §3.4–3.5 (molecular chaos, H-theorem, irreversibility). Kardar notes there that exactly reversible, integer-based simulations show the same macroscopic irreversibility; the Kac ring is such a model. It is not in Kardar itself; it is a standard illustration (M. Kac, 1956).

[Back to the physics notes](README.md)
