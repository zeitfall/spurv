import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Color } from '../math/index.ts';

import { RenderDevice } from '../gpu/index.ts';

import { RendererRenderPhase } from './renderer-render-phase.ts';
import { ToneMapper } from './tone-mapper.ts';

import type {
    RenderFramePacket,
    RenderFrameResources,
    RenderFrameDrawList,
} from './types.ts';

const PREFERRED_CANVAS_FORMAT = 'rgba8unorm';

const SHARED_BIND_GROUP_COUNT = 3;

interface FakeRenderPass {
    colorView: unknown;
    colorResolveTarget: unknown;
    colorLoadOp: GPULoadOp;
    colorStoreOp: GPUStoreOp;
    colorClearValue: unknown;
    depthView: unknown;
    depthLoadOp: unknown;
    depthStoreOp: unknown;
    depthClearValue: unknown;
    commands: string[];
}

interface FakeLabeled {
    label: string;
}

interface FakeBatchRecordOptions {
    renderPipeline: string;
    materialBindGroup?: string;
    vertexBuffers: string[];
    indexBuffer: string | null;
    drawCount: number;
}

function createFakeDevice() {
    const renderPasses: FakeRenderPass[] = [];
    const submissions: unknown[][] = [];

    function createCommandEncoder() {
        const commandBuffer = {};

        return {
            beginRenderPass(descriptor: GPURenderPassDescriptor) {
                const [colorAttachment] = descriptor.colorAttachments as GPURenderPassColorAttachment[];
                const depthStencilAttachment = descriptor.depthStencilAttachment ?? null;
                const commands: string[] = [];

                const renderPass: FakeRenderPass = {
                    colorView: colorAttachment.view,
                    colorResolveTarget: colorAttachment.resolveTarget,
                    colorLoadOp: colorAttachment.loadOp,
                    colorStoreOp: colorAttachment.storeOp,
                    colorClearValue: colorAttachment.clearValue ?? null,
                    depthView: null,
                    depthLoadOp: null,
                    depthStoreOp: null,
                    depthClearValue: null,
                    commands,
                };

                if (depthStencilAttachment !== null) {
                    renderPass.depthView = depthStencilAttachment.view;
                    renderPass.depthLoadOp = depthStencilAttachment.depthLoadOp ?? null;
                    renderPass.depthStoreOp = depthStencilAttachment.depthStoreOp ?? null;
                    renderPass.depthClearValue = depthStencilAttachment.depthClearValue ?? null;
                }

                renderPasses.push(renderPass);

                return {
                    setBindGroup: (index: number, bindGroup: FakeLabeled) => {
                        commands.push(`setBindGroup ${index} ${bindGroup.label}`);
                    },
                    setPipeline: (renderPipeline: FakeLabeled) => {
                        commands.push(`setPipeline ${renderPipeline.label}`);
                    },
                    setVertexBuffer: (slot: number, buffer: FakeLabeled) => {
                        commands.push(`setVertexBuffer ${slot} ${buffer.label}`);
                    },
                    setIndexBuffer: (buffer: FakeLabeled, indexFormat: GPUIndexFormat) => {
                        commands.push(`setIndexBuffer ${buffer.label} ${indexFormat}`);
                    },
                    draw: (...parameters: number[]) => {
                        commands.push(`draw ${parameters.join(' ')}`);
                    },
                    drawIndexed: (...parameters: number[]) => {
                        commands.push(`drawIndexed ${parameters.join(' ')}`);
                    },
                    end: () => {
                        commands.push('end');
                    },
                };
            },
            finish: () => commandBuffer,
        };
    }

    const gpuDevice = {
        lost: new Promise<GPUDeviceLostInfo>(() => {}),
        queue: { submit: (commandBuffers: unknown[]) => submissions.push(commandBuffers) },
        addEventListener: () => {},
        createCommandEncoder,
    } as unknown as GPUDevice;

    return { gpuDevice, renderPasses, submissions };
}

function createFakeCanvasContext() {
    const canvasTextureViews: object[] = [];
    const canvasTextureViewDescriptors: GPUTextureViewDescriptor[] = [];

    const canvasContext = {
        getCurrentTexture: () => ({
            createView: (descriptor: GPUTextureViewDescriptor) => {
                const canvasTextureView = {};

                canvasTextureViews.push(canvasTextureView);
                canvasTextureViewDescriptors.push(descriptor);

                return canvasTextureView;
            },
        }),
    } as unknown as GPUCanvasContext;

    return { canvasContext, canvasTextureViews, canvasTextureViewDescriptors };
}

