import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { RenderDevice } from '../gpu/index.ts';

import { RendererRenderPhase } from './renderer-render-phase.ts';

import type { RenderFrameResources, RenderFrameDrawList } from './types.ts';

const PREFERRED_CANVAS_FORMAT = 'rgba8unorm';

interface FakeRenderPass {
    colorView: unknown;
    colorLoadOp: GPULoadOp;
    colorClearValue: unknown;
    depthView: unknown;
    depthLoadOp: unknown;
    depthClearValue: unknown;
    commands: string[];
}

interface FakeLabeled {
    label: string;
}

interface FakeBatchRecordOptions {
    renderPipeline: string;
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
                    colorLoadOp: colorAttachment.loadOp,
                    colorClearValue: colorAttachment.clearValue ?? null,
                    depthView: null,
                    depthLoadOp: null,
                    depthClearValue: null,
                    commands,
                };

                if (depthStencilAttachment !== null) {
                    renderPass.depthView = depthStencilAttachment.view;
                    renderPass.depthLoadOp = depthStencilAttachment.depthLoadOp ?? null;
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

        if (options.indexBuffer !== null) {
            indexBuffer = findOrCreateLabeled<GPUBuffer>(options.indexBuffer);
            indexFormat = 'uint16';
        }

        return {
            renderPipeline: findOrCreateLabeled<GPURenderPipeline>(options.renderPipeline),
            vertexBuffers: options.vertexBuffers.map((label) => findOrCreateLabeled<GPUBuffer>(label)),
            indexBuffer,
            indexFormat,
            drawCount: options.drawCount,
        };
    });

    const frameResources: RenderFrameResources = {
        hdrTextureView: findOrCreateLabeled<GPUTextureView>('hdrTextureView'),
        hdrTextureBindGroup: findOrCreateLabeled<GPUBindGroup>('hdrTextureBindGroup'),
        depthTextureView: findOrCreateLabeled<GPUTextureView>('depthTextureView'),
        cameraBindGroup: findOrCreateLabeled<GPUBindGroup>('cameraBindGroup'),
        meshBindGroup: findOrCreateLabeled<GPUBindGroup>('meshBindGroup'),
        batchRecords,
        toneMappingRenderPipeline: findOrCreateLabeled<GPURenderPipeline>('toneMappingRenderPipeline'),
    };

    return frameResources;
}

function createFrameDrawList(drawIndexToMeshIndex: number[], drawIndexToBatchIndex: number[]) {
    const frameDrawList: RenderFrameDrawList = {
        drawCount: drawIndexToMeshIndex.length,
        drawIndexToMeshIndex,
        drawIndexToBatchIndex,
    };

    return frameDrawList;
}

