import type { SceneNode } from '../scene/index.ts';

/**
 * A part of the motion of a scene node, held by at most one controller at a time.
 */
abstract class ControllerBehavior {
    /**
     * Responds to the attachment of this behavior to the given node.
     *
     * @param _node - The node that this behavior controls.
     */
    attachedCallback(_node: SceneNode) {}

    /**
     * Responds to the detachment of this behavior from the given node.
     *
     * @param _node - The node that this behavior controls until the detachment.
     */
    detachedCallback(_node: SceneNode) {}

    /**
     * Updates this behavior for the given duration.
     *
     * @param node - The node that this behavior controls.
     * @param deltaTime - The duration since the previous update of the scene, or zero in its first update.
     *
     * @remarks The duration is in seconds.
     */
    abstract update(node: SceneNode, deltaTime: number): void;
}

export { ControllerBehavior };
