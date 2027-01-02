import assert from 'node:assert/strict';

import {
    after,
    afterEach,
    before,
    describe,
    it,
} from 'node:test';

import { RenderDevice } from '../gpu/index.ts';

import { Scene, SceneNode } from '../scene/index.ts';

import { Camera, PerspectiveProjection } from '../cameras/index.ts';

import {
    Geometry,
    VertexAttribute,
    VertexAttributeName,
    VertexFormat,
} from '../geometry/index.ts';

import { Texture } from '../textures/index.ts';

import {
    NormalMaterial,
    StandardMaterial,
    type Material,
} from '../materials/index.ts';

import { Mesh } from '../meshes/index.ts';

import { RenderView } from './render-view.ts';
import { Renderer } from './renderer.ts';
import { getToneMapperShader } from './tone-mapper-shaders.ts';
import { ToneMapper } from './tone-mapper.ts';

const PREFERRED_CANVAS_FORMAT = 'rgba8unorm';
const MAX_TEXTURE_DIMENSION = 8192;

const HDR_TEXTURE_FORMAT = 'rgba16float';
const DEPTH_TEXTURE_FORMAT = 'depth32float';

const BUFFER_USAGE = Object.freeze({ COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128 });

interface FakeTexture {
    width: number;
    height: number;
    depthOrArrayLayers: number;
    dimension: GPUTextureDimension;
    format: GPUTextureFormat;
    usage: number;
    sampleCount: number;
    mipLevelCount: number;
    destroyCount: number;
    createView(): object;
    destroy(): void;
}

interface FakeBuffer {
    size: number;
    usage: number;
    destroyCount: number;
    getMappedRange(): ArrayBuffer;
    unmap(): void;
    destroy(): void;
}

interface FakeShaderModule {
    code: string;
}

interface FakePassCall {
    renderPassIndex: number;
    method: string;
    arguments: unknown[];
}

interface FakeCanvas {
    width: number;
    height: number;
}

function settle() {
    return new Promise((resolve) => {
        setImmediate(resolve);
    });
}

function stubNavigatorGPU(gpu: object) {
    Object.defineProperty(navigator, 'gpu', { configurable: true, value: gpu });
}

