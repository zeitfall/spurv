import { Vector2, clamp } from '../math/index.ts';

import type { SceneNode } from '../scene/index.ts';

import type { InputVector2ActionState } from '../input/index.ts';

import { ControllerBehavior } from './controller-behavior.ts';

/**
 * A controller behavior that turns its node in place by a yaw and a pitch that the input changes.
 */
class LookControllerBehavior extends ControllerBehavior {
    #actionState: InputVector2ActionState;

    #minYawPitch: Vector2;
    #maxYawPitch: Vector2;
    #currentYawPitch: Vector2;
    #targetYawPitch: Vector2;

    #dampingRate: number;

    /**
     * Creates a look behavior with the given action state.
     *
     * @param actionState - The state of the action whose value is an increment of the yaw in X and of the pitch in Y.
     *
     * @remarks The increments are in radians.
     * @remarks A positive yaw turns the node to the left, and a positive pitch turns it upward.
     */
    constructor(actionState: InputVector2ActionState) {
        super();

        this.#actionState = actionState;

        this.#minYawPitch = new Vector2(Number.NEGATIVE_INFINITY, -Math.PI / 2);
        this.#maxYawPitch = new Vector2(Number.POSITIVE_INFINITY, Math.PI / 2);
        this.#currentYawPitch = new Vector2();
        this.#targetYawPitch = new Vector2();

        this.#dampingRate = Number.POSITIVE_INFINITY;
    }

    /**
     * The current angle of the node about the vertical axis, accumulated without a wrap into one turn.
     *
     * @remarks The yaw is in radians.
     */
    get yaw() {
        return this.#currentYawPitch.x;
    }

    /**
     * The current angle of the node about its horizontal axis.
     *
     * @remarks The pitch is in radians.
     */
    get pitch() {
        return this.#currentYawPitch.y;
    }

    /**
     * The lower limit of the yaw, or negative infinity for no limit.
     *
     * @remarks The yaw is in radians.
     */
    get minYaw() {
        return this.#minYawPitch.x;
    }

    /**
     * The upper limit of the yaw, or positive infinity for no limit.
     *
     * @remarks The yaw is in radians.
     */
    get maxYaw() {
        return this.#maxYawPitch.x;
    }

    /**
     * The lower limit of the pitch.
     *
     * @remarks The pitch is in radians.
     */
    get minPitch() {
        return this.#minYawPitch.y;
    }

    /**
     * The upper limit of the pitch.
     *
     * @remarks The pitch is in radians.
     */
    get maxPitch() {
        return this.#maxYawPitch.y;
    }

    /**
     * The rate at which the rotation follows the input, or infinity for no damping.
     *
     * @remarks The rate is per second.
     */
    get dampingRate() {
        return this.#dampingRate;
    }

    // Angles -----------------------------------------------------------------

    /**
     * Sets this behavior to the given yaw without damping, limited to the range of the yaw.
     *
     * @param yaw - The yaw to assign.
     *
     * @throws RangeError if the given yaw is not finite.
     *
     * @remarks The yaw is in radians.
     */
    setYaw(yaw: number) {
        if (Number.isFinite(yaw) === false) {
            throw new RangeError(`LookControllerBehavior.setYaw: expected a finite yaw, received ${yaw}.`);
        }

        this.#targetYawPitch.x = clamp(yaw, this.#minYawPitch.x, this.#maxYawPitch.x);
        this.#currentYawPitch.x = this.#targetYawPitch.x;

        return this;
    }

    /**
     * Sets this behavior to the given pitch without damping, limited to the range of the pitch.
     *
     * @param pitch - The pitch to assign.
     *
     * @throws RangeError if the given pitch lies outside the range from minus half of pi to half of pi.
     *
     * @remarks The pitch is in radians.
     */
    setPitch(pitch: number) {
        assertPitch(pitch, 'setPitch');

        this.#targetYawPitch.y = clamp(pitch, this.#minYawPitch.y, this.#maxYawPitch.y);
        this.#currentYawPitch.y = this.#targetYawPitch.y;

        return this;
    }

    // Settings ---------------------------------------------------------------

    /**
     * Sets this behavior to the given minimum yaw.
     *
     * @param minYaw - The lower limit of the yaw, or negative infinity for no limit.
     *
     * @throws RangeError if the given yaw is NaN or positive infinity.
     *
     * @remarks The yaw is in radians.
     * @remarks A minimum yaw greater than the maximum yaw holds the yaw at the maximum.
     */
    setMinYaw(minYaw: number) {
        if (Number.isNaN(minYaw) || minYaw === Number.POSITIVE_INFINITY) {
            throw new RangeError(`LookControllerBehavior.setMinYaw: expected a finite yaw or negative infinity, received ${minYaw}.`);
        }

        this.#minYawPitch.x = minYaw;

        return this;
    }

