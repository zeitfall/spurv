import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector3 } from './vector3.ts';
import { Quaternion } from './quaternion.ts';
import { Matrix4 } from './matrix4.ts';
import { Transform3D } from './transform3d.ts';

import { assertArrayClose } from '../testing/index.ts';

function createGeneralMatrix() {
    return new Matrix4().set(
        1, 2, 3, 4,
        5, 6, 7, 8,
        9, 10, 11, 12,
        13, 14, 15, 16,
    );
}

function readMatrix(transform: Transform3D) {
    return transform.copyMatrixTo(createGeneralMatrix()).writeToArray([]);
}

describe('Transform3D', () => {
    describe('constructor()', () => {
        it('creates the zero position, the identity rotation, and the unit scale', () => {
            const transform = new Transform3D();

            assert.deepEqual(transform.position.writeToArray([]), [0, 0, 0]);
            assert.deepEqual(transform.rotation.writeToArray([]), [0, 0, 0, 1]);
            assert.deepEqual(transform.scale.writeToArray([]), [1, 1, 1]);
        });

        it('creates the identity matrix', () => {
            const transform = new Transform3D();

            assert.deepEqual(readMatrix(transform), new Matrix4().writeToArray([]));
        });

        it('starts the matrix version at zero', () => {
            const transform = new Transform3D();

            assert.equal(transform.matrixVersion, 0);
        });
    });

    describe('position', () => {
        it('returns the same instance on every read', () => {
            const transform = new Transform3D();

            assert.equal(transform.position, transform.position);
        });

        it('throws on assignment', () => {
            const transform = new Transform3D();

            assert.throws(() => Object.assign(transform, { position: new Vector3() }), TypeError);
        });
    });

    describe('rotation', () => {
        it('returns the same instance on every read', () => {
            const transform = new Transform3D();

            assert.equal(transform.rotation, transform.rotation);
        });

        it('throws on assignment', () => {
            const transform = new Transform3D();

            assert.throws(() => Object.assign(transform, { rotation: new Quaternion() }), TypeError);
        });
    });

    describe('scale', () => {
        it('returns the same instance on every read', () => {
            const transform = new Transform3D();

            assert.equal(transform.scale, transform.scale);
        });

        it('throws on assignment', () => {
            const transform = new Transform3D();

            assert.throws(() => Object.assign(transform, { scale: new Vector3() }), TypeError);
        });
    });

    describe('matrixVersion', () => {
        it('throws on assignment', () => {
            const transform = new Transform3D();

            assert.throws(() => Object.assign(transform, { matrixVersion: 5 }), TypeError);
        });

        it('keeps its value when the position changes without an update', () => {
            const transform = new Transform3D();

            transform.position.x = 1;

            assert.equal(transform.matrixVersion, 0);
        });
    });

    describe('updateMatrix()', () => {
        it('composes the matrix from the scale, the rotation, and the position', () => {
            const transform = new Transform3D();

            transform.position.set(5, 6, 7);
            transform.rotation.set(0, 0, Math.SQRT1_2, Math.SQRT1_2);
            transform.scale.set(2, 3, 4);
            transform.updateMatrix();

            const expectedMatrix = new Matrix4().set(
                0, -3, 0, 5,
                2, 0, 0, 6,
                0, 0, 4, 7,
                0, 0, 0, 1,
            );

            assertArrayClose(readMatrix(transform), expectedMatrix.writeToArray([]));
        });

        it('increments the matrix version when the position changed', () => {
            const transform = new Transform3D();

            transform.position.x = 1;
            transform.updateMatrix();

            assert.equal(transform.matrixVersion, 1);
        });

        it('increments the matrix version when the rotation changed', () => {
            const transform = new Transform3D();

            transform.rotation.set(0, Math.SQRT1_2, 0, Math.SQRT1_2);
            transform.updateMatrix();

            assert.equal(transform.matrixVersion, 1);
        });

        it('increments the matrix version when the scale changed', () => {
            const transform = new Transform3D();

            transform.scale.z = 2;
            transform.updateMatrix();

            assert.equal(transform.matrixVersion, 1);
        });

        it('increments the matrix version once for several changes before one update', () => {
            const transform = new Transform3D();

            transform.position.set(1, 2, 3);
            transform.scale.set(2, 2, 2);
            transform.updateMatrix();

            assert.equal(transform.matrixVersion, 1);
        });

        it('keeps the matrix version and the matrix when nothing changed', () => {
            const transform = new Transform3D();

            transform.position.set(1, 2, 3);
            transform.rotation.set(0, Math.SQRT1_2, 0, Math.SQRT1_2);
            transform.scale.set(2, 3, 4);
            transform.updateMatrix();

            const matrix = readMatrix(transform);

            transform.updateMatrix();

            assert.equal(transform.matrixVersion, 1);
            assert.deepEqual(readMatrix(transform), matrix);
        });

        it('keeps the matrix version when a value returns to its previous value before the update', () => {
            const transform = new Transform3D();

            transform.position.x = 4;
            transform.position.x = 0;
            transform.updateMatrix();

            assert.equal(transform.matrixVersion, 0);
        });

        it('detects a change made after the previous update', () => {
            const transform = new Transform3D();

            transform.position.x = 1;
            transform.updateMatrix();
            transform.position.x = 2;
            transform.updateMatrix();

            const expectedMatrix = new Matrix4().set(
                1, 0, 0, 2,
                0, 1, 0, 0,
                0, 0, 1, 0,
                0, 0, 0, 1,
            );

            assert.equal(transform.matrixVersion, 2);
            assertArrayClose(readMatrix(transform), expectedMatrix.writeToArray([]));
        });
    });

    describe('copyMatrixTo()', () => {
        it('returns the given matrix', () => {
            const transform = new Transform3D();
            const target = new Matrix4();

            assert.equal(transform.copyMatrixTo(target), target);
        });

        it('reflects the last update, not later changes', () => {
            const transform = new Transform3D();

            transform.position.x = 1;

            assert.deepEqual(readMatrix(transform), new Matrix4().writeToArray([]));
        });

        it('returns a copy that is independent of the transform', () => {
            const transform = new Transform3D();
            const target = transform.copyMatrixTo(new Matrix4());

            target.copy(createGeneralMatrix());

            assert.deepEqual(readMatrix(transform), new Matrix4().writeToArray([]));
        });
    });
});
