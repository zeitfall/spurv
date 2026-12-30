import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector2 } from './vector2.ts';
import { Matrix3 } from './matrix3.ts';

import { assertClose, assertArrayClose } from '../testing/index.ts';

const IDENTITY_ROWS = Object.freeze([
    1, 0, 0,
    0, 1, 0,
    0, 0, 1,
]);

function readRows(matrix: Matrix3) {
    const elements = matrix.elements;
    const rows = [];

    for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
            rows.push(elements[3 * j + i]);
        }
    }

    return rows;
}

function createGeneralMatrix() {
    return new Matrix3().set(
        1, 2, 3,
        0, 1, 4,
        5, 6, 0,
    );
}

function createOtherGeneralMatrix() {
    return new Matrix3().set(
        2, 1, 1,
        1, 3, 2,
        1, 1, 2,
    );
}

function createTranslation(x: number, y: number) {
    return new Matrix3().set(
        1, 0, x,
        0, 1, y,
        0, 0, 1,
    );
}

function createScale(x: number, y: number) {
    return new Matrix3().set(
        x, 0, 0,
        0, y, 0,
        0, 0, 1,
    );
}

describe('Matrix3', () => {
    describe('constructor()', () => {
        it('creates the identity matrix', () => {
            const matrix = new Matrix3();

            assert.deepEqual(readRows(matrix), IDENTITY_ROWS);
        });
    });

    describe('elements', () => {
        it('stores the elements in column-major order', () => {
            const matrix = new Matrix3().set(
                1, 2, 3,
                4, 5, 6,
                7, 8, 9,
            );

            assert.deepEqual(Array.from(matrix.elements), [1, 4, 7, 2, 5, 8, 3, 6, 9]);
        });

        it('returns a Float64Array of nine elements', () => {
            const matrix = new Matrix3();

            assert.ok(matrix.elements instanceof Float64Array);
            assert.equal(matrix.elements.length, 9);
        });

        it('returns the storage of the matrix', () => {
            const matrix = new Matrix3();

            matrix.elements[6] = 5;

            assert.equal(readRows(matrix)[2], 5);
            assert.equal(matrix.elements, matrix.elements);
        });

        it('cannot be replaced', () => {
            const matrix = new Matrix3();

            assert.throws(() => {
                // @ts-expect-error TS2540: elements is a read-only property.
                matrix.elements = new Float64Array(9);
            }, TypeError);
        });
    });

    describe('determinant', () => {
        it('returns one for the identity matrix', () => {
            const matrix = new Matrix3();

            assert.equal(matrix.determinant, 1);
        });

        it('returns the product of the diagonal for a diagonal matrix', () => {
            const matrix = new Matrix3().set(
                2, 0, 0,
                0, 3, 0,
                0, 0, 4,
            );

            assertClose(matrix.determinant, 24);
        });

        it('returns the determinant of a general matrix', () => {
            assertClose(createGeneralMatrix().determinant, 1);
            assertClose(createOtherGeneralMatrix().determinant, 6);
        });

        it('returns a negative value for a matrix that swaps the X and Y axes', () => {
            const matrix = new Matrix3().set(
                0, 1, 0,
                1, 0, 0,
                0, 0, 1,
            );

            assertClose(matrix.determinant, -1);
        });

        it('returns the product of the scale factors for a composed transformation', () => {
            const matrix = new Matrix3().compose(new Vector2(5, 6), 0.7, new Vector2(2, 3));

            assertClose(matrix.determinant, 6);
        });

        it('returns zero for a singular matrix', () => {
            const matrix = new Matrix3().set(
                1, 2, 3,
                4, 5, 6,
                7, 8, 9,
            );

            assertClose(matrix.determinant, 0);
        });

        it('leaves the matrix unchanged', () => {
            const matrix = createGeneralMatrix();

            void matrix.determinant;

            assert.deepEqual(readRows(matrix), readRows(createGeneralMatrix()));
        });
    });

    describe('set()', () => {
        it('assigns the elements row by row', () => {
            const matrix = new Matrix3();

            matrix.set(
                1, 2, 3,
                4, 5, 6,
                7, 8, 9,
            );

            assert.deepEqual(readRows(matrix), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
        });

        it('returns this', () => {
            const matrix = new Matrix3();

            const result = matrix.set(
                1, 2, 3,
                4, 5, 6,
                7, 8, 9,
            );

            assert.equal(result, matrix);
        });
    });

    describe('identity()', () => {
        it('sets the identity matrix', () => {
            const matrix = createGeneralMatrix();

            matrix.identity();

            assert.deepEqual(readRows(matrix), IDENTITY_ROWS);
        });

        it('returns this', () => {
            const matrix = createGeneralMatrix();

            const result = matrix.identity();

            assert.equal(result, matrix);
        });
    });

    describe('setFromArray()', () => {
        it('reads the elements in column-major order', () => {
            const matrix = new Matrix3();

            matrix.setFromArray([1, 4, 7, 2, 5, 8, 3, 6, 9]);

            assert.deepEqual(readRows(matrix), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
        });

        it('reads the elements starting at the offset', () => {
            const matrix = new Matrix3();
            const array = [9, 9, 1, 0, 0, 0, 1, 0, 2, 3, 1, 9];

            matrix.setFromArray(array, 2);

            assert.deepEqual(readRows(matrix), readRows(createTranslation(2, 3)));
        });

        it('reads the elements from a typed array', () => {
            const matrix = new Matrix3();

            matrix.setFromArray(new Float32Array([2, 0, 0, 0, 3, 0, 0, 0, 1]));

            assert.deepEqual(readRows(matrix), readRows(createScale(2, 3)));
        });

        it('reads an absent element as the element of the identity matrix', () => {
            const matrix = createGeneralMatrix();

            matrix.setFromArray([2, 7]);

            assert.deepEqual(readRows(matrix), [
                2, 0, 0,
                7, 1, 0,
                0, 0, 1,
            ]);
        });

        it('returns this', () => {
            const matrix = new Matrix3();

            const result = matrix.setFromArray(IDENTITY_ROWS);

            assert.equal(result, matrix);
        });
    });

    describe('setFromAngle()', () => {
        it('sets the identity matrix for a zero angle', () => {
            const matrix = createGeneralMatrix();

            matrix.setFromAngle(0);

            assertArrayClose(readRows(matrix), IDENTITY_ROWS);
        });

        it('rotates the X axis toward the Y axis for a positive angle', () => {
            const matrix = new Matrix3();

            matrix.setFromAngle(Math.PI / 2);

            assertArrayClose(readRows(matrix), [
                0, -1, 0,
                1, 0, 0,
                0, 0, 1,
            ]);
        });

        it('rotates the Y axis toward the X axis for a negative angle', () => {
            const matrix = new Matrix3();

            matrix.setFromAngle(-Math.PI / 2);

            assertArrayClose(readRows(matrix), [
                0, 1, 0,
                -1, 0, 0,
                0, 0, 1,
            ]);
        });

        it('sets the rotation by an angle that is no multiple of a quarter turn', () => {
            const matrix = new Matrix3();

            matrix.setFromAngle(Math.PI / 6);

            assertArrayClose(readRows(matrix), [
                Math.sqrt(3) / 2, -0.5, 0,
                0.5, Math.sqrt(3) / 2, 0,
                0, 0, 1,
            ]);
        });

        it('returns this', () => {
            const matrix = new Matrix3();

            const result = matrix.setFromAngle(1);

            assert.equal(result, matrix);
        });
    });

    describe('compose()', () => {
        it('sets the rotation for a zero position and a unit scale', () => {
            const matrix = createGeneralMatrix();

            matrix.compose(new Vector2(0, 0), Math.PI / 2, new Vector2(1, 1));

            assertArrayClose(readRows(matrix), [
                0, -1, 0,
                1, 0, 0,
                0, 0, 1,
            ]);
        });

        it('sets the translation for a zero angle and a unit scale', () => {
            const matrix = new Matrix3();

            matrix.compose(new Vector2(5, -6), 0, new Vector2(1, 1));

            assertArrayClose(readRows(matrix), readRows(createTranslation(5, -6)));
        });

        it('sets the scale for a zero angle and a zero position', () => {
            const matrix = new Matrix3();

            matrix.compose(new Vector2(0, 0), 0, new Vector2(2, 3));

            assertArrayClose(readRows(matrix), readRows(createScale(2, 3)));
        });

        it('applies the scale first, the rotation second, and the translation third', () => {
            const matrix = new Matrix3();

            matrix.compose(new Vector2(5, 6), Math.PI / 2, new Vector2(2, 3));

            assertArrayClose(readRows(matrix), [
                0, -3, 5,
                2, 0, 6,
                0, 0, 1,
            ]);
        });

        it('equals the product of the translation, rotation, and scale matrices', () => {
            const product = createTranslation(1, -2)
                .multiply(new Matrix3().setFromAngle(Math.PI / 3))
                .multiply(createScale(2, -1));

            const matrix = createGeneralMatrix();

            matrix.compose(new Vector2(1, -2), Math.PI / 3, new Vector2(2, -1));

            assertArrayClose(readRows(matrix), readRows(product));
        });

        it('leaves the arguments unchanged', () => {
            const position = new Vector2(5, 6);
            const scale = new Vector2(2, 3);

            new Matrix3().compose(position, Math.PI / 2, scale);

            assert.deepEqual(position.writeToArray([]), [5, 6]);
            assert.deepEqual(scale.writeToArray([]), [2, 3]);
        });

        it('returns this', () => {
            const matrix = new Matrix3();

            const result = matrix.compose(new Vector2(0, 0), 0, new Vector2(1, 1));

            assert.equal(result, matrix);
        });
    });

    describe('copy()', () => {
        it('copies the elements of the source', () => {
            const matrix = new Matrix3();

            matrix.copy(createGeneralMatrix());

            assert.deepEqual(readRows(matrix), readRows(createGeneralMatrix()));
        });

        it('does not link the matrix to the source', () => {
            const matrix = new Matrix3();
            const source = createGeneralMatrix();

            matrix.copy(source);
            source.identity();

            assert.deepEqual(readRows(matrix), readRows(createGeneralMatrix()));
        });

        it('leaves the matrix unchanged when the source is the matrix itself', () => {
            const matrix = createGeneralMatrix();

            matrix.copy(matrix);

            assert.deepEqual(readRows(matrix), readRows(createGeneralMatrix()));
        });

        it('returns this', () => {
            const matrix = new Matrix3();

            const result = matrix.copy(createGeneralMatrix());

            assert.equal(result, matrix);
        });
    });

    describe('clone()', () => {
        it('returns a new matrix with the same elements', () => {
            const matrix = createGeneralMatrix();

            const clone = matrix.clone();

            assert.notEqual(clone, matrix);
            assert.ok(clone instanceof Matrix3);
            assert.deepEqual(readRows(clone), readRows(matrix));
        });

        it('returns a matrix independent of the original', () => {
            const matrix = createGeneralMatrix();

            const clone = matrix.clone();
            clone.identity();

            assert.deepEqual(readRows(matrix), readRows(createGeneralMatrix()));
        });
    });

    describe('multiply()', () => {
        it('computes the product of general matrices', () => {
            const matrix = createGeneralMatrix();

            matrix.multiply(createOtherGeneralMatrix());

            assertArrayClose(readRows(matrix), [
                7, 10, 11,
                5, 7, 10,
                16, 23, 17,
            ]);
        });

        it('is not commutative', () => {
            const matrix = createOtherGeneralMatrix();

            matrix.multiply(createGeneralMatrix());

            assertArrayClose(readRows(matrix), [
                7, 11, 10,
                11, 17, 15,
                11, 15, 7,
            ]);
        });

        it('composes transformations so that the operand applies first', () => {
            const matrix = createTranslation(1, 2);

            matrix.multiply(createScale(2, 3));

            assertArrayClose(readRows(matrix), [
                2, 0, 1,
                0, 3, 2,
                0, 0, 1,
            ]);
        });

        it('adds the offsets of two translations', () => {
            const matrix = createTranslation(1, 2);

            matrix.multiply(createTranslation(4, -5));

            assertArrayClose(readRows(matrix), readRows(createTranslation(5, -3)));
        });

        it('leaves the matrix unchanged for the identity operand', () => {
            const matrix = createGeneralMatrix();

            matrix.multiply(new Matrix3());

            assertArrayClose(readRows(matrix), readRows(createGeneralMatrix()));
        });

        it('squares the matrix when the operand is the matrix itself', () => {
            const matrix = createScale(2, 3);

            matrix.multiply(matrix);

            assertArrayClose(readRows(matrix), readRows(createScale(4, 9)));
        });

        it('leaves the operand unchanged', () => {
            const operand = createOtherGeneralMatrix();

            createGeneralMatrix().multiply(operand);

            assert.deepEqual(readRows(operand), readRows(createOtherGeneralMatrix()));
        });

        it('returns this', () => {
            const matrix = createGeneralMatrix();

            const result = matrix.multiply(createOtherGeneralMatrix());

            assert.equal(result, matrix);
        });
    });

    describe('premultiply()', () => {
        it('multiplies in the opposite order', () => {
            const matrix = createOtherGeneralMatrix();

            matrix.premultiply(createGeneralMatrix());

            assertArrayClose(readRows(matrix), [
                7, 10, 11,
                5, 7, 10,
                16, 23, 17,
            ]);
        });

        it('composes transformations so that the operand applies second', () => {
            const matrix = createScale(2, 3);

            matrix.premultiply(createTranslation(1, 2));

            assertArrayClose(readRows(matrix), [
                2, 0, 1,
                0, 3, 2,
                0, 0, 1,
            ]);
        });

        it('squares the matrix when the operand is the matrix itself', () => {
            const matrix = createScale(2, 3);

            matrix.premultiply(matrix);

            assertArrayClose(readRows(matrix), readRows(createScale(4, 9)));
        });

        it('leaves the operand unchanged', () => {
            const operand = createGeneralMatrix();

            createOtherGeneralMatrix().premultiply(operand);

            assert.deepEqual(readRows(operand), readRows(createGeneralMatrix()));
        });

        it('returns this', () => {
            const matrix = createGeneralMatrix();

            const result = matrix.premultiply(createOtherGeneralMatrix());

            assert.equal(result, matrix);
        });
    });

    describe('transpose()', () => {
        it('swaps the rows and the columns', () => {
            const matrix = new Matrix3().set(
                1, 2, 3,
                4, 5, 6,
                7, 8, 9,
            );

            matrix.transpose();

            assert.deepEqual(readRows(matrix), [
                1, 4, 7,
                2, 5, 8,
                3, 6, 9,
            ]);
        });

        it('restores the matrix when applied twice', () => {
            const matrix = createGeneralMatrix();

            matrix.transpose().transpose();

            assert.deepEqual(readRows(matrix), readRows(createGeneralMatrix()));
        });

        it('returns this', () => {
            const matrix = createGeneralMatrix();

            const result = matrix.transpose();

            assert.equal(result, matrix);
        });
    });

    describe('invert()', () => {
        it('inverts a general matrix', () => {
            const matrix = createGeneralMatrix();

            matrix.invert();

            assertArrayClose(readRows(matrix), [
                -24, 18, 5,
                20, -15, -4,
                -5, 4, 1,
            ]);
        });

        it('yields the identity matrix when multiplied by the original', () => {
            const matrix = createOtherGeneralMatrix();

            matrix.invert().multiply(createOtherGeneralMatrix());

            assertArrayClose(readRows(matrix), IDENTITY_ROWS);
        });

        it('inverts the diagonal of a diagonal matrix', () => {
            const matrix = createScale(2, 4);

            matrix.invert();

            assertArrayClose(readRows(matrix), readRows(createScale(0.5, 0.25)));
        });

        it('negates the offset of a translation', () => {
            const matrix = createTranslation(1, -2);

            matrix.invert();

            assertArrayClose(readRows(matrix), readRows(createTranslation(-1, 2)));
        });

        it('sets a rotation to its transpose', () => {
            const matrix = new Matrix3().set(
                0, -1, 0,
                1, 0, 0,
                0, 0, 1,
            );

            matrix.invert();

            assertArrayClose(readRows(matrix), [
                0, 1, 0,
                -1, 0, 0,
                0, 0, 1,
            ]);
        });

        it('leaves a singular matrix unchanged', () => {
            const matrix = new Matrix3().set(
                1, 2, 3,
                2, 4, 6,
                0, 1, 1,
            );

            matrix.invert();

            assert.deepEqual(readRows(matrix), [
                1, 2, 3,
                2, 4, 6,
                0, 1, 1,
            ]);
        });

        it('leaves the zero matrix unchanged', () => {
            const matrix = new Matrix3().setFromArray(new Float64Array(9));

            matrix.invert();

            assert.deepEqual(readRows(matrix), new Array(9).fill(0));
        });

        it('returns this', () => {
            const matrix = createGeneralMatrix();

            const result = matrix.invert();

            assert.equal(result, matrix);
        });
    });

    describe('equals()', () => {
        it('returns true for identical elements', () => {
            const matrix = createGeneralMatrix();

            assert.equal(matrix.equals(createGeneralMatrix()), true);
        });

        it('returns false when any element differs', () => {
            const matrix = new Matrix3();

            for (let i = 0; i < 9; i++) {
                const other = new Matrix3();
                other.elements[i] += 0.5;

                assert.equal(matrix.equals(other), false, `element ${i}`);
            }
        });

        it('uses a tolerance of zero by default', () => {
            const matrix = new Matrix3();
            const other = new Matrix3();

            matrix.elements[0] = 0.1 + 0.2;
            other.elements[0] = 0.3;

            assert.equal(matrix.equals(other), false);
        });

        it('returns true when every difference is at most the tolerance', () => {
            const matrix = new Matrix3();
            const other = new Matrix3();

            other.elements.fill(0.5);
            other.elements[0] = 1.5;

            assert.equal(matrix.equals(other, 0.5), true);
        });

        it('returns false when any difference exceeds the tolerance', () => {
            const matrix = new Matrix3();
            const other = new Matrix3();

            other.elements[8] = 1.75;

            assert.equal(matrix.equals(other, 0.5), false);
        });
    });

    describe('notEquals()', () => {
        it('returns false for identical elements', () => {
            const matrix = createGeneralMatrix();

            assert.equal(matrix.notEquals(createGeneralMatrix()), false);
        });

        it('returns true when any element differs', () => {
            const matrix = new Matrix3();
            const other = new Matrix3();

            other.elements[5] = 0.5;

            assert.equal(matrix.notEquals(other), true);
        });

        it('returns false when every difference is at most the tolerance', () => {
            const matrix = new Matrix3();
            const other = new Matrix3();

            other.elements.fill(0.5);
            other.elements[0] = 1.5;

            assert.equal(matrix.notEquals(other, 0.5), false);
        });

        it('returns true when any difference exceeds the tolerance', () => {
            const matrix = new Matrix3();
            const other = new Matrix3();

            other.elements[8] = 1.75;

            assert.equal(matrix.notEquals(other, 0.5), true);
        });
    });

    describe('writeToArray()', () => {
        it('writes the elements in column-major order', () => {
            const matrix = new Matrix3().set(
                1, 2, 3,
                4, 5, 6,
                7, 8, 9,
            );

            const target = matrix.writeToArray([]);

            assert.deepEqual(target, [1, 4, 7, 2, 5, 8, 3, 6, 9]);
        });

        it('writes the elements starting at the offset', () => {
            const matrix = createTranslation(2, 3);
            const target = [9, 9, 9];

            matrix.writeToArray(target, 2);

            assert.deepEqual(target, [9, 9, 1, 0, 0, 0, 1, 0, 2, 3, 1]);
        });

        it('writes the elements into a typed array', () => {
            const matrix = createScale(1.5, -2);
            const target = new Float32Array(9);

            matrix.writeToArray(target);

            assert.deepEqual(Array.from(target), [1.5, 0, 0, 0, -2, 0, 0, 0, 1]);
        });

        it('returns the given array', () => {
            const matrix = new Matrix3();
            const target = new Array(9).fill(0);

            const result = matrix.writeToArray(target);

            assert.equal(result, target);
        });
    });
});
