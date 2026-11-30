# Kicked rotor

![Kicked rotor: orderly islands and a chaotic sea](../assets/rotor.png)

[Open in the lab](https://hosseintd.github.io/phase-space-lab/#rotor)

## What you see

A freely spinning wheel gets a short kick once per time unit. The phase plot is drawn once per kick. Grey dots mark orbits of a grid of starting points, so you can see the structure for the chosen kick strength $`K`$: orderly islands and, for stronger kicks, a large chaotic sea. A cloud in the sea is stirred for real; a cloud in an island only shears and rotates.

## The model

A wheel with angle $`\theta`$ and angular momentum $`p`$ spins freely and, once per time unit, gets a short kick of strength $`K\sin\theta`$: a brief pull towards $`\theta = \pi`$ ("down"), as if gravity were switched on for an instant. $`\theta = 0`$ is "up". The moment of inertia and the kick period are both 1.

Seen once per kick this is the **standard map** (Chirikov):

```math
p_{n+1} = p_n + K\sin\theta_n, \qquad \theta_{n+1} = \theta_n + p_{n+1}\quad(\mathrm{mod}\ 2\pi).
```

Momentum is shown modulo $`2\pi`$: the map does not change if $`p \to p + 2\pi`$, so rotors whose momenta differ by $`2\pi`$ look the same at every kick. The phase plot is then a torus, $`0 \le \theta < 2\pi`$, $`-\pi \le p < \pi`$. Colours show the starting angle.

## Why it happens

1. One kick keeps area. The Jacobian matrix (how a small displacement changes in one kick) is
   ```math
   \begin{pmatrix}1+K\cos\theta & 1\\ K\cos\theta & 1\end{pmatrix},
   ```
   and its determinant is exactly 1.
2. For $`K = 0`$ there are no kicks: a free rotor, which seen once per kick is the [Ring](ring.md) again.
3. For small $`K`$ most orbits lie on smooth curves. The point $`(\pi, 0)`$ is a stable fixed point for $`0 < K < 4`$, surrounded by an **island** of regular orbits.
4. As $`K`$ grows the smooth curves break up. Near $`K \approx 0.97`$ the last curves running all the way round in $`\theta`$ disappear, and chaotic orbits can wander to any momentum. At $`K = 1.5`$ (the default) a large chaotic sea surrounds the islands.
5. **Chaos** means that neighbouring starting points separate exponentially fast. A cloud in the sea is stretched and folded across it (genuine mixing), so the coarse-grained entropy rises much faster than in the Ring or the [Box](box.md).
6. "Run backwards" applies the exact inverse map, $`\theta_n = \theta_{n+1} - p_{n+1}`$ and $`p_n = p_{n+1} - K\sin\theta_n`$. On paper this always works. On a computer, rounding errors of 1 part in $`10^{16}`$ grow exponentially in the sea, until they reach the size of the cloud and it no longer finds its way home. In an island they stay tiny.

Measured at $`K = 1.5`$: the mean distance from the start after $`n`$ kicks forwards and $`n`$ back, for a cloud in the chaotic sea. The cloud's radius is 0.1.

| Kicks $`n`$ | Mean distance from the start |
|---|---|
| 20 | $`6\times10^{-12}`$ |
| 40 | $`1\times10^{-7}`$ |
| 60 | $`2\times10^{-3}`$ |
| 80 | 0.19 |
| 100 | 0.9 |

For a cloud in an island the distance is $`2\times10^{-15}`$ even for $`n = 100`$.

## Things to try

- Set $`K = 0`$: this is the Ring, seen once per kick.
- Raise $`K`$ slowly and watch the grey orbits break up into islands and a chaotic sea.
- In the chaotic sea, run about 100 kicks forwards and then backwards: the cloud does not come home.
- Do the same in an island: it always does.

## Questions to think about

- In the chaotic sea, how many kicks can you run forwards and back before the cloud fails to return? Does that number change if you draw a smaller starting set?
- Start the **Rectangle** and compare $`\Delta S_{cg}`$ after the same number of kicks at $`K = 0`$ and at $`K = 1.5`$. What differs, and why?
- Follow the island around $`(\pi, 0)`$ as $`K`$ rises towards 4 and past it. What do you see?

## How the lab computes it

The lab applies the map above directly, one kick at a time, to 4000 copies, with a $`24 \times 24`$ coarse-graining grid. Checks: 15 kicks agree with an independent implementation to $`3\times10^{-12}`$; $`\det J = 1`$ to $`10^{-8}`$; $`K = 0`$ equals the free rotor to $`3\times10^{-14}`$.

## Read more

Kardar §3.2 (ergodicity). The kicked rotor itself is not in Kardar.

[Back to the physics notes](README.md)
