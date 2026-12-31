import { Geometry } from './geometry.ts';
import { VertexAttribute } from './vertex-attribute.ts';
import { VertexAttributeName } from './vertex-attribute-name.ts';
import { VertexFormat } from './vertex-format.ts';

/**
 * Creates the geometry of a box with the given width, height, and depth.
 *
 * @param width - The length of the edges along the X axis.
 * @param height - The length of the edges along the Y axis.
 * @param depth - The length of the edges along the Z axis.
 *
 * @throws RangeError if a given dimension is not positive and finite.
 *
 * @remarks The dimensions are in meters.
 * @remarks The center of the box is the origin, from which the front faces point away.
 * @remarks The geometry holds positions, normals, texture coordinates, and indices.
 * @remarks An image covers each face once, with its top edge at +Y on the four side faces, at -Z on the face +Y, and
 * at +Z on the face -Y.
 */
function createBoxGeometry(width: number, height: number, depth: number) {
    assertDimension(width, 'width');
    assertDimension(height, 'height');
    assertDimension(depth, 'depth');

    const halfWidth = width / 2;
    const halfHeight = height / 2;
    const halfDepth = depth / 2;

    const positionAttribute = new VertexAttribute([
        halfWidth, halfHeight, -halfDepth,
        halfWidth, halfHeight, halfDepth,
        halfWidth, -halfHeight, halfDepth,
        halfWidth, -halfHeight, -halfDepth,

        -halfWidth, halfHeight, halfDepth,
        -halfWidth, halfHeight, -halfDepth,
        -halfWidth, -halfHeight, -halfDepth,
        -halfWidth, -halfHeight, halfDepth,

        halfWidth, halfHeight, -halfDepth,
        -halfWidth, halfHeight, -halfDepth,
        -halfWidth, halfHeight, halfDepth,
        halfWidth, halfHeight, halfDepth,

        halfWidth, -halfHeight, halfDepth,
        -halfWidth, -halfHeight, halfDepth,
        -halfWidth, -halfHeight, -halfDepth,
        halfWidth, -halfHeight, -halfDepth,

        halfWidth, halfHeight, halfDepth,
        -halfWidth, halfHeight, halfDepth,
        -halfWidth, -halfHeight, halfDepth,
        halfWidth, -halfHeight, halfDepth,

        -halfWidth, halfHeight, -halfDepth,
        halfWidth, halfHeight, -halfDepth,
        halfWidth, -halfHeight, -halfDepth,
        -halfWidth, -halfHeight, -halfDepth,
    ], VertexFormat.FLOAT32X3);

    const normalAttribute = new VertexAttribute([
        1, 0, 0,
        1, 0, 0,
        1, 0, 0,
        1, 0, 0,

        -1, 0, 0,
        -1, 0, 0,
        -1, 0, 0,
        -1, 0, 0,

        0, 1, 0,
        0, 1, 0,
        0, 1, 0,
        0, 1, 0,

        0, -1, 0,
        0, -1, 0,
        0, -1, 0,
        0, -1, 0,

        0, 0, 1,
        0, 0, 1,
        0, 0, 1,
        0, 0, 1,

        0, 0, -1,
        0, 0, -1,
        0, 0, -1,
        0, 0, -1,
    ], VertexFormat.FLOAT32X3);

    const uvAttribute = new VertexAttribute([
        1, 0,
        0, 0,
        0, 1,
        1, 1,

        1, 0,
        0, 0,
        0, 1,
        1, 1,

        1, 0,
        0, 0,
        0, 1,
        1, 1,

        1, 0,
        0, 0,
        0, 1,
        1, 1,

        1, 0,
        0, 0,
        0, 1,
        1, 1,

        1, 0,
        0, 0,
        0, 1,
        1, 1,
    ], VertexFormat.FLOAT32X2);

    const indices = new Uint16Array([
        0, 1, 2, 0, 2, 3,
        4, 5, 6, 4, 6, 7,
        8, 9, 10, 8, 10, 11,
        12, 13, 14, 12, 14, 15,
        16, 17, 18, 16, 18, 19,
        20, 21, 22, 20, 22, 23,
    ]);

    return new Geometry()
        .setAttribute(VertexAttributeName.POSITION, positionAttribute)
        .setAttribute(VertexAttributeName.NORMAL, normalAttribute)
        .setAttribute(VertexAttributeName.UV, uvAttribute)
        .setIndices(indices);
}

function assertDimension(dimensionValue: number, dimensionName: string) {
    if (Number.isFinite(dimensionValue) === false || dimensionValue <= 0) {
        throw new RangeError(`createBoxGeometry: expected a positive and finite ${dimensionName}, received ${dimensionValue}.`);
    }
}

export { createBoxGeometry };