describe('RendererRenderPhase', () => {
    describe('execute()', () => {
        it('submits one command buffer with the main pass and the tone mapping pass for each call', () => {
            const { renderPhase, renderPasses, submissions } = createSubject();

            renderPhase.execute(createFrameResources([]), createFrameDrawList([], []));
            renderPhase.execute(createFrameResources([]), createFrameDrawList([], []));

            assert.equal(renderPasses.length, 4);
            assert.equal(submissions.length, 2);
            assert.equal(submissions[0].length, 1);
        });

        it('draws the main pass into the HDR texture and the depth texture of the frame resources', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResources = createFrameResources([]);

            renderPhase.execute(frameResources, createFrameDrawList([], []));

            assert.equal(renderPasses[0].colorView, frameResources.hdrTextureView);
            assert.equal(renderPasses[0].depthView, frameResources.depthTextureView);
        });

        it('clears the HDR texture to white and the depth to 0 in the main pass', () => {
            const { renderPhase, renderPasses } = createSubject();

            renderPhase.execute(createFrameResources([]), createFrameDrawList([], []));

            assert.equal(renderPasses[0].colorLoadOp, 'clear');
            assert.deepEqual(renderPasses[0].colorClearValue, [1, 1, 1, 1]);
            assert.equal(renderPasses[0].depthLoadOp, 'clear');
            assert.equal(renderPasses[0].depthClearValue, 0);
        });

        it('takes the views of the textures from the frame resources of each frame', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResourcesA = createFrameResources([]);
            const frameResourcesB = createFrameResources([]);

            renderPhase.execute(frameResourcesA, createFrameDrawList([], []));
            renderPhase.execute(frameResourcesB, createFrameDrawList([], []));

            assert.equal(renderPasses[2].colorView, frameResourcesB.hdrTextureView);
            assert.equal(renderPasses[2].depthView, frameResourcesB.depthTextureView);
        });

        it('draws the tone mapping pass into a view of the texture of the canvas in the -srgb format', () => {
            const { renderPhase, renderPasses, canvasTextureViews, canvasTextureViewDescriptors } = createSubject();

            renderPhase.execute(createFrameResources([]), createFrameDrawList([], []));

            assert.equal(renderPasses[1].colorView, canvasTextureViews[0]);
            assert.equal(renderPasses[1].colorLoadOp, 'clear');
            assert.equal(renderPasses[1].depthView, null);
            assert.deepEqual(canvasTextureViewDescriptors, [{ format: 'rgba8unorm-srgb' }]);
        });

        it('takes a new texture of the canvas in each frame', () => {
            const { renderPhase, renderPasses, canvasTextureViews } = createSubject();

            renderPhase.execute(createFrameResources([]), createFrameDrawList([], []));
            renderPhase.execute(createFrameResources([]), createFrameDrawList([], []));

            assert.equal(renderPasses[3].colorView, canvasTextureViews[1]);
            assert.notEqual(renderPasses[3].colorView, renderPasses[1].colorView);
        });

        it('draws one triangle with the tone mapping pipeline and the bind group of the HDR texture', () => {
            const { renderPhase, renderPasses } = createSubject();

            renderPhase.execute(createFrameResources([]), createFrameDrawList([], []));

            assert.deepEqual(renderPasses[1].commands, [
                'setBindGroup 0 hdrTextureBindGroup',
                'setPipeline toneMappingRenderPipeline',
                'draw 3',
                'end',
            ]);
        });

        it('sets the bind groups of the camera and of the meshes once for an empty frame draw list', () => {
            const { renderPhase, renderPasses } = createSubject();

            renderPhase.execute(createFrameResources([]), createFrameDrawList([], []));

            assert.deepEqual(renderPasses[0].commands, [
                'setBindGroup 0 cameraBindGroup',
                'setBindGroup 1 meshBindGroup',
                'end',
            ]);
        });

        it('draws a geometry without indices by its vertices, with the index of the mesh as the first instance', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResources = createFrameResources([
                {
                    renderPipeline: 'renderPipelineA',
                    vertexBuffers: ['positionBufferA'],
                    indexBuffer: null,
                    drawCount: 3,
                },
            ]);

            renderPhase.execute(frameResources, createFrameDrawList([5], [0]));

            assert.deepEqual(renderPasses[0].commands.slice(2), [
                'setPipeline renderPipelineA',
                'setVertexBuffer 0 positionBufferA',
                'draw 3 1 0 5',
                'end',
            ]);
        });

        it('draws a geometry with indices by its indices, with the index of the mesh as the first instance', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResources = createFrameResources([
                {
                    renderPipeline: 'renderPipelineA',
                    vertexBuffers: ['positionBufferA'],
                    indexBuffer: 'indexBufferA',
                    drawCount: 36,
                },
            ]);

            renderPhase.execute(frameResources, createFrameDrawList([5], [0]));

            assert.deepEqual(renderPasses[0].commands.slice(2), [
                'setPipeline renderPipelineA',
                'setVertexBuffer 0 positionBufferA',
                'setIndexBuffer indexBufferA uint16',
                'drawIndexed 36 1 0 0 5',
                'end',
            ]);
        });

        it('draws every mesh of a batch with indices and sets its buffers once', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResources = createFrameResources([
                {
                    renderPipeline: 'renderPipelineA',
                    vertexBuffers: ['positionBufferA'],
                    indexBuffer: 'indexBufferA',
                    drawCount: 36,
                },
            ]);

            renderPhase.execute(frameResources, createFrameDrawList([0, 2], [0, 0]));

            assert.deepEqual(renderPasses[0].commands.slice(2), [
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

            renderPhase.execute(frameResources, createFrameDrawList([0, 1, 2], [0, 1, 2]));

            assert.deepEqual(renderPasses[0].commands.slice(2), [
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

            renderPhase.execute(frameResources, createFrameDrawList([0, 1], [0, 1]));

            assert.deepEqual(renderPasses[0].commands.slice(2), [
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

            renderPhase.execute(frameResources, createFrameDrawList([0, 1, 2], [0, 1, 2]));

            assert.deepEqual(renderPasses[0].commands.slice(2), [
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

        it('sets the render pipeline and the buffers again in the next frame', () => {
            const { renderPhase, renderPasses } = createSubject();
            const frameResources = createFrameResources([
                {
                    renderPipeline: 'renderPipelineA',
                    vertexBuffers: ['positionBufferA'],
                    indexBuffer: 'indexBufferA',
                    drawCount: 36,
                },
            ]);
            const frameDrawList = createFrameDrawList([0], [0]);

            renderPhase.execute(frameResources, frameDrawList);
            renderPhase.execute(frameResources, frameDrawList);

            assert.deepEqual(renderPasses[2].commands, renderPasses[0].commands);
        });
    });
});
