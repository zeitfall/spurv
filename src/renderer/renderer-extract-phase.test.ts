import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Vector3, degreesToRadians } from '../math/index.ts';

import { Scene, SceneNode } from '../scene/index.ts';

import { Camera, PerspectiveProjection } from '../cameras/index.ts';

import { Geometry } from '../geometry/index.ts';

import {
    Light,
    AmbientLightSource,
    DirectionalLightSource,
    PointLightSource,
    SpotLightSource,
    SpotLightHousing,
    type LightSource,
} from '../lights/index.ts';

import { NormalMaterial, type Material } from '../materials/index.ts';

import { Mesh } from '../meshes/index.ts';

import { RenderView } from './render-view.ts';
import { RendererExtractPhase } from './renderer-extract-phase.ts';
import { ToneMapper } from './tone-mapper.ts';

import { assertArrayClose } from '../testing/index.ts';

const CAMERA_FIELD_OF_VIEW = Math.PI / 2;
const CAMERA_NEAR_DISTANCE = 1;
const CAMERA_FAR_DISTANCE = 3;

const CANVAS_ASPECT_RATIO = 2;

const Y_AXIS = Object.freeze(new Vector3(0, 1, 0));

function createCamera() {
    return new Camera(new PerspectiveProjection(
        CAMERA_FIELD_OF_VIEW,
        CAMERA_NEAR_DISTANCE,
        CAMERA_FAR_DISTANCE,
    ));
}

function appendCamera(scene: Scene) {
    const camera = createCamera();
    const cameraNode = new SceneNode();

    cameraNode.addComponent(camera);
    scene.root.addChild(cameraNode);

    return camera;
}

function appendMesh(parent: SceneNode, geometry: Geometry, material: Material) {
    const meshNode = new SceneNode();

    meshNode.addComponent(new Mesh(geometry, material));
    parent.addChild(meshNode);

    return meshNode;
}

function appendLight(parent: SceneNode, source: LightSource) {
    const lightNode = new SceneNode();

    lightNode.addComponent(new Light(source));
    parent.addChild(lightNode);

    return lightNode;
}

