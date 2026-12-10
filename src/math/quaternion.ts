import { clamp, dampingFactor } from './scalar.ts';

import type { Vector2 } from './vector2.ts';
import type { Vector3 } from './vector3.ts';

/**
 * A unit quaternion representing a rotation in three-dimensional space.
 */
class Quaternion {
    x: number;
    y: number;
    z: number;
    w: number;

    /**
     * Creates a quaternion with the given components.
     *
     * @param x - The x component.
     * @param y - The y component.
     * @param z - The z component.
     * @param w - The w component.
     */
    constructor(x = 0, y = 0, z = 0, w = 1) {
        this.x = x;
        this.y = y;
        this.z = z;
        this.w = w;
    }

    /**
     * Computes the squared norm of this quaternion.
     */
    get lengthSquared() {
        return this.dot(this);
    }

    /**
     * Computes the norm of this quaternion.
     */
    get length() {
        return Math.sqrt(this.lengthSquared);
    }

    // Assignment -------------------------------------------------------------

    /**
     * Sets this quaternion to the given components.
     *
     * @param x - The x component.
     * @param y - The y component.
     * @param z - The z component.
     * @param w - The w component.
     */
    set(x: number, y: number, z: number, w: number) {
        this.x = x;
        this.y = y;
        this.z = z;
        this.w = w;

        return this;
    }

    /**
     * Sets this quaternion to the identity quaternion.
     */
    identity() {
        return this.set(0, 0, 0, 1);
    }

    /**
     * Sets this quaternion to the components read from the given array.
     *
     * @param array - The source array.
     * @param arrayOffset - The index of the x component.
     *
     * @remarks An absent x, y, or z element is read as zero, and an absent w as one.
     */
    setFromArray(array: ArrayLike<number>, arrayOffset = 0) {
        return this.set(
            array[arrayOffset + 0] ?? 0,
            array[arrayOffset + 1] ?? 0,
            array[arrayOffset + 2] ?? 0,
            array[arrayOffset + 3] ?? 1,
        );
    }

    /**
     * Sets this quaternion to the rotation by the given angle around the given axis.
     *
     * @param axis - The rotation axis.
     * @param angle - The rotation angle.
     *
     * @remarks The angle is in radians. A non-unit axis yields a non-unit quaternion.
     */
    setFromAxisAngle(axis: Vector3, angle: number) {
        const halfAngle = angle / 2;
        const sinHalfAngle = Math.sin(halfAngle);
        const cosHalfAngle = Math.cos(halfAngle);

        return this.set(
            sinHalfAngle * axis.x,
            sinHalfAngle * axis.y,
            sinHalfAngle * axis.z,
            cosHalfAngle,
        );
    }

    /**
     * Sets this quaternion to the rotation by the given yaw around the Y axis followed by the given pitch around the
     * rotated X axis.
     *
     * @param yaw - The rotation angle around the Y axis.
     * @param pitch - The rotation angle around the rotated X axis.
     *
     * @remarks The angles are in radians.
     */
    setFromYawPitch(yaw: number, pitch: number) {
        const sinHalfYaw = Math.sin(yaw / 2);
        const cosHalfYaw = Math.cos(yaw / 2);
        const sinHalfPitch = Math.sin(pitch / 2);
        const cosHalfPitch = Math.cos(pitch / 2);

        return this.set(
            cosHalfYaw * sinHalfPitch,
            sinHalfYaw * cosHalfPitch,
            -sinHalfYaw * sinHalfPitch,
            cosHalfYaw * cosHalfPitch,
        );
    }