function createFakeDevice() {
    const textures: FakeTexture[] = [];
    const buffers: FakeBuffer[] = [];
    const renderPipelines: object[] = [];
    const renderPipelineDescriptors: GPURenderPipelineDescriptor[] = [];
    const renderPassDescriptors: GPURenderPassDescriptor[] = [];
    const passCalls: FakePassCall[] = [];
    const submissions: object[][] = [];
    const destructions: object[] = [];

    let resolveLost: (info: GPUDeviceLostInfo) => void = () => {};

    const lost = new Promise<GPUDeviceLostInfo>((resolve) => {
        resolveLost = resolve;
    });

    function createTexture(descriptor: GPUTextureDescriptor) {
        const [width = 0, height = 1, depthOrArrayLayers = 1] = descriptor.size as number[];
        const view = {};

        const texture: FakeTexture = {
            width,
            height,
            depthOrArrayLayers,
            dimension: descriptor.dimension ?? '2d',
            format: descriptor.format,
            usage: descriptor.usage,
            sampleCount: descriptor.sampleCount ?? 1,
            mipLevelCount: descriptor.mipLevelCount ?? 1,
            destroyCount: 0,
            createView() {
                return view;
            },
            destroy() {
                texture.destroyCount++;
            },
        };

        textures.push(texture);

        return texture;
    }

    function createBuffer(descriptor: GPUBufferDescriptor) {
        const mappedRange = new ArrayBuffer(descriptor.size);

        const buffer: FakeBuffer = {
            size: descriptor.size,
            usage: descriptor.usage,
            destroyCount: 0,
            getMappedRange: () => mappedRange,
            unmap: () => {},
            destroy() {
                buffer.destroyCount++;
            },
        };

        buffers.push(buffer);

        return buffer;
    }

    function createShaderModule(descriptor: GPUShaderModuleDescriptor) {
        return { code: descriptor.code, getCompilationInfo: async () => ({ messages: [] }) };
    }

    function createRenderPipeline(descriptor: GPURenderPipelineDescriptor) {
        const renderPipeline = {};

        renderPipelines.push(renderPipeline);
        renderPipelineDescriptors.push(descriptor);

        return renderPipeline;
    }

    function beginRenderPass(descriptor: GPURenderPassDescriptor) {
        const renderPassIndex = renderPassDescriptors.length;

        function recordPassCall(method: string) {
            return (...callArguments: unknown[]) => {
                passCalls.push({ renderPassIndex, method, arguments: callArguments });
            };
        }

        renderPassDescriptors.push(descriptor);

        return {
            setBindGroup: recordPassCall('setBindGroup'),
            setPipeline: recordPassCall('setPipeline'),
            setVertexBuffer: recordPassCall('setVertexBuffer'),
            setIndexBuffer: recordPassCall('setIndexBuffer'),
            draw: recordPassCall('draw'),
            drawIndexed: recordPassCall('drawIndexed'),
            end: recordPassCall('end'),
        };
    }

    function createCommandEncoder() {
        return { beginRenderPass, finish: () => ({}) };
    }

    function submit(commandBuffers: object[]) {
        submissions.push(commandBuffers);
    }

    const gpuDevice = {
        limits: { maxTextureDimension2D: MAX_TEXTURE_DIMENSION },
        lost,
        queue: { writeBuffer: () => {}, writeTexture: () => {}, submit },
        addEventListener: () => {},
        createTexture,
        createBuffer,
        createSampler: () => ({}),
        createShaderModule,
        createBindGroupLayout: () => ({}),
        createBindGroup: () => ({}),
        createPipelineLayout: () => ({}),
        createRenderPipeline,
        createCommandEncoder,
        destroy: () => {
            destructions.push(gpuDevice);
        },
    } as unknown as GPUDevice;

    function loseDevice(reason: string) {
        resolveLost({ reason, message: 'lost' } as GPUDeviceLostInfo);
    }

    return {
        gpuDevice,
        textures,
        buffers,
        renderPipelines,
        renderPipelineDescriptors,
        renderPassDescriptors,
        passCalls,
        submissions,
        destructions,
        loseDevice,
    };
}

function createSubject(canvasWidth = 800, canvasHeight = 600) {
    const fakeDevice = createFakeDevice();
    const canvas: FakeCanvas = { width: canvasWidth, height: canvasHeight };
    const canvasView = {};

    const canvasContext = {
        canvas,
        getCurrentTexture: () => ({ createView: () => canvasView }),
    } as unknown as GPUCanvasContext;

    const renderer = new Renderer(new RenderDevice(fakeDevice.gpuDevice, PREFERRED_CANVAS_FORMAT), canvasContext);

    return {
        renderer,
        canvas,
        canvasView,
        ...fakeDevice,
    };
}

function createCamera() {
    const camera = new Camera(new PerspectiveProjection(1, 0.1, 100));
    const cameraNode = new SceneNode();

    cameraNode.addComponent(camera);

    return camera;
}

function createTriangleGeometry() {
    return new Geometry()
        .setAttribute(
            VertexAttributeName.POSITION,
            new VertexAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], VertexFormat.FLOAT32X3),
        )
        .setAttribute(
            VertexAttributeName.NORMAL,
            new VertexAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], VertexFormat.FLOAT32X3),
        )
        .setIndices(new Uint16Array([0, 1, 2, 2, 1, 0]));
}

function createFlatGeometry() {
    return new Geometry()
        .setAttribute(
            VertexAttributeName.POSITION,
            new VertexAttribute([0, 0, 1, 0, 0, 1], VertexFormat.FLOAT32X2),
        )
        .setAttribute(
            VertexAttributeName.NORMAL,
            new VertexAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], VertexFormat.FLOAT32X3),
        );
}

