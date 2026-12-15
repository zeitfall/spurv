import { describe, it } from 'node:test';

import { Vector3, degreesToRadians } from '../math/index.ts';

import { Scene, SceneNode } from '../scene/index.ts';

import { Camera, PerspectiveProjection } from '../cameras/index.ts';

import {
    Geometry,
    VertexAttribute,
    VertexAttributeName,
    VertexFormat,
} from '../geometry/index.ts';

import { NormalMaterial } from '../materials/index.ts';

import { Mesh } from '../meshes/index.ts';

import { Renderer } from './renderer.ts';

import {
    assertGoldenImage,
    createFakeCanvas,
    createTestRenderDevice,
    readCanvasImage,
} from '../testing/index.ts';

const CANVAS_SIZE = 64;
const X_AXIS = Object.freeze(new Vector3(1, 0, 0));
const Y_AXIS = Object.freeze(new Vector3(0, 1, 0));

function createCubeGeometry() {
    return new Geometry()
        .setAttribute(
            VertexAttributeName.POSITION,
            new VertexAttribute([
                0.5, 0.5, 0.5, 0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5,
                -0.5, 0.5, -0.5, -0.5, -0.5, -0.5, -0.5, -0.5, 0.5, -0.5, 0.5, 0.5,
                -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, -0.5,
                -0.5, -0.5, 0.5, -0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, -0.5, 0.5,
                -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5, 0.5, 0.5,
                0.5, 0.5, -0.5, 0.5, -0.5, -0.5, -0.5, -0.5, -0.5, -0.5, 0.5, -0.5,
            ], VertexFormat.FLOAT32X3),
        )
        .setAttribute(
            VertexAttributeName.NORMAL,
            new VertexAttribute([
                1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0,
                -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0,
                0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0,
                0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0,
                0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1,
                0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1,
            ], VertexFormat.FLOAT32X3),
        )
        .setIndices(new Uint16Array([
            0, 1, 2, 0, 2, 3,
            4, 5, 6, 4, 6, 7,
            8, 9, 10, 8, 10, 11,
            12, 13, 14, 12, 14, 15,
            16, 17, 18, 16, 18, 19,
            20, 21, 22, 20, 22, 23,
        ]));
}

describe('Renderer', async () => {
    const renderDevice = await createTestRenderDevice();

    function createSubject() {
        const canvasContext = renderDevice.createCanvasContext(createFakeCanvas(CANVAS_SIZE, CANVAS_SIZE));
        const renderer = new Renderer(renderDevice, canvasContext);

        return { renderer, canvasContext };
    }

    describe('render()', () => {
        it('draws the faces of a cube in the colors of their normals', async () => {
            const { renderer, canvasContext } = createSubject();

            const scene = new Scene();
            const cubeNode = new SceneNode();
            const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
            const cameraNode = new SceneNode();

            cubeNode.addComponent(new Mesh(createCubeGeometry(), new NormalMaterial()));
            cubeNode.transform.rotation.setFromAxisAngle(Y_AXIS, degreesToRadians(30));

            cameraNode.addComponent(camera);
            cameraNode.transform.position.set(0, 1.2, 2.08);
            cameraNode.transform.rotation.setFromAxisAngle(X_AXIS, degreesToRadians(-30));

            scene.root.addChild(cubeNode).addChild(cameraNode);
            scene.update(0);

            renderer.render(scene, camera);

            await assertGoldenImage(await readCanvasImage(canvasContext), 'renderer-normal-material-cube');
        });
    });
});
