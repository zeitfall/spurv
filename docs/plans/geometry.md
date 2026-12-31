# geometry

Goal: the texture coordinates and the tangents of the predefined shapes, for milestone 7 ([architecture.md](../architecture.md#milestones)), as [0047](../decisions/0047-textures-and-samplers.md) and the ADR on normal maps decide.

## Texture coordinates

- [x] `createPlaneGeometry` adds the attribute `UV` ([0047](../decisions/0047-textures-and-samplers.md#texture-coordinates)).
- [x] `createBoxGeometry` adds the attribute `UV`. The four vertices of each face take the coordinates `(1, 0)`, `(0, 0)`, `(0, 1)`, and `(1, 1)`, in the existing order of the vertices.
- [x] Each row of a sphere begins and ends at `-Z`, with two vertices at the same position.
- [x] `createSphereGeometry` adds the attribute `UV`, in which U grows from the first vertex to the last vertex of a row.
- [x] At the pole `+Y`, the vertex `i` takes the U coordinate of the center of the segment `i`.
- [x] At the pole `-Y`, the vertex `i + 1` takes the U coordinate of the center of the segment `i`. The triangles at this pole use that vertex.
- [x] The vertex of a pole that belongs to no triangle takes the U coordinate 1 at `+Y` and 0 at `-Y`.
- [x] `createSphereGeometry` selects 16-bit or 32-bit indices from the new number of vertices.
- [x] Tests verify for every triangle of each shape that an image does not appear mirrored from the front.
- [x] Tests verify the texture coordinates at the corners of a plane and of a box.
- [x] Tests verify the texture coordinates of a sphere in the directions `+Z`, `-Z`, and `+Y`.
- [x] The documentation of each function states the texture coordinates and the direction of the top of the image.

## Tangents

- [ ] The ADR on normal maps answers the open questions of this plan and adds the items of this part. The work on this part begins once the textures of [0049](../decisions/0049-standard-material-textures.md) work.

## Out of scope

A second set of texture coordinates.

## Open questions

- Does a geometry store tangents as a vertex attribute, or does the fragment shader derive them from the texture coordinates?
- Does a geometry without tangents cause an error, receive computed tangents, or require a function that the consumer calls? The specification of glTF recommends the algorithm MikkTSpace.
