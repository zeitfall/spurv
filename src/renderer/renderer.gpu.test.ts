import { describe, it } from 'node:test';

import {
    Color,
    Quaternion,
    Vector3,
    degreesToRadians,
} from '../math/index.ts';

import { Scene, SceneNode } from '../scene/index.ts';

import { Camera, PerspectiveProjection } from '../cameras/index.ts';

import {
    Geometry,
    VertexAttribute,
    createSphereGeometry,
    VertexAttributeName,
    VertexFormat,
} from '../geometry/index.ts';

import {
    Light,
    AmbientLightSource,
    DirectionalLightSource,
    PointLightSource,
    SpotLightSource,
    SpotLightHousing,
} from '../lights/index.ts';

import {
    Texture,
    TextureSampler,
    TextureAddressMode,
    TextureColorSpace,
    TextureFilterMode,
} from '../textures/index.ts';

import {
    getVertexAttributeShaderLocation,
    CAMERA_SHADER_CODE,
    INSTANCES_SHADER_CODE,
    LIGHTS_SHADER_CODE,
} from '../shaders/index.ts';

import {
    Material,
    NormalMaterial,
    StandardMaterial,
    type MaterialShaderDescriptor,
} from '../materials/index.ts';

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
const Z_AXIS = Object.freeze(new Vector3(0, 0, 1));

const QUAD_EDGE_OFFSET = 0.25 * 2 / CANVAS_SIZE;

const PBR_NEUTRAL_COLOR_OFFSET = 0.04;
const COLOR_TOLERANCE = 0.01;
const NORMAL_TOLERANCE = 0.02;

const TEXEL_COLOR_A = Object.freeze([0.2, 0.3, 0.4]);
const TEXEL_COLOR_B = Object.freeze([0.6, 0.2, 0.3]);
const TEXEL_COLOR_C = Object.freeze([0.3, 0.6, 0.2]);
const TEXEL_COLOR_D = Object.freeze([0.2, 0.4, 0.7]);

class CameraMaterial extends Material {
    override get shader() {
        return CAMERA_MATERIAL_SHADER;
    }
}

class LightMaterial extends Material {
    override get shader() {
        return LIGHT_MATERIAL_SHADER;
    }
}

const POSITION_LOCATION = getVertexAttributeShaderLocation(VertexAttributeName.POSITION);

const CAMERA_MATERIAL_SHADER_CODE = `
    ${CAMERA_SHADER_CODE}

    ${INSTANCES_SHADER_CODE}

    struct VertexStageInput {
        @builtin(instance_index)        instanceIndex : u32,
        @location(${POSITION_LOCATION}) position      : vec3f,
    }

    struct VertexStageOutput {
        @builtin(position) position : vec4f,
    }

    @vertex
    fn vertexStage(input : VertexStageInput) -> VertexStageOutput {
        var output : VertexStageOutput;

        let instance            = instances[input.instanceIndex];
        let instanceWorldMatrix = instance.worldMatrix;

        output.position = camera.viewProjectionMatrix * instanceWorldMatrix * vec4f(input.position, 1.0);

        return output;
    }

    @fragment
    fn fragmentStage() -> @location(0) vec4f {
        return vec4f(camera.exposure * camera.worldPosition, 1.0);
    }
`;

const CAMERA_MATERIAL_SHADER: Readonly<MaterialShaderDescriptor> = Object.freeze({
    code: CAMERA_MATERIAL_SHADER_CODE,
    vertexStageEntryPoint: 'vertexStage',
    fragmentStageEntryPoint: 'fragmentStage',
    requiredAttributeNames: Object.freeze([VertexAttributeName.POSITION]),
    parametersByteSize: 0,
    sampledTextureCount: 0,
    requiresLights: false,
});

const LIGHT_MATERIAL_SHADER_CODE = `
    ${CAMERA_SHADER_CODE}

    ${INSTANCES_SHADER_CODE}

    struct VertexStageInput {
        @builtin(instance_index)        instanceIndex : u32,
        @location(${POSITION_LOCATION}) position      : vec3f,
    }

    struct VertexStageOutput {
        @builtin(position) position : vec4f,
    }

    @vertex
    fn vertexStage(input : VertexStageInput) -> VertexStageOutput {
        var output : VertexStageOutput;

        let instance            = instances[input.instanceIndex];
        let instanceWorldMatrix = instance.worldMatrix;

        output.position = camera.viewProjectionMatrix * instanceWorldMatrix * vec4f(input.position, 1.0);

        return output;
    }

    ${LIGHTS_SHADER_CODE}

    @fragment
    fn fragmentStage() -> @location(0) vec4f {
        let light      = directionalLights[1];
        let lightCount = f32(lightsMetadata.directionalLightCount);

        return vec4f(lightCount * -light.worldDirection.x * light.illuminance * light.color, 1.0);
    }
`;

const LIGHT_MATERIAL_SHADER: Readonly<MaterialShaderDescriptor> = Object.freeze({
    code: LIGHT_MATERIAL_SHADER_CODE,
    vertexStageEntryPoint: 'vertexStage',
    fragmentStageEntryPoint: 'fragmentStage',
    requiredAttributeNames: Object.freeze([VertexAttributeName.POSITION]),
    parametersByteSize: 0,
    sampledTextureCount: 0,
    requiresLights: true,
});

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

function createTwoSidedQuadGeometry(normal: Vector3) {
    const { x, y, z } = normal;

    return new Geometry()
        .setAttribute(
            VertexAttributeName.POSITION,
            new VertexAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], VertexFormat.FLOAT32X3),
        )
        .setAttribute(
            VertexAttributeName.NORMAL,
            new VertexAttribute([x, y, z, x, y, z, x, y, z, x, y, z], VertexFormat.FLOAT32X3),
        )
        .setIndices(new Uint16Array([
            0, 1, 2, 0, 2, 3,
            0, 2, 1, 0, 3, 2,
        ]));
}

function createTexturedQuadGeometry() {
    return createTwoSidedQuadGeometry(Z_AXIS).setAttribute(
        VertexAttributeName.UV,
        new VertexAttribute([0, 1, 1, 1, 1, 0, 0, 0], VertexFormat.FLOAT32X2),
    );
}

