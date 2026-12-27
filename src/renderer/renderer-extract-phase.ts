import {
    Vector3,
    Matrix4,
    Color,
} from '../math/index.ts';

import type { Scene, SceneNode } from '../scene/index.ts';

import type { Camera } from '../cameras/index.ts';

import type { Geometry } from '../geometry/index.ts';

import {
    Light,
    AmbientLightSource,
    DirectionalLightSource,
    PointLightSource,
    SpotLightSource,
} from '../lights/index.ts';

import type { Material } from '../materials/index.ts';

import { Mesh } from '../meshes/index.ts';

import { ToneMapper } from './tone-mapper.ts';

import type { RenderView } from './render-view.ts';
import type { RenderBatch, RenderFramePacket } from './types.ts';

const DEFAULT_INSTANCE_COUNT = 64;
const DEFAULT_DIRECTIONAL_LIGHT_COUNT = 8;
const DEFAULT_POINT_LIGHT_COUNT = 8;
const DEFAULT_SPOT_LIGHT_COUNT = 8;

class RendererExtractPhase {
    #uniqueBatches: WeakMap<Geometry, WeakMap<Material, RenderBatch>>;

    #frameIndex: number;
    #framePacket: RenderFramePacket;

    constructor() {
        this.#uniqueBatches = new WeakMap();

        this.#frameIndex = 0;
        this.#framePacket = {
            clearColor: new Color(),
            msaaSampleCount: 1,
            toneMapper: ToneMapper.PBR_NEUTRAL,
            cameraUniformArray: new Float32Array(20),
            instanceCount: 0,
            instanceWorldMatrixArray: new Float32Array(16 * DEFAULT_INSTANCE_COUNT),
            instanceIndexToBatchIndex: [],
            batches: [],
            ambientLuminance: new Color(),
            directionalLightCount: 0,
            directionalLightArray: new Float32Array(8 * DEFAULT_DIRECTIONAL_LIGHT_COUNT),
            pointLightCount: 0,
            pointLightArray: new Float32Array(8 * DEFAULT_POINT_LIGHT_COUNT),
            spotLightCount: 0,
            spotLightArray: new Float32Array(16 * DEFAULT_SPOT_LIGHT_COUNT),
        };
    }

    execute(renderView: RenderView, canvasAspectRatio: number) {
        this.#updateRenderViewPart(renderView);
        this.#updateCameraPart(renderView.camera, canvasAspectRatio);
        this.#updateScenePart(renderView.scene);

        return this.#framePacket;
    }

    #updateRenderViewPart(renderView: RenderView) {
        this.#framePacket.clearColor.copy(renderView.clearColor);
        this.#framePacket.msaaSampleCount = renderView.msaaSampleCount;
        this.#framePacket.toneMapper = renderView.toneMapper;
    }

    #updateCameraPart(camera: Camera, canvasAspectRatio: number) {
        camera.computeViewProjectionMatrixInto(_matrix4A, canvasAspectRatio);
        _matrix4A.writeToArray(this.#framePacket.cameraUniformArray);

        if (camera.node !== null) {
            camera.node.copyWorldMatrixTo(_matrix4A);

            _vector3A.setFromArray(_matrix4A.elements, 12);
            _vector3A.writeToArray(this.#framePacket.cameraUniformArray, 16);

            this.#framePacket.cameraUniformArray[19] = camera.exposure;
        }
    }

    #updateScenePart(scene: Scene) {
        this.#frameIndex++;
        this.#framePacket.instanceCount = 0;
        this.#framePacket.batches.length = 0;
        this.#framePacket.ambientLuminance.zero();
        this.#framePacket.directionalLightCount = 0;
        this.#framePacket.pointLightCount = 0;
        this.#framePacket.spotLightCount = 0;

        this.#traverseSceneSubtree(scene.root);
    }

    #traverseSceneSubtree(node: SceneNode) {
        this.#extractMesh(node);
        this.#extractLight(node);

        for (const child of node.children()) {
            this.#traverseSceneSubtree(child);
        }
    }

    #extractMesh(node: SceneNode) {
        const mesh = node.getComponent(Mesh);

        if (mesh === null) {
            return;
        }

        const batch = this.#updateOrCreateBatch(mesh.geometry, mesh.material);

        const instanceIndex = this.#framePacket.instanceCount;
        const instanceWorldMatrixArrayOffset = 16 * instanceIndex;
        const instanceWorldMatrixArrayLength = this.#framePacket.instanceWorldMatrixArray.length;

        if (instanceWorldMatrixArrayOffset >= instanceWorldMatrixArrayLength) {
            const extendedInstanceWorldMatrixArray = new Float32Array(2 * instanceWorldMatrixArrayLength);

            extendedInstanceWorldMatrixArray.set(this.#framePacket.instanceWorldMatrixArray);

            this.#framePacket.instanceWorldMatrixArray = extendedInstanceWorldMatrixArray;
        }

        this.#framePacket.instanceCount++;
        this.#framePacket.instanceIndexToBatchIndex[instanceIndex] = batch.index;

        node.writeWorldMatrixToArray(this.#framePacket.instanceWorldMatrixArray, instanceWorldMatrixArrayOffset);
    }

    #extractLight(node: SceneNode) {
        const light = node.getComponent(Light);

        if (light === null) {
            return;
        }

        if (light.source instanceof AmbientLightSource) {
            this.#extractAmbientLight(light.source);
        }
        else if (light.source instanceof DirectionalLightSource) {
            this.#extractDirectionalLight(node, light.source);
        }
        else if (light.source instanceof PointLightSource) {
            this.#extractPointLight(node, light.source);
        }
        else if (light.source instanceof SpotLightSource) {
            this.#extractSpotLight(node, light.source);
        }
    }

    #extractAmbientLight(source: AmbientLightSource) {
        _colorA.copy(source.color).scale(source.luminance);

        this.#framePacket.ambientLuminance.add(_colorA);
    }

    #extractDirectionalLight(node: SceneNode, source: DirectionalLightSource) {
        node.copyWorldMatrixTo(_matrix4A);

        const directionalLightDirection = _vector3A.setFromArray(_matrix4A.elements, 8).negate();
        const directionalLightDirectionLength = directionalLightDirection.length;

        if (directionalLightDirectionLength === 0) {
            return;
        }

        const directionalLightIndex = this.#framePacket.directionalLightCount;
        const directionalLightArrayOffset = 8 * directionalLightIndex;
        const directionalLightArrayLength = this.#framePacket.directionalLightArray.length;

        if (directionalLightArrayOffset >= directionalLightArrayLength) {
            const extendedDirectionalLightArray = new Float32Array(2 * directionalLightArrayLength);

            extendedDirectionalLightArray.set(this.#framePacket.directionalLightArray);

            this.#framePacket.directionalLightArray = extendedDirectionalLightArray;
        }

        this.#framePacket.directionalLightCount++;

        directionalLightDirection.scale(1 / directionalLightDirectionLength);
        directionalLightDirection.writeToArray(this.#framePacket.directionalLightArray, directionalLightArrayOffset);

        source.color.writeToArray(this.#framePacket.directionalLightArray, directionalLightArrayOffset + 4);

        this.#framePacket.directionalLightArray[directionalLightArrayOffset + 7] = source.illuminance;
    }

    #extractPointLight(node: SceneNode, source: PointLightSource) {
        const pointLightIndex = this.#framePacket.pointLightCount;
        const pointLightArrayOffset = 8 * pointLightIndex;
        const pointLightArrayLength = this.#framePacket.pointLightArray.length;

        if (pointLightArrayOffset >= pointLightArrayLength) {
            const extendedPointLightArray = new Float32Array(2 * pointLightArrayLength);

            extendedPointLightArray.set(this.#framePacket.pointLightArray);

            this.#framePacket.pointLightArray = extendedPointLightArray;
        }

        this.#framePacket.pointLightCount++;

        node.copyWorldMatrixTo(_matrix4A);

        const pointLightPosition = _vector3A.setFromArray(_matrix4A.elements, 12);
        pointLightPosition.writeToArray(this.#framePacket.pointLightArray, pointLightArrayOffset);

        this.#framePacket.pointLightArray[pointLightArrayOffset + 3] = 1 / source.range;

        source.color.writeToArray(this.#framePacket.pointLightArray, pointLightArrayOffset + 4);

        this.#framePacket.pointLightArray[pointLightArrayOffset + 7] = source.luminousIntensity;
    }

    #extractSpotLight(node: SceneNode, source: SpotLightSource) {
        node.copyWorldMatrixTo(_matrix4A);

        const spotLightDirection = _vector3A.setFromArray(_matrix4A.elements, 8).negate();
        const spotLightDirectionLength = spotLightDirection.length;

        if (spotLightDirectionLength === 0) {
            return;
        }

        const spotLightIndex = this.#framePacket.spotLightCount;
        const spotLightArrayOffset = 16 * spotLightIndex;
        const spotLightArrayLength = this.#framePacket.spotLightArray.length;

        if (spotLightArrayOffset >= spotLightArrayLength) {
            const extendedSpotLightArray = new Float32Array(2 * spotLightArrayLength);

            extendedSpotLightArray.set(this.#framePacket.spotLightArray);

            this.#framePacket.spotLightArray = extendedSpotLightArray;
        }

        this.#framePacket.spotLightCount++;

        const spotLightPosition = _vector3B.setFromArray(_matrix4A.elements, 12);
        spotLightPosition.writeToArray(this.#framePacket.spotLightArray, spotLightArrayOffset);

        spotLightDirection.scale(1 / spotLightDirectionLength);
        spotLightDirection.writeToArray(this.#framePacket.spotLightArray, spotLightArrayOffset + 4);

        this.#framePacket.spotLightArray[spotLightArrayOffset + 7] = 1 / source.range;
        this.#framePacket.spotLightArray[spotLightArrayOffset + 8] = Math.cos(
            Math.min(source.innerConeAngle, source.outerConeAngle),
        );
        this.#framePacket.spotLightArray[spotLightArrayOffset + 9] = Math.cos(source.outerConeAngle);

        source.color.writeToArray(this.#framePacket.spotLightArray, spotLightArrayOffset + 12);

        this.#framePacket.spotLightArray[spotLightArrayOffset + 15] = source.luminousIntensity;
    }

    #updateOrCreateBatch(geometry: Geometry, material: Material) {
        let batchByMaterial = this.#uniqueBatches.get(geometry) ?? null;

        if (batchByMaterial === null) {
            batchByMaterial = new WeakMap();

            this.#uniqueBatches.set(geometry, batchByMaterial);
        }

        let batch = batchByMaterial.get(material) ?? null;

        if (batch === null) {
            batch = {
                index: -1,
                geometry,
                material,
                updatedAtFrame: -1,
            };

            batchByMaterial.set(material, batch);
        }

        if (batch.updatedAtFrame !== this.#frameIndex) {
            batch.index = this.#framePacket.batches.length;
            batch.updatedAtFrame = this.#frameIndex;

            this.#framePacket.batches.push(batch);
        }

        return batch;
    }
}

const _colorA = new Color();
const _vector3A = new Vector3();
const _vector3B = new Vector3();
const _matrix4A = new Matrix4();

export { RendererExtractPhase };