function createSubject() {
    const fakeDevice = createFakeDevice();
    const fakeCanvasContext = createFakeCanvasContext();
    const renderDevice = new RenderDevice(fakeDevice.gpuDevice, PREFERRED_CANVAS_FORMAT);
    const renderPhase = new RendererRenderPhase(renderDevice, fakeCanvasContext.canvasContext);

    return { renderPhase, ...fakeDevice, ...fakeCanvasContext };
}

function createFramePacket() {
    const framePacket: RenderFramePacket = {
        clearColor: new Color(),
        msaaSampleCount: 1,
        toneMapper: ToneMapper.PBR_NEUTRAL,
        cameraUniformArray: new Float32Array(20),
        instanceCount: 0,
        instanceWorldMatrixArray: new Float32Array(16),
        instanceIndexToBatchIndex: [],
        batches: [],
        ambientLuminance: new Color(),
        directionalLightCount: 0,
        directionalLightArray: new Float32Array(8),
        pointLightCount: 0,
        pointLightArray: new Float32Array(8),
        spotLightCount: 0,
        spotLightArray: new Float32Array(16),
    };

    return framePacket;
}

function createFrameResources(batchRecordOptions: FakeBatchRecordOptions[]) {
    const labeledObjects = new Map<string, FakeLabeled>();

    function findOrCreateLabeled<T>(label: string) {
        let labeled = labeledObjects.get(label) ?? null;

        if (labeled === null) {
            labeled = { label };

            labeledObjects.set(label, labeled);
        }

        return labeled as unknown as T;
    }

    const batchRecords = batchRecordOptions.map((options) => {
        let indexBuffer: GPUBuffer | null = null;
        let indexFormat: GPUIndexFormat | null = null;
        let materialBindGroup: GPUBindGroup | null = null;

        const materialBindGroupLabel = options.materialBindGroup ?? null;

        if (options.indexBuffer !== null) {
            indexBuffer = findOrCreateLabeled<GPUBuffer>(options.indexBuffer);
            indexFormat = 'uint16';
        }

        if (materialBindGroupLabel !== null) {
            materialBindGroup = findOrCreateLabeled<GPUBindGroup>(materialBindGroupLabel);
        }

        return {
            renderPipeline: findOrCreateLabeled<GPURenderPipeline>(options.renderPipeline),
            materialBindGroup,
            vertexBuffers: options.vertexBuffers.map((label) => findOrCreateLabeled<GPUBuffer>(label)),
            indexBuffer,
            indexFormat,
            drawCount: options.drawCount,
        };
    });

    const frameResources: RenderFrameResources = {
        msaaTextureView: null,
        hdrTextureView: findOrCreateLabeled<GPUTextureView>('hdrTextureView'),
        hdrTextureBindGroup: findOrCreateLabeled<GPUBindGroup>('hdrTextureBindGroup'),
        depthTextureView: findOrCreateLabeled<GPUTextureView>('depthTextureView'),
        cameraBindGroup: findOrCreateLabeled<GPUBindGroup>('cameraBindGroup'),
        instanceBindGroup: findOrCreateLabeled<GPUBindGroup>('instanceBindGroup'),
        batchRecords,
        lightsBindGroup: findOrCreateLabeled<GPUBindGroup>('lightsBindGroup'),
        toneMappingRenderPipeline: findOrCreateLabeled<GPURenderPipeline>('toneMappingRenderPipeline'),
    };

    return frameResources;
}

function createFrameDrawList(drawIndexToInstanceIndex: number[], drawIndexToBatchIndex: number[]) {
    const frameDrawList: RenderFrameDrawList = {
        drawCount: drawIndexToInstanceIndex.length,
        drawIndexToInstanceIndex,
        drawIndexToBatchIndex,
    };

    return frameDrawList;
}

