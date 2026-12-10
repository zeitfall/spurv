import { SceneComponent, type SceneNode } from '../scene/index.ts';

import { ControllerBehavior } from './controller-behavior.ts';

interface ControllerBehaviorEntry {
    order: number;
    behavior: ControllerBehavior;
}

const controllerBehaviorControllers = new WeakMap<ControllerBehavior, Controller>();

/**
 * A component that moves its node through an ordered sequence of behaviors.
 */
class Controller extends SceneComponent {
    #behaviorEntries: ControllerBehaviorEntry[];

    /**
     * Creates a controller without behaviors.
     */
    constructor() {
        super();

        this.#behaviorEntries = [];
    }

    // Behaviors --------------------------------------------------------------

    /**
     * Appends the given behavior to this controller with the given order.
     *
     * @param order - The order of the behavior, where a smaller number denotes an earlier update.
     * @param behavior - The behavior to append.
     *
     * @throws TypeError if the given behavior is not an instance of ControllerBehavior.
     * @throws RangeError if the given order is not an integer, if this controller already holds the given order or
     * the given behavior, or if another controller holds the given behavior.
     *
     * @remarks A controller that is attached to a node calls the attached callback of the behavior after the addition.
     */
    addBehavior(order: number, behavior: ControllerBehavior) {
        if (behavior instanceof ControllerBehavior === false) {
            throw new TypeError('Controller.addBehavior: expected an instance of ControllerBehavior, received a value of another type.');
        }

        const behaviorController = controllerBehaviorControllers.get(behavior) ?? null;

        if (behaviorController === this) {
            throw new RangeError('Controller.addBehavior: expected a behavior that this controller does not hold, received a behavior that it holds.');
        }

        if (behaviorController !== null) {
            throw new RangeError('Controller.addBehavior: expected a behavior that no other controller holds, received a behavior that another controller holds.');
        }

        if (Number.isInteger(order) === false) {
            throw new RangeError(`Controller.addBehavior: expected an integer order, received ${order}.`);
        }

        const behaviorOrderAlreadyTaken = this.#behaviorEntries.some((entry) => entry.order === order);

        if (behaviorOrderAlreadyTaken) {
            throw new RangeError(`Controller.addBehavior: expected an order that this controller does not hold, received ${order}, which it holds.`);
        }

        let behaviorEntryInsertionIndex = this.#behaviorEntries.findIndex((entry) => entry.order > order);

        if (behaviorEntryInsertionIndex === -1) {
            behaviorEntryInsertionIndex = this.#behaviorEntries.length;
        }

        controllerBehaviorControllers.set(behavior, this);
        this.#behaviorEntries.splice(behaviorEntryInsertionIndex, 0, { order, behavior });

        if (this.node !== null) {
            behavior.attachedCallback(this.node);
        }

        return this;
    }

    /**
     * Removes the given behavior from this controller.
     *
     * @param behavior - The behavior to remove.
     *
     * @throws RangeError if this controller does not hold the given behavior.
     *
     * @remarks A controller that is attached to a node calls the detached callback of the behavior before the removal.
     */
    removeBehavior(behavior: ControllerBehavior) {
        const behaviorController = controllerBehaviorControllers.get(behavior) ?? null;

        if (behaviorController !== this) {
            throw new RangeError('Controller.removeBehavior: expected a behavior of this controller, received a behavior that this controller does not hold.');
        }

        if (this.node !== null) {
            behavior.detachedCallback(this.node);
        }

        const behaviorEntryIndex = this.#behaviorEntries.findIndex((entry) => entry.behavior === behavior);

        this.#behaviorEntries.splice(behaviorEntryIndex, 1);
        controllerBehaviorControllers.delete(behavior);

        return this;
    }

    /**
     * Creates an iterator over the behaviors of this controller, in the order of their updates.
     */
    *behaviors() {
        for (const { behavior } of this.#behaviorEntries) {
            yield behavior;
        }
    }

    // Hooks ------------------------------------------------------------------

    /**
     * Responds to the attachment of this controller to the given node.
     *
     * @param node - The node that holds this controller.
     *
     * @remarks The behaviors receive the attachment in ascending order of their orders.
     */
    override attachedCallback(node: SceneNode) {
        for (const { behavior } of this.#behaviorEntries) {
            behavior.attachedCallback(node);
        }
    }

    /**
     * Responds to the detachment of this controller from the given node.
     *
     * @param node - The node that holds this controller until the detachment.
     *
     * @remarks The behaviors receive the detachment in descending order of their orders.
     */
    override detachedCallback(node: SceneNode) {
        const behaviorEntryCount = this.#behaviorEntries.length;

        for (let i = behaviorEntryCount - 1; i >= 0; i--) {
            this.#behaviorEntries[i].behavior.detachedCallback(node);
        }
    }

    /**
     * Updates the behaviors of this controller for the given duration, in ascending order of their orders.
     *
     * @param node - The node that holds this controller.
     * @param deltaTime - The duration since the previous update of the scene, or zero in its first update.
     *
     * @remarks The duration is in seconds.
     */
    override update(node: SceneNode, deltaTime: number) {
        for (const { behavior } of this.#behaviorEntries) {
            behavior.update(node, deltaTime);
        }
    }
}

export { Controller };
