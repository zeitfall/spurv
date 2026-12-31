import { Geometry } from './geometry.ts';
import { VertexAttribute } from './vertex-attribute.ts';
import { VertexAttributeName } from './vertex-attribute-name.ts';
import { VertexFormat } from './vertex-format.ts';

/**
 * Creates the geometry of a horizontal plane with the given width and depth.
 *
 * @param width - The length of the edges along the X axis.
 * @param depth - The length of the edges along the Z axis.
 *
 * @throws RangeError if a given dimension is not positive and finite.
 *
 * @remarks The dimensions are in meters.
 * @remarks The center of the plane is the origin, from which the front face points to +Y.
 * @remarks The geometry holds positions, normals, texture coordinates, and indices.
 * @remarks An image covers the plane once, with its top edge at -Z.
 */
function createPlaneGeometry(width: number, depth: number) {
    assertDimension(width, 'width');
    assertDimension(depth, 'depth');

    const halfWidth = width / 2;
    const halfDepth = depth / 2;

    const positionAttribute = new VertexAttribute([
        halfWidth, 0, -halfDepth,
        -halfWidth, 0, -halfDepth,
        -halfWidth, 0, halfDepth,
        halfWidth, 0, halfDepth,
    ], VertexFormat.FLOAT32X3);

    const normalAttribute = new VertexAttribute([
        0, 1, 0,
        0, 1, 0,
        0, 1, 0,
        0, 1, 0,
    ], VertexFormat.FLOAT32X3);

    const uvAttribute = new VertexAttribute([
        1, 0,
        0, 0,
        0, 1,
        1, 1,
    ], VertexFormat.FLOAT32X2);

    const indices = new Uint16Array([0, 1, 2, 0, 2, 3]);

    return new Geometry()
        .setAttribute(VertexAttributeName.POSITION, positionAttribute)
        .setAttribute(VertexAttributeName.NORMAL, normalAttribute)
        .setAttribute(VertexAttributeName.UV, uvAttribute)
        .setIndices(indices);
}

function assertDimension(dimensionValue: number, dimensionName: string) {
    if (Number.isFinite(dimensionValue) === false || dimensionValue <= 0) {
        throw new RangeError(`createPlaneGeometry: expected a positive and finite ${dimensionName}, received ${dimensionValue}.`);
    }
}

export { createPlaneGeometry };
