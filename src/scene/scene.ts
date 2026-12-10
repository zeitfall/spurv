import { SceneNode } from './scene-node.ts';
import { getSceneNodeDriver } from './scene-node-drivers.ts';
import { addSceneRoot } from './scene-roots.ts';

import type { SceneNodeDriver } from './types.ts';

/**
 * A hierarchy of nodes that descend from a single root node.
 */
class Scene {
    #rootNode: SceneNode;
    #rootNodeDriver: SceneNodeDriver;

    #previousUpdateTime: number | null;

    /**
     * Creates an empty scene.
     */
    constructor() {
        this.#rootNode = new SceneNode();
        this.#rootNodeDriver = getSceneNodeDriver(this.#rootNode);

        addSceneRoot(this.#rootNode);

        this.#previousUpdateTime = null;
    }

    /**
     * The node of which every other node in this scene is a descendant.
     */
    get root() {
        return this.#rootNode;
    }

    /**
     * Updates the components of all nodes in this scene, and then the world matrices of all nodes.
     *
     * @param time - The current time.
     *
     * @remarks The time is in seconds.
     */
    update(time: number) {
        let deltaTime = 0;

        if (this.#previousUpdateTime !== null) {
            deltaTime = time - this.#previousUpdateTime;
        }

        this.#previousUpdateTime = time;

        this.#rootNodeDriver.update(deltaTime);
    }
}

export { Scene };