    /**
     * Sets this quaternion to the components of the given quaternion.
     *
     * @param quaternion - The source quaternion.
     */
    copy(quaternion: Quaternion) {
        return this.set(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
    }

    /**
     * Creates a copy of this quaternion.
     */
    clone() {
        return new Quaternion(this.x, this.y, this.z, this.w);
    }

    // Arithmetic -------------------------------------------------------------

    /**
     * Sets this quaternion to the product of itself and the given quaternion.
     *
     * @param quaternion - The right operand.
     */
    multiply(quaternion: Quaternion) {
        return this.#multiplyQuaternions(this, quaternion);
    }

    /**
     * Sets this quaternion to the product of the given quaternion and itself.
     *
     * @param quaternion - The left operand.
     */
    premultiply(quaternion: Quaternion) {
        return this.#multiplyQuaternions(quaternion, this);
    }

    /**
     * Sets this quaternion to the product of itself and the given scalar.
     *
     * @param factor - The scalar multiplier.
     */
    scale(factor: number) {
        return this.set(
            factor * this.x,
            factor * this.y,
            factor * this.z,
            factor * this.w,
        );
    }

    /**
     * Sets this quaternion to its conjugate.
     */
    conjugate() {
        return this.set(-this.x, -this.y, -this.z, this.w);
    }

    /**
     * Sets this quaternion to its multiplicative inverse.
     *
     * @remarks A zero quaternion is left unchanged.
     */
    invert() {
        const lengthSquared = this.lengthSquared;

        if (lengthSquared === 0) {
            return this;
        }

        return this.conjugate().scale(1 / lengthSquared);
    }

    // Geometry ---------------------------------------------------------------

    /**
     * Computes the dot product of this quaternion and the given quaternion.
     *
     * @param quaternion - The right operand.
     */
    dot(quaternion: Quaternion) {
        return (
            this.x * quaternion.x +
            this.y * quaternion.y +
            this.z * quaternion.z +
            this.w * quaternion.w
        );
    }

    /**
     * Sets this quaternion to the unit quaternion with the same direction.
     *
     * @remarks A zero quaternion is left unchanged.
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
     * Sets this quaternion to the spherical linear interpolation between itself and the
     * given quaternion.
     *
     * @param quaternion - The end quaternion.
     * @param factor - The interpolation factor.
     *
     * @remarks The interpolation follows the shorter arc.
     */
    slerp(quaternion: Quaternion, factor: number) {
        const dotProduct = this.dot(quaternion);

        let cosHalfAngle = clamp(dotProduct, -1, 1);

        if (dotProduct < 0) {
            cosHalfAngle = -cosHalfAngle;
        }

        let k0;
        let k1;

        const sinHalfAngle = Math.sqrt(1 - cosHalfAngle * cosHalfAngle);

        if (sinHalfAngle === 0) {
            k0 = 1 - factor;
            k1 = factor;
        }
        else {
            const halfAngle = Math.atan2(sinHalfAngle, cosHalfAngle);

            k0 = Math.sin((1 - factor) * halfAngle) / sinHalfAngle;
            k1 = Math.sin(factor * halfAngle) / sinHalfAngle;
        }

        if (dotProduct < 0) {
            k1 = -k1;
        }

        return this.set(
            k0 * this.x + k1 * quaternion.x,
            k0 * this.y + k1 * quaternion.y,
            k0 * this.z + k1 * quaternion.z,
            k0 * this.w + k1 * quaternion.w,
        );
    }

    /**
     * Sets this quaternion to the exponential damping of itself toward the given quaternion over the given
     * duration.
     *
     * @param quaternion - The target quaternion.
     * @param rate - The rate of the damping.
     * @param deltaTime - The duration.
     *
     * @remarks The rate is per second, and the duration is in seconds.
     */
    damp(quaternion: Quaternion, rate: number, deltaTime: number) {
        return this.slerp(quaternion, dampingFactor(rate, deltaTime));
    }

    // Comparison -------------------------------------------------------------

    /**
     * Determines whether this quaternion equals the given quaternion within the given
     * tolerance.
     *
     * @param quaternion - The compared quaternion.
     * @param tolerance - The maximum absolute difference per component.
     */
    equals(quaternion: Quaternion, tolerance = 0) {
        return (
            Math.abs(this.x - quaternion.x) <= tolerance &&
            Math.abs(this.y - quaternion.y) <= tolerance &&
            Math.abs(this.z - quaternion.z) <= tolerance &&
            Math.abs(this.w - quaternion.w) <= tolerance
        );
    }

    /**
     * Determines whether this quaternion differs from the given quaternion beyond the given
     * tolerance.
     *
     * @param quaternion - The compared quaternion.
     * @param tolerance - The maximum absolute difference per component.
     */
    notEquals(quaternion: Quaternion, tolerance = 0) {
        return this.equals(quaternion, tolerance) === false;
    }

    // Conversion -------------------------------------------------------------

    /**
     * Computes the yaw around the Y axis and the pitch around the rotated X axis of this rotation into the X and Y
     * components of the given vector.
     *
     * @param vector - The destination vector.
     *
     * @returns The given vector.
     *
     * @remarks The angles are in radians.
     * @remarks Within a millionth of a radian of a vertical pitch, the yaw absorbs the roll.
     */
    computeYawPitchInto(vector: Vector2) {
        const x = this.x;
        const y = this.y;
        const z = this.z;
        const w = this.w;

        const xx = x * x;
        const xz = x * z;
        const xw = x * w;

        const yy = y * y;
        const yz = y * z;
        const yw = y * w;

        const zz = z * z;

        const m00 = 1 - 2 * (yy + zz);
        const m02 = 2 * (xz + yw);
        const m20 = 2 * (xz - yw);
        const m22 = 1 - 2 * (xx + yy);

        const sinPitch = 2 * (xw - yz);
        const cosPitch = Math.sqrt(m02 * m02 + m22 * m22);

        let yaw = 0;
        const pitch = Math.atan2(sinPitch, cosPitch);

        if (cosPitch < 1e-6) {
            yaw = Math.atan2(-m20, m00);
        }
        else {
            yaw = Math.atan2(m02, m22);
        }

        return vector.set(yaw, pitch);
    }

    /**
     * Writes the components of this quaternion into the given array.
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
        // @ts-expect-error TS2542: ArrayLike<number> is read-only.
        array[arrayOffset + 2] = this.z;
        // @ts-expect-error TS2542: ArrayLike<number> is read-only.
        array[arrayOffset + 3] = this.w;

        return array;
    }

    // Private ----------------------------------------------------------------

    #multiplyQuaternions(quaternionA: Quaternion, quaternionB: Quaternion) {
        const ax = quaternionA.x;
        const ay = quaternionA.y;
        const az = quaternionA.z;
        const aw = quaternionA.w;

        const bx = quaternionB.x;
        const by = quaternionB.y;
        const bz = quaternionB.z;
        const bw = quaternionB.w;

        return this.set(
            aw * bx + ax * bw + ay * bz - az * by,
            aw * by + ay * bw + az * bx - ax * bz,
            aw * bz + az * bw + ax * by - ay * bx,
            aw * bw - ax * bx - ay * by - az * bz,
        );
    }
}

export { Quaternion };
