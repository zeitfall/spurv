import { Geometry } from './geometry.ts';
import { VertexAttribute } from './vertex-attribute.ts';
import { VertexAttributeName } from './vertex-attribute-name.ts';
import { VertexFormat } from './vertex-format.ts';

const MIN_LONGITUDE_SEGMENT_COUNT = 3;
const MIN_LATITUDE_SEGMENT_COUNT = 2;

const MAX_UINT16_VERTEX_COUNT = 65536;

/**
 * Creates the geometry of a sphere with the given radius and the given numbers of segments.
 *
 * @param radius - The distance from the center to every vertex.
 * @param longitudeSegmentCount - The number of equal angles that divide the full turn around the Y axis.
 * @param latitudeSegmentCount - The number of equal angles that divide the half turn from pole to pole.
 *
 * @throws RangeError if the given radius is not positive and finite, if the given longitude segment count is not
 * an integer of at least 3, or if the given latitude segment count is not an integer of at least 2.
 *
 * @remarks The radius is in meters.
 * @remarks The center of the sphere is the origin, and its poles lie on the Y axis.
 * @remarks The front faces of the sphere point outward.
 * @remarks The geometry holds positions, normals, and indices.
 */
function createSphereGeometry(radius: number, longitudeSegmentCount: number, latitudeSegmentCount: number) {
    if (Number.isFinite(radius) === false || radius <= 0) {
        throw new RangeError(`createSphereGeometry: expected a positive and finite radius, received ${radius}.`);
    }

    if (Number.isInteger(longitudeSegmentCount) === false || longitudeSegmentCount < MIN_LONGITUDE_SEGMENT_COUNT) {
        throw new RangeError(`createSphereGeometry: expected an integer longitudeSegmentCount of at least ${MIN_LONGITUDE_SEGMENT_COUNT}, received ${longitudeSegmentCount}.`);
    }

    if (Number.isInteger(latitudeSegmentCount) === false || latitudeSegmentCount < MIN_LATITUDE_SEGMENT_COUNT) {
        throw new RangeError(`createSphereGeometry: expected an integer latitudeSegmentCount of at least ${MIN_LATITUDE_SEGMENT_COUNT}, received ${latitudeSegmentCount}.`);
    }

    const longitudeSegmentAngle = 2 * Math.PI / longitudeSegmentCount;
    const latitudeSegmentAngle = Math.PI / latitudeSegmentCount;

    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];

    for (let latitudeIndex = 0; latitudeIndex <= latitudeSegmentCount; latitudeIndex++) {
        const polarAngle = latitudeSegmentAngle * latitudeIndex;
        const sinPolarAngle = Math.sin(polarAngle);
        const cosPolarAngle = Math.cos(polarAngle);

        for (let longitudeIndex = 0; longitudeIndex < longitudeSegmentCount; longitudeIndex++) {
            const azimuth = longitudeSegmentAngle * longitudeIndex;

            const normalX = sinPolarAngle * Math.sin(azimuth);
            const normalY = cosPolarAngle;
            const normalZ = sinPolarAngle * Math.cos(azimuth);

            positions.push(radius * normalX, radius * normalY, radius * normalZ);
            normals.push(normalX, normalY, normalZ);
        }
    }

    for (let latitudeIndex = 0; latitudeIndex < latitudeSegmentCount; latitudeIndex++) {
        const upperLatitudeStart = longitudeSegmentCount * latitudeIndex;
        const upperLatitudeIsPole = latitudeIndex === 0;

        const lowerLatitudeStart = upperLatitudeStart + longitudeSegmentCount;
        const lowerLatitudeIsPole = latitudeIndex === latitudeSegmentCount - 1;

        for (let longitudeIndex = 0; longitudeIndex < longitudeSegmentCount; longitudeIndex++) {
            const nextLongitudeIndex = (longitudeIndex + 1) % longitudeSegmentCount;

            const upperLeftIndex = upperLatitudeStart + longitudeIndex;
            const upperRightIndex = upperLatitudeStart + nextLongitudeIndex;

            const lowerLeftIndex = lowerLatitudeStart + longitudeIndex;
            const lowerRightIndex = lowerLatitudeStart + nextLongitudeIndex;

            if (lowerLatitudeIsPole === false) {
                indices.push(upperLeftIndex, lowerLeftIndex, lowerRightIndex);
            }

            if (upperLatitudeIsPole === false) {
                indices.push(upperLeftIndex, lowerRightIndex, upperRightIndex);
            }
        }
    }

    const geometry = new Geometry()
        .setAttribute(VertexAttributeName.POSITION, new VertexAttribute(positions, VertexFormat.FLOAT32X3))
        .setAttribute(VertexAttributeName.NORMAL, new VertexAttribute(normals, VertexFormat.FLOAT32X3));

    if (geometry.vertexCount <= MAX_UINT16_VERTEX_COUNT) {
        geometry.setIndices(new Uint16Array(indices));
    }
    else {
        geometry.setIndices(new Uint32Array(indices));
    }

    return geometry;
}

export { createSphereGeometry };
