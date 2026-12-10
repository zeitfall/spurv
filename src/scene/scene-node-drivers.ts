import type { SceneNode } from './scene-node.ts';
import type { SceneNodeDriver } from './types.ts';

const sceneNodeDrivers = new WeakMap<SceneNode, SceneNodeDriver>();

function getSceneNodeDriver(node: SceneNode) {
    return sceneNodeDrivers.get(node) as SceneNodeDriver;
}

function setSceneNodeDriver(node: SceneNode, driver: SceneNodeDriver) {
    sceneNodeDrivers.set(node, driver);
}

export { getSceneNodeDriver, setSceneNodeDriver };