describe('RendererExtractPhase', () => {
    describe('execute()', () => {
        it('returns the same frame packet on every call', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            scene.update(0);

            const framePacketA = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);
            const framePacketB = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacketA, framePacketB);
        });

        it('copies the clear color of the render view into the frame packet in each frame', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            scene.update(0);
            extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);
            renderView.clearColor.set(0.25, 0.5, 0.75);

            const { clearColor } = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.notEqual(clearColor, renderView.clearColor);
            assert.deepEqual([clearColor.r, clearColor.g, clearColor.b], [0.25, 0.5, 0.75]);
        });

        it('reads the MSAA sample count that the render view holds at the time of the call', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            scene.update(0);

            for (const msaaSampleCount of [4, 1, 4] as const) {
                renderView.setMSAASampleCount(msaaSampleCount);

                const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

                assert.equal(framePacket.msaaSampleCount, msaaSampleCount);
            }
        });

        it('copies the tone mapper of the render view into the frame packet', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            renderView.setToneMapper(ToneMapper.AGX);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.toneMapper, ToneMapper.AGX);
        });

        it('reads the tone mapper that the render view holds at the time of the call', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            renderView.setToneMapper(ToneMapper.ACES);
            scene.update(0);

            extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);
            renderView.setToneMapper(ToneMapper.AGX);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.toneMapper, ToneMapper.AGX);
        });

        it('writes the view-projection matrix of the camera for the given aspect ratio', () => {
            const scene = new Scene();
            const camera = createCamera();
            const cameraNode = new SceneNode();
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            cameraNode.transform.position.set(4, 0, 0);
            cameraNode.addComponent(camera);
            scene.root.addChild(cameraNode);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assertArrayClose(framePacket.cameraUniformArray.subarray(0, 16), [
                0.5, 0, 0, 0,
                0, 1, 0, 0,
                0, 0, 0.5, -1,
                -2, 0, 1.5, 0,
            ]);
        });

        it('writes the world position and the exposure of the camera after its view-projection matrix', () => {
            const scene = new Scene();
            const camera = createCamera().setAperture(1).setShutterTime(0.3).setSensitivity(100);
            const parentNode = new SceneNode();
            const cameraNode = new SceneNode();
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            parentNode.transform.position.set(1, 2, 3);
            cameraNode.transform.position.set(4, 0, 0);
            cameraNode.addComponent(camera);
            parentNode.addChild(cameraNode);
            scene.root.addChild(parentNode);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assertArrayClose(framePacket.cameraUniformArray.subarray(16), [5, 2, 3, 0.25]);
        });

        it('reads the camera that the render view holds at the time of the call', () => {
            const scene = new Scene();
            const cameraA = appendCamera(scene);
            const cameraB = createCamera();
            const cameraBNode = new SceneNode();
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, cameraA);

            cameraBNode.transform.position.set(4, 0, 0);
            cameraBNode.addComponent(cameraB);
            scene.root.addChild(cameraBNode);
            scene.update(0);

            extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);
            renderView.setCamera(cameraB);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assertArrayClose(framePacket.cameraUniformArray.subarray(0, 16), [
                0.5, 0, 0, 0,
                0, 1, 0, 0,
                0, 0, 0.5, -1,
                -2, 0, 1.5, 0,
            ]);
        });

        it('reads the scene that the render view holds at the time of the call', () => {
            const sceneA = new Scene();
            const sceneB = new Scene();
            const camera = appendCamera(sceneA);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(sceneA, camera);

            appendMesh(sceneB.root, new Geometry(), new NormalMaterial());
            appendMesh(sceneB.root, new Geometry(), new NormalMaterial());
            sceneA.update(0);
            sceneB.update(0);

            extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);
            renderView.setScene(sceneB);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.instanceCount, 2);
        });

        it('throws an Error for a camera that is not attached to a node', () => {
            const scene = new Scene();
            const camera = createCamera();
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            scene.update(0);

            assert.throws(() => extractPhase.execute(renderView, CANVAS_ASPECT_RATIO), Error);
        });

        it('reports no instances and no batches for a scene without meshes', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            scene.root.addChild(new SceneNode());
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.instanceCount, 0);
            assert.equal(framePacket.batches.length, 0);
        });

        it('counts the nodes that hold a mesh at every depth of the scene', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const geometry = new Geometry();
            const material = new NormalMaterial();
            const emptyNode = new SceneNode();
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            scene.root.addChild(emptyNode);
            appendMesh(scene.root, geometry, material);
            appendMesh(emptyNode, geometry, material);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.instanceCount, 2);
        });

        it('writes the world matrix of a mesh before the world matrices of its descendants', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const geometry = new Geometry();
            const material = new NormalMaterial();
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const parentNode = appendMesh(scene.root, geometry, material);
            const childNode = appendMesh(parentNode, geometry, material);

            parentNode.transform.position.set(1, 2, 3);
            childNode.transform.position.set(10, 20, 30);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assertArrayClose(framePacket.instanceWorldMatrixArray.subarray(0, 32), [
                1, 0, 0, 0,
                0, 1, 0, 0,
                0, 0, 1, 0,
                1, 2, 3, 1,

                1, 0, 0, 0,
                0, 1, 0, 0,
                0, 0, 1, 0,
                11, 22, 33, 1,
            ]);
        });

        it('converts the world matrices to 32-bit floats', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const meshNode = appendMesh(scene.root, new Geometry(), new NormalMaterial());

            meshNode.transform.position.set(0.1, 0, 0);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.instanceWorldMatrixArray[12], Math.fround(0.1));
        });

        it('keeps the world matrices of the earlier instances when their array grows', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const geometry = new Geometry();
            const material = new NormalMaterial();
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const meshCount = 300;

            for (let meshIndex = 0; meshIndex < meshCount; meshIndex++) {
                const meshNode = appendMesh(scene.root, geometry, material);

                meshNode.transform.position.set(meshIndex + 1, 0, 0);
            }

            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.instanceCount, meshCount);
            assert.equal(framePacket.instanceWorldMatrixArray[12], 1);
            assert.equal(framePacket.instanceWorldMatrixArray[16 * 299 + 12], 300);
        });

        it('lists one batch for the meshes that share a geometry and a material', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const geometry = new Geometry();
            const material = new NormalMaterial();
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            appendMesh(scene.root, geometry, material);
            appendMesh(scene.root, geometry, material);
            appendMesh(scene.root, geometry, material);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.batches.length, 1);
            assert.equal(framePacket.batches[0].geometry, geometry);
            assert.equal(framePacket.batches[0].material, material);
            assert.deepEqual(framePacket.instanceIndexToBatchIndex.slice(0, 3), [0, 0, 0]);
        });

        it('lists separate batches for the meshes that differ in geometry or in material', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const geometryA = new Geometry();
            const geometryB = new Geometry();
            const materialA = new NormalMaterial();
            const materialB = new NormalMaterial();
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            appendMesh(scene.root, geometryA, materialA);
            appendMesh(scene.root, geometryB, materialA);
            appendMesh(scene.root, geometryA, materialB);
            appendMesh(scene.root, geometryB, materialA);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.batches.length, 3);
            assert.equal(framePacket.batches[1].geometry, geometryB);
            assert.equal(framePacket.batches[1].material, materialA);
            assert.equal(framePacket.batches[2].geometry, geometryA);
            assert.equal(framePacket.batches[2].material, materialB);
            assert.deepEqual(framePacket.instanceIndexToBatchIndex.slice(0, 4), [0, 1, 2, 1]);
        });

        it('assigns to each batch its position among the batches of the frame', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const material = new NormalMaterial();
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            appendMesh(scene.root, new Geometry(), material);
            appendMesh(scene.root, new Geometry(), material);
            appendMesh(scene.root, new Geometry(), material);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.deepEqual(framePacket.batches.map((batch) => batch.index), [0, 1, 2]);
        });

        it('lists the batches of an unchanged scene again in the next frame', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const geometry = new Geometry();
            const material = new NormalMaterial();
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            appendMesh(scene.root, geometry, material);
            appendMesh(scene.root, geometry, material);
            scene.update(0);

            extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.instanceCount, 2);
            assert.equal(framePacket.batches.length, 1);
            assert.equal(framePacket.batches[0].geometry, geometry);
            assert.equal(framePacket.batches[0].index, 0);
            assert.deepEqual(framePacket.instanceIndexToBatchIndex.slice(0, 2), [0, 0]);
        });

        it('retains the batch of a geometry and a material between frames', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            appendMesh(scene.root, new Geometry(), new NormalMaterial());
            scene.update(0);

            const batchA = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO).batches[0];
            const batchB = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO).batches[0];

            assert.equal(batchA, batchB);
        });

        it('omits the batch of a mesh that left the scene and renumbers the remaining batches', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const geometryA = new Geometry();
            const geometryB = new Geometry();
            const material = new NormalMaterial();
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const meshNodeA = appendMesh(scene.root, geometryA, material);

            appendMesh(scene.root, geometryB, material);
            scene.update(0);

            extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            scene.root.removeChild(meshNodeA);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.instanceCount, 1);
            assert.equal(framePacket.batches.length, 1);
            assert.equal(framePacket.batches[0].geometry, geometryB);
            assert.equal(framePacket.batches[0].index, 0);
            assert.equal(framePacket.instanceIndexToBatchIndex[0], 0);
        });

        it('lists the batch of the new geometry of a mesh whose geometry changed', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const geometryA = new Geometry();
            const geometryB = new Geometry();
            const material = new NormalMaterial();
            const mesh = new Mesh(geometryA, material);
            const meshNode = new SceneNode();
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            meshNode.addComponent(mesh);
            scene.root.addChild(meshNode);
            scene.update(0);

            extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            mesh.setGeometry(geometryB);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.batches.length, 1);
            assert.equal(framePacket.batches[0].geometry, geometryB);
        });

        it('adds up the luminances of the ambient lights, each multiplied by its color', () => {
            const sourceA = new AmbientLightSource(10);
            const sourceB = new AmbientLightSource(100);
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            sourceA.color.set(0.1, 0.2, 0.3);
            sourceB.color.set(0.4, 0.5, 0.6);
            appendLight(scene.root, sourceA);
            appendLight(scene.root, sourceB);
            scene.update(0);

            const { ambientLuminance } = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assertArrayClose([ambientLuminance.r, ambientLuminance.g, ambientLuminance.b], [41, 52, 63]);
            assertArrayClose([sourceA.color.r, sourceA.color.g, sourceA.color.b], [0.1, 0.2, 0.3]);
        });

        it('omits the ambient lights of the previous frame', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const lightNode = appendLight(scene.root, new AmbientLightSource(10));

            appendLight(scene.root, new DirectionalLightSource(1000));
            scene.update(0);

            extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            scene.root.removeChild(lightNode);
            scene.update(0);

            const { ambientLuminance } = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assertArrayClose([ambientLuminance.r, ambientLuminance.g, ambientLuminance.b], [0, 0, 0]);
        });

        it('writes the world direction, the color, and the illuminance of a directional light', () => {
            const source = new DirectionalLightSource(1000);
            const parentNode = new SceneNode();
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const lightNode = appendLight(parentNode, source);

            source.color.set(0.25, 0.5, 0.75);
            parentNode.transform.rotation.setFromAxisAngle(Y_AXIS, degreesToRadians(90));
            lightNode.transform.position.set(5, 6, 7);
            scene.root.addChild(parentNode);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.directionalLightCount, 1);
            assertArrayClose(framePacket.directionalLightArray.subarray(0, 3), [-1, 0, 0]);
            assertArrayClose(framePacket.directionalLightArray.subarray(4, 8), [0.25, 0.5, 0.75, 1000]);
        });

        it('writes a unit direction for a directional light on a scaled node', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const lightNode = appendLight(scene.root, new DirectionalLightSource(1000));

            lightNode.transform.scale.set(2, 3, 4);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assertArrayClose(framePacket.directionalLightArray.subarray(0, 3), [0, 0, -1]);
        });

        it('reverses the direction of a directional light on a node with a negative scale along the Z axis', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const lightNode = appendLight(scene.root, new DirectionalLightSource(1000));

            lightNode.transform.scale.set(1, 1, -1);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assertArrayClose(framePacket.directionalLightArray.subarray(0, 3), [0, 0, 1]);
        });

        it('skips a directional light whose axis has no length', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const lightNode = appendLight(scene.root, new DirectionalLightSource(1000));

            appendLight(scene.root, new DirectionalLightSource(2000));
            lightNode.transform.scale.set(1, 1, 0);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.directionalLightCount, 1);
            assert.equal(framePacket.directionalLightArray[7], 2000);
        });

        it('counts no directional light for a light source of another kind', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            appendLight(scene.root, new AmbientLightSource(1000));
            appendLight(scene.root, new PointLightSource(1000));
            appendLight(scene.root, new SpotLightSource(1000));
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.directionalLightCount, 0);
        });

        it('reads both the mesh and the light of one node', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const meshNode = appendMesh(scene.root, new Geometry(), new NormalMaterial());

            meshNode.addComponent(new Light(new DirectionalLightSource(1000)));
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.instanceCount, 1);
            assert.equal(framePacket.directionalLightCount, 1);
        });

        it('keeps the earlier directional lights when their array grows', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const lightCount = 100;

            for (let lightIndex = 0; lightIndex < lightCount; lightIndex++) {
                appendLight(scene.root, new DirectionalLightSource(lightIndex + 1));
            }

            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.directionalLightCount, lightCount);
            assert.equal(framePacket.directionalLightArray[7], 1);
            assert.equal(framePacket.directionalLightArray[8 * 99 + 7], 100);
        });

        it('omits a directional light that left the scene', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const lightNode = appendLight(scene.root, new DirectionalLightSource(1000));

            appendLight(scene.root, new DirectionalLightSource(2000));
            scene.update(0);

            extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            scene.root.removeChild(lightNode);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.directionalLightCount, 1);
            assert.equal(framePacket.directionalLightArray[7], 2000);
        });

        it('writes the position, the inverse range, the color, and the luminous intensity of a point light', () => {
            const source = new PointLightSource(400 * Math.PI).setRange(8);
            const parentNode = new SceneNode();
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const lightNode = appendLight(parentNode, source);

            source.color.set(0.25, 0.5, 0.75);
            parentNode.transform.position.set(1, 2, 3);
            parentNode.transform.rotation.setFromAxisAngle(Y_AXIS, degreesToRadians(90));
            lightNode.transform.position.set(0, 0, 4);
            scene.root.addChild(parentNode);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.pointLightCount, 1);
            assertArrayClose(framePacket.pointLightArray.subarray(0, 4), [5, 2, 3, 0.125], 1e-6);
            assertArrayClose(framePacket.pointLightArray.subarray(4, 8), [0.25, 0.5, 0.75, 100], 1e-4);
        });

        it('writes an inverse range of 0 for a point light with an infinite range', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            appendLight(scene.root, new PointLightSource(1000));
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.pointLightCount, 1);
            assert.equal(framePacket.pointLightArray[3], 0);
        });

        it('counts no point light for a light source of another kind', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            appendLight(scene.root, new AmbientLightSource(1000));
            appendLight(scene.root, new DirectionalLightSource(1000));
            appendLight(scene.root, new SpotLightSource(1000));
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.pointLightCount, 0);
        });

        it('keeps the earlier point lights when their array grows', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const lightCount = 100;

            for (let lightIndex = 0; lightIndex < lightCount; lightIndex++) {
                appendLight(scene.root, new PointLightSource(1000).setRange(1 / (lightIndex + 1)));
            }

            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.pointLightCount, lightCount);
            assertArrayClose([framePacket.pointLightArray[3], framePacket.pointLightArray[8 * 99 + 3]], [1, 100], 1e-4);
        });

        it('omits a point light that left the scene', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const lightNode = appendLight(scene.root, new PointLightSource(1000).setRange(4));

            appendLight(scene.root, new PointLightSource(1000).setRange(2));
            scene.update(0);

            extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            scene.root.removeChild(lightNode);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.pointLightCount, 1);
            assert.equal(framePacket.pointLightArray[3], 0.5);
        });

        it('writes the position, the direction, the emission, and the cosines of the cone of a spot light', () => {
            const source = new SpotLightSource(400 * Math.PI)
                .setHousing(SpotLightHousing.ABSORBER)
                .setInnerConeAngle(degreesToRadians(60))
                .setOuterConeAngle(degreesToRadians(90))
                .setRange(8);

            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const lightNode = appendLight(scene.root, source);

            source.color.set(0.25, 0.5, 0.75);
            lightNode.transform.position.set(5, 6, 7);
            lightNode.transform.rotation.setFromAxisAngle(Y_AXIS, degreesToRadians(90));
            lightNode.transform.scale.set(2, 3, 4);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.spotLightCount, 1);
            assertArrayClose(framePacket.spotLightArray.subarray(0, 3), [5, 6, 7]);
            assertArrayClose(framePacket.spotLightArray.subarray(4, 10), [-1, 0, 0, 0.125, 0.5, 0], 1e-6);
            assertArrayClose(framePacket.spotLightArray.subarray(12, 16), [0.25, 0.5, 0.75, 100], 1e-4);
        });

        it('replaces an inner cone angle that is greater than the outer cone angle by the outer cone angle', () => {
            const source = new SpotLightSource(1000)
                .setInnerConeAngle(degreesToRadians(90))
                .setOuterConeAngle(degreesToRadians(60));

            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            appendLight(scene.root, source);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assertArrayClose(framePacket.spotLightArray.subarray(8, 10), [0.5, 0.5], 1e-6);
        });

        it('skips a spot light whose axis has no length', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const lightNode = appendLight(scene.root, new SpotLightSource(1000).setRange(4));

            appendLight(scene.root, new SpotLightSource(1000).setRange(2));
            lightNode.transform.scale.set(1, 1, 0);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.spotLightCount, 1);
            assert.equal(framePacket.spotLightArray[7], 0.5);
        });

        it('counts no spot light for a light source of another kind', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            appendLight(scene.root, new AmbientLightSource(1000));
            appendLight(scene.root, new DirectionalLightSource(1000));
            appendLight(scene.root, new PointLightSource(1000));
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.spotLightCount, 0);
        });

        it('keeps the earlier spot lights when their array grows', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const lightCount = 100;

            for (let lightIndex = 0; lightIndex < lightCount; lightIndex++) {
                appendLight(scene.root, new SpotLightSource(1000).setRange(1 / (lightIndex + 1)));
            }

            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.spotLightCount, lightCount);
            assertArrayClose([framePacket.spotLightArray[7], framePacket.spotLightArray[16 * 99 + 7]], [1, 100], 1e-4);
        });

        it('omits a spot light that left the scene', () => {
            const scene = new Scene();
            const camera = appendCamera(scene);
            const extractPhase = new RendererExtractPhase();
            const renderView = new RenderView(scene, camera);

            const lightNode = appendLight(scene.root, new SpotLightSource(1000).setRange(4));

            appendLight(scene.root, new SpotLightSource(1000).setRange(2));
            scene.update(0);

            extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            scene.root.removeChild(lightNode);
            scene.update(0);

            const framePacket = extractPhase.execute(renderView, CANVAS_ASPECT_RATIO);

            assert.equal(framePacket.spotLightCount, 1);
            assert.equal(framePacket.spotLightArray[7], 0.5);
        });
    });
});
