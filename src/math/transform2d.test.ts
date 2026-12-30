import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector2 } from './vector2.ts';
import { Matrix3 } from './matrix3.ts';
import { Transform2D } from './transform2d.ts';

import { assertArrayClose } from '../testing/index.ts';

function createGeneralMatrix() {
    return new Matrix3().set(
        1, 2, 3,
        4, 5, 6,
        7, 8, 9,
    );
}

function readMatrix(transform: Transform2D) {
    return transform.copyMatrixTo(createGeneralMatrix()).writeToArray([]);
}

describe('Transform2D', () => {
    describe('constructor()', () => {
        it('creates the zero position, the zero angle, and the unit scale', () => {
            const transform = new Transform2D();

            assert.deepEqual(transform.position.writeToArray([]), [0, 0]);
            assert.equal(transform.rotation, 0);
            assert.deepEqual(transform.scale.writeToArray([]), [1, 1]);
        });

        it('creates the identity matrix', () => {
            const transform = new Transform2D();

            assert.deepEqual(readMatrix(transform), new Matrix3().writeToArray([]));
        });

        it('starts the matrix version at zero', () => {
            const transform = new Transform2D();

            assert.equal(transform.matrixVersion, 0);
        });
    });

    describe('position', () => {
        it('returns the same instance on every read', () => {
            const transform = new Transform2D();

            assert.equal(transform.position, transform.position);
        });

        it('throws on assignment', () => {
            const transform = new Transform2D();

            assert.throws(() => Object.assign(transform, { position: new Vector2() }), TypeError);
        });
    });

    describe('rotation', () => {
        it('throws on assignment', () => {
            const transform = new Transform2D();

            assert.throws(() => Object.assign(transform, { rotation: 1 }), TypeError);
        });
    });

    describe('scale', () => {
        it('returns the same instance on every read', () => {
            const transform = new Transform2D();

            assert.equal(transform.scale, transform.scale);
        });

        it('throws on assignment', () => {
            const transform = new Transform2D();

            assert.throws(() => Object.assign(transform, { scale: new Vector2() }), TypeError);
        });
    });

    describe('matrixVersion', () => {
        it('throws on assignment', () => {
            const transform = new Transform2D();

            assert.throws(() => Object.assign(transform, { matrixVersion: 5 }), TypeError);
        });

        it('keeps its value when the position changes without an update', () => {
            const transform = new Transform2D();

            transform.position.x = 1;

            assert.equal(transform.matrixVersion, 0);
        });
    });

    describe('setRotation()', () => {
        it('assigns the angle', () => {
            const transform = new Transform2D();

            transform.setRotation(1.5);

            assert.equal(transform.rotation, 1.5);
        });

        it('leaves the matrix unchanged until the next update', () => {
            const transform = new Transform2D();

            transform.setRotation(1.5);

            assert.equal(transform.matrixVersion, 0);
            assert.deepEqual(readMatrix(transform), new Matrix3().writeToArray([]));
        });

        it('returns this', () => {
            const transform = new Transform2D();

            const result = transform.setRotation(1.5);

            assert.equal(result, transform);
        });
    });

    describe('updateMatrix()', () => {
        it('composes the matrix from the scale, the rotation, and the position', () => {
            const transform = new Transform2D();

            transform.position.set(5, 6);
            transform.setRotation(Math.PI / 2);
            transform.scale.set(2, 3);
            transform.updateMatrix();

            const expectedMatrix = new Matrix3().set(
                0, -3, 5,
                2, 0, 6,
                0, 0, 1,
            );

            assertArrayClose(readMatrix(transform), expectedMatrix.writeToArray([]));
        });

        it('increments the matrix version when the position changed', () => {
            const transform = new Transform2D();

            transform.position.x = 1;
            transform.updateMatrix();

            assert.equal(transform.matrixVersion, 1);
        });

        it('increments the matrix version when the angle changed', () => {
            const transform = new Transform2D();

            transform.setRotation(Math.PI / 2);
            transform.updateMatrix();

            assert.equal(transform.matrixVersion, 1);
        });

        it('increments the matrix version when the scale changed', () => {
            const transform = new Transform2D();

            transform.scale.y = 2;
            transform.updateMatrix();

            assert.equal(transform.matrixVersion, 1);
        });

        it('increments the matrix version once for several changes before one update', () => {
            const transform = new Transform2D();

            transform.position.set(1, 2);
            transform.setRotation(1);
            transform.scale.set(2, 2);
            transform.updateMatrix();

            assert.equal(transform.matrixVersion, 1);
        });

        it('keeps the matrix version and the matrix when nothing changed', () => {
            const transform = new Transform2D();

            transform.position.set(1, 2);
            transform.setRotation(1);
            transform.scale.set(2, 3);
            transform.updateMatrix();

            const matrix = readMatrix(transform);

            transform.updateMatrix();

            assert.equal(transform.matrixVersion, 1);
            assert.deepEqual(readMatrix(transform), matrix);
        });

        it('keeps the matrix version when a value returns to its previous value before the update', () => {
            const transform = new Transform2D();

            transform.position.x = 4;
            transform.position.x = 0;
            transform.updateMatrix();

            assert.equal(transform.matrixVersion, 0);
        });

        it('keeps the matrix version when the angle is assigned its current value', () => {
            const transform = new Transform2D();

            transform.setRotation(1);
            transform.updateMatrix();
            transform.setRotation(1);
            transform.updateMatrix();

            assert.equal(transform.matrixVersion, 1);
        });

        it('detects a change made after the previous update', () => {
            const transform = new Transform2D();

            transform.position.x = 1;
            transform.updateMatrix();
            transform.position.x = 2;
            transform.updateMatrix();

            const expectedMatrix = new Matrix3().set(
                1, 0, 2,
                0, 1, 0,
                0, 0, 1,
            );

            assert.equal(transform.matrixVersion, 2);
            assertArrayClose(readMatrix(transform), expectedMatrix.writeToArray([]));
        });
    });

    describe('copyMatrixTo()', () => {
        it('returns the given matrix', () => {
            const transform = new Transform2D();
            const target = new Matrix3();

            assert.equal(transform.copyMatrixTo(target), target);
        });

        it('reflects the last update, not later changes', () => {
            const transform = new Transform2D();

            transform.position.x = 1;

            assert.deepEqual(readMatrix(transform), new Matrix3().writeToArray([]));
        });

        it('returns a copy that is independent of the transform', () => {
            const transform = new Transform2D();
            const target = transform.copyMatrixTo(new Matrix3());

            target.copy(createGeneralMatrix());

            assert.deepEqual(readMatrix(transform), new Matrix3().writeToArray([]));
        });
    });
});
