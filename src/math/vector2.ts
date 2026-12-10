import {
    clamp,
    lerp,
    dampingFactor,
} from './scalar.ts';

/**
 * A vector in two-dimensional space.
 */
class Vector2 {
    x: number;
    y: number;

    /**
     * Creates a vector with the given components.
     *
     * @param x - The x component.
     * @param y - The y component.
     */
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }

    /**
     * Computes the squared Euclidean length of this vector.
     */
    get lengthSquared() {
        return this.dot(this);
    }

    /**
     * Computes the Euclidean length of this vector.
     */
    get length() {
        return Math.sqrt(this.lengthSquared);
    }

    // Assignment -------------------------------------------------------------

    /**
     * Sets this vector to the given components.
     *
     * @param x - The x component.
     * @param y - The y component.
     */
    set(x: number, y: number) {
        this.x = x;
        this.y = y;

        return this;
    }

    /**
     * Sets this vector to the zero vector.
     */
    zero() {
        return this.set(0, 0);
    }

    /**
     * Sets this vector to the components read from the given array.
     *
     * @param array - The source array.
     * @param arrayOffset - The index of the x component.
     *
     * @remarks An element absent from the array is read as zero.
     */
    setFromArray(array: ArrayLike<number>, arrayOffset = 0) {
        return this.set(array[arrayOffset + 0] ?? 0, array[arrayOffset + 1] ?? 0);
    }

    /**
     * Sets this vector to the components of the given vector.
     *
     * @param vector - The source vector.
     */
    copy(vector: Vector2) {
        return this.set(vector.x, vector.y);
    }

    /**
     * Creates a copy of this vector.
     */
    clone() {
        return new Vector2(this.x, this.y);
    }

    // Arithmetic -------------------------------------------------------------

    /**
     * Sets this vector to the sum of itself and the given vector.
     *
     * @param vector - The addend.
     */
    add(vector: Vector2) {
        return this.set(this.x + vector.x, this.y + vector.y);
    }

    /**
     * Sets this vector to the difference of itself and the given vector.
     *
     * @param vector - The subtrahend.
     */
    subtract(vector: Vector2) {
        return this.set(this.x - vector.x, this.y - vector.y);
    }

    /**
     * Sets this vector to the component-wise product of itself and the given vector.
     *
     * @param vector - The multiplier.
     */
    multiply(vector: Vector2) {
        return this.set(this.x * vector.x, this.y * vector.y);
    }

    /**
     * Sets this vector to the product of itself and the given scalar.
     *
     * @param factor - The scalar multiplier.
     */
    scale(factor: number) {
        return this.set(factor * this.x, factor * this.y);
    }

    /**
     * Sets this vector to its additive inverse.
     */
    negate() {
        return this.scale(-1);
    }

    /**
     * Sets this vector to the component-wise clamp of itself between the given bounds.
     *
     * @param min - The lower bounds.
     * @param max - The upper bounds.
     *
     * @remarks A lower bound greater than the upper bound yields the upper bound.
     */
    clamp(min: Vector2, max: Vector2) {
        return this.set(
            clamp(this.x, min.x, max.x),
            clamp(this.y, min.y, max.y),
        );
    }

    // Geometry ---------------------------------------------------------------

    /**
     * Computes the dot product of this vector and the given vector.
     *
     * @param vector - The right operand.
     */
    dot(vector: Vector2) {
        return this.x * vector.x + this.y * vector.y;
    }

    /**
     * Computes the cross product of this vector and the given vector, which is the signed area of the parallelogram
     * that the two vectors span and the determinant of the matrix whose columns are the two vectors.
     *
     * @param vector - The right operand.
     *
     * @remarks The result is positive when the given vector lies counterclockwise from this vector.
     */
    cross(vector: Vector2) {
        return this.x * vector.y - this.y * vector.x;
    }

    /**
     * Computes the Euclidean distance between this vector and the given vector.
     *
     * @param vector - The other point.
     */
    distance(vector: Vector2) {
        const deltaX = this.x - vector.x;
        const deltaY = this.y - vector.y;

        return Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    }

    /**
     * Sets this vector to the unit vector with the same direction.
     *
     * @remarks A zero vector is left unchanged.
     */
    normalize() {
        const length = this.length;

        if (length === 0) {
            return this;
        }

        return this.scale(1 / length);
    }

    // Interpolation ----------------------------------------------------------

    /**
     * Sets this vector to the linear interpolation between itself and the given vector.
     *
     * @param vector - The end vector.
     * @param factor - The interpolation factor.
     */
    lerp(vector: Vector2, factor: number) {
        return this.set(lerp(this.x, vector.x, factor), lerp(this.y, vector.y, factor));
    }

    /**
     * Sets this vector to the exponential damping of itself toward the given vector over the given duration.
     *
     * @param vector - The target vector.
     * @param rate - The rate of the damping.
     * @param deltaTime - The duration.
     *
     * @remarks The rate is per second, and the duration is in seconds.
     */
    damp(vector: Vector2, rate: number, deltaTime: number) {
        return this.lerp(vector, dampingFactor(rate, deltaTime));
    }

    // Comparison -------------------------------------------------------------

    /**
     * Determines whether this vector equals the given vector within the given tolerance.
     *
     * @param vector - The compared vector.
     * @param tolerance - The maximum absolute difference per component.
     */
    equals(vector: Vector2, tolerance = 0) {
        return Math.abs(this.x - vector.x) <= tolerance && Math.abs(this.y - vector.y) <= tolerance;
    }

    /**
     * Determines whether this vector differs from the given vector beyond the given tolerance.
     *
     * @param vector - The compared vector.
     * @param tolerance - The maximum absolute difference per component.
     */
    notEquals(vector: Vector2, tolerance = 0) {
        return this.equals(vector, tolerance) === false;
    }

    // Conversion -------------------------------------------------------------

    /**
     * Writes the components of this vector into the given array.
     *
     * @param array - The destination array.
     * @param arrayOffset - The index of the x component.
     *
     * @returns The given array.
     */
    writeToArray(array: ArrayLike<number>, arrayOffset = 0) {
        // @ts-expect-error TS2542: ArrayLike<number> is read-only.
        array[arrayOffset + 0] = this.x;
        // @ts-expect-error TS2542: ArrayLike<number> is read-only.
        array[arrayOffset + 1] = this.y;

        return array;
    }
}

export { Vector2 };
