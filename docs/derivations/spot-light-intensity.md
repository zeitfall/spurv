# Luminous intensity of a spot light

[0040](../decisions/0040-lights.md) decides the luminous intensity of a spot light with the housing `REFLECTOR` as:

```
I = Phi / W
W = 2 * pi * ((1 - cos(inner)) + (cos(inner) - cos(outer)) / 3)
```

The angles `inner` and `outer` are in radians. For an inner angle that is not smaller than the outer angle, the formula takes the inner angle as equal to the outer angle.

- Prerequisites: the steradian, the candela, the double-angle formula, the sums of the first integers and their squares, and the mean as a limit of sums.
- Example: a luminous flux of 1000 lumens, an inner angle of `pi / 6` (30 degrees), and an outer angle of `pi / 3` (60 degrees).
- Result: `W = 1.608389` steradians and `I = 621.74` candelas.

## Assumptions

The derivation takes these statements of 0040 as given.

- The reflector directs the whole luminous flux `Phi` of the lamp into the cone.
- The luminous intensity is `I` within the inner angle and zero beyond the outer angle.
- Between the two angles, the luminous intensity is `I * s^2`, where `s = (cos(t) - cos(outer)) / (cos(inner) - cos(outer))`.

## Symbols

The table defines each symbol of the steps.

| Symbol     | Meaning                                                         | Unit      |
| ---------- | --------------------------------------------------------------- | --------- |
| `Phi`      | The luminous flux of the lamp                                   | lumen     |
| `I`        | The luminous intensity within the inner angle                   | candela   |
| `W`        | The weighted solid angle                                        | steradian |
| `inner`    | The angle from the axis to the edge of the inner cone           | radian    |
| `outer`    | The angle from the axis to the edge of the outer cone           | radian    |
| `t`        | The angle between a direction and the axis                      | radian    |
| `s`        | The linear ramp of the cosine, 1 at `inner` and 0 at `outer`    | none      |
| `a`        | The angle from the axis of a cone to its edge                   | radian    |
| `Omega(a)` | The solid angle of the cap that a cone with the angle `a` cuts  | steradian |
| `N`        | The number of equal parts of the interval of `s` from 0 to 1    | none      |
| `k`        | The index of a part, from 0 to `N - 1`                          | none      |

## Step 1. The cap of a cone with the angle `a` covers `2 * pi * (1 - cos(a))` steradians

A cone with the angle `a` cuts a cap from the sphere of radius 1. Along the axis, the edge of the cap lies at the signed distance `cos(a)` from the center. The axis meets the sphere at the distance 1, so the cap is `1 - cos(a)` high.

