import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector2 } from './vector2.ts';

import { assertClose, assertArrayClose } from '../testing/index.ts';

describe('Vector2', () => {
    describe('constructor()', () => {
        it('assigns the components', () => {
            const vector = new Vector2(1, -2.5);

            assert.deepEqual(vector.writeToArray([]), [1, -2.5]);
        });

        it('creates the zero vector by default', () => {
            const vector = new Vector2();

            assert.deepEqual(vector.writeToArray([]), [0, 0]);
        });
    });

    describe('lengthSquared', () => {
        it('returns the sum of the squared components', () => {
            const vector = new Vector2(3, -4);

            assertClose(vector.lengthSquared, 25);
        });

        it('returns zero for the zero vector', () => {
            const vector = new Vector2(0, 0);

            assert.equal(vector.lengthSquared, 0);
        });
    });

    describe('length', () => {
        it('returns the Euclidean length', () => {
            const vector = new Vector2(3, -4);

            assertClose(vector.length, 5);
        });

        it('returns zero for the zero vector', () => {
            const vector = new Vector2(0, 0);

            assert.equal(vector.length, 0);
        });
    });

    describe('set()', () => {
        it('assigns the components', () => {
            const vector = new Vector2(1, 2);

            vector.set(-4, 5.5);

            assert.deepEqual(vector.writeToArray([]), [-4, 5.5]);
        });

        it('returns this', () => {
            const vector = new Vector2(1, 2);

            const result = vector.set(3, 4);

            assert.equal(result, vector);
        });
    });

    describe('zero()', () => {
        it('sets every component to zero', () => {
            const vector = new Vector2(1, -2);

            vector.zero();

            assert.deepEqual(vector.writeToArray([]), [0, 0]);
        });

        it('returns this', () => {
            const vector = new Vector2(1, -2);

            const result = vector.zero();

            assert.equal(result, vector);
        });
    });

    describe('setFromArray()', () => {
        it('reads the components from the start of the array by default', () => {
            const vector = new Vector2(0, 0);

            vector.setFromArray([1, -2.5]);

            assert.deepEqual(vector.writeToArray([]), [1, -2.5]);
        });

        it('reads the components starting at the offset', () => {
            const vector = new Vector2(0, 0);

            vector.setFromArray([9, 9, 1, 2, 9], 2);

            assert.deepEqual(vector.writeToArray([]), [1, 2]);
        });

        it('reads the components from a typed array', () => {
            const vector = new Vector2(0, 0);

            vector.setFromArray(new Float32Array([1.5, -0.25]));

            assert.deepEqual(vector.writeToArray([]), [1.5, -0.25]);
        });

        it('reads an element absent from the array as zero', () => {
            const vector = new Vector2(4, 5);

            vector.setFromArray([1]);

            assert.deepEqual(vector.writeToArray([]), [1, 0]);
        });

        it('returns this', () => {
            const vector = new Vector2(0, 0);

            const result = vector.setFromArray([1, 2]);

            assert.equal(result, vector);
        });
    });

    describe('copy()', () => {
        it('copies the components of the source', () => {
            const vector = new Vector2(1, 2);
            const source = new Vector2(-4, 5.5);

            vector.copy(source);

            assert.deepEqual(vector.writeToArray([]), [-4, 5.5]);
        });

        it('does not link the vector to the source', () => {
            const vector = new Vector2(1, 2);
            const source = new Vector2(3, 4);

            vector.copy(source);
            source.set(5, 6);

            assert.deepEqual(vector.writeToArray([]), [3, 4]);
        });

        it('returns this', () => {
            const vector = new Vector2(1, 2);

            const result = vector.copy(new Vector2(3, 4));

            assert.equal(result, vector);
        });
    });

    describe('clone()', () => {
        it('returns a new vector with the same components', () => {
            const vector = new Vector2(1, -2.5);

            const clone = vector.clone();

            assert.notEqual(clone, vector);
            assert.ok(clone instanceof Vector2);
            assert.deepEqual(clone.writeToArray([]), [1, -2.5]);
        });

        it('returns a vector independent of the original', () => {
            const vector = new Vector2(1, 2);

            const clone = vector.clone();
            clone.set(3, 4);

            assert.deepEqual(vector.writeToArray([]), [1, 2]);
        });
    });

    describe('add()', () => {
        it('adds the vector component-wise', () => {
            const vector = new Vector2(1, 2);

            vector.add(new Vector2(4, -6.5));

            assertArrayClose(vector.writeToArray([]), [5, -4.5]);
        });

        it('leaves the operand unchanged', () => {
            const operand = new Vector2(3, 4);

            new Vector2(1, 2).add(operand);

            assert.deepEqual(operand.writeToArray([]), [3, 4]);
        });

        it('doubles the vector when the operand is the vector itself', () => {
            const vector = new Vector2(1, -2);

            vector.add(vector);

            assertArrayClose(vector.writeToArray([]), [2, -4]);
        });

        it('returns this', () => {
            const vector = new Vector2(1, 2);

            const result = vector.add(new Vector2(3, 4));

            assert.equal(result, vector);
        });
    });

    describe('subtract()', () => {
        it('subtracts the vector component-wise', () => {
            const vector = new Vector2(1, 2);

            vector.subtract(new Vector2(4, -6.5));

            assertArrayClose(vector.writeToArray([]), [-3, 8.5]);
        });

        it('leaves the operand unchanged', () => {
            const operand = new Vector2(3, 4);

            new Vector2(1, 2).subtract(operand);

            assert.deepEqual(operand.writeToArray([]), [3, 4]);
        });

        it('produces the zero vector when the operand is the vector itself', () => {
            const vector = new Vector2(1, -2);

            vector.subtract(vector);

            assertArrayClose(vector.writeToArray([]), [0, 0]);
        });

        it('returns this', () => {
            const vector = new Vector2(1, 2);

            const result = vector.subtract(new Vector2(3, 4));

            assert.equal(result, vector);
        });
    });

    describe('multiply()', () => {
        it('multiplies the vector component-wise', () => {
            const vector = new Vector2(1, 3);

            vector.multiply(new Vector2(-6, 0.5));

            assertArrayClose(vector.writeToArray([]), [-6, 1.5]);
        });

        it('leaves the operand unchanged', () => {
            const operand = new Vector2(3, 4);

            new Vector2(1, 2).multiply(operand);

            assert.deepEqual(operand.writeToArray([]), [3, 4]);
        });

        it('squares the components when the operand is the vector itself', () => {
            const vector = new Vector2(-2, 3);

            vector.multiply(vector);

            assertArrayClose(vector.writeToArray([]), [4, 9]);
        });

        it('returns this', () => {
            const vector = new Vector2(1, 2);

            const result = vector.multiply(new Vector2(3, 4));

            assert.equal(result, vector);
        });
    });

    describe('scale()', () => {
        it('multiplies every component by the factor', () => {
            const vector = new Vector2(1, -2);

            vector.scale(2.5);

            assertArrayClose(vector.writeToArray([]), [2.5, -5]);
        });

        it('produces the zero vector for a factor of zero', () => {
            const vector = new Vector2(1, -2);

            vector.scale(0);

            assertArrayClose(vector.writeToArray([]), [0, 0]);
        });

        it('returns this', () => {
            const vector = new Vector2(1, 2);

            const result = vector.scale(2);

            assert.equal(result, vector);
        });
    });

    describe('negate()', () => {
        it('negates every component', () => {
            const vector = new Vector2(1, -2);

            vector.negate();

            assertArrayClose(vector.writeToArray([]), [-1, 2]);
        });

        it('returns this', () => {
            const vector = new Vector2(1, 2);

            const result = vector.negate();

            assert.equal(result, vector);
        });
    });

    describe('clamp()', () => {
        it('limits each component to its bounds', () => {
            const vector = new Vector2(-3, 5);

            vector.clamp(new Vector2(-1, -1), new Vector2(1, 1));

            assert.deepEqual(vector.writeToArray([]), [-1, 1]);
        });

        it('leaves a component within its bounds unchanged', () => {
            const vector = new Vector2(0.5, 5);

            vector.clamp(new Vector2(-1, -1), new Vector2(1, 1));

            assert.deepEqual(vector.writeToArray([]), [0.5, 1]);
        });

        it('uses the bounds of the same component', () => {
            const vector = new Vector2(5, 5);

            vector.clamp(new Vector2(0, 10), new Vector2(1, 20));

            assert.deepEqual(vector.writeToArray([]), [1, 10]);
        });

        it('yields the upper bound for a lower bound greater than the upper bound', () => {
            const vector = new Vector2(0, 0);

            vector.clamp(new Vector2(2, 2), new Vector2(1, 1));

            assert.deepEqual(vector.writeToArray([]), [1, 1]);
        });

        it('accepts infinite bounds', () => {
            const vector = new Vector2(5, -5);

            vector.clamp(new Vector2(-Infinity, -Infinity), new Vector2(Infinity, Infinity));

            assert.deepEqual(vector.writeToArray([]), [5, -5]);
        });

        it('returns this', () => {
            const vector = new Vector2(1, 2);

            const result = vector.clamp(new Vector2(0, 0), new Vector2(1, 1));

            assert.equal(result, vector);
        });
    });

    describe('dot()', () => {
        it('returns the sum of the component products', () => {
            const vector = new Vector2(1, 2);

            const result = vector.dot(new Vector2(4, -5));

            assertClose(result, -6);
        });

        it('returns zero for perpendicular vectors', () => {
            const vector = new Vector2(2, 1);

            const result = vector.dot(new Vector2(-1, 2));

            assertClose(result, 0);
        });

        it('returns the squared length when the operand is the vector itself', () => {
            const vector = new Vector2(3, -4);

            const result = vector.dot(vector);

            assertClose(result, 25);
        });

        it('leaves both vectors unchanged', () => {
            const vector = new Vector2(1, 2);
            const operand = new Vector2(3, 4);

            vector.dot(operand);

            assert.deepEqual(vector.writeToArray([]), [1, 2]);
            assert.deepEqual(operand.writeToArray([]), [3, 4]);
        });
    });

    describe('cross()', () => {
        it('returns the determinant of the matrix whose columns are the vectors', () => {
            const vector = new Vector2(1, 2);

            const result = vector.cross(new Vector2(3, 4));

            assertClose(result, -2);
        });

        it('returns the area of the parallelogram that the vectors span', () => {
            const vector = new Vector2(3, 0);

            const result = vector.cross(new Vector2(1, 2));

            assertClose(result, 6);
        });

        it('is positive when the operand lies counterclockwise', () => {
            const x = new Vector2(1, 0);
            const y = new Vector2(0, 1);

            assertClose(x.cross(y), 1);
            assertClose(y.cross(x), -1);
        });

        it('is anticommutative', () => {
            const vector = new Vector2(3, 4);

            const result = vector.cross(new Vector2(1, 2));

            assertClose(result, 2);
        });

        it('returns zero for parallel vectors', () => {
            const vector = new Vector2(1, -2);

            const result = vector.cross(new Vector2(-2, 4));

            assertClose(result, 0);
        });

        it('returns zero when the operand is the vector itself', () => {
            const vector = new Vector2(1, -2);

            const result = vector.cross(vector);

            assertClose(result, 0);
        });

        it('leaves both vectors unchanged', () => {
            const vector = new Vector2(1, 2);
            const operand = new Vector2(3, 4);

            vector.cross(operand);

            assert.deepEqual(vector.writeToArray([]), [1, 2]);
            assert.deepEqual(operand.writeToArray([]), [3, 4]);
        });
    });

    describe('distance()', () => {
        it('returns the Euclidean distance between the points', () => {
            const vector = new Vector2(1, 2);

            const result = vector.distance(new Vector2(4, -2));

            assertClose(result, 5);
        });

        it('is symmetric', () => {
            const vector = new Vector2(4, -2);

            const result = vector.distance(new Vector2(1, 2));

            assertClose(result, 5);
        });

        it('returns zero for coincident points', () => {
            const vector = new Vector2(1, -2);

            const result = vector.distance(new Vector2(1, -2));

            assert.equal(result, 0);
        });

        it('leaves both vectors unchanged', () => {
            const vector = new Vector2(1, 2);
            const operand = new Vector2(3, 4);

            vector.distance(operand);

            assert.deepEqual(vector.writeToArray([]), [1, 2]);
            assert.deepEqual(operand.writeToArray([]), [3, 4]);
        });
    });

    describe('normalize()', () => {
        it('scales the vector to unit length', () => {
            const vector = new Vector2(3, 4);

            vector.normalize();

            assertArrayClose(vector.writeToArray([]), [0.6, 0.8]);
        });

        it('preserves the direction', () => {
            const vector = new Vector2(-5, 12);

            vector.normalize();

            assertArrayClose(vector.writeToArray([]), [-5 / 13, 12 / 13]);
        });

        it('leaves a zero vector unchanged', () => {
            const vector = new Vector2(0, 0);

            vector.normalize();

            assert.deepEqual(vector.writeToArray([]), [0, 0]);
        });

        it('returns this', () => {
            const vector = new Vector2(3, 4);

            const result = vector.normalize();

            assert.equal(result, vector);
        });
    });

    describe('lerp()', () => {
        it('interpolates linearly between the vectors', () => {
            const vector = new Vector2(0, 10);

            vector.lerp(new Vector2(10, 20), 0.25);

            assertArrayClose(vector.writeToArray([]), [2.5, 12.5]);
        });

        it('returns the start exactly at a factor of zero', () => {
            const vector = new Vector2(1e16, -1e-16);

            vector.lerp(new Vector2(0.1, 0.3), 0);

            assert.deepEqual(vector.writeToArray([]), [1e16, -1e-16]);
        });

        it('returns the target exactly at a factor of one', () => {
            const vector = new Vector2(1e16, 0.3);

            vector.lerp(new Vector2(0.1, -1e-16), 1);

            assert.deepEqual(vector.writeToArray([]), [0.1, -1e-16]);
        });

        it('leaves the target unchanged', () => {
            const target = new Vector2(3, 4);

            new Vector2(1, 2).lerp(target, 0.5);

            assert.deepEqual(target.writeToArray([]), [3, 4]);
        });

        it('returns this', () => {
            const vector = new Vector2(1, 2);

            const result = vector.lerp(new Vector2(3, 4), 0.5);

            assert.equal(result, vector);
        });
    });

    describe('damp()', () => {
        it('moves halfway to the target over one half-life', () => {
            const vector = new Vector2(0, 10);

            vector.damp(new Vector2(10, 20), Math.LN2, 1);

            assertArrayClose(vector.writeToArray([]), [5, 15]);
        });

        it('leaves the vector unchanged over a duration of zero', () => {
            const vector = new Vector2(1, 2);

            vector.damp(new Vector2(3, 4), 5, 0);

            assert.deepEqual(vector.writeToArray([]), [1, 2]);
        });

        it('returns this', () => {
            const vector = new Vector2(1, 2);

            const result = vector.damp(new Vector2(3, 4), 5, 0.5);

            assert.equal(result, vector);
        });
    });

    describe('equals()', () => {
        it('returns true for identical components', () => {
            const vector = new Vector2(1, -2.5);

            assert.equal(vector.equals(new Vector2(1, -2.5)), true);
        });

        it('returns false when any component differs', () => {
            const vector = new Vector2(1, 2);

            assert.equal(vector.equals(new Vector2(1.5, 2)), false);
            assert.equal(vector.equals(new Vector2(1, 2.5)), false);
        });

        it('uses a tolerance of zero by default', () => {
            const vector = new Vector2(0.1 + 0.2, 0);

            assert.equal(vector.equals(new Vector2(0.3, 0)), false);
        });

        it('returns true when every difference is at most the tolerance', () => {
            const vector = new Vector2(1, 2);

            assert.equal(vector.equals(new Vector2(1.5, 1.5), 0.5), true);
        });

        it('returns false when any difference exceeds the tolerance', () => {
            const vector = new Vector2(1, 2);

            assert.equal(vector.equals(new Vector2(1.5, 2.75), 0.5), false);
        });
    });

    describe('notEquals()', () => {
        it('returns false for identical components', () => {
            const vector = new Vector2(1, -2.5);

            assert.equal(vector.notEquals(new Vector2(1, -2.5)), false);
        });

        it('returns true when any component differs', () => {
            const vector = new Vector2(1, 2);

            assert.equal(vector.notEquals(new Vector2(1, 2.5)), true);
        });

        it('returns false when every difference is at most the tolerance', () => {
            const vector = new Vector2(1, 2);

            assert.equal(vector.notEquals(new Vector2(1.5, 1.5), 0.5), false);
        });

        it('returns true when any difference exceeds the tolerance', () => {
            const vector = new Vector2(1, 2);

            assert.equal(vector.notEquals(new Vector2(1.5, 2.75), 0.5), true);
        });
    });

    describe('writeToArray()', () => {
        it('writes the components to the start of the array by default', () => {
            const vector = new Vector2(1, -2.5);

            const target = vector.writeToArray([]);

            assert.deepEqual(target, [1, -2.5]);
        });

        it('writes the components starting at the offset', () => {
            const vector = new Vector2(1, 2);
            const target = [9, 9, 9, 9];

            vector.writeToArray(target, 1);

            assert.deepEqual(target, [9, 1, 2, 9]);
        });

        it('writes the components into a typed array', () => {
            const vector = new Vector2(1.5, -0.25);
            const target = new Float32Array(2);

            vector.writeToArray(target);

            assert.deepEqual(Array.from(target), [1.5, -0.25]);
        });

        it('returns the given array', () => {
            const vector = new Vector2(1, 2);
            const target = [0, 0];

            const result = vector.writeToArray(target);

            assert.equal(result, target);
        });
    });
});
