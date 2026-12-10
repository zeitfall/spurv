import { getSceneComponentNode } from './scene-component-nodes.ts';

import type { SceneNode } from './scene-node.ts';

/**
 * A part of the behavior or the data of a scene node, attached to at most one node at a time.
 */
abstract class SceneComponent {
    /**
     * The node that holds this component, or null if this component is not attached.
     */
    get node() {
        return getSceneComponentNode(this);
    }

    /**
     * Responds to the attachment of this component to the given node.
     *
     * @param _node - The node that holds this component.
     */
    attachedCallback(_node: SceneNode) {}

    /**
     * Responds to the detachment of this component from the given node.
     *
     * @param _node - The node that holds this component until the detachment.
     */
    detachedCallback(_node: SceneNode) {}

    /**
     * Updates this component for the given duration.
     *
     * @param _node - The node that holds this component.
     * @param _deltaTime - The duration since the previous update of the scene, or zero in its first update.
     *
     * @remarks The duration is in seconds.
     */
    update(_node: SceneNode, _deltaTime: number) {}
}

export { SceneComponent };