By the [theorem of Archimedes](#theorem-of-archimedes), the cap has the area of a cylinder of radius 1 and of the same height:

```
Omega(a) = 2 * pi * (1 - cos(a))
```

Check: for the outer angle, `cos(pi / 3) = 0.5`, so the cap covers `pi`, about 3.1416 steradians. For the inner angle, `cos(pi / 6) = 0.8660254`, so the cap covers `2 * pi * 0.1339746 = 0.8418` steradians. For the angle `pi`, the cap covers `4 * pi`, the whole sphere.

## Step 2. Equal steps of `s` cover equal solid angles of the band

The band is the region between the inner and the outer cone. The band is the outer cap without the inner cap, so step 1 gives its solid angle:

```
Omega(outer) - Omega(inner) = 2 * pi * (1 - cos(outer)) - 2 * pi * (1 - cos(inner))
                            = 2 * pi * (cos(inner) - cos(outer))
```

The part of the band between its outer edge and the angle `t` is the outer cap without the cap of the angle `t`:

```
Omega(outer) - Omega(t) = 2 * pi * (cos(t) - cos(outer))
```

The ratio of this solid angle to the solid angle of the band is `s`:

```
(Omega(outer) - Omega(t)) / (Omega(outer) - Omega(inner)) = (cos(t) - cos(outer)) / (cos(inner) - cos(outer))
                                                          = s
```

So `s` is the fraction of the solid angle of the band between its outer edge and the angle `t`. Equal steps of `s` therefore cover equal solid angles of the band.

Check: for the example, the band covers `3.1416 - 0.8418 = 2.2998` steradians.

## Step 3. The mean of `s^2` over the band is `1 / 3`

Equal steps of `s` cover equal solid angles (step 2). The mean of the luminous intensity over the band is therefore `I` times the mean of `s^2` for `s` from 0 to 1.

The interval of `s` has `N` equal parts with the midpoints `s = (k + 0.5) / N`. Each sum below runs over `k` from 0 to `N - 1`:

```
mean = (1 / N) * sum((k + 0.5)^2 / N^2)
     = (1 / N^3) * sum(k^2 + k + 0.25)
     = (1 / N^3) * ((N - 1) * N * (2 * N - 1) / 6 + N * (N - 1) / 2 + N / 4)
     = (1 / N^2) * ((2 * N^2 - 3 * N + 1) + (3 * N - 3) + 1.5) / 6
     = (2 * N^2 - 0.5) / (6 * N^2)
     = 1 / 3 - 1 / (12 * N^2)
```

The second term vanishes as `N` grows, so the mean is exactly `1 / 3`.

Check: for `N = 10`, the mean is `1 / 3 - 1 / 1200 = 0.3325`.

## Step 4. The luminous flux equals `I * W`

A candela is a lumen per steradian. A uniform luminous intensity over a solid angle therefore emits their product as luminous flux. The inner cap emits its solid angle (step 1) times `I`. The band emits its solid angle (step 2) times `I / 3` (step 3). The sum of both is the whole luminous flux (assumptions):

```
Phi = I * Omega(inner) + (I / 3) * (Omega(outer) - Omega(inner))
    = I * (2 * pi * (1 - cos(inner)) + 2 * pi * (cos(inner) - cos(outer)) / 3)
    = I * 2 * pi * ((1 - cos(inner)) + (cos(inner) - cos(outer)) / 3)
    = I * W
```

So `I = Phi / W`, which is the formula of 0040.

For equal angles, the band is empty and `s` is not defined. The luminous flux is then that of the inner cap alone. The formula gives the same result, because `cos(inner) - cos(outer)` is 0.

Check: for the example, `W = 2 * pi * (0.1339746 + 0.3660254 / 3) = 1.608389` steradians. `I = 1000 / 1.608389 = 621.74` candelas.

## Code form

The getter `luminousIntensity` of `SpotLightSource` computes each term `1 - cos(a)` as `2 * sin(a / 2)^2`, as 0040 decides. The double-angle formula gives this form:

```
1 - cos(a) = 2 * sin(a / 2)^2
```

With `cos(inner) - cos(outer) = (1 - cos(outer)) - (1 - cos(inner))`, `W` becomes:

```
W = 2 * pi * ((1 - cos(inner)) + ((1 - cos(outer)) - (1 - cos(inner))) / 3)
  = 2 * pi * ((2 / 3) * (1 - cos(inner)) + (1 / 3) * (1 - cos(outer)))
  = 2 * pi * ((4 / 3) * sin(inner / 2)^2 + (2 / 3) * sin(outer / 2)^2)
  = (4 * pi / 3) * (2 * sin(inner / 2)^2 + sin(outer / 2)^2)
```

So the luminous intensity is:

```
I = Phi / W
  = 3 * (Phi / (4 * pi)) / (2 * sin(inner / 2)^2 + sin(outer / 2)^2)
```

The factor `Phi / (4 * pi)` is the luminous intensity of the bare bulb. The getter `luminousIntensity` returns this value with the housing `ABSORBER`.

Check: for the example, `Phi / (4 * pi) = 79.5775` candelas. The denominator is `2 * 0.0669873 + 0.25 = 0.3839746`. `I = 3 * 79.5775 / 0.3839746 = 621.74` candelas, as in step 4.

## Proofs

### Theorem of Archimedes

The cylinder of the theorem touches the sphere of radius 1 at the equator. The sphere and this cylinder have equal areas between any two planes that are perpendicular to the axis. A thin strip at the latitude `b`, with the width `d` along the surface of the sphere, shows this equality:

- On the sphere, the strip has the radius `cos(b)`, so its area is `2 * pi * cos(b) * d`.
- Along the axis, the strip rises by `cos(b) * d`. The surface is perpendicular to the radius, which tilts by `b` from the plane of the equator.
- On the cylinder, the strip between the same planes has the radius 1 and the width `cos(b) * d`. Its area is therefore also `2 * pi * cos(b) * d`.

The factor `cos(b)` shortens the strip on the sphere and narrows the strip on the cylinder alike. So every strip of the sphere has the area of the strip of the cylinder between the same planes. A cap of the height `h` therefore has the area `2 * pi * h`.
