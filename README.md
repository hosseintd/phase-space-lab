# Phase Space Lab

Seven interactive simulations about phase space, ensembles and the arrow of time, made for a graduate course in statistical mechanics.

## [Open the lab](https://hosseintd.github.io/phase-space-lab/)

The simulations run on that page, in your browser, not here.

![Animated preview of the lab](assets/preview.gif)

## The seven systems

| System | What you see | Physics |
|---|---|---|
| [Box with walls](https://hosseintd.github.io/phase-space-lab/#box) | Copies of a free particle bounce between two walls; the cloud is stretched into stripes. | [box.md](physics/box.md) |
| [Ring](https://hosseintd.github.io/phase-space-lab/#ring) | Free particles on a loop; the cloud shears and wraps into thin stripes. | [ring.md](physics/ring.md) |
| [Pendulum](https://hosseintd.github.io/phase-space-lab/#pendulum) | Big swings take longer, so the cloud winds into a spiral. | [pendulum.md](physics/pendulum.md) |
| [Kicked rotor](https://hosseintd.github.io/phase-space-lab/#rotor) | A wheel kicked at regular intervals: orderly islands for weak kicks, chaos for strong ones. | [kicked-rotor.md](physics/kicked-rotor.md) |
| [Bouncing ball](https://hosseintd.github.io/phase-space-lab/#ball) | A ball loses energy at every bounce, and the area of the cloud shrinks. | [bouncing-ball.md](physics/bouncing-ball.md) |
| [Hard-disk gas](https://hosseintd.github.io/phase-space-lab/#disks) | Hundreds of colliding disks; any starting speeds relax to the Maxwell–Boltzmann curve. | [hard-disks.md](physics/hard-disks.md) |
| [Kac ring](https://hosseintd.github.io/phase-space-lab/#kac) | Balls on a ring with fixed colour-flipping markers: reversible rules, yet the colours mix. | [kac-ring.md](physics/kac-ring.md) |

## What you can do

- Drag on the phase plot to draw your own starting set (the five ensemble systems).
- Click a dot to follow one copy in both views.
- Reverse every velocity and see whether the motion retraces its steps.
- Switch on the coarse-grained view (box, ring, pendulum, kicked rotor).
- Change the speed.
- Keys: `Space` play/pause, `R` reset, `V` reverse.

## The physics

Short notes on the ideas and on each system are in [`physics/`](physics/README.md).

## Run it offline

Download or clone the repository and open `index.html` in a browser. Nothing to install.

## Checks

`verify/verify_physics.py` runs the lab's JavaScript in Chrome and compares it with independent Python solvers (NumPy, SciPy): 46 checks. `verify/check_page.py` opens every system in light and dark mode at desktop and phone width and reports JavaScript errors.

```
pip install playwright numpy scipy
python verify/verify_physics.py
```

This needs Google Chrome.

## Background

Made for MSc course (by Dr.Keivan Aghababaei Samani) in statistical mechanics that follows M. Kardar, *Statistical Physics of Particles* (Cambridge University Press, 2007), chapter 3.

## Acknowledgement

Built with help from Claude (Anthropic).

## Licence

MIT, see [LICENSE](LICENSE).
