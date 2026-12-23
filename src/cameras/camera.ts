import { Matrix4 } from '../math/index.ts';

import { SceneComponent } from '../scene/index.ts';

import type { Projection } from './projection.ts';

/**
 * A component that views the scene from its node through a projection.
 *
 * @remarks The exposure of a new camera suits a sunlit scene, so a scene in a room appears almost black.
 * @remarks Sunlight suits an aperture of 16, a shutter time of 1/125, and a sensitivity of 100.
 * @remarks An overcast sky suits an aperture of 8, a shutter time of 1/60, and a sensitivity of 100.
 * @remarks A room suits an aperture of 2.8, a shutter time of 1/60, and a sensitivity of 400.
 */
class Camera extends SceneComponent {
    #projection: Projection;

    #aperture: number;
    #shutterTime: number;
    #sensitivity: number;
    #exposureCompensation: number;

    /**
     * Creates a camera with the given projection.
     *
     * @param projection - The projection of the camera.
     *
     * @remarks A new camera has an aperture of 16, a shutter time of 1/125, a sensitivity of 100, and an exposure
     * compensation of zero.
     */
    constructor(projection: Projection) {
        super();

        this.#projection = projection;

        this.#aperture = 16;
        this.#shutterTime = 1 / 125;
        this.#sensitivity = 100;
        this.#exposureCompensation = 0;
    }

    /**
     * The projection through which this camera views the scene.
     */
    get projection() {
        return this.#projection;
    }

    /**
     * The size of the opening through which this camera receives light.
     *
     * @remarks The aperture is an f-number, so a greater value admits less light.
     */
    get aperture() {
        return this.#aperture;
    }

    /**
     * The time during which the sensor of this camera receives light.
     *
     * @remarks The time is in seconds.
     */
    get shutterTime() {
        return this.#shutterTime;
    }

    /**
     * The sensitivity of the sensor of this camera to light.
     *
     * @remarks The sensitivity is an ISO speed.
     */
    get sensitivity() {
        return this.#sensitivity;
    }

    /**
     * The offset that brightens or darkens the image of this camera.
     *
     * @remarks The offset is in stops, so an increase by one doubles the brightness.
     */
    get exposureCompensation() {
        return this.#exposureCompensation;
    }

    /**
     * The exposure value that the aperture, the shutter time, and the sensitivity of this camera produce together.
     *
     * @remarks The exposure value is in stops and refers to a sensitivity of ISO 100.
     * @remarks A greater exposure value produces a darker image.
     * @remarks The exposure compensation does not affect the exposure value.
     */
    get exposureValue() {
        return Math.log2(100 * this.#aperture * this.#aperture / (this.#shutterTime * this.#sensitivity));
    }

    /**
     * The factor that scales the luminance of the scene to the brightness of the image of this camera.
     *
     * @remarks The factor is per candela per square meter.
     * @remarks The factor includes the exposure compensation.
     */
    get exposure() {
        const numerator = Math.pow(2, this.#exposureCompensation) * this.#shutterTime * this.#sensitivity;
        const denominator = 1.2 * 100 * this.#aperture * this.#aperture;

        return numerator / denominator;
    }

    /**
     * Sets this camera to the given projection.
     *
     * @param projection - The projection to use.
     */
    setProjection(projection: Projection) {
        this.#projection = projection;

        return this;
    }

    /**
     * Sets this camera to the given aperture.
     *
     * @param aperture - The size of the opening through which the camera receives light.
     *
     * @throws RangeError if the given aperture is not positive and finite.
     *
     * @remarks The aperture is an f-number, so a greater value produces a darker image.
     * @remarks The aperture affects only the brightness of the image and blurs no background.
     */
    setAperture(aperture: number) {
        assertPositiveAndFinite(aperture, 'setAperture');

        this.#aperture = aperture;

        return this;
    }

    /**
     * Sets this camera to the given shutter time.
     *
     * @param shutterTime - The time during which the sensor receives light.
     *
     * @throws RangeError if the given shutter time is not positive and finite.
     *
     * @remarks The time is in seconds, so a greater value produces a brighter image.
     * @remarks The shutter time affects only the brightness of the image and blurs no motion.
     */
    setShutterTime(shutterTime: number) {
        assertPositiveAndFinite(shutterTime, 'setShutterTime');

        this.#shutterTime = shutterTime;

        return this;
    }

    /**
     * Sets this camera to the given sensitivity.
     *
     * @param sensitivity - The sensitivity of the sensor to light.
     *
     * @throws RangeError if the given sensitivity is not positive and finite.
     *
     * @remarks The sensitivity is an ISO speed, so a greater value produces a brighter image.
     * @remarks The sensitivity affects only the brightness of the image and adds no noise.
     */
    setSensitivity(sensitivity: number) {
        assertPositiveAndFinite(sensitivity, 'setSensitivity');

        this.#sensitivity = sensitivity;

        return this;
    }

    /**
     * Sets this camera to the given exposure compensation.
     *
     * @param exposureCompensation - The offset that brightens or darkens the image.
     *
     * @throws RangeError if the given exposure compensation is not finite.
     *
     * @remarks The offset is in stops, so a negative value darkens the image.
     */
    setExposureCompensation(exposureCompensation: number) {
        if (Number.isFinite(exposureCompensation) === false) {
            throw new RangeError(`Camera.setExposureCompensation: expected a finite exposure compensation, received ${exposureCompensation}.`);
        }

        this.#exposureCompensation = exposureCompensation;

        return this;
    }

    /**
     * Computes the view matrix of this camera into the given matrix.
     *
     * @param matrix - The destination matrix.
     *
     * @returns The given matrix.
     *
     * @throws Error if this camera is not attached to a node.
     *
     * @remarks The world matrix of the node is recomputed only by an update, so changes to the transforms
     * made since the last update are not reflected.
     * @remarks A singular world matrix of the node yields that world matrix.
     */
    computeViewMatrixInto(matrix: Matrix4) {
        const node = this.node;

        if (node === null) {
            throw new Error('Camera.computeViewMatrixInto: expected a camera attached to a node, received a detached camera.');
        }

        return node.copyWorldMatrixTo(matrix).invert();
    }

    /**
     * Computes the view-projection matrix of this camera for the given aspect ratio into the given matrix.
     *
     * @param matrix - The destination matrix.
     * @param aspectRatio - The ratio of the width of the render target to its height.
     *
     * @returns The given matrix.
     *
     * @throws Error if this camera is not attached to a node.
     *
     * @remarks The world matrix of the node is recomputed only by an update, so changes to the transforms
     * made since the last update are not reflected.
     */
    computeViewProjectionMatrixInto(matrix: Matrix4, aspectRatio: number) {
        this.#projection.computeMatrixInto(matrix, aspectRatio);
        this.computeViewMatrixInto(_matrix4A);

        return matrix.multiply(_matrix4A);
    }
}

function assertPositiveAndFinite(value: number, caller: string) {
    if (Number.isFinite(value) === false || value <= 0) {
        throw new RangeError(`Camera.${caller}: expected a positive and finite value, received ${value}.`);
    }
}

const _matrix4A = new Matrix4();

export { Camera };
