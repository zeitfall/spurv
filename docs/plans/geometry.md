# geometry

Goal: the texture coordinates of the predefined shapes, for milestone 7 ([architecture.md](../architecture.md#milestones)), as [0047](../decisions/0047-textures-and-samplers.md) decides.

## Texture coordinates

- [ ] `createPlaneGeometry` adds the attribute `UV` ([0047](../decisions/0047-textures-and-samplers.md#texture-coordinates)).
- [ ] `createBoxGeometry` adds the attribute `UV`. The four vertices of each face take the coordinates `(1, 0)`, `(0, 0)`, `(0, 1)`, and `(1, 1)`, in the existing order of the vertices.
- [ ] Each row of a sphere begins and ends at `-Z`, with two vertices at the same position.
- [ ] `createSphereGeometry` adds the attribute `UV`, in which U grows from the first vertex to the last vertex of a row.
- [ ] At the pole `+Y`, the vertex `i` takes the U coordinate of the center of the segment `i`.
- [ ] At the pole `-Y`, the vertex `i + 1` takes the U coordinate of the center of the segment `i`. The triangles at this pole use that vertex.
- [ ] The vertex of a pole that belongs to no triangle takes the U coordinate 1 at `+Y` and 0 at `-Y`.
- [ ] `createSphereGeometry` selects 16-bit or 32-bit indices from the new number of vertices.
- [ ] Tests verify for every triangle of each shape that an image does not appear mirrored from the front.
- [ ] Tests verify the texture coordinates at the corners of a plane and of a box.
- [ ] Tests verify the texture coordinates of a sphere in the directions `+Z`, `-Z`, and `+Y`.
- [ ] The documentation of each function states the texture coordinates and the direction of the top of the image.

## Out of scope

Tangents, which the ADR on normal maps introduces, and a second set of texture coordinates.
