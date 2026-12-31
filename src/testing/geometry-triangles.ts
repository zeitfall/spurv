import { Vector3 } from '../math/index.ts';

import type { Geometry, VertexAttributeName } from '../geometry/index.ts';

type Triangle = [Vector3, Vector3, Vector3];

/**
 * Creates one vector for each vertex of the given geometry from the attribute with the given name.
 *
 * @param geometry - The geometry to read.
 * @param attributeName - The name of an attribute of at most three components.
 *
 * @throws Error if the geometry holds no attribute under the given name.
 *
 * @remarks A component that the attribute lacks is zero.
 */
function readVertexVectors(geometry: Geometry, attributeName: VertexAttributeName) {
    const attribute = geometry.getAttribute(attributeName);

    if (attribute === null) {
        throw new Error(`readVertexVectors: expected a geometry with the attribute ${attributeName}, received none.`);
    }

    const vectors: Vector3[] = [];

    for (let i = 0; i < attribute.vertexCount; i++) {
        vectors.push(new Vector3().setFromArray(attribute.writeVertexToArray(i, [])));
    }

    return vectors;
}

/**
 * Creates one triple of vectors for each triangle of the given geometry from the attribute with the given name.
 *
 * @param geometry - The geometry to read, which has indices.
 * @param attributeName - The name of an attribute of at most three components.
 *
 * @throws Error if the geometry holds no attribute under the given name.
 *
 * @remarks A component that the attribute lacks is zero.
 */
function readTriangles(geometry: Geometry, attributeName: VertexAttributeName) {
    const vectors = readVertexVectors(geometry, attributeName);
    const indices = geometry.writeIndicesToArray([]) as number[];

    const triangles: Triangle[] = [];

    for (let i = 0; i < indices.length; i += 3) {
        triangles.push([vectors[indices[i]], vectors[indices[i + 1]], vectors[indices[i + 2]]]);
    }

    return triangles;
}

/**
 * Computes the normal of the front face of the given triangle of positions.
 *
 * @param triangle - The positions of the vertices.
 *
 * @remarks The length of the normal is twice the area of the triangle.
 */
function computeFaceNormal([a, b, c]: Triangle) {
    return b.clone().subtract(a).cross(c.clone().subtract(a));
}

export {
    readVertexVectors,
    readTriangles,
    computeFaceNormal,
};
