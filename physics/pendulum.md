# Pendulum

![Pendulum: a cloud winding into a spiral in the phase plane](../assets/pendulum.png)

[Open in the lab](https://hosseintd.github.io/phase-space-lab/#pendulum)

## What you see

Copies of one pendulum start almost together. Big swings take longer than small ones, so the cloud winds into a thin spiral. Its area stays the same.

## The model

```math
H = \frac{p^2}{2ml^2} - mgl\cos\theta .
```

Lab units: $`m = l = g = 1`$, so $`H = p^2/2 - \cos\theta`$. The small-swing angular frequency is $`\omega_0 = \sqrt{g/l} = 1`$ and the period is $`T_0 = 2\pi`$; time is shown in units of $`T_0`$.

The energy at the bottom is $`-1`$. The **separatrix** (dashed curve) is the motion with energy $`+1`$ that just reaches the top: $`p = \pm 2\cos(\theta/2)`$. Inside it the pendulum swings. Outside it goes over the top, so such copies leave the plot on one side and come back on the other (the angle is periodic).

The **linearised** pendulum replaces $`\sin\theta`$ by $`\theta`$: $`H = p^2/2 + \theta^2/2`$. The restoring torque is then proportional to $`\theta`$, as in a balance wheel.

Starting sets:
- **Small swings**: a filled disc of radius 0.16 centred at $`\theta = 0.5`$, $`p = 0`$.
- **Big swings**: radius 0.25, centred at $`\theta = 2.2`$, $`p = 0`$.
- **Across the separatrix**: radius 0.25, centred at $`\theta = 0`$, $`p = 2`$.

A starting set you draw keeps only the copies that cannot leave the plotted window: energy at most $`3.2^2/2 - 1 = 4.12`$ for the pendulum, inside a circle of radius about $`\pi`$ for the linearised one.

## Why it happens

1. Each copy keeps its energy, so it stays on its own energy curve.
2. The period depends on the amplitude $`\theta_{max}`$:
   ```math
   T = \frac{4}{\omega_0} K\!\left(\sin\frac{\theta_{max}}{2}\right), \qquad K(k) = \int_0^{\pi/2}\frac{d\phi}{\sqrt{1-k^2\sin^2\phi}} .
   ```
   For small swings $`T \approx T_0\,(1 + \theta_{max}^2/16)`$, and $`T \to \infty`$ at the separatrix.
3. Swinging copies with more energy therefore lag behind (colour shows energy, blue low to red high: blue copies run ahead of red ones). The cloud is sheared along the energy curves and winds into a thin spiral. Its area stays the same. Above the separatrix it is the other way round: copies that go over the top complete a turn faster the more energy they have.
4. At long times the coarse-grained density spreads evenly along the band of energies the cloud covers: it becomes a function of the energy alone, which is stationary. This is the picture behind Kardar's statement that equilibrium densities depend on the coordinates only through $`H`$ and other conserved quantities (§3.2).
5. In the **across the separatrix** set, part of the cloud swings and part goes over the top. The fraction going over the top never changes, because each copy keeps its energy.
6. In the **linearised** pendulum every copy has the same period $`2\pi`$. The motion is a rigid rotation of the phase plane,
   ```math
   \theta(t) = \theta_0\cos t + p_0\sin t, \qquad p(t) = -\theta_0\sin t + p_0\cos t,
   ```
   so the cloud turns without changing shape and is back where it started after every period. There is no winding.

## Things to try

- Start with **Big swings**: blue (low-energy) copies run ahead of red ones and the cloud winds into a spiral.
- Switch to the linearised pendulum: the cloud just turns round and round.
- Try **Across the separatrix**: some copies swing, others spin over the top and leave the plot on one side to return on the other.

## Questions to think about

- Compare a small cloud near the bottom with one near the separatrix. Which winds up faster? Look at how $`T`$ depends on $`\theta_{max}`$.
- Draw a larger and a smaller starting set at the same place. How does the winding differ?
- How does $`\Delta S_{cg}`$ behave for the linearised pendulum compared with the real one, and why?

## How the lab computes it

A 4th-order Yoshida integrator: three leapfrog steps per step, with weights $`w_1 = 1/(2-2^{1/3})`$, $`w_0 = -2^{1/3}/(2-2^{1/3})`$ and a step of at most 0.05. It is symplectic (it keeps phase-space area exactly) and time-symmetric (reversing $`p`$ retraces the motion).

Checks, after $`t = 60`$ (about 9.5 periods): agreement with scipy's DOP853 (tolerance $`10^{-12}`$) to $`1.3\times10^{-4}`$ in angle and $`4\times10^{-5}`$ in momentum; largest energy error $`8\times10^{-7}`$. The linearised version agrees with the exact solution to $`7\times10^{-5}`$. Reversal returns to within $`3\times10^{-12}`$. The Jacobian determinant stays 1.0000000 where the motion has stretched small regions tenfold. The lab uses 5000 copies and a $`32 \times 24`$ coarse-graining grid over $`-\pi \le \theta < \pi`$, $`-3.2 \le p < 3.2`$.

## Read more

Kardar §3.2.

[Back to the physics notes](README.md)
