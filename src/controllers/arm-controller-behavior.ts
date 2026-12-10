import {
    Vector3,
    clamp,
    lerp,
    dampingFactor,
} from '../math/index.ts';

import type { SceneNode } from '../scene/index.ts';

import type { InputNumberActionState } from '../input/index.ts';

import { ControllerBehavior } from './controller-behavior.ts';

/**
 * A controller behavior that keeps its node behind a focus point, at a distance that the input changes.
 */
class ArmControllerBehavior extends ControllerBehavior {
    #actionState: InputNumberActionState;

    #focus: Vector3;

    #minDistance: number;
    #maxDistance: number;
    #currentDistance: number;
    #targetDistance: number;

    #zoomFactor: number;
    #dampingRate: number;

    /**
     * Creates an arm behavior with the given action state.
     *
     * @param actionState - The state of the action whose value is an increment of the zoom.
     *
     * @remarks Each unit of the increment scales the distance by the zoom factor.
     * @remarks A positive increment brings the node closer to the focus point.
     */
    constructor(actionState: InputNumberActionState) {
        super();

        this.#actionState = actionState;

        this.#focus = new Vector3();

        this.#minDistance = 0.1;
        this.#maxDistance = Number.POSITIVE_INFINITY;
        this.#currentDistance = 0;
        this.#targetDistance = 0;

        this.#zoomFactor = 1.25;
        this.#dampingRate = Number.POSITIVE_INFINITY;
    }

    /**
     * The focus point that the node faces, in the space of the parent node.
     *
     * @remarks The coordinates of the point are in meters.
     * @remarks Changes take effect at the next update of this behavior, which moves the node with the point.
     */
    get focus() {
        return this.#focus;
    }

    /**
     * The current distance between the node and the focus point.
     *
     * @remarks The distance is in meters.
     */
    get distance() {
        return this.#currentDistance;
    }

    /**
     * The lower limit of the distance.
     *
     * @remarks The distance is in meters.
     */
    get minDistance() {
        return this.#minDistance;
    }

    /**
     * The upper limit of the distance, or positive infinity for no limit.
     *
     * @remarks The distance is in meters.
     */
    get maxDistance() {
        return this.#maxDistance;
    }

    /**
     * The factor by which one unit of the zoom scales the distance.
     *
     * @remarks A factor of one disables the zoom.
     */
    get zoomFactor() {
        return this.#zoomFactor;
    }

    /**
     * The rate at which the distance follows the input, or infinity for no damping.
     *
     * @remarks The rate is per second.
     */
    get dampingRate() {
        return this.#dampingRate;
    }

    // Distance ---------------------------------------------------------------

    /**
     * Sets this behavior to the given distance without damping, limited to the range of the distance.
     *
     * @param distance - The distance to assign.
     *
     * @throws RangeError if the given distance is not positive or not finite.
     *
     * @remarks The distance is in meters.
     */
    setDistance(distance: number) {
        assertFiniteDistance(distance, 'setDistance');

        this.#targetDistance = clamp(distance, this.#minDistance, this.#maxDistance);
        this.#currentDistance = this.#targetDistance;

        return this;
    }

    // Settings ---------------------------------------------------------------

    /**
     * Sets this behavior to the given minimum distance.
     *
     * @param minDistance - The lower limit of the distance.
     *
     * @throws RangeError if the given distance is not positive or not finite.
     *
     * @remarks The distance is in meters.
     * @remarks A minimum distance greater than the maximum distance holds the distance at the maximum.
     */
    setMinDistance(minDistance: number) {
        assertFiniteDistance(minDistance, 'setMinDistance');

        this.#minDistance = minDistance;

        return this;
    }

    /**
     * Sets this behavior to the given maximum distance.
     *
     * @param maxDistance - The upper limit of the distance, or positive infinity for no limit.
     *
     * @throws RangeError if the given distance is not positive.
     *
     * @remarks The distance is in meters.
     * @remarks A minimum distance greater than the maximum distance holds the distance at the maximum.
     */
    setMaxDistance(maxDistance: number) {
        if (Number.isNaN(maxDistance) || maxDistance <= 0) {
            throw new RangeError(`ArmControllerBehavior.setMaxDistance: expected a positive distance, received ${maxDistance}.`);
        }

        this.#maxDistance = maxDistance;

        return this;
    }

    /**
     * Sets this behavior to the given zoom factor.
     *
     * @param zoomFactor - The factor by which one unit of the zoom scales the distance.
     *
     * @throws RangeError if the given factor is less than one or not finite.
     *
     * @remarks A factor of one disables the zoom.
     */
    setZoomFactor(zoomFactor: number) {
        if (Number.isFinite(zoomFactor) === false || zoomFactor < 1) {
            throw new RangeError(`ArmControllerBehavior.setZoomFactor: expected a finite factor of at least 1, received ${zoomFactor}.`);
        }

        this.#zoomFactor = zoomFactor;

        return this;
    }

    /**
     * Sets this behavior to the given damping rate.
     *
     * @param dampingRate - The rate at which the distance follows the input, or infinity for no damping.
     *
     * @throws RangeError if the given rate is not positive.
     *
     * @remarks The rate is per second.
     */
    setDampingRate(dampingRate: number) {
        if (Number.isNaN(dampingRate) || dampingRate <= 0) {
            throw new RangeError(`ArmControllerBehavior.setDampingRate: expected a positive damping rate, received ${dampingRate}.`);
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
     * @remarks The distance is read between the position of the given node and the focus point and limited to its
     * range.
     */
    override attachedCallback(node: SceneNode) {
        const distance = node.transform.position.distance(this.#focus);

        this.#targetDistance = clamp(distance, this.#minDistance, this.#maxDistance);
        this.#currentDistance = this.#targetDistance;
    }

    /**
     * Updates this behavior for the given duration.
     *
     * @param node - The node that this behavior controls.
     * @param deltaTime - The duration since the previous update of the scene, or zero in its first update.
     *
     * @remarks The duration is in seconds.
     * @remarks Without an upper limit of the distance, an increment that would make the distance infinite is ignored.
     * @remarks The position of the given node is replaced.
     */
    update(node: SceneNode, deltaTime: number) {
        const zoomScale = Math.pow(this.#zoomFactor, this.#actionState.value);
        const zoomedDistance = clamp(this.#targetDistance / zoomScale, this.#minDistance, this.#maxDistance);

        if (Number.isFinite(zoomedDistance)) {
            this.#targetDistance = zoomedDistance;
        }

        this.#currentDistance = lerp(
            this.#currentDistance,
            this.#targetDistance,
            dampingFactor(this.#dampingRate, deltaTime),
        );

        _vector3A.set(0, 0, this.#currentDistance).rotate(node.transform.rotation);

        node.transform.position.copy(this.#focus).add(_vector3A);
    }
}

function assertFiniteDistance(distance: number, caller: string) {
    if (Number.isFinite(distance) === false || distance <= 0) {
        throw new RangeError(`ArmControllerBehavior.${caller}: expected a positive finite distance, received ${distance}.`);
    }
}

const _vector3A = new Vector3();

export { ArmControllerBehavior };
