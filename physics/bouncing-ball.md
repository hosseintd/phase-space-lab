# Bouncing ball

![Bouncing ball: a shrinking cloud in the (height, velocity) plane](../assets/ball.png)

[Open in the lab](https://hosseintd.github.io/phase-space-lab/#ball)

## What you see

Copies of a ball bounce on a floor and keep only part of their speed at each impact. Energy is lost, so the cloud in phase space shrinks. The black outline around the starting cloud is what the lab measures; the grey curve is the path of the cloud's centre.

## The model

Free fall, $`\ddot y = -g`$ with $`g = 9.81\ \mathrm{m/s^2}`$. At an impact the velocity becomes

```math
v \to -e\,v, \qquad 0 \le e \le 1,
```

where $`e`$ is the coefficient of restitution ("bounciness": the fraction of the speed that is kept). Optional quadratic air drag changes the fall to $`\ddot y = -g - k\,v|v|`$, with $`k`$ in 1/m and terminal speed $`v_t = \sqrt{g/k}`$. Units are metres and seconds.

In the $`(y, v)`$ plane each flight is a parabola, $`v^2 = 2g(y_{top} - y)`$.

The starting cloud is a filled ellipse centred at height 0.6 m with $`v = 0`$, with half-widths 0.055 m and 0.30 m/s.

## Why it happens

1. Flight without air drag is Hamiltonian, so it keeps area.
2. Each impact multiplies the area of the cloud by $`e^2`$. One factor $`e`$ comes from the velocities, which are all multiplied by $`e`$.
3. The second factor $`e`$: the copies leave the floor $`e`$ times slower, so their spread in arrival times turns into a spread in height that is $`e`$ times smaller.
4. After $`n`$ impacts (all copies having bounced $`n`$ times)
   ```math
   A_n = e^{2n} A_0 .
   ```
5. With $`e = 1`$ the area is kept, as Liouville's theorem says. With $`e < 1`$ energy is lost, the motion is not Hamiltonian, and the area shrinks.
6. **Zeno effect**: without drag, a ball dropped from rest at height $`h`$ bounces infinitely often but stops after the finite time
   ```math
   T = \sqrt{2h/g}\ \frac{1+e}{1-e}.
   ```
7. Air drag also shrinks the area, during the flights. The page shows the no-drag line $`e^{2n}`$ only when $`k = 0`$.
8. The outline has 160 points, and its area is found with the shoelace formula. While some outline points have hit the floor and others have not, the outline is torn at the floor and its area means nothing. The lab then shows the last clean value, marked "(held)".

## Things to try

- Press play and compare the measured area with the dashed $`e^{2n}`$ line after each bounce.
- Set $`e = 1`$: nothing is lost and the area stays the same.
- Reverse the velocities after a few bounces. With $`e = 1`$ the ball retraces its path; with $`e < 1`$ it does not go back where it came from.
- Raise the air drag $`k`$: the area now also shrinks during the flights, and the dashed line is no longer shown.

## Questions to think about

- By how much does air drag shrink the area? Try to find the law before you look it up.
- Why does reversal fail when $`e < 1`$?
- How can infinitely many bounces take only a finite time? Check with the formula for $`T`$ above.

## How the lab computes it

Exact parabolas between impacts. With drag, closed-form solutions on each leg: a $`\tan`$ while rising and a $`\tanh`$ while falling. The lab uses 2000 copies.

Without drag the lab agrees with scipy (integration with impact events) to $`10^{-14}`$ m after up to 7 impacts; with drag $`k = 0.3`$, to $`3\times10^{-12}`$ m. Outline area after $`n`$ impacts, relative to the start:

| $`n`$ | $`e = 0.8`$ | rule $`e^{2n}`$ | $`e = 1`$ |
|---|---|---|---|
| 1 | 0.64001 | 0.64 | 1.00001 |
| 2 | 0.40962 | 0.4096 | 1.00003 |
| 3 | 0.26218 | 0.262144 | 1.00007 |

The tiny excess at $`e = 1`$ comes from the 160-point polygon. Reversal with $`e = 1`$ retraces to $`10^{-14}`$; with $`e = 0.8`$ the copies end up far from where they started.

## Read more

Kardar §3.2 (Liouville's theorem, which holds here for $`e = 1`$).

[Back to the physics notes](README.md)