function appendMesh(scene: Scene, geometry: Geometry, material: Material) {
    const node = new SceneNode();

    node.addComponent(new Mesh(geometry, material));
    scene.root.addChild(node);
}

function findLiveBuffersWithUsage(buffers: FakeBuffer[], usage: number) {
    return buffers.filter((buffer) => (buffer.usage & usage) !== 0 && buffer.destroyCount === 0);
}

function findLiveTextures(textures: FakeTexture[], format: GPUTextureFormat, sampleCount: number) {
    return textures.filter((texture) => {
        return texture.format === format && texture.sampleCount === sampleCount && texture.destroyCount === 0;
    });
}

function findPassCallArguments(passCalls: FakePassCall[], method: string) {
    return passCalls.filter((passCall) => passCall.method === method).map((passCall) => passCall.arguments);
}

function findRenderPassCalls(passCalls: FakePassCall[], renderPassIndex: number) {
    return passCalls.filter((passCall) => passCall.renderPassIndex === renderPassIndex);
}

function readColorAttachment(renderPassDescriptor: GPURenderPassDescriptor) {
    const [colorAttachment = null] = [...renderPassDescriptor.colorAttachments];

    assert.ok(colorAttachment);

    return colorAttachment;
}

function readShaderModuleCode(shaderModule: GPUShaderModule) {
    return (shaderModule as unknown as FakeShaderModule).code;
}

