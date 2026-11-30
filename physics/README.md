# The physics behind the lab

The ideas that the seven systems share. Each system also has its own page (list at the end).

## Phase space and ensembles

One particle moving along a line is in a definite state when we know its position $`x`$ and its momentum $`p`$. The plane of $`(x, p)`$ is its **phase space**; one point is one complete state. The state moves according to Hamilton's equations,

```math
\dot x = \frac{\partial H}{\partial p}, \qquad \dot p = -\frac{\partial H}{\partial x},
```

where the Hamiltonian $`H(x,p)`$ is the energy written as a function of position and momentum.

An **ensemble** is a large set of copies of the same system that start from slightly different states. In the lab each dot in the phase plot is one copy, so a cloud of dots is an ensemble, and its density is $`\rho(x, p, t)`$. Two exceptions: in the hard-disk gas and the Kac ring the dots are the particles of one single system.

## Liouville's theorem

For Hamiltonian motion the density is constant along each trajectory (Kardar §3.2):

```math
\frac{d\rho}{dt} = 0 \quad\Longleftrightarrow\quad \frac{\partial \rho}{\partial t} = -\{\rho, H\},
```

where $`\{\rho, H\}`$ is the Poisson bracket. The consequence is that the area occupied by the cloud (the volume, in higher dimensions) never changes. The cloud can be stretched and folded into thin filaments, but it cannot be compressed. The fine-grained Gibbs entropy $`S = -k_B \int \rho \ln \rho \, dx\, dp`$ is therefore constant in time.

## Stretching and coarse-graining

Look with blurred eyes. Divide phase space into cells and replace the density in each cell by its cell average $`\bar\rho`$. The lab's coarse-grained entropy is

```math
S_{cg} = -k_B \sum_c P_c \ln\frac{P_c}{a},
```

with $`P_c`$ the fraction of copies in cell $`c`$ and $`a`$ the cell area. This is $`-k_B\int \bar\rho \ln \bar\rho`$. Only changes $`\Delta S_{cg}`$ matter, because the absolute value depends on the units of area.

Averaging within cells can only raise this entropy, $`S_{cg} \ge S`$ (the function $`x\ln x`$ is convex). So if the starting set exactly fills whole cells, as the Ring's rectangles do, $`\Delta S_{cg}(t) \ge 0`$ at all times, up to small fluctuations because the lab uses a finite number of dots. Once the filaments are thinner than a cell, $`S_{cg}`$ rises although nothing is lost at the fine level. This is the standard way to reconcile Liouville's theorem with the approach to equilibrium.

## Reversibility and recurrence

Hamilton's equations are unchanged if time runs backwards and every velocity is reversed. So reversing all velocities makes a Hamiltonian system retrace its path. How can the laws then produce an arrow of time? This is the reversibility paradox, often called Loschmidt's objection to Boltzmann's H-theorem; Kardar discusses the question in §3.5.

A computer rounds numbers to about 1 part in $`10^{16}`$. In regular motion such errors grow slowly, and reversal works for a very long time. In chaotic motion they grow exponentially, so reversal works only for a limited time (kicked rotor, hard disks). The Kac ring uses whole numbers only, so its reversal is always exact.

**Recurrence** (Poincaré): a bounded Hamiltonian system comes back arbitrarily close to its starting state if you wait long enough. The Kac ring returns exactly after $`2N`$ steps.

## How to read the lab

- The left panel is real space. The right panel is phase space; for the gas it shows the speed distribution, and for the Kac ring the colour difference over time.
- A dot is one copy of the system (in the gas and the Kac ring, one particle of the single system).
- Colours run blue, grey, red. In the five ensemble systems they mark a starting value (momentum, energy or angle; each panel says which), so you can follow how layers of the cloud move relative to each other. In the gas they show each disk's present speed.
- Draw a rectangle on the phase plot to make your own starting set; click a dot to follow that copy in both views.
- "Reverse velocities" turns the motion round. "Coarse-grained view" shades each cell by how many copies it holds. Keys: `Space` play/pause, `R` reset, `V` reverse.

## The seven pages

| Page | Idea |
|---|---|
| [Box with walls](box.md) | Shear and folding by reflection (Kardar problem 3.1) |
| [Ring](ring.md) | Shear on a periodic space; coarse-grained entropy rises by $`k_B \ln 2`$ per copy |
| [Pendulum](pendulum.md) | The period depends on the energy, so the cloud winds up |
| [Kicked rotor](kicked-rotor.md) | Islands, chaos, and the limit of reversal |
| [Bouncing ball](bouncing-ball.md) | Non-Hamiltonian motion: the area shrinks |
| [Hard-disk gas](hard-disks.md) | Boltzmann's H and molecular chaos |
| [Kac ring](kac-ring.md) | Reversible rules, yet an apparently irreversible decay |

## Reading in Kardar

M. Kardar, *Statistical Physics of Particles* (Cambridge University Press, 2007), chapter 3:

- §3.1–3.2: phase space, ensembles, Liouville's theorem, equilibrium densities, ergodicity.
- §3.4: molecular chaos and the Boltzmann equation.
- §3.5: the H-theorem and irreversibility.
- §3.6: the Maxwell–Boltzmann distribution.
- Problem 3.1 (one-dimensional gas) is the starting point of the Box.

The kicked rotor and the Kac ring are not in Kardar.

[Back to the repository README](../README.md)