function createTexelTexture(width: number, height: number, texelColors: ReadonlyArray<readonly number[]>) {
    const bytes = texelColors.flatMap((texelColor) => [...texelColor.map((component) => 255 * component), 255]);

    return new Texture(TextureColorSpace.LINEAR).setFromBytes(new Uint8Array(bytes), width, height);
}

function createFourTexelMaterial() {
    const texture = createTexelTexture(2, 2, [TEXEL_COLOR_A, TEXEL_COLOR_B, TEXEL_COLOR_C, TEXEL_COLOR_D]);
    const textureSampler = new TextureSampler().setMagFilter(TextureFilterMode.NEAREST);

    return new StandardMaterial()
        .setEmissionTexture(texture)
        .setEmissionTextureSampler(textureSampler)
        .setEmissionLuminance(1);
}

function decodeColor(pixel: Uint8Array) {
    const [r, g, b] = pixel;
    const color = new Color().setFromSRGB(r / 255, g / 255, b / 255);

    return [color.r, color.g, color.b].map((component) => component + PBR_NEUTRAL_COLOR_OFFSET);
}

describe('Renderer', async () => {
    const renderDevice = await createTestRenderDevice();

    function createSubject() {
        const canvasContext = renderDevice.createCanvasContext(createFakeCanvas(CANVAS_SIZE, CANVAS_SIZE));
        const renderer = new Renderer(renderDevice, canvasContext);

        return { renderer, canvasContext };
    }

    function appendUnitLight(scene: Scene, camera: Camera) {
        const lightNode = new SceneNode();

        camera.setAperture(1).setShutterTime(0.3).setSensitivity(100);
        lightNode.addComponent(new Light(new DirectionalLightSource(4 * Math.PI)));
        scene.root.addChild(lightNode);

        return lightNode;
    }

    async function readClearColorPixel(toneMapper: ToneMapper) {
        const { renderer, canvasContext } = createSubject();

        const scene = new Scene();
        const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
        const cameraNode = new SceneNode();

        cameraNode.addComponent(camera);
        scene.root.addChild(cameraNode);
        scene.update(0);

        const renderView = new RenderView(scene, camera).setToneMapper(toneMapper);

        renderView.clearColor.set(1, 1, 1);
        renderer.render(renderView);

        const image = await readCanvasImage(canvasContext);

        return [...image.pixels.subarray(0, 4)];
    }

    async function readCenterColor(scene: Scene, camera: Camera) {
        const { renderer, canvasContext } = createSubject();

        renderer.render(new RenderView(scene, camera));

        const image = await readCanvasImage(canvasContext);
        const pixelOffset = 4 * (CANVAS_SIZE * CANVAS_SIZE / 2 + CANVAS_SIZE / 2);

        return decodeColor(image.pixels.subarray(pixelOffset, pixelOffset + 4));
    }

    async function readObliqueColor(material: StandardMaterial, illuminance: number) {
        const scene = new Scene();
        const quadNode = new SceneNode();
        const camera = new Camera(new PerspectiveProjection(degreesToRadians(10), 0.1, 10));
        const cameraNode = new SceneNode();
        const lightNode = new SceneNode();

        quadNode.addComponent(new Mesh(createTwoSidedQuadGeometry(Z_AXIS), material));

        camera.setAperture(1).setShutterTime(1.2).setSensitivity(100);
        cameraNode.addComponent(camera);
        cameraNode.transform.position.set(0, -1, Math.sqrt(3));
        cameraNode.transform.rotation.setFromAxisAngle(X_AXIS, degreesToRadians(30));

        lightNode.addComponent(new Light(new DirectionalLightSource(illuminance)));
        lightNode.transform.rotation.setFromAxisAngle(X_AXIS, degreesToRadians(-60));

        scene.root.addChild(quadNode).addChild(cameraNode).addChild(lightNode);
        scene.update(0);

        return readCenterColor(scene, camera);
    }

    async function readLitColor(source: PointLightSource | SpotLightSource, lightDistance: number, lightAngle = 0) {
        const scene = new Scene();
        const quadNode = new SceneNode();
        const camera = new Camera(new PerspectiveProjection(degreesToRadians(10), 0.1, 10));
        const cameraNode = new SceneNode();
        const lightNode = new SceneNode();
        const material = new StandardMaterial().setReflectance(0);

        material.baseColor.set(0.4, 0.6, 1);
        quadNode.addComponent(new Mesh(createTwoSidedQuadGeometry(Z_AXIS), material));

        camera.setAperture(1).setShutterTime(1.2).setSensitivity(100);
        cameraNode.addComponent(camera);
        cameraNode.transform.position.set(0, 0, 1);

        lightNode.addComponent(new Light(source));
        lightNode.transform.position.set(0, 0, lightDistance);
        lightNode.transform.rotation.setFromAxisAngle(X_AXIS, lightAngle);

        scene.root.addChild(quadNode).addChild(cameraNode).addChild(lightNode);
        scene.update(0);

        return readCenterColor(scene, camera);
    }

    async function readQuadColors(
        material: StandardMaterial,
        points: ReadonlyArray<readonly [number, number]>,
        lightSources: Array<AmbientLightSource | DirectionalLightSource> = [],
    ) {
        const { renderer, canvasContext } = createSubject();

        const scene = new Scene();
        const quadNode = new SceneNode();
        const camera = new Camera(new PerspectiveProjection(degreesToRadians(90), 0.1, 10));
        const cameraNode = new SceneNode();

        quadNode.addComponent(new Mesh(createTexturedQuadGeometry(), material));

        camera.setAperture(1).setShutterTime(1.2).setSensitivity(100);
        cameraNode.addComponent(camera);
        cameraNode.transform.position.set(0, 0, 1);

        scene.root.addChild(quadNode).addChild(cameraNode);

        for (const lightSource of lightSources) {
            scene.root.addChild(new SceneNode().addComponent(new Light(lightSource)));
        }

        scene.update(0);
        renderer.render(new RenderView(scene, camera));

        const image = await readCanvasImage(canvasContext);

        return points.map(([u, v]) => {
            const pixelOffset = 4 * (CANVAS_SIZE * Math.floor(CANVAS_SIZE * v) + Math.floor(CANVAS_SIZE * u));

            return decodeColor(image.pixels.subarray(pixelOffset, pixelOffset + 4));
        });
    }

    async function assertQuadColors(
        material: StandardMaterial,
        points: ReadonlyArray<readonly [number, number]>,
        expectedColors: ReadonlyArray<readonly number[]>,
    ) {
        const colors = await readQuadColors(material, points);

        assertArrayClose(colors.flat(), expectedColors.flat(), COLOR_TOLERANCE);
    }

    async function readWorldNormal(normal: Vector3, rotation: Quaternion, scale: Vector3) {
        const scene = new Scene();
        const quadNode = new SceneNode();
        const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
        const cameraNode = new SceneNode();

        quadNode.addComponent(new Mesh(createTwoSidedQuadGeometry(normal), new NormalMaterial()));
        quadNode.transform.rotation.copy(rotation);
        quadNode.transform.scale.copy(scale);

        cameraNode.addComponent(camera);
        cameraNode.transform.position.set(0, 0, 2);

        scene.root.addChild(quadNode).addChild(cameraNode);
        scene.update(0);

        const color = await readCenterColor(scene, camera);

        return color.map((component) => 2 * component - 1);
    }

    async function readEdgeColors(msaaSampleCounts: Array<1 | 4>) {
        const { renderer, canvasContext } = createSubject();

        const scene = new Scene();
        const quadNode = new SceneNode();
        const camera = new Camera(new PerspectiveProjection(degreesToRadians(90), 0.1, 10));
        const cameraNode = new SceneNode();
        const normal = new Vector3(-2 / 3, 1 / 3, -2 / 3);

        quadNode.addComponent(new Mesh(createTwoSidedQuadGeometry(normal), new NormalMaterial()));
        quadNode.transform.position.set(1 + QUAD_EDGE_OFFSET, 0, 0);

        cameraNode.addComponent(camera);
        cameraNode.transform.position.set(0, 0, 1);

        scene.root.addChild(quadNode).addChild(cameraNode);
        scene.update(0);

        const renderView = new RenderView(scene, camera);

        renderView.clearColor.set(0.5, 0.2, 0.5);

        const colors: number[][] = [];

        for (const msaaSampleCount of msaaSampleCounts) {
            renderer.render(renderView.setMSAASampleCount(msaaSampleCount));

            const image = await readCanvasImage(canvasContext);
            const pixelOffset = 4 * (CANVAS_SIZE * CANVAS_SIZE / 2 + CANVAS_SIZE / 2);

            colors.push(decodeColor(image.pixels.subarray(pixelOffset, pixelOffset + 4)));
        }

        return colors;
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

            const renderView = new RenderView(scene, camera);

            renderView.clearColor.set(1, 1, 1);
            renderer.render(renderView);

            await assertGoldenImage(await readCanvasImage(canvasContext), 'renderer-normal-material-cube');
        });

        it('mixes the colors at an edge in linear space by the samples that the surface covers', async () => {
            const [color] = await readEdgeColors([4]);

            assertArrayClose(color, [0.25, 0.55, 0.25], COLOR_TOLERANCE);
        });

        it('draws the color at the center of a pixel without MSAA', async () => {
            const [color] = await readEdgeColors([1]);

            assertArrayClose(color, [1 / 6, 2 / 3, 1 / 6], COLOR_TOLERANCE);
        });

        it('applies a change of the MSAA sample count between two frames', async () => {
            const [colorA, colorB, colorC, colorD] = await readEdgeColors([4, 1, 4, 1]);

            assertArrayClose(colorA, [0.25, 0.55, 0.25], COLOR_TOLERANCE);
            assertArrayClose(colorB, [1 / 6, 2 / 3, 1 / 6], COLOR_TOLERANCE);
            assertArrayClose(colorC, [0.25, 0.55, 0.25], COLOR_TOLERANCE);
            assertArrayClose(colorD, [1 / 6, 2 / 3, 1 / 6], COLOR_TOLERANCE);
        });

        it('keeps a normal perpendicular to its surface under a rotation and a scale that is not uniform', async () => {
            const normal = new Vector3(-2 / 3, 1 / 3, 2 / 3);
            const rotation = new Quaternion().setFromAxisAngle(Z_AXIS, degreesToRadians(90));
            const scale = new Vector3(2, 1, 2);

            const worldNormal = await readWorldNormal(normal, rotation, scale);

            assertArrayClose(worldNormal, [-Math.sqrt(1 / 3), -Math.sqrt(1 / 3), Math.sqrt(1 / 3)], NORMAL_TOLERANCE);
        });

        it('mirrors a normal together with its surface under a mirroring scale', async () => {
            const normal = new Vector3(Math.sqrt(1 / 3), Math.sqrt(1 / 3), Math.sqrt(1 / 3));
            const scale = new Vector3(-1, 1, 1);

            const worldNormal = await readWorldNormal(normal, new Quaternion(), scale);

            assertArrayClose(worldNormal, [-Math.sqrt(1 / 3), Math.sqrt(1 / 3), Math.sqrt(1 / 3)], NORMAL_TOLERANCE);
        });

        it('turns a normal to the axis along which a scale of 0 flattens its surface', async () => {
            const normal = new Vector3(2 / 3, 1 / 3, 2 / 3);
            const rotationAxis = new Vector3(-Math.sqrt(1 / 2), Math.sqrt(1 / 2), 0);
            const rotation = new Quaternion().setFromAxisAngle(rotationAxis, Math.acos(Math.sqrt(1 / 3)));
            const scale = new Vector3(1, 1, 0);

            const worldNormal = await readWorldNormal(normal, rotation, scale);

            assertArrayClose(worldNormal, [Math.sqrt(1 / 3), Math.sqrt(1 / 3), Math.sqrt(1 / 3)], NORMAL_TOLERANCE);
        });

        it('draws a normal that a scale of 0 removes as a zero vector', async () => {
            const scale = new Vector3(1, 1, 0);

            const worldNormal = await readWorldNormal(X_AXIS, new Quaternion(), scale);

            assertArrayClose(worldNormal, [0, 0, 0], NORMAL_TOLERANCE);
        });

        it('provides the fragment stage with the world position and the exposure of the camera', async () => {
            const scene = new Scene();
            const quadNode = new SceneNode();
            const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
            const cameraNode = new SceneNode();

            quadNode.addComponent(new Mesh(createTwoSidedQuadGeometry(Z_AXIS), new CameraMaterial()));
            quadNode.transform.position.set(0.8, 1.2, 0);

            camera.setAperture(1).setShutterTime(0.3).setSensitivity(100);
            cameraNode.addComponent(camera);
            cameraNode.transform.position.set(0.8, 1.2, 2);

            scene.root.addChild(quadNode).addChild(cameraNode);
            scene.update(0);

            const color = await readCenterColor(scene, camera);

            assertArrayClose(color, [0.2, 0.3, 0.5], COLOR_TOLERANCE);
        });

        it('provides the fragment stage with the number and the values of the directional lights', async () => {
            const scene = new Scene();
            const quadNode = new SceneNode();
            const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
            const cameraNode = new SceneNode();
            const lightNodeA = new SceneNode();
            const lightNodeB = new SceneNode();
            const lightSourceB = new DirectionalLightSource(5);

            quadNode.addComponent(new Mesh(createTwoSidedQuadGeometry(Z_AXIS), new LightMaterial()));
            cameraNode.addComponent(camera);
            cameraNode.transform.position.set(0, 0, 2);

            lightSourceB.color.set(0.02, 0.03, 0.05);
            lightNodeA.addComponent(new Light(new DirectionalLightSource(1)));
            lightNodeB.addComponent(new Light(lightSourceB));
            lightNodeB.transform.rotation.setFromAxisAngle(Y_AXIS, degreesToRadians(90));

            scene.root.addChild(quadNode).addChild(cameraNode).addChild(lightNodeA).addChild(lightNodeB);
            scene.update(0);

            const color = await readCenterColor(scene, camera);

            assertArrayClose(color, [0.2, 0.3, 0.5], COLOR_TOLERANCE);
        });

        it('draws each standard material in its own base color next to a material without parameters', async () => {
            const { renderer, canvasContext } = createSubject();

            const scene = new Scene();
            const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
            const cameraNode = new SceneNode();
            const geometry = createTwoSidedQuadGeometry(Z_AXIS);
            const materialA = new StandardMaterial().setReflectance(0);
            const materialB = new StandardMaterial().setReflectance(0);

            materialA.baseColor.set(0.5, 0.1, 0.2);
            materialB.baseColor.set(0.1, 0.5, 0.2);

            for (const [index, material] of [materialA, new NormalMaterial(), materialB].entries()) {
                const quadNode = new SceneNode();

                quadNode.addComponent(new Mesh(geometry, material));
                quadNode.transform.position.set(2 * (index - 1), 0, 0);
                scene.root.addChild(quadNode);
            }

            cameraNode.addComponent(camera);
            cameraNode.transform.position.set(0, 0, 3 * Math.sqrt(3));
            scene.root.addChild(cameraNode);
            appendUnitLight(scene, camera);
            scene.update(0);

            renderer.render(new RenderView(scene, camera));

            const image = await readCanvasImage(canvasContext);
            const rowOffset = CANVAS_SIZE * CANVAS_SIZE / 2;
            const [colorA, colorB] = [CANVAS_SIZE / 6, 5 * CANVAS_SIZE / 6].map((column) => {
                const pixelOffset = 4 * (rowOffset + Math.floor(column));

                return decodeColor(image.pixels.subarray(pixelOffset, pixelOffset + 4));
            });

            assertArrayClose(colorA, [0.5, 0.1, 0.2], COLOR_TOLERANCE);
            assertArrayClose(colorB, [0.1, 0.5, 0.2], COLOR_TOLERANCE);
        });

        it('draws a base color that changes in place between two frames', async () => {
            const { renderer, canvasContext } = createSubject();

            const scene = new Scene();
            const quadNode = new SceneNode();
            const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
            const cameraNode = new SceneNode();
            const material = new StandardMaterial().setReflectance(0);
            const renderView = new RenderView(scene, camera);

            quadNode.addComponent(new Mesh(createTwoSidedQuadGeometry(Z_AXIS), material));
            cameraNode.addComponent(camera);
            cameraNode.transform.position.set(0, 0, 1);

            scene.root.addChild(quadNode).addChild(cameraNode);
            appendUnitLight(scene, camera);
            scene.update(0);

            material.baseColor.set(0.5, 0.1, 0.2);
            renderer.render(renderView);

            material.baseColor.set(0.1, 0.2, 0.5);
            renderer.render(renderView);

            const image = await readCanvasImage(canvasContext);

            assertArrayClose(decodeColor(image.pixels.subarray(0, 4)), [0.1, 0.2, 0.5], COLOR_TOLERANCE);
        });

        it('lights a standard material by the cosine of the angle between its normal and the light', async () => {
            const scene = new Scene();
            const quadNode = new SceneNode();
            const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
            const cameraNode = new SceneNode();
            const material = new StandardMaterial().setReflectance(0);

            material.baseColor.set(0.4, 0.6, 1);
            quadNode.addComponent(new Mesh(createTwoSidedQuadGeometry(Z_AXIS), material));
            cameraNode.addComponent(camera);
            cameraNode.transform.position.set(0, 0, 2);

            scene.root.addChild(quadNode).addChild(cameraNode);
            appendUnitLight(scene, camera).transform.rotation.setFromAxisAngle(X_AXIS, degreesToRadians(-60));
            scene.update(0);

            const color = await readCenterColor(scene, camera);

            assertArrayClose(color, [0.2, 0.3, 0.5], COLOR_TOLERANCE);
        });

        it('draws a standard material in black without a light and with a light behind its surface', async () => {
            for (const lightIsPresent of [false, true]) {
                const { renderer, canvasContext } = createSubject();

                const scene = new Scene();
                const quadNode = new SceneNode();
                const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
                const cameraNode = new SceneNode();

                quadNode.addComponent(new Mesh(createTwoSidedQuadGeometry(Z_AXIS), new StandardMaterial()));
                cameraNode.addComponent(camera);
                cameraNode.transform.position.set(0, 0, 1);
                scene.root.addChild(quadNode).addChild(cameraNode);

                if (lightIsPresent) {
                    appendUnitLight(scene, camera).transform.rotation.setFromAxisAngle(X_AXIS, degreesToRadians(180));
                }

                scene.update(0);
                renderer.render(new RenderView(scene, camera));

                const image = await readCanvasImage(canvasContext);

                assertArrayClose([...image.pixels.subarray(0, 4)], [0, 0, 0, 255]);
            }
        });

        it('reflects the light from a metal in its base color', async () => {
            const material = new StandardMaterial().setMetallic(1).setRoughness(0.5);

            material.baseColor.set(0.4, 0.6, 1);

            assertArrayClose(await readObliqueColor(material, 2), [0.2796, 0.4186, 0.6967], COLOR_TOLERANCE);
        });

        it('adds the specular reflection of a non-metal to its diffuse reflection', async () => {
            const material = new StandardMaterial().setRoughness(0.5).setReflectance(0.04);

            material.baseColor.set(0.2, 0.4, 0.6);

            assertArrayClose(await readObliqueColor(material, 5), [0.2257, 0.3782, 0.5307], COLOR_TOLERANCE);
        });

        it('mixes the reflections of a metal and a non-metal at a metallic value of 0.5', async () => {
            const material = new StandardMaterial().setMetallic(0.5).setRoughness(0.5).setReflectance(0.04);

            material.baseColor.set(0.2, 0.4, 0.6);

            assertArrayClose(await readObliqueColor(material, 4), [0.2308, 0.4309, 0.6309], COLOR_TOLERANCE);
        });

        it('lights a standard material by the inverse square of the distance to a point light', async () => {
            const source = new PointLightSource(8 * Math.PI * Math.PI);

            assertArrayClose(await readLitColor(source, 2), [0.2, 0.3, 0.5], COLOR_TOLERANCE);
        });

        it('dims a point light towards its range', async () => {
            const source = new PointLightSource(8 * Math.PI * Math.PI).setRange(4);

            assertArrayClose(await readLitColor(source, 2), [0.1758, 0.2637, 0.4395], COLOR_TOLERANCE);
        });

        it('leaves a standard material beyond the range of a point light black', async () => {
            const source = new PointLightSource(8 * Math.PI * Math.PI).setRange(1.9);

            const color = await readLitColor(source, 2);

            assertArrayClose(color, [PBR_NEUTRAL_COLOR_OFFSET, PBR_NEUTRAL_COLOR_OFFSET, PBR_NEUTRAL_COLOR_OFFSET]);
        });

        it('lights a standard material closer than 0.01 to a point light as at a distance of 0.01', async () => {
            const source = new PointLightSource(0.0004 * Math.PI * Math.PI);

            assertArrayClose(await readLitColor(source, 0.005), [0.2, 0.3, 0.5], COLOR_TOLERANCE);
        });

        it('lights a standard material within the inner cone of a spot light as a point light does', async () => {
            const source = new SpotLightSource(8 * Math.PI * Math.PI)
                .setHousing(SpotLightHousing.ABSORBER)
                .setInnerConeAngle(degreesToRadians(30))
                .setOuterConeAngle(degreesToRadians(60));

            const color = await readLitColor(source, 2, degreesToRadians(20));

            assertArrayClose(color, [0.2, 0.3, 0.5], COLOR_TOLERANCE);
        });

        it('dims a spot light between its inner cone and its outer cone', async () => {
            const source = new SpotLightSource(16 * Math.PI * Math.PI)
                .setHousing(SpotLightHousing.ABSORBER)
                .setInnerConeAngle(degreesToRadians(30))
                .setOuterConeAngle(degreesToRadians(60));

            const color = await readLitColor(source, 2, degreesToRadians(45));

            assertArrayClose(color, [0.1281, 0.1921, 0.3202], COLOR_TOLERANCE);
        });

        it('leaves a standard material outside the outer cone of a spot light black', async () => {
            const source = new SpotLightSource(8 * Math.PI * Math.PI)
                .setHousing(SpotLightHousing.ABSORBER)
                .setInnerConeAngle(degreesToRadians(30))
                .setOuterConeAngle(degreesToRadians(60));

            const color = await readLitColor(source, 2, degreesToRadians(61));

            assertArrayClose(color, [PBR_NEUTRAL_COLOR_OFFSET, PBR_NEUTRAL_COLOR_OFFSET, PBR_NEUTRAL_COLOR_OFFSET]);
        });

        it('dims a spot light towards its range', async () => {
            const source = new SpotLightSource(8 * Math.PI * Math.PI)
                .setHousing(SpotLightHousing.ABSORBER)
                .setRange(4);

            assertArrayClose(await readLitColor(source, 2), [0.1758, 0.2637, 0.4395], COLOR_TOLERANCE);
        });

        it('lights a surface behind a spot light whose cone angles equal pi as a point light does', async () => {
            const source = new SpotLightSource(8 * Math.PI * Math.PI)
                .setInnerConeAngle(Math.PI)
                .setOuterConeAngle(Math.PI);

            const color = await readLitColor(source, 2, degreesToRadians(180));

            assertArrayClose(color, [0.2, 0.3, 0.5], COLOR_TOLERANCE);
        });

        it('reflects an ambient light from a non-metal, a metal, and a mixture of both', async () => {
            const metallicToColor: [number, number[]][] = [
                [0, [0.36, 0.52, 0.68]],
                [0.5, [0.28, 0.46, 0.64]],
                [1, [0.2, 0.4, 0.6]],
            ];

            for (const [metallic, expectedColor] of metallicToColor) {
                const scene = new Scene();
                const quadNode = new SceneNode();
                const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
                const cameraNode = new SceneNode();
                const material = new StandardMaterial().setMetallic(metallic).setReflectance(0.2);

                material.baseColor.set(0.2, 0.4, 0.6);
                quadNode.addComponent(new Mesh(createTwoSidedQuadGeometry(Z_AXIS), material));

                camera.setAperture(1).setShutterTime(1.2).setSensitivity(100);
                cameraNode.addComponent(camera);
                cameraNode.transform.position.set(0, 0, 2);

                scene.root
                    .addComponent(new Light(new AmbientLightSource(1)))
                    .addChild(quadNode)
                    .addChild(cameraNode);
                scene.update(0);

                assertArrayClose(await readCenterColor(scene, camera), expectedColor, COLOR_TOLERANCE);
            }
        });

        it('adds the emission to the reflection before the exposure, with and without a texture', async () => {
            for (const texture of [null, new Texture()]) {
                const scene = new Scene();
                const quadNode = new SceneNode();
                const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
                const cameraNode = new SceneNode();
                const geometry = createTwoSidedQuadGeometry(Z_AXIS);

                const material = new StandardMaterial()
                    .setBaseColorTexture(texture)
                    .setReflectance(0)
                    .setEmissionLuminance(2);

                geometry.setAttribute(
                    VertexAttributeName.UV,
                    new VertexAttribute([0, 1, 1, 1, 1, 0, 0, 0], VertexFormat.FLOAT32X2),
                );

                material.emissionColor.set(0.1, 0.2, 0.4);
                quadNode.addComponent(new Mesh(geometry, material));

                camera.setAperture(1).setShutterTime(0.6).setSensitivity(100);
                cameraNode.addComponent(camera);
                cameraNode.transform.position.set(0, 0, 2);

                scene.root
                    .addComponent(new Light(new AmbientLightSource(0.2)))
                    .addChild(quadNode)
                    .addChild(cameraNode);
                scene.update(0);

                assertArrayClose(await readCenterColor(scene, camera), [0.2, 0.3, 0.5], COLOR_TOLERANCE);
            }
        });

        it('draws a texture with a different color in each corner', async () => {
            const { renderer, canvasContext } = createSubject();

            const scene = new Scene();
            const quadNode = new SceneNode();
            const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
            const cameraNode = new SceneNode();

            const textureSampler = new TextureSampler()
                .setAddressModeU(TextureAddressMode.CLAMP_TO_EDGE)
                .setAddressModeV(TextureAddressMode.CLAMP_TO_EDGE)
                .setMagFilter(TextureFilterMode.NEAREST);

            const material = createFourTexelMaterial().setEmissionTextureSampler(textureSampler);

            quadNode.addComponent(new Mesh(createTexturedQuadGeometry(), material));
            quadNode.transform.rotation.setFromAxisAngle(Y_AXIS, degreesToRadians(30));

            camera.setAperture(1).setShutterTime(1.2).setSensitivity(100);
            cameraNode.addComponent(camera);
            cameraNode.transform.position.set(0, 0, 2.5);

            scene.root.addChild(quadNode).addChild(cameraNode);
            scene.update(0);

            const renderView = new RenderView(scene, camera);

            renderView.clearColor.set(1, 1, 1);
            renderer.render(renderView);

            await assertGoldenImage(await readCanvasImage(canvasContext), 'renderer-standard-material-textured-quad');
        });

        it('decodes a texture with the color space SRGB and leaves one with LINEAR unchanged', async () => {
            const bytes = new Uint8Array([188, 137, 99, 255]);
            const textureA = new Texture(TextureColorSpace.SRGB).setFromBytes(bytes, 1, 1);
            const textureB = new Texture(TextureColorSpace.LINEAR).setFromBytes(bytes, 1, 1);
            const materialA = new StandardMaterial().setEmissionTexture(textureA).setEmissionLuminance(1);
            const materialB = new StandardMaterial().setEmissionTexture(textureB).setEmissionLuminance(1);

            await assertQuadColors(materialA, [[0.5, 0.5]], [[0.503, 0.25, 0.125]]);
            await assertQuadColors(materialB, [[0.5, 0.5]], [[188 / 255, 137 / 255, 99 / 255]]);
        });

        it('continues a texture beyond its edges by the address mode of each axis', async () => {
            const expectedTexels = [
                [TextureAddressMode.REPEAT, 'ABABAB'],
                [TextureAddressMode.CLAMP_TO_EDGE, 'AAABBB'],
                [TextureAddressMode.MIRROR_REPEAT, 'BAABBA'],
            ] as const;

            const coordinates = [-0.75, -0.25, 0.25, 0.75, 1.25, 1.75].map((coordinate) => (coordinate + 1) / 3);

            for (const [addressMode, texels] of expectedTexels) {
                const expectedColors = [...texels].map((texel) => texel === 'A' ? TEXEL_COLOR_A : TEXEL_COLOR_B);

                const materialU = new StandardMaterial()
                    .setEmissionTexture(createTexelTexture(2, 1, [TEXEL_COLOR_A, TEXEL_COLOR_B]))
                    .setEmissionTextureSampler(
                        new TextureSampler().setAddressModeU(addressMode).setMagFilter(TextureFilterMode.NEAREST),
                    )
                    .setEmissionLuminance(1);

                const materialV = new StandardMaterial()
                    .setEmissionTexture(createTexelTexture(1, 2, [TEXEL_COLOR_A, TEXEL_COLOR_B]))
                    .setEmissionTextureSampler(
                        new TextureSampler().setAddressModeV(addressMode).setMagFilter(TextureFilterMode.NEAREST),
                    )
                    .setEmissionLuminance(1);

                materialU.uvTransform.scale.set(3, 1);
                materialU.uvTransform.position.set(-1, 0);
                materialV.uvTransform.scale.set(1, 3);
                materialV.uvTransform.position.set(0, -1);

                await assertQuadColors(materialU, coordinates.map((u) => [u, 0.5]), expectedColors);
                await assertQuadColors(materialV, coordinates.map((v) => [0.5, v]), expectedColors);
            }
        });

        it('repeats a texture by the scale of the transform of the texture coordinates', async () => {
            const material = createFourTexelMaterial();

            material.uvTransform.scale.set(2, 2);

            await assertQuadColors(
                material,
                [[0.125, 0.125], [0.375, 0.125], [0.625, 0.125], [0.125, 0.375], [0.875, 0.875]],
                [TEXEL_COLOR_A, TEXEL_COLOR_B, TEXEL_COLOR_A, TEXEL_COLOR_C, TEXEL_COLOR_D],
            );
        });

        it('rotates the texture coordinates around the upper left corner of the image', async () => {
            const material = createFourTexelMaterial();

            material.uvTransform.setRotation(degreesToRadians(90));

            await assertQuadColors(
                material,
                [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]],
                [TEXEL_COLOR_B, TEXEL_COLOR_D, TEXEL_COLOR_A, TEXEL_COLOR_C],
            );
        });

        it('moves the texture coordinates by the position of their transform', async () => {
            const material = createFourTexelMaterial();

            material.uvTransform.position.set(0.5, 0);

            await assertQuadColors(
                material,
                [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]],
                [TEXEL_COLOR_B, TEXEL_COLOR_A, TEXEL_COLOR_D, TEXEL_COLOR_C],
            );
        });

        it('scales the texture coordinates before it rotates them and moves them last', async () => {
            const material = createFourTexelMaterial();

            material.uvTransform.setRotation(degreesToRadians(90));
            material.uvTransform.scale.set(2, 1);
            material.uvTransform.position.set(0.5, 0);

            await assertQuadColors(
                material,
                [[0.125, 0.25], [0.375, 0.25], [0.125, 0.75], [0.375, 0.75]],
                [TEXEL_COLOR_A, TEXEL_COLOR_C, TEXEL_COLOR_B, TEXEL_COLOR_D],
            );
        });

        it('multiplies the base color by the base color texture', async () => {
            const material = new StandardMaterial()
                .setBaseColorTexture(createTexelTexture(1, 1, [[0.8, 0.6, 0.8]]))
                .setReflectance(0);

            material.baseColor.set(0.5, 1, 0.625);

            const [color] = await readQuadColors(material, [[0.5, 0.5]], [new AmbientLightSource(1)]);

            assertArrayClose(color, [0.4, 0.6, 0.5], COLOR_TOLERANCE);
        });

        it('multiplies the metallic value by the channel blue of the metallic-roughness texture', async () => {
            const material = new StandardMaterial()
                .setMetallicRoughnessTexture(createTexelTexture(1, 1, [[0, 1, 0.8]]))
                .setMetallic(0.5)
                .setReflectance(0.5);

            material.baseColor.set(0.2, 0.3, 0.5);

            const [color] = await readQuadColors(material, [[0.5, 0.5]], [new AmbientLightSource(1)]);

            assertArrayClose(color, [0.44, 0.51, 0.65], COLOR_TOLERANCE);
        });

        it('multiplies the roughness by the channel green of the metallic-roughness texture', async () => {
            const material = new StandardMaterial()
                .setMetallicRoughnessTexture(createTexelTexture(1, 1, [[0, 0.8, 1]]))
                .setMetallic(1)
                .setRoughness(0.75);

            material.baseColor.set(0.2, 0.3, 0.5);

            const illuminance = 4 * Math.PI * Math.pow(0.6, 4);
            const [color] = await readQuadColors(material, [[0.5, 0.5]], [new DirectionalLightSource(illuminance)]);

            assertArrayClose(color, [0.2, 0.3, 0.5], COLOR_TOLERANCE);
        });

        it('multiplies the reflection of an ambient light by the channel red of the occlusion texture', async () => {
            const material = new StandardMaterial()
                .setOcclusionTexture(createTexelTexture(1, 1, [[0.4, 1, 1]]))
                .setReflectance(0);

            material.baseColor.set(0.5, 0.75, 1);

            const [color] = await readQuadColors(material, [[0.5, 0.5]], [new AmbientLightSource(1)]);

            assertArrayClose(color, [0.2, 0.3, 0.4], COLOR_TOLERANCE);
        });

        it('leaves the reflection of a directional light unchanged by the occlusion texture', async () => {
            const material = new StandardMaterial()
                .setOcclusionTexture(createTexelTexture(1, 1, [[0, 1, 1]]))
                .setReflectance(0);

            material.baseColor.set(0.2, 0.3, 0.5);

            const lightSources = [new AmbientLightSource(1), new DirectionalLightSource(Math.PI)];
            const [color] = await readQuadColors(material, [[0.5, 0.5]], lightSources);

            assertArrayClose(color, [0.2, 0.3, 0.5], COLOR_TOLERANCE);
        });

        it('multiplies the emission by the emission texture', async () => {
            const material = new StandardMaterial()
                .setEmissionTexture(createTexelTexture(1, 1, [[0.8, 0.6, 0.8]]))
                .setEmissionLuminance(2);

            material.emissionColor.set(0.25, 0.5, 0.3125);

            await assertQuadColors(material, [[0.5, 0.5]], [[0.4, 0.6, 0.5]]);
        });

        it('adds up the lights of different kinds in one frame', async () => {
            const scene = new Scene();
            const quadNode = new SceneNode();
            const camera = new Camera(new PerspectiveProjection(degreesToRadians(10), 0.1, 10));
            const cameraNode = new SceneNode();
            const directionalLightNode = new SceneNode();
            const pointLightNode = new SceneNode();
            const spotLightNode = new SceneNode();
            const material = new StandardMaterial().setReflectance(0);

            const ambientLightSource = new AmbientLightSource(0.1);
            const directionalLightSource = new DirectionalLightSource(0.2 * Math.PI);
            const pointLightSource = new PointLightSource(4.8 * Math.PI * Math.PI);
            const spotLightSource = new SpotLightSource(6.4 * Math.PI * Math.PI)
                .setHousing(SpotLightHousing.ABSORBER);

            directionalLightSource.color.set(1, 0, 0);
            pointLightSource.color.set(0, 1, 0);
            spotLightSource.color.set(0, 0, 1);

            quadNode.addComponent(new Mesh(createTwoSidedQuadGeometry(Z_AXIS), material));
            camera.setAperture(1).setShutterTime(1.2).setSensitivity(100);
            cameraNode.addComponent(camera);
            cameraNode.transform.position.set(0, 0, 1);

            directionalLightNode.addComponent(new Light(directionalLightSource));
            pointLightNode.addComponent(new Light(pointLightSource));
            pointLightNode.transform.position.set(0, 0, 2);
            spotLightNode.addComponent(new Light(spotLightSource));
            spotLightNode.transform.position.set(0, 0, 2);

            scene.root
                .addComponent(new Light(ambientLightSource))
                .addChild(quadNode)
                .addChild(cameraNode)
                .addChild(directionalLightNode)
                .addChild(pointLightNode)
                .addChild(spotLightNode);
            scene.update(0);

            const color = await readCenterColor(scene, camera);

            assertArrayClose(color, [0.3, 0.4, 0.5], COLOR_TOLERANCE);
        });

        it('draws spheres of non-metals and metals whose highlights widen with the roughness', async () => {
            const { renderer, canvasContext } = createSubject();

            const scene = new Scene();
            const camera = new Camera(new PerspectiveProjection(degreesToRadians(20), 0.1, 30));
            const cameraNode = new SceneNode();
            const lightNode = new SceneNode();
            const geometry = createSphereGeometry(1, 32, 16);

            for (const [rowIndex, metallic] of [0, 1].entries()) {
                for (const [columnIndex, roughness] of [0.4, 0.7, 1].entries()) {
                    const sphereNode = new SceneNode();
                    const material = new StandardMaterial().setMetallic(metallic).setRoughness(roughness);

                    material.baseColor.set(0.8, 0.4, 0.1);
                    sphereNode.addComponent(new Mesh(geometry, material));
                    sphereNode.transform.position.set(2.2 * (columnIndex - 1), 1.1 - 2.2 * rowIndex, 0);
                    scene.root.addChild(sphereNode);
                }
            }

            camera.setAperture(1).setShutterTime(1.2).setSensitivity(100);
            cameraNode.addComponent(camera);
            cameraNode.transform.position.set(0, 0, 20);

            lightNode.addComponent(new Light(new DirectionalLightSource(2)));
            lightNode.transform.rotation.setFromYawPitch(degreesToRadians(30), degreesToRadians(-30));

            scene.root
                .addComponent(new Light(new AmbientLightSource(0.1)))
                .addChild(cameraNode)
                .addChild(lightNode);
            scene.update(0);

            renderer.render(new RenderView(scene, camera));

            await assertGoldenImage(await readCanvasImage(canvasContext), 'renderer-standard-material-spheres');
        });

        it('draws a standard material of a roughness of 0 as one of a roughness of 0.045', async () => {
            for (const roughness of [0, 0.045]) {
                const scene = new Scene();
                const quadNode = new SceneNode();
                const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
                const cameraNode = new SceneNode();
                const lightNode = new SceneNode();
                const material = new StandardMaterial().setMetallic(1).setRoughness(roughness);

                material.baseColor.set(0.4, 0.6, 1);
                quadNode.addComponent(new Mesh(createTwoSidedQuadGeometry(Z_AXIS), material));
                camera.setAperture(1).setShutterTime(1.2).setSensitivity(100);
                cameraNode.addComponent(camera);
                cameraNode.transform.position.set(0, 0, 2);
                lightNode.addComponent(new Light(new DirectionalLightSource(0.0031)));

                scene.root.addChild(quadNode).addChild(cameraNode).addChild(lightNode);
                scene.update(0);

                const color = await readCenterColor(scene, camera);

                assertArrayClose(color, [0.2, 0.3, 0.5], COLOR_TOLERANCE);
            }
        });

        it('draws a highlight whose luminance exceeds the range of a 16-bit float in white', async () => {
            const { renderer, canvasContext } = createSubject();

            const scene = new Scene();
            const quadNode = new SceneNode();
            const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
            const cameraNode = new SceneNode();
            const lightNode = new SceneNode();
            const material = new StandardMaterial().setMetallic(1).setRoughness(0);

            quadNode.addComponent(new Mesh(createTwoSidedQuadGeometry(Z_AXIS), material));
            cameraNode.addComponent(camera);
            cameraNode.transform.position.set(0, 0, 1);
            lightNode.addComponent(new Light(new DirectionalLightSource(1e9)));

            scene.root.addChild(quadNode).addChild(cameraNode).addChild(lightNode);
            scene.update(0);

            renderer.render(new RenderView(scene, camera));

            const image = await readCanvasImage(canvasContext);
            const pixelOffset = 4 * (CANVAS_SIZE * CANVAS_SIZE / 2 + CANVAS_SIZE / 2);

            assertArrayClose([...image.pixels.subarray(pixelOffset, pixelOffset + 4)], [255, 255, 255, 255]);
        });

        it('draws a standard material in black where the light comes from the side opposite the camera', async () => {
            const canvasSize = CANVAS_SIZE + 1;
            const canvasContext = renderDevice.createCanvasContext(createFakeCanvas(canvasSize, canvasSize));
            const renderer = new Renderer(renderDevice, canvasContext);

            const scene = new Scene();
            const quadNode = new SceneNode();
            const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
            const cameraNode = new SceneNode();

            quadNode.addComponent(new Mesh(createTwoSidedQuadGeometry(Z_AXIS), new StandardMaterial()));
            cameraNode.addComponent(camera);
            cameraNode.transform.position.set(0, 0, 1);

            scene.root.addChild(quadNode).addChild(cameraNode);
            appendUnitLight(scene, camera).transform.rotation.set(1, 0, 0, 0);
            scene.update(0);

            renderer.render(new RenderView(scene, camera));

            const image = await readCanvasImage(canvasContext);
            const pixelOffset = 4 * (canvasSize * canvasSize - 1) / 2;

            assertArrayClose([...image.pixels.subarray(pixelOffset, pixelOffset + 4)], [0, 0, 0, 255]);
        });

        it('draws a standard material in black when a scale of 0 removes its normal', async () => {
            const { renderer, canvasContext } = createSubject();

            const scene = new Scene();
            const quadNode = new SceneNode();
            const camera = new Camera(new PerspectiveProjection(degreesToRadians(60), 0.1, 10));
            const cameraNode = new SceneNode();

            quadNode.addComponent(new Mesh(createTwoSidedQuadGeometry(X_AXIS), new StandardMaterial()));
            quadNode.transform.scale.set(1, 1, 0);
            cameraNode.addComponent(camera);
            cameraNode.transform.position.set(0, 0, 1);

            scene.root.addChild(quadNode).addChild(cameraNode);
            appendUnitLight(scene, camera);
            scene.update(0);

            renderer.render(new RenderView(scene, camera));

            const image = await readCanvasImage(canvasContext);

            assertArrayClose([...image.pixels.subarray(0, 4)], [0, 0, 0, 255]);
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