describe('Renderer', () => {
    before(() => {
        Object.assign(globalThis, {
            GPUBufferUsage: BUFFER_USAGE,
            GPUShaderStage: { VERTEX: 1, FRAGMENT: 2 },
            GPUTextureUsage: { COPY_DST: 2, TEXTURE_BINDING: 4, RENDER_ATTACHMENT: 16 },
        });
    });

    after(() => {
        Reflect.deleteProperty(globalThis, 'GPUBufferUsage');
        Reflect.deleteProperty(globalThis, 'GPUShaderStage');
        Reflect.deleteProperty(globalThis, 'GPUTextureUsage');
    });

    describe('create()', () => {
        afterEach(() => {
            Reflect.deleteProperty(navigator, 'gpu');
        });

        it('creates a renderer whose canvas context uses the preferred format', async () => {
            const { gpuDevice } = createFakeDevice();
            const configurations: unknown[] = [];
            const canvas = { width: 800, height: 600, getContext: () => context };
            const context = {
                canvas,
                configure: (configuration: unknown) => {
                    configurations.push(configuration);
                },
            };

            stubNavigatorGPU({
                getPreferredCanvasFormat: () => PREFERRED_CANVAS_FORMAT,
                requestAdapter: async () => ({ requestDevice: async () => gpuDevice }),
            });

            const renderer = await Renderer.create(canvas as unknown as HTMLCanvasElement);

            assert.ok(renderer instanceof Renderer);
            assert.deepEqual(configurations, [
                { format: PREFERRED_CANVAS_FORMAT, viewFormats: ['rgba8unorm-srgb'], device: gpuDevice },
            ]);
        });

        it('rejects in an environment without WebGPU', async () => {
            const canvas = { width: 800, height: 600, getContext: () => null };

            await assert.rejects(() => Renderer.create(canvas as unknown as HTMLCanvasElement), {
                name: 'Error',
                message: /^RenderDevice\.create: /,
            });
        });

        it('rejects for a canvas that provides no WebGPU context', async () => {
            const { gpuDevice } = createFakeDevice();
            const canvas = { width: 800, height: 600, getContext: () => null };

            stubNavigatorGPU({
                getPreferredCanvasFormat: () => PREFERRED_CANVAS_FORMAT,
                requestAdapter: async () => ({ requestDevice: async () => gpuDevice }),
            });

            await assert.rejects(() => Renderer.create(canvas as unknown as HTMLCanvasElement), {
                name: 'Error',
                message: /^RenderDevice\.createCanvasContext: /,
            });
        });
    });

    describe('maxCanvasSizePerDimension', () => {
        it('exposes the largest texture dimension of the device', () => {
            const { renderer } = createSubject();

            assert.equal(renderer.maxCanvasSizePerDimension, MAX_TEXTURE_DIMENSION);
        });

        it('throws on assignment', () => {
            const { renderer } = createSubject();

            assert.throws(() => Object.assign(renderer, { maxCanvasSizePerDimension: 1 }), TypeError);
        });
    });

    describe('addEventListener()', () => {
        it('reports an unexpected loss of the device', async () => {
            const { renderer, loseDevice } = createSubject();
            const reasons: string[] = [];

            renderer.addEventListener('devicelost', (event) => {
                reasons.push(event.detail.reason);
            });

            loseDevice('unknown');
            await settle();

            assert.deepEqual(reasons, ['unknown']);
        });
    });

    describe('removeEventListener()', () => {
        it('stops the delivery of events to the listener', async () => {
            const { renderer, loseDevice } = createSubject();
            const reasons: string[] = [];

            function listener(event: CustomEvent<GPUDeviceLostInfo>) {
                reasons.push(event.detail.reason);
            }

            renderer.addEventListener('devicelost', listener);
            renderer.removeEventListener('devicelost', listener);

            loseDevice('unknown');
            await settle();

            assert.deepEqual(reasons, []);
        });
    });

    describe('render()', () => {
        it('submits a main pass that resolves into the HDR texture and a tone mapping pass into the canvas', () => {
            const { renderer, canvasView, textures, renderPassDescriptors, submissions } = createSubject();

            renderer.render(new RenderView(new Scene(), createCamera()));

            const [mainRenderPassDescriptor, toneMappingRenderPassDescriptor] = renderPassDescriptors;
            const [msaaTexture] = findLiveTextures(textures, HDR_TEXTURE_FORMAT, 4);
            const [hdrTexture] = findLiveTextures(textures, HDR_TEXTURE_FORMAT, 1);
            const [depthTexture] = findLiveTextures(textures, DEPTH_TEXTURE_FORMAT, 4);
            const depthStencilAttachment = mainRenderPassDescriptor.depthStencilAttachment ?? null;

            assert.equal(renderPassDescriptors.length, 2);
            assert.equal(readColorAttachment(mainRenderPassDescriptor).view, msaaTexture.createView());
            assert.equal(readColorAttachment(mainRenderPassDescriptor).resolveTarget, hdrTexture.createView());
            assert.ok(depthStencilAttachment);
            assert.equal(depthStencilAttachment.view, depthTexture.createView());
            assert.equal(readColorAttachment(toneMappingRenderPassDescriptor).view, canvasView);
            assert.equal(toneMappingRenderPassDescriptor.depthStencilAttachment ?? null, null);
            assert.equal(submissions.length, 1);
        });

        it('creates the MSAA, HDR, and depth textures at the size of the canvas', () => {
            const { renderer, textures } = createSubject(800, 600);

            renderer.render(new RenderView(new Scene(), createCamera()));

            const msaaTextures = findLiveTextures(textures, HDR_TEXTURE_FORMAT, 4);
            const hdrTextures = findLiveTextures(textures, HDR_TEXTURE_FORMAT, 1);
            const depthTextures = findLiveTextures(textures, DEPTH_TEXTURE_FORMAT, 4);

            assert.equal(msaaTextures.length, 1);
            assert.equal(msaaTextures[0].width, 800);
            assert.equal(msaaTextures[0].height, 600);
            assert.equal(hdrTextures.length, 1);
            assert.equal(hdrTextures[0].width, 800);
            assert.equal(hdrTextures[0].height, 600);
            assert.equal(depthTextures.length, 1);
            assert.equal(depthTextures[0].width, 800);
            assert.equal(depthTextures[0].height, 600);
        });

        it('keeps the textures while the size of the canvas is unchanged', () => {
            const { renderer, textures } = createSubject();

            renderer.render(new RenderView(new Scene(), createCamera()));

            const textureCount = textures.length;

            renderer.render(new RenderView(new Scene(), createCamera()));

            assert.equal(textures.length, textureCount);
        });

        it('renders into new textures after a change of the size of the canvas', () => {
            const { renderer, canvas, textures, renderPassDescriptors } = createSubject(800, 600);

            renderer.render(new RenderView(new Scene(), createCamera()));

            canvas.width = 1024;
            canvas.height = 768;
            renderer.render(new RenderView(new Scene(), createCamera()));

            const mainRenderPassDescriptor = renderPassDescriptors[2];
            const [msaaTexture] = findLiveTextures(textures, HDR_TEXTURE_FORMAT, 4);
            const [hdrTexture] = findLiveTextures(textures, HDR_TEXTURE_FORMAT, 1);
            const [depthTexture] = findLiveTextures(textures, DEPTH_TEXTURE_FORMAT, 4);
            const depthStencilAttachment = mainRenderPassDescriptor.depthStencilAttachment ?? null;

            assert.equal(msaaTexture.width, 1024);
            assert.equal(msaaTexture.height, 768);
            assert.equal(hdrTexture.width, 1024);
            assert.equal(hdrTexture.height, 768);
            assert.equal(depthTexture.width, 1024);
            assert.equal(depthTexture.height, 768);
            assert.equal(readColorAttachment(mainRenderPassDescriptor).view, msaaTexture.createView());
            assert.equal(readColorAttachment(mainRenderPassDescriptor).resolveTarget, hdrTexture.createView());
            assert.ok(depthStencilAttachment);
            assert.equal(depthStencilAttachment.view, depthTexture.createView());
        });

        it('leaves the canvas and the textures unchanged for a canvas without area', () => {
            const { renderer, canvas, textures, submissions } = createSubject(800, 600);

            canvas.width = 0;

            const textureCount = textures.length;

            renderer.render(new RenderView(new Scene(), createCamera()));

            assert.equal(textures.length, textureCount);
            assert.equal(submissions.length, 0);
        });

        it('returns without any work after a loss of the device', async () => {
            const { renderer, canvas, textures, submissions, loseDevice } = createSubject(800, 600);

            loseDevice('unknown');
            await settle();

            canvas.width = 1024;

            const textureCount = textures.length;

            renderer.render(new RenderView(new Scene(), createCamera()));

            assert.equal(textures.length, textureCount);
            assert.equal(submissions.length, 0);
        });

        it('maps the colors of the frame with the tone mapper of the render view', () => {
            const { renderer, renderPipelines, renderPipelineDescriptors, passCalls } = createSubject();
            const renderView = new RenderView(new Scene(), createCamera()).setToneMapper(ToneMapper.AGX);
            const toneMapperShaderCode = getToneMapperShader(ToneMapper.AGX).code;

            renderer.render(renderView);

            const renderPipelineIndex = renderPipelineDescriptors.findIndex((renderPipelineDescriptor) => {
                return readShaderModuleCode(renderPipelineDescriptor.vertex.module) === toneMapperShaderCode;
            });

            const toneMappingPassCalls = findRenderPassCalls(passCalls, 1);

            assert.notEqual(renderPipelineIndex, -1);
            assert.deepEqual(findPassCallArguments(toneMappingPassCalls, 'setPipeline'), [
                [renderPipelines[renderPipelineIndex]],
            ]);
        });

        it('throws after destroy()', () => {
            const { renderer } = createSubject();

            renderer.destroy();

            assert.throws(() => renderer.render(new RenderView(new Scene(), createCamera())), {
                name: 'Error',
                message: /^Renderer\.render: expected an active renderer, /,
            });
        });

        it('throws for a camera that is not attached to a node', () => {
            const { renderer } = createSubject();
            const camera = new Camera(new PerspectiveProjection(1, 0.1, 100));

            assert.throws(() => renderer.render(new RenderView(new Scene(), camera)), {
                name: 'Error',
                message: /^Camera\.computeViewMatrixInto: expected a camera attached to a node, /,
            });
        });

        it('throws for a geometry that lacks an attribute that the shader requires', () => {
            const { renderer } = createSubject();
            const scene = new Scene();
            const geometry = new Geometry().setAttribute(
                VertexAttributeName.POSITION,
                new VertexAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], VertexFormat.FLOAT32X3),
            );

            appendMesh(scene, geometry, new NormalMaterial());

            assert.throws(() => renderer.render(new RenderView(scene, createCamera())), {
                name: 'Error',
                message: /^RendererPreparePhase\.execute: expected a geometry with the attribute NORMAL, /,
            });
        });

        it('throws for a textured material on a geometry without texture coordinates', () => {
            const { renderer } = createSubject();
            const scene = new Scene();

            appendMesh(scene, createTriangleGeometry(), new StandardMaterial().setBaseColorTexture(new Texture()));

            assert.throws(() => renderer.render(new RenderView(scene, createCamera())), {
                name: 'Error',
                message: /^RendererPreparePhase\.execute: expected a geometry with the attribute UV, /,
            });
        });

        it('throws for a texture whose image bitmap is closed before its upload', () => {
            const { renderer } = createSubject();
            const scene = new Scene();
            const imageBitmap = { width: 4, height: 2 };
            const texture = new Texture().setFromImageBitmap(imageBitmap as ImageBitmap);

            const geometry = createTriangleGeometry().setAttribute(
                VertexAttributeName.UV,
                new VertexAttribute([0, 0, 1, 0, 0, 1], VertexFormat.FLOAT32X2),
            );

            appendMesh(scene, geometry, new StandardMaterial().setBaseColorTexture(texture));

            imageBitmap.width = 0;
            imageBitmap.height = 0;

            assert.throws(() => renderer.render(new RenderView(scene, createCamera())), {
                name: 'Error',
                message: /: expected an open image bitmap, received a closed image bitmap\.$/,
            });
        });

        it('draws each mesh of the scene, with the meshes of one pipeline together', () => {
            const { renderer, renderPipelines, passCalls } = createSubject();
            const scene = new Scene();

            appendMesh(scene, createTriangleGeometry(), new NormalMaterial());
            appendMesh(scene, createFlatGeometry(), new NormalMaterial());
            appendMesh(scene, createTriangleGeometry(), new NormalMaterial());
            renderer.render(new RenderView(scene, createCamera()));

            const mainPassCalls = findRenderPassCalls(passCalls, 0);
            const drawCalls = mainPassCalls.filter((passCall) => passCall.method.startsWith('draw'));

            assert.deepEqual(findPassCallArguments(mainPassCalls, 'setPipeline'), [
                [renderPipelines[0]],
                [renderPipelines[1]],
            ]);

            assert.deepEqual(drawCalls, [
                { renderPassIndex: 0, method: 'drawIndexed', arguments: [6, 1, 0, 0, 0] },
                { renderPassIndex: 0, method: 'drawIndexed', arguments: [6, 1, 0, 0, 2] },
                { renderPassIndex: 0, method: 'draw', arguments: [3, 1, 0, 1] },
            ]);
        });

        it('draws every mesh of a shared geometry and sets its index buffer once', () => {
            const { renderer, buffers, passCalls } = createSubject();
            const geometry = createTriangleGeometry();
            const scene = new Scene();

            appendMesh(scene, geometry, new NormalMaterial());
            appendMesh(scene, geometry, new NormalMaterial());
            renderer.render(new RenderView(scene, createCamera()));

            const indexBuffers = findLiveBuffersWithUsage(buffers, BUFFER_USAGE.INDEX);

            assert.equal(indexBuffers.length, 1);

            assert.deepEqual(findPassCallArguments(passCalls, 'setIndexBuffer'), [[indexBuffers[0], 'uint16']]);
            assert.deepEqual(findPassCallArguments(passCalls, 'drawIndexed'), [
                [6, 1, 0, 0, 0],
                [6, 1, 0, 0, 1],
            ]);
        });
    });

    describe('destroy()', () => {
        it('destroys the device', () => {
            const { renderer, destructions } = createSubject();

            renderer.destroy();

            assert.equal(destructions.length, 1);
        });
    });
});