describe('RendererRenderPhase', () => {
    describe('execute()', () => {
        it('submits one command buffer with the main pass and the tone mapping pass for each call', () => {
            const { renderPhase, renderPasses, submissions } = createSubject();

            renderPhase.execute(createFramePacket(), createFrameResources([]), createFrameDrawList([], []));
            renderPhase.execute(createFramePacket(), createFrameResources([]), createFrameDrawList([], []));

            assert.equal(renderPasses.length, 4);
            assert.equal(submissions.length, 2);
            assert.equal(submissions[0].length, 1);
        });

        it('draws the main pass into the HDR texture and the depth texture without an MSAA texture', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResources = createFrameResources([]);

            renderPhase.execute(createFramePacket(), frameResources, createFrameDrawList([], []));

            assert.equal(renderPasses[0].colorView, frameResources.hdrTextureView);
            assert.equal(renderPasses[0].colorResolveTarget, undefined);
            assert.equal(renderPasses[0].colorStoreOp, 'store');
            assert.equal(renderPasses[0].depthView, frameResources.depthTextureView);
            assert.equal(renderPasses[0].depthStoreOp, 'discard');
        });

        it('draws the main pass into the MSAA texture and resolves it into the HDR texture', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResources = createFrameResources([]);

            frameResources.msaaTextureView = {} as unknown as GPUTextureView;

            renderPhase.execute(createFramePacket(), frameResources, createFrameDrawList([], []));

            assert.equal(renderPasses[0].colorView, frameResources.msaaTextureView);
            assert.equal(renderPasses[0].colorResolveTarget, frameResources.hdrTextureView);
            assert.equal(renderPasses[0].colorStoreOp, 'discard');
            assert.equal(renderPasses[0].depthView, frameResources.depthTextureView);
            assert.equal(renderPasses[0].depthStoreOp, 'discard');
        });

        it('leaves the resolve target undefined in a frame without an MSAA texture that follows one with it', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResources = createFrameResources([]);

            frameResources.msaaTextureView = {} as unknown as GPUTextureView;
            renderPhase.execute(createFramePacket(), frameResources, createFrameDrawList([], []));

            frameResources.msaaTextureView = null;
            renderPhase.execute(createFramePacket(), frameResources, createFrameDrawList([], []));

            assert.equal(renderPasses[2].colorView, frameResources.hdrTextureView);
            assert.equal(renderPasses[2].colorResolveTarget, undefined);
            assert.equal(renderPasses[2].colorStoreOp, 'store');
        });

        it('clears the color to the opaque clear color and the depth to 0 in the main pass', () => {
            const { renderPhase, renderPasses } = createSubject();
            const framePacket = createFramePacket();

            framePacket.clearColor.set(0.25, 0.5, 0.75);

            renderPhase.execute(framePacket, createFrameResources([]), createFrameDrawList([], []));

            assert.equal(renderPasses[0].colorLoadOp, 'clear');
            assert.deepEqual(renderPasses[0].colorClearValue, [0.25, 0.5, 0.75, 1]);
            assert.equal(renderPasses[0].depthLoadOp, 'clear');
            assert.equal(renderPasses[0].depthClearValue, 0);
        });

        it('takes the views of the textures from the frame resources of each frame', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResourcesA = createFrameResources([]);
            const frameResourcesB = createFrameResources([]);

            renderPhase.execute(createFramePacket(), frameResourcesA, createFrameDrawList([], []));
            renderPhase.execute(createFramePacket(), frameResourcesB, createFrameDrawList([], []));

            assert.equal(renderPasses[2].colorView, frameResourcesB.hdrTextureView);
            assert.equal(renderPasses[2].depthView, frameResourcesB.depthTextureView);
        });

        it('draws the tone mapping pass into a view of the texture of the canvas in the -srgb format', () => {
            const { renderPhase, renderPasses, canvasTextureViews, canvasTextureViewDescriptors } = createSubject();

            renderPhase.execute(createFramePacket(), createFrameResources([]), createFrameDrawList([], []));

            assert.equal(renderPasses[1].colorView, canvasTextureViews[0]);
            assert.equal(renderPasses[1].colorLoadOp, 'clear');
            assert.equal(renderPasses[1].depthView, null);
            assert.deepEqual(canvasTextureViewDescriptors, [{ format: 'rgba8unorm-srgb' }]);
        });

        it('takes a new texture of the canvas in each frame', () => {
            const { renderPhase, renderPasses, canvasTextureViews } = createSubject();

            renderPhase.execute(createFramePacket(), createFrameResources([]), createFrameDrawList([], []));
            renderPhase.execute(createFramePacket(), createFrameResources([]), createFrameDrawList([], []));

            assert.equal(renderPasses[3].colorView, canvasTextureViews[1]);
            assert.notEqual(renderPasses[3].colorView, renderPasses[1].colorView);
        });

        it('draws one triangle with the tone mapping pipeline and the bind group of the HDR texture', () => {
            const { renderPhase, renderPasses } = createSubject();

            renderPhase.execute(createFramePacket(), createFrameResources([]), createFrameDrawList([], []));

            assert.deepEqual(renderPasses[1].commands, [
                'setBindGroup 0 hdrTextureBindGroup',
                'setPipeline toneMappingRenderPipeline',
                'draw 3',
                'end',
            ]);
        });

        it('sets the bind groups of the camera, the instances, and the lights once for an empty draw list', () => {
            const { renderPhase, renderPasses } = createSubject();

            renderPhase.execute(createFramePacket(), createFrameResources([]), createFrameDrawList([], []));

            assert.deepEqual(renderPasses[0].commands, [
                'setBindGroup 0 cameraBindGroup',
                'setBindGroup 1 instanceBindGroup',
                'setBindGroup 3 lightsBindGroup',
                'end',
            ]);
        });

        it('draws a geometry without indices by its vertices at the index of its instance', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResources = createFrameResources([
                {
                    renderPipeline: 'renderPipelineA',
                    vertexBuffers: ['positionBufferA'],
                    indexBuffer: null,
                    drawCount: 3,
                },
            ]);

            renderPhase.execute(createFramePacket(), frameResources, createFrameDrawList([5], [0]));

            assert.deepEqual(renderPasses[0].commands.slice(SHARED_BIND_GROUP_COUNT), [
                'setPipeline renderPipelineA',
                'setVertexBuffer 0 positionBufferA',
                'draw 3 1 0 5',
                'end',
            ]);
        });

        it('draws a geometry with indices by its indices at the index of its instance', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResources = createFrameResources([
                {
                    renderPipeline: 'renderPipelineA',
                    vertexBuffers: ['positionBufferA'],
                    indexBuffer: 'indexBufferA',
                    drawCount: 36,
                },
            ]);

            renderPhase.execute(createFramePacket(), frameResources, createFrameDrawList([5], [0]));

            assert.deepEqual(renderPasses[0].commands.slice(SHARED_BIND_GROUP_COUNT), [
                'setPipeline renderPipelineA',
                'setVertexBuffer 0 positionBufferA',
                'setIndexBuffer indexBufferA uint16',
                'drawIndexed 36 1 0 0 5',
                'end',
            ]);
        });

        it('draws every instance of a batch with indices and sets its buffers once', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResources = createFrameResources([
                {
                    renderPipeline: 'renderPipelineA',
                    vertexBuffers: ['positionBufferA'],
                    indexBuffer: 'indexBufferA',
                    drawCount: 36,
                },
            ]);

            renderPhase.execute(createFramePacket(), frameResources, createFrameDrawList([0, 2], [0, 0]));

            assert.deepEqual(renderPasses[0].commands.slice(SHARED_BIND_GROUP_COUNT), [
                'setPipeline renderPipelineA',
                'setVertexBuffer 0 positionBufferA',
                'setIndexBuffer indexBufferA uint16',
                'drawIndexed 36 1 0 0 0',
                'drawIndexed 36 1 0 0 2',
                'end',
            ]);
        });

        it('sets the render pipeline only when it changes', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResources = createFrameResources([
                {
                    renderPipeline: 'renderPipelineA',
                    vertexBuffers: ['positionBufferA'],
                    indexBuffer: null,
                    drawCount: 3,
                },
                {
                    renderPipeline: 'renderPipelineA',
                    vertexBuffers: ['positionBufferB'],
                    indexBuffer: null,
                    drawCount: 6,
                },
                {
                    renderPipeline: 'renderPipelineB',
                    vertexBuffers: ['positionBufferB'],
                    indexBuffer: null,
                    drawCount: 6,
                },
            ]);

            renderPhase.execute(createFramePacket(), frameResources, createFrameDrawList([0, 1, 2], [0, 1, 2]));

            assert.deepEqual(renderPasses[0].commands.slice(SHARED_BIND_GROUP_COUNT), [
                'setPipeline renderPipelineA',
                'setVertexBuffer 0 positionBufferA',
                'draw 3 1 0 0',
                'setVertexBuffer 0 positionBufferB',
                'draw 6 1 0 1',
                'setPipeline renderPipelineB',
                'draw 6 1 0 2',
                'end',
            ]);
        });

        it('sets the bind group of a material only when it changes, and none for a material without parameters', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResources = createFrameResources([
                {
                    renderPipeline: 'renderPipelineA',
                    materialBindGroup: 'materialBindGroupA',
                    vertexBuffers: [],
                    indexBuffer: null,
                    drawCount: 3,
                },
                {
                    renderPipeline: 'renderPipelineB',
                    vertexBuffers: [],
                    indexBuffer: null,
                    drawCount: 3,
                },
                {
                    renderPipeline: 'renderPipelineA',
                    materialBindGroup: 'materialBindGroupB',
                    vertexBuffers: [],
                    indexBuffer: null,
                    drawCount: 3,
                },
            ]);

            const frameDrawList = createFrameDrawList([0, 1, 2, 3, 4], [0, 0, 1, 0, 2]);

            renderPhase.execute(createFramePacket(), frameResources, frameDrawList);

            const materialCommands = renderPasses[0].commands.filter((command) => {
                return command.startsWith('setBindGroup 2') || command.startsWith('draw');
            });

            assert.deepEqual(materialCommands, [
                'setBindGroup 2 materialBindGroupA',
                'draw 3 1 0 0',
                'draw 3 1 0 1',
                'draw 3 1 0 2',
                'draw 3 1 0 3',
                'setBindGroup 2 materialBindGroupB',
                'draw 3 1 0 4',
            ]);
        });

        it('sets the vertex buffer of a slot only when the buffer of that slot changes', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResources = createFrameResources([
                {
                    renderPipeline: 'renderPipelineA',
                    vertexBuffers: ['positionBufferA', 'normalBuffer'],
                    indexBuffer: null,
                    drawCount: 3,
                },
                {
                    renderPipeline: 'renderPipelineA',
                    vertexBuffers: ['positionBufferB', 'normalBuffer'],
                    indexBuffer: null,
                    drawCount: 3,
                },
            ]);

            renderPhase.execute(createFramePacket(), frameResources, createFrameDrawList([0, 1], [0, 1]));

            assert.deepEqual(renderPasses[0].commands.slice(SHARED_BIND_GROUP_COUNT), [
                'setPipeline renderPipelineA',
                'setVertexBuffer 0 positionBufferA',
                'setVertexBuffer 1 normalBuffer',
                'draw 3 1 0 0',
                'setVertexBuffer 0 positionBufferB',
                'draw 3 1 0 1',
                'end',
            ]);
        });

        it('sets the index buffer only when it changes', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResources = createFrameResources([
                {
                    renderPipeline: 'renderPipelineA',
                    vertexBuffers: ['positionBufferA'],
                    indexBuffer: 'indexBufferA',
                    drawCount: 36,
                },
                {
                    renderPipeline: 'renderPipelineA',
                    vertexBuffers: ['positionBufferA'],
                    indexBuffer: null,
                    drawCount: 24,
                },
                {
                    renderPipeline: 'renderPipelineA',
                    vertexBuffers: ['positionBufferA'],
                    indexBuffer: 'indexBufferB',
                    drawCount: 6,
                },
            ]);

            renderPhase.execute(createFramePacket(), frameResources, createFrameDrawList([0, 1, 2], [0, 1, 2]));

            assert.deepEqual(renderPasses[0].commands.slice(SHARED_BIND_GROUP_COUNT), [
                'setPipeline renderPipelineA',
                'setVertexBuffer 0 positionBufferA',
                'setIndexBuffer indexBufferA uint16',
                'drawIndexed 36 1 0 0 0',
                'draw 24 1 0 1',
                'setIndexBuffer indexBufferB uint16',
                'drawIndexed 6 1 0 0 2',
                'end',
            ]);
        });

        it('sets the render pipeline, the bind group of the material, and the buffers again in the next frame', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResources = createFrameResources([
                {
                    renderPipeline: 'renderPipelineA',
                    materialBindGroup: 'materialBindGroupA',
                    vertexBuffers: ['positionBufferA'],
                    indexBuffer: 'indexBufferA',
                    drawCount: 36,
                },
            ]);
            const frameDrawList = createFrameDrawList([0], [0]);

            renderPhase.execute(createFramePacket(), frameResources, frameDrawList);
            renderPhase.execute(createFramePacket(), frameResources, frameDrawList);

            assert.deepEqual(renderPasses[2].commands, renderPasses[0].commands);
        });
    });
});
