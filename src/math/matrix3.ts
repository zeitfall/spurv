import type { Vector2 } from './vector2.ts';

/**
 * A three-by-three matrix stored in column-major order.
 */
class Matrix3 {
    #elements: Float64Array;

    /**
     * Creates an identity matrix.
     */
    constructor() {
        this.#elements = new Float64Array([
            1, 0, 0,
            0, 1, 0,
            0, 0, 1,
        ]);
    }

    /**
     * The array that stores the elements of this matrix in column-major order.
     */
    get elements() {
        return this.#elements;
    }

    /**
     * Computes the determinant of this matrix.
     */
    get determinant() {
        const m = this.#elements;

        const m00 = m[0];
        const m01 = m[3];
        const m02 = m[6];
        const m10 = m[1];
        const m11 = m[4];
        const m12 = m[7];
        const m20 = m[2];
        const m21 = m[5];
        const m22 = m[8];

        const c00 = m11 * m22 - m12 * m21;
        const c10 = m02 * m21 - m01 * m22;
        const c20 = m01 * m12 - m02 * m11;

        return m00 * c00 + m10 * c10 + m20 * c20;
    }

    // Assignment -------------------------------------------------------------

    /**
     * Sets this matrix to the given elements in row-major order.
     *
     * @param m00 - The element in row 0, column 0.
     * @param m01 - The element in row 0, column 1.
     * @param m02 - The element in row 0, column 2.
     * @param m10 - The element in row 1, column 0.
     * @param m11 - The element in row 1, column 1.
     * @param m12 - The element in row 1, column 2.
     * @param m20 - The element in row 2, column 0.
     * @param m21 - The element in row 2, column 1.
     * @param m22 - The element in row 2, column 2.
     */
    set(
        m00: number, m01: number, m02: number,
        m10: number, m11: number, m12: number,
        m20: number, m21: number, m22: number,
    ) {
        const m = this.#elements;

        m[0] = m00; m[1] = m10; m[2] = m20;
        m[3] = m01; m[4] = m11; m[5] = m21;
        m[6] = m02; m[7] = m12; m[8] = m22;

        return this;
    }

    /**
     * Sets this matrix to the identity matrix.
     */
    identity() {
        return this.set(
            1, 0, 0,
            0, 1, 0,
            0, 0, 1,
        );
    }

    /**
     * Sets this matrix to the elements read in column-major order from the given array.
     *
     * @param array - The source array.
     * @param arrayOffset - The index of the first element.
     *
     * @remarks An absent element is read from the identity matrix.
     */
    setFromArray(array: ArrayLike<number>, arrayOffset = 0) {
        return this.set(
            array[arrayOffset + 0] ?? 1, array[arrayOffset + 3] ?? 0, array[arrayOffset + 6] ?? 0,
            array[arrayOffset + 1] ?? 0, array[arrayOffset + 4] ?? 1, array[arrayOffset + 7] ?? 0,
            array[arrayOffset + 2] ?? 0, array[arrayOffset + 5] ?? 0, array[arrayOffset + 8] ?? 1,
        );
    }

    /**
     * Sets this matrix to the two-dimensional rotation by the given angle.
     *
     * @param angle - The rotation angle.
     *
     * @remarks The angle is in radians. A positive angle rotates the X axis toward the Y axis.
     * @remarks This method produces no rotation in three dimensions, although a matrix of this size can also
     * hold one.
     */
    setFromAngle(angle: number) {
        const sinAngle = Math.sin(angle);
        const cosAngle = Math.cos(angle);

        return this.set(
            cosAngle, -sinAngle, 0,
            sinAngle, cosAngle, 0,
            0, 0, 1,
        );
    }

    /**
     * Sets this matrix to the two-dimensional transformation that scales, rotates, and then translates
     * by the given values.
     *
     * @param position - The translation.
     * @param rotation - The rotation angle.
     * @param scale - The scale factors along the X and Y axes.
     *
     * @remarks The angle is in radians. A positive angle rotates the X axis toward the Y axis.
     * @remarks This method produces no rotation in three dimensions, although a matrix of this size can also
     * hold one.
     */
    compose(position: Vector2, rotation: number, scale: Vector2) {
        this.setFromAngle(rotation);

        const m = this.#elements;

        const sx = scale.x;
        const sy = scale.y;

        m[0] *= sx;
        m[1] *= sx;
        m[3] *= sy;
        m[4] *= sy;

        m[6] = position.x;
        m[7] = position.y;

        return this;
    }

    /**
     * Sets this matrix to the elements of the given matrix.
     *
     * @param matrix - The source matrix.
     */
    copy(matrix: Matrix3) {
        this.#elements.set(matrix.elements);

        return this;
    }

    /**
     * Creates a copy of this matrix.
     */
    clone() {
        return new Matrix3().copy(this);
    }

    // Arithmetic -------------------------------------------------------------

    /**
     * Sets this matrix to the product of itself and the given matrix.
     *
     * @param matrix - The right operand.
     */
    multiply(matrix: Matrix3) {
        return this.#multiplyMatrices(this, matrix);
    }

    /**
     * Sets this matrix to the product of the given matrix and itself.
     *
     * @param matrix - The left operand.
     */
    premultiply(matrix: Matrix3) {
        return this.#multiplyMatrices(matrix, this);
    }

    /**
     * Sets this matrix to its transpose.
     */
    transpose() {
        const m = this.#elements;

        return this.set(
            m[0], m[1], m[2],
            m[3], m[4], m[5],
            m[6], m[7], m[8],
        );
    }

    /**
     * Sets this matrix to its inverse.
     *
     * @remarks A singular matrix is left unchanged.
     */
    invert() {
        const m = this.#elements;

        const m00 = m[0];
        const m01 = m[3];
        const m02 = m[6];
        const m10 = m[1];
        const m11 = m[4];
        const m12 = m[7];
        const m20 = m[2];
        const m21 = m[5];
        const m22 = m[8];

        // Inlined from the determinant getter: the inverse reuses c00, c10, and c20.
        const c00 = m11 * m22 - m12 * m21;
        const c10 = m02 * m21 - m01 * m22;
        const c20 = m01 * m12 - m02 * m11;

        const determinant = m00 * c00 + m10 * c10 + m20 * c20;

        if (determinant === 0) {
            return this;
        }

        const c01 = m12 * m20 - m10 * m22;
        const c11 = m00 * m22 - m02 * m20;
        const c21 = m02 * m10 - m00 * m12;

        const c02 = m10 * m21 - m11 * m20;
        const c12 = m01 * m20 - m00 * m21;
        const c22 = m00 * m11 - m01 * m10;

        const k = 1 / determinant;

        return this.set(
            k * c00, k * c10, k * c20,
            k * c01, k * c11, k * c21,
            k * c02, k * c12, k * c22,
        );
    }

    // Comparison -------------------------------------------------------------

    /**
     * Determines whether this matrix equals the given matrix within the given tolerance.
     *
     * @param matrix - The compared matrix.
     * @param tolerance - The maximum absolute difference per element.
     */
    equals(matrix: Matrix3, tolerance = 0) {
        const a = this.#elements;
        const b = matrix.#elements;

        return (
            Math.abs(a[0] - b[0]) <= tolerance &&
            Math.abs(a[1] - b[1]) <= tolerance &&
            Math.abs(a[2] - b[2]) <= tolerance &&
            Math.abs(a[3] - b[3]) <= tolerance &&
            Math.abs(a[4] - b[4]) <= tolerance &&
            Math.abs(a[5] - b[5]) <= tolerance &&
            Math.abs(a[6] - b[6]) <= tolerance &&
            Math.abs(a[7] - b[7]) <= tolerance &&
            Math.abs(a[8] - b[8]) <= tolerance
        );
    }

    /**
     * Determines whether this matrix differs from the given matrix beyond the given
     * tolerance.
     *
     * @param matrix - The compared matrix.
     * @param tolerance - The maximum absolute difference per element.
     */
    notEquals(matrix: Matrix3, tolerance = 0) {
        return this.equals(matrix, tolerance) === false;
    }

    // Conversion -------------------------------------------------------------

    /**
     * Writes the elements of this matrix in column-major order into the given array.
     *
     * @param array - The destination array.
     * @param arrayOffset - The index of the first element.
     *
     * @returns The given array.
     *
     * @remarks The nine consecutive numbers do not suit a `mat3x3f` in a buffer, because WGSL pads each column of
     * that type to 16 bytes.
     */
    writeToArray(array: ArrayLike<number>, arrayOffset = 0) {
        const m = this.#elements;

        // @ts-expect-error TS2542: ArrayLike<number> is read-only.
        array[arrayOffset + 0] = m[0];
        // @ts-expect-error TS2542: ArrayLike<number> is read-only.
        array[arrayOffset + 1] = m[1];
        // @ts-expect-error TS2542: ArrayLike<number> is read-only.
        array[arrayOffset + 2] = m[2];
        // @ts-expect-error TS2542: ArrayLike<number> is read-only.
        array[arrayOffset + 3] = m[3];
        // @ts-expect-error TS2542: ArrayLike<number> is read-only.
        array[arrayOffset + 4] = m[4];
        // @ts-expect-error TS2542: ArrayLike<number> is read-only.
        array[arrayOffset + 5] = m[5];
        // @ts-expect-error TS2542: ArrayLike<number> is read-only.
        array[arrayOffset + 6] = m[6];
        // @ts-expect-error TS2542: ArrayLike<number> is read-only.
        array[arrayOffset + 7] = m[7];
        // @ts-expect-error TS2542: ArrayLike<number> is read-only.
        array[arrayOffset + 8] = m[8];

        return array;
    }

    // Private ----------------------------------------------------------------

    #multiplyMatrices(matrixA: Matrix3, matrixB: Matrix3) {
        const a = matrixA.#elements;
        const b = matrixB.#elements;

        const a00 = a[0];
        const a01 = a[3];
        const a02 = a[6];
        const a10 = a[1];
        const a11 = a[4];
        const a12 = a[7];
        const a20 = a[2];
        const a21 = a[5];
        const a22 = a[8];

        const b00 = b[0];
        const b01 = b[3];
        const b02 = b[6];
        const b10 = b[1];
        const b11 = b[4];
        const b12 = b[7];
        const b20 = b[2];
        const b21 = b[5];
        const b22 = b[8];

        return this.set(
            a00 * b00 + a01 * b10 + a02 * b20,
            a00 * b01 + a01 * b11 + a02 * b21,
            a00 * b02 + a01 * b12 + a02 * b22,

            a10 * b00 + a11 * b10 + a12 * b20,
            a10 * b01 + a11 * b11 + a12 * b21,
            a10 * b02 + a11 * b12 + a12 * b22,

            a20 * b00 + a21 * b10 + a22 * b20,
            a20 * b01 + a21 * b11 + a22 * b21,
            a20 * b02 + a21 * b12 + a22 * b22,
        );
    }
}

export { Matrix3 };
