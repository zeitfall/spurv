import { Vector3 } from '../math/index.ts';

import type { SceneNode } from '../scene/index.ts';

import type { InputVector3ActionState } from '../input/index.ts';

import { ControllerBehavior } from './controller-behavior.ts';

/**
 * A controller behavior that moves its node in the direction it faces and raises or lowers it vertically, as the
 * input directs.
 */
class FlyControllerBehavior extends ControllerBehavior {
    #actionState: InputVector3ActionState;

    #currentVelocity: Vector3;

    #speed: number;
    #dampingRate: number;

    /**
     * Creates a fly behavior with the given action state.
     *
     * @param actionState - The state of the action whose value is a rate of motion along each axis of the node.
     *
     * @remarks The rates are fractions of the speed.
     * @remarks A positive X moves the node to the right, a positive Y upward, and a negative Z forward.
     * @remarks X and Z follow the rotation of the node, and Y follows the vertical axis of the parent node.
     */
    constructor(actionState: InputVector3ActionState) {
        super();

        this.#actionState = actionState;

        this.#currentVelocity = new Vector3();

        this.#speed = 8;
        this.#dampingRate = Number.POSITIVE_INFINITY;
    }

    /**
     * The current velocity at which this behavior moves the node, in the space of the parent node.
     *
     * @remarks The velocity is in meters per second.
     * @remarks Changes take effect at the next update of this behavior and fade at the damping rate.
     * @remarks Without damping, a change has no effect on the motion.
     */
    get velocity() {
        return this.#currentVelocity;
    }

    /**
     * The speed of the node under full input along one axis.
     *
     * @remarks The speed is in meters per second.
     */
    get speed() {
        return this.#speed;
    }

    /**
     * The rate at which the velocity follows the input, or infinity for no damping.
     *
     * @remarks The rate is per second.
     */
    get dampingRate() {
        return this.#dampingRate;
    }

    // Settings ---------------------------------------------------------------

    /**
     * Sets this behavior to the given speed.
     *
     * @param speed - The speed of the node under full input along one axis.
     *
     * @throws RangeError if the given speed is negative or not finite.
     *
     * @remarks The speed is in meters per second.
     */
    setSpeed(speed: number) {
        if (Number.isFinite(speed) === false || speed < 0) {
            throw new RangeError(`FlyControllerBehavior.setSpeed: expected a finite speed that is not negative, received ${speed}.`);
        }

        this.#speed = speed;

        return this;
    }

    /**
     * Sets this behavior to the given damping rate.
     *
     * @param dampingRate - The rate at which the velocity follows the input, or infinity for no damping.
     *
     * @throws RangeError if the given rate is not positive.
     *
     * @remarks The rate is per second.
     */
    setDampingRate(dampingRate: number) {
        if (Number.isNaN(dampingRate) || dampingRate <= 0) {
            throw new RangeError(`FlyControllerBehavior.setDampingRate: expected a positive damping rate, received ${dampingRate}.`);
        }

        this.#dampingRate = dampingRate;

        return this;
    }

    // Hooks ------------------------------------------------------------------

    /**
     * Responds to the attachment of this behavior to the given node.
     *
     * @param _node - The node that this behavior controls.
     *
     * @remarks The velocity is set to zero.
     */
    override attachedCallback(_node: SceneNode) {
        this.#currentVelocity.zero();
    }

    /**
     * Updates this behavior for the given duration.
     *
     * @param node - The node that this behavior controls.
     * @param deltaTime - The duration since the previous update of the scene, or zero in its first update.
     *
     * @remarks The duration is in seconds.
     * @remarks The displacement is added to the position of the given node.
     */
    update(node: SceneNode, deltaTime: number) {
        this.#actionState.copyValueTo(_vector3A);
        _vector3A.scale(this.#speed);

        _vector3B.set(_vector3A.x, 0, _vector3A.z).rotate(node.transform.rotation);
        _vector3B.y += _vector3A.y;

        _vector3C.copy(this.#currentVelocity);
        this.#currentVelocity.damp(_vector3B, this.#dampingRate, deltaTime);

        _vector3C.subtract(this.#currentVelocity).scale(1 / this.#dampingRate);
        _vector3C.add(_vector3B.scale(deltaTime));

        node.transform.position.add(_vector3C);
    }
}

const _vector3A = new Vector3();
const _vector3B = new Vector3();
const _vector3C = new Vector3();

export { FlyControllerBehavior };
