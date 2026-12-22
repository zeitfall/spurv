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

import { RenderView } from './render-view.ts';
import { Renderer } from './renderer.ts';
import { ToneMapper } from './tone-mapper.ts';

import {
    assertArrayClose,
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

    async function readClearColorPixel(toneMapper: ToneMapper) {
        const { renderer, canvasContext } = createSubject();

        const scene = new Scene();
        const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
        const cameraNode = new SceneNode();

        cameraNode.addComponent(camera);
        scene.root.addChild(cameraNode);
        scene.update(0);

        renderer.render(new RenderView(scene, camera).setToneMapper(toneMapper));

        const image = await readCanvasImage(canvasContext);

        return [...image.pixels.subarray(0, 4)];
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

            renderer.render(new RenderView(scene, camera));

            await assertGoldenImage(await readCanvasImage(canvasContext), 'renderer-normal-material-cube');
        });

        it('maps the clear color with PBR_NEUTRAL and encodes it in sRGB', async () => {
            assertArrayClose(await readClearColorPixel(ToneMapper.PBR_NEUTRAL), [239.723, 239.723, 239.723, 255], 1);
        });

        it('maps the clear color with ACES and encodes it in sRGB', async () => {
            assertArrayClose(await readClearColorPixel(ToneMapper.ACES), [206.283, 206.283, 206.282, 255], 1);
        });

        it('maps the clear color with AGX and encodes it in sRGB', async () => {
            assertArrayClose(await readClearColorPixel(ToneMapper.AGX), [201.902, 201.937, 201.939, 255], 1);
        });
    });
});
