# Ring

![Ring: free particles on a loop, sheared into stripes](../assets/ring.png)

[Open in the lab](https://hosseintd.github.io/phase-space-lab/#ring)

## What you see

Copies of a free particle on a loop. Leaving the plot on the right means coming back on the left with the same momentum. The starting rectangle tilts, wraps round and becomes a pile of thin stripes, and the blurred (coarse-grained) picture fills the whole ring.

## The model

Free particles on a ring of circumference $`L`$: a box with periodic edges. $`H = p^2/2m`$ and the exact motion is

```math
x(t) = (x_0 + p\,t/m)\ \mathrm{mod}\ L, \qquad p(t) = p_0 .
```

Lab units: $`m = L = p_{max} = 1`$. The time unit is $`mL/p_{max}`$, the time the fastest copy needs for one lap. In the real-space view, $`x = 0 = L`$ is at nine o'clock and $`x`$ grows clockwise, so the top half of the ring is $`0 \le x \le L/2`$, read left to right like the plot.

Starting sets:
- **A**: the rectangle $`0 \le x < L/2`$, $`0 \le p < p_{max}`$. All copies move right; the bottom edge, $`p = 0`$, stays put.
- **B**: $`0 \le x < L/2`$, $`-p_{max} \le p < p_{max}`$. The top half moves right and the bottom half moves left.
- **Gas in half the ring**: $`0 \le x < L/2`$, momenta Gaussian with standard deviation $`0.35\,p_{max}`$, cut off at $`|p| < p_{max}`$.

Unfolding links the two systems: free motion on a ring of circumference $`4Q`$, with each state $`(x, p)`$ identified with $`(-x, -p)`$ ($`x`$ measured from one wall), is exactly the motion between two reflecting walls a distance $`2Q`$ apart. That is how the lab computes the [Box](box.md).

## Why it happens

1. Each horizontal line of the cloud (fixed $`p`$) moves at its own speed $`p/m`$. The top edge is fastest.
2. A vertical line $`x = x_0`$ therefore becomes the line $`x = x_0 + p\,t/m`$, whose slope in the plot is
   ```math
   \frac{dp}{dx} = \frac{m}{t}.
   ```
   It gets flatter with time. This is a **shear**: each horizontal line slides sideways in proportion to its height. Its Jacobian determinant (the factor by which small areas are multiplied) is 1, so area is kept.
3. Once the sheared set is wider than $`L`$, the part beyond $`x = L`$ re-enters at the left, and the set becomes stripes. At fixed $`p`$ the copies always cover an interval of length $`L/2`$, shifted by $`pt/m`$. At fixed $`x`$ the covered momenta form bands of width $`mL/2t`$ spaced $`mL/t`$ apart. So the stripes grow thinner and more numerous: their number across the momentum range grows like $`p_{max}\,t/(mL)`$.
4. At long times the cloud is spread round the whole ring. With the grid cells fixed, the coarse-grained density becomes uniform in $`x`$ (the momentum distribution is unchanged), and $`\Delta S_{cg} \to k_B \ln 2`$ per copy for all three starting sets: the same entropy increase as the free (Joule) expansion of an ideal gas into twice its volume. The chart marks $`\ln 2`$.
5. Reversal: flipping every momentum, $`p \to -p`$, un-shears the stripes. After the same time the starting rectangle is back, now with reversed momenta, so in A it reappears in the lower half of the plot.

## Things to try

- Press play with A: the fast top edge races ahead, and the part that leaves on the right comes back on the left.
- Wait for thin stripes, then reverse: every stripe winds back. The largest distance from the start is $`2\times10^{-15}`$.
- Turn on the coarse-grained view: the blurred picture fills the ring while the fine picture loses nothing.
- Compare A and B.

## Questions to think about

- How long until the stripes are thinner than one grid cell, and how does that time depend on the cell size?
- Why does $`\Delta S_{cg}`$ not come back down by itself, but does after a reversal?
- What would change if the momenta could take only a few equally spaced values?

## How the lab computes it

Exactly: $`x \leftarrow (x + p\,\delta t/m)\ \mathrm{mod}\ L`$ once per frame, with no approximation besides rounding. It equals $`(x_0 + pt)\ \mathrm{mod}\ L`$ to $`1.3\times10^{-13}`$ at $`t = 10`$, and the coarse-grained entropy agrees with an independent Python count to $`10^{-12}`$.

Measured with 5000 copies and $`16\times16`$ cells over $`0 \le x < L`$, $`-p_{max} \le p < p_{max}`$, at $`t = 300`$:

| Start | $`\Delta S_{cg}/k_B`$ |
|---|---|
| A | 0.688 |
| B | 0.680 |
| Gas | 0.684 |

The limit is $`\ln 2 = 0.693`$. The small shortfall is the expected finite-sample bias (about $`-0.006`$) plus noise. Half of the copies end up in each half of the ring (0.49 to 0.51).

## Read more

Kardar §3.1–3.2; §3.5 (coarse-graining and irreversibility). Kardar's own example there is the "gas in half the ring" start: particles that begin in one half of a box spread irreversibly over the whole box.

[Back to the physics notes](README.md)