    /**
     * Sets this behavior to the given maximum yaw.
     *
     * @param maxYaw - The upper limit of the yaw, or positive infinity for no limit.
     *
     * @throws RangeError if the given yaw is NaN or negative infinity.
     *
     * @remarks The yaw is in radians.
     * @remarks A minimum yaw greater than the maximum yaw holds the yaw at the maximum.
     */
    setMaxYaw(maxYaw: number) {
        if (Number.isNaN(maxYaw) || maxYaw === Number.NEGATIVE_INFINITY) {
            throw new RangeError(`LookControllerBehavior.setMaxYaw: expected a finite yaw or positive infinity, received ${maxYaw}.`);
        }

        this.#maxYawPitch.x = maxYaw;

        return this;
    }

    /**
     * Sets this behavior to the given minimum pitch.
     *
     * @param minPitch - The lower limit of the pitch.
     *
     * @throws RangeError if the given pitch lies outside the range from minus half of pi to half of pi.
     *
     * @remarks The pitch is in radians.
     * @remarks A minimum pitch greater than the maximum pitch holds the pitch at the maximum.
     */
    setMinPitch(minPitch: number) {
        assertPitch(minPitch, 'setMinPitch');

        this.#minYawPitch.y = minPitch;

        return this;
    }

    /**
     * Sets this behavior to the given maximum pitch.
     *
     * @param maxPitch - The upper limit of the pitch.
     *
     * @throws RangeError if the given pitch lies outside the range from minus half of pi to half of pi.
     *
     * @remarks The pitch is in radians.
     * @remarks A minimum pitch greater than the maximum pitch holds the pitch at the maximum.
     */
    setMaxPitch(maxPitch: number) {
        assertPitch(maxPitch, 'setMaxPitch');

        this.#maxYawPitch.y = maxPitch;

        return this;
    }

    /**
     * Sets this behavior to the given damping rate.
     *
     * @param dampingRate - The rate at which the rotation follows the input, or infinity for no damping.
     *
     * @throws RangeError if the given rate is not positive.
     *
     * @remarks The rate is per second.
     */
    setDampingRate(dampingRate: number) {
        if (Number.isNaN(dampingRate) || dampingRate <= 0) {
            throw new RangeError(`LookControllerBehavior.setDampingRate: expected a positive damping rate, received ${dampingRate}.`);
        }

        this.#dampingRate = dampingRate;

        return this;
    }

    // Hooks ------------------------------------------------------------------

    /**
     * Responds to the attachment of this behavior to the given node.
     *
     * @param node - The node that this behavior controls.
     *
     * @remarks The angles are read from the rotation of the given node and limited to their ranges.
     * @remarks The yaw is read between minus pi and pi, so a range of the yaw that lies outside this interval
     * moves the node to its nearest limit.
     */
    override attachedCallback(node: SceneNode) {
        node.transform.rotation.computeYawPitchInto(this.#targetYawPitch);
        this.#targetYawPitch.clamp(this.#minYawPitch, this.#maxYawPitch);

        this.#currentYawPitch.copy(this.#targetYawPitch);
    }

    /**
     * Updates this behavior for the given duration.
     *
     * @param node - The node that this behavior controls.
     * @param deltaTime - The duration since the previous update of the scene, or zero in its first update.
     *
     * @remarks The duration is in seconds.
     * @remarks The rotation of the given node is replaced.
     */
    update(node: SceneNode, deltaTime: number) {
        this.#actionState.copyValueTo(_vector2A);

        this.#targetYawPitch.add(_vector2A);
        this.#targetYawPitch.clamp(this.#minYawPitch, this.#maxYawPitch);

        this.#currentYawPitch.damp(this.#targetYawPitch, this.#dampingRate, deltaTime);

        node.transform.rotation.setFromYawPitch(this.#currentYawPitch.x, this.#currentYawPitch.y);
    }
}

function assertPitch(pitch: number, caller: string) {
    if (Number.isNaN(pitch) || pitch < -Math.PI / 2 || pitch > Math.PI / 2) {
        throw new RangeError(`LookControllerBehavior.${caller}: expected a pitch in [-pi/2, pi/2], received ${pitch}.`);
    }
}

const _vector2A = new Vector2();

export { LookControllerBehavior };
