# Hard-disk gas

![Hard-disk gas: colliding disks and their speed distribution](../assets/disks.png)

[Open in the lab](https://hosseintd.github.io/phase-space-lab/#disks)

## What you see

Hundreds of disks collide elastically in a box; each dot is one disk, coloured by speed. In the right panel the bars show the speeds of the disks now, and the line is the equilibrium curve. Whatever the starting speeds, the bars settle on the line, and Boltzmann's $`H`$ (defined below) goes down.

## The model

$`N`$ equal disks (default 400, adjustable from 100 to 800) in a unit square box, covering 12% of its area: radius $`r = \sqrt{0.12/(N\pi)}`$, about 0.0098 for $`N = 400`$. Collisions between disks, and with the walls, are elastic. Units: box side 1, disk mass 1.

Starting states:
- **Same speed**: all speeds 1, random directions.
- **Hot and cold halves**: left half at speed 0.6, right half at 1.28, so $`\langle v^2\rangle = 1`$ as well.
- **All in the left half**: the gas then also expands into the empty half.

Kinetic energy is conserved, so $`\langle v^2\rangle = 1`$ for good. In two dimensions $`\langle v^2\rangle = 2k_BT/m`$, so the gas ends at $`k_BT/m = 1/2`$. The equilibrium speed distribution (the black curve) is the two-dimensional Maxwell–Boltzmann law,

```math
P(v) = \frac{m v}{k_B T}\, e^{-m v^2/2k_B T}
```

(in 2D the prefactor is $`v`$; in 3D it is $`v^2`$).

**Boltzmann's $`H`$** is $`H(t) = \int f \ln f \, d^2v`$, with $`f`$ the velocity distribution normalised to 1. The lab estimates it from a histogram of speeds (32 bins of width $`\Delta v`$ for $`0 \le v < 3.6`$; rare faster disks go into further bins of the same width), assuming that velocities point in all directions equally, so $`f \approx P_b/(2\pi v_b\,\Delta v)`$ and

```math
H \approx \sum_b P_b \ln\frac{P_b}{2\pi v_b\,\Delta v},
```

with $`P_b`$ the fraction of disks in bin $`b`$ and $`v_b`$ its centre speed. The equilibrium value is $`H_{MB} = -\ln(2\pi k_BT/m) - 1 = -\ln\pi - 1 \approx -2.145`$.

Kardar's $`H`$ uses the one-particle density $`f_1(\vec p, \vec q)`$ in position and momentum, normalised to the number of particles, and gives the Boltzmann entropy $`S_B = -k_B H`$ (§3.6). The lab's $`H`$ is per particle and uses velocities only; for a gas spread uniformly over the box the two differ by a factor $`N`$ and an additive constant, so they rise and fall together.

## Why it happens

1. The H-theorem ($`dH/dt \le 0`$ for the Boltzmann equation, §3.5) rests on **molecular chaos**: the velocities of two disks about to collide are assumed to be uncorrelated (§3.4). Under that assumption $`H`$ falls until the speeds follow the Maxwell–Boltzmann law (§3.6).
2. In the lab this takes only a few collisions per disk: $`H = -1.99`$ after 2 collisions per disk and $`-2.09`$ after 3, close to the curve.
3. Reversing every velocity creates a state where molecular chaos fails: every pair is set up to "un-collide". That is why $`H`$ can climb after a reversal without contradicting the theorem.
4. The reversal works only for a limited time. Small differences grow about twentyfold for every collision per disk (measured), so rounding errors of 1 part in $`10^{16}`$ reach the size of a disk after 10 to 15 collisions per disk. After that the gas no longer retraces its path.

## Things to try

- Press play: the single spike of equal speeds spreads into the Maxwell–Boltzmann curve within a few collisions per disk.
- After two or three collisions per disk, reverse the velocities: the gas runs back and $`H`$ climbs again. After 3 collisions per disk the mean position error is $`3\times10^{-13}`$ and $`H`$ returns to its starting value, 0.39.
- Reverse after twenty collisions per disk instead: it no longer works. The mean position error is 0.15 and $`H`$ stays at $`-2.12`$.

## Questions to think about

- Start from **Hot and cold halves**. How long, in collisions per disk, until the two halves look alike? Does $`H`$ start higher or lower than for **Same speed**?
- With 400 disks, reversal stops working somewhere between 10 and 20 collisions per disk. Does that change with 100 or 800 disks? Predict, then test it.
- Boltzmann's $`H`$ here counts only speeds. A gas that starts **All in the left half** also has to spread in space. Does $`H`$ show this? Why, or why not?

## How the lab computes it

Event-driven molecular dynamics: the program finds the exact time of the next collision (disk–disk or disk–wall), moves every disk in a straight line to that moment, applies the elastic collision rule, and repeats. There is no time step. The event bookkeeping agrees with a brute-force solver (30 disks, 100 events) to $`10^{-11}`$.

Measured at $`N = 400`$, about 23 to 24 collisions per disk per time unit (the page shows the count):
- After $`t \ge 2.5`$ the speeds pass a Kolmogorov–Smirnov test (does a sample look like it comes from a given law?) against the 2D Maxwell–Boltzmann law: $`p = 0.98`$ for 14 400 speeds, with no sign of a difference.
- The time-averaged $`H`$ is $`-2.116`$ (standard deviation 0.009), against $`H_{MB} = -2.145`$. The small offset is the expected bias of a histogram estimate with 400 disks.
- Energy is kept to $`10^{-15}`$ (relative) after 484 collisions per disk, and no disks overlap.

## Read more

Kardar §3.4 (Boltzmann equation, molecular chaos), §3.5 (H-theorem), §3.6 (Maxwell–Boltzmann distribution).

[Back to the physics notes](README.md)
