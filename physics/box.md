# Box with walls

![Box with walls: a cloud of free particles in the phase plane](../assets/box.png)

[Open in the lab](https://hosseintd.github.io/phase-space-lab/#box)

## What you see

Each dot is a copy of one free particle bouncing between two walls. In the phase plot the cloud stretches; the part that leaves on the right comes back from below, moving left. After a while the cloud is wound into many thin stripes, but their total area has not changed.

## The model

A free particle between hard walls at $`x = \pm Q`$. Between the walls

```math
\dot x = p/m, \qquad \dot p = 0.
```

At a wall the momentum flips, $`p \to -p`$ (an elastic bounce). Lab units: $`m = Q = k_B T = 1`$.

The left view shows a two-dimensional box, but $`x`$ and $`y`$ move independently, and the phase plot shows $`(x, p_x)`$ only. The $`y`$ motion is there for the picture.

Starting sets:
- **Small cloud**: a filled ellipse centred at $`x = -0.45\,Q`$, $`p = 1`$, with half-widths $`0.12\,Q`$ and $`0.22`$.
- **All at the centre (Kardar 3.1)**: every copy starts at $`x = 0`$ with a momentum drawn from the Maxwell distribution $`f(p) \propto e^{-p^2/2mk_BT}`$. The starting density is $`\rho(q, p, 0) = \delta(q)\, f(p)`$, where $`\delta(q)`$ says that all copies sit at $`q = 0`$.

## Why it happens

1. Between the walls $`p`$ does not change and $`x`$ grows at the rate $`p/m`$. Every horizontal line of the cloud moves at its own speed.
2. A copy that reaches $`x = +Q`$ re-appears at the same $`x`$ with negative momentum: in the lower half of the plot, moving left. That is why the cloud comes back from below.
3. Fast copies hit the walls more often than slow ones, so copies with different $`p`$ are at different stages of their back-and-forth journey. The cloud is sheared and wound into more and more thin stripes.
4. Unfolding the walls (see below) shows that the motion is a shear of the plane followed by folding it back onto the box. Neither step changes areas, so the area is conserved, as Liouville's theorem says.

## Things to try

- Press play with **Small cloud**: it stretches, hits the right wall and re-enters the plot from below.
- Choose **All at the centre**: all copies start at one point with different speeds.
- Let it run, then reverse the velocities: the stripes fold back into the starting set. After 40 time units forwards and 40 back, the largest distance of any copy from its start is $`7\times10^{-15}`$.

## Questions to think about

- For the start "All at the centre", how would you write $`\rho(q, p, t)`$ at a later time? (This is Kardar's problem 3.1.)
- What do $`\langle q^2\rangle`$ and $`\langle p^2\rangle`$ do as time goes on? Predict, then compare with the reading $`\langle x^2\rangle/Q^2`$ on the page.
- What does the coarse-grained density look like after a long time, and what does $`\Delta S_{cg}`$ do?

## How the lab computes it

Exactly, by "unfolding" the walls: a copy moves on a straight line $`X = x_0 + Q + p t`$ through mirror images of the box. With $`n = \lfloor X/2Q \rfloor`$ and $`u = X - 2Qn`$, the position is $`u - Q`$ (momentum $`p`$) if $`n`$ is even and $`Q - u`$ (momentum $`-p`$) if $`n`$ is odd. The number of wall hits is $`|n|`$. There is no time step.

Check against an independent wall-to-wall event solver (5000 copies): positions agree to $`1.3\times10^{-12}`$ after up to 75 wall hits, and the hit counts are identical. The lab uses 5000 copies and a $`16 \times 16`$ coarse-graining grid.

## Read more

Kardar, problem 3.1 (one-dimensional gas); §3.2.

[Back to the physics notes](README.md)
