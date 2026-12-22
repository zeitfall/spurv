import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { RenderDevice } from '../gpu/index.ts';

import { getToneMapperShader } from './tone-mapper-shaders.ts';
import { ToneMapper } from './tone-mapper.ts';

import {
    assertArrayClose,
    createFakeCanvas,
    createTestRenderDevice,
} from '../testing/index.ts';

const TEXEL_FORMAT = 'rgba32float';
const BYTES_PER_TEXEL = 16;
const BYTES_PER_ROW_ALIGNMENT = 256;

const TOLERANCE = 1e-5;

const TONE_MAPPERS = Object.freeze(Object.values(ToneMapper));

function readGPUDevice(renderDevice: RenderDevice) {
    const canvasContext = renderDevice.createCanvasContext(createFakeCanvas(1, 1));
    const canvasConfiguration = canvasContext.getConfiguration();

    assert.ok(canvasConfiguration);

    return canvasConfiguration.device;
}

describe('getToneMapperShader()', async () => {
    const renderDevice = await createTestRenderDevice();
    const gpuDevice = readGPUDevice(renderDevice);

    async function renderToneMapping(toneMapper: ToneMapper, width: number, inputTexels: number[]) {
        const height = inputTexels.length / (4 * width);
        const toneMapperShader = getToneMapperShader(toneMapper);
        const shaderModule = renderDevice.createShaderModule(toneMapperShader.code);

        const bindGroupLayout = renderDevice.createBindGroupLayout({
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: { sampleType: 'unfilterable-float' },
                },
            ],
        });

        const renderPipeline = renderDevice.createRenderPipeline({
            layout: renderDevice.createPipelineLayout({ bindGroupLayouts: [bindGroupLayout] }),
            vertex: {
                module: shaderModule,
                entryPoint: toneMapperShader.vertexStageEntryPoint,
            },
            fragment: {
                module: shaderModule,
                entryPoint: toneMapperShader.fragmentStageEntryPoint,
                targets: [{ format: TEXEL_FORMAT }],
            },
        });

        const inputTexture = gpuDevice.createTexture({
            size: [width, height],
            format: TEXEL_FORMAT,
            usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
        });

        const outputTexture = gpuDevice.createTexture({
            size: [width, height],
            format: TEXEL_FORMAT,
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
        });

        const bufferRowLength = BYTES_PER_ROW_ALIGNMENT * Math.ceil(BYTES_PER_TEXEL * width / BYTES_PER_ROW_ALIGNMENT);
        const outputBuffer = gpuDevice.createBuffer({
            size: bufferRowLength * height,
            usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
        });

        const bindGroup = renderDevice.createBindGroup({
            layout: bindGroupLayout,
            entries: [{ binding: 0, resource: inputTexture.createView() }],
        });

        gpuDevice.queue.writeTexture(
            { texture: inputTexture },
            new Float32Array(inputTexels),
            { bytesPerRow: BYTES_PER_TEXEL * width },
            [width, height],
        );

        const commandEncoder = renderDevice.createCommandEncoder();

        const renderPass = commandEncoder.beginRenderPass({
            colorAttachments: [
                {
                    view: outputTexture.createView(),
                    clearValue: [-1, -1, -1, -1],
                    loadOp: 'clear',
                    storeOp: 'store',
                },
            ],
        });

        renderPass.setPipeline(renderPipeline);
        renderPass.setBindGroup(0, bindGroup);
        renderPass.draw(3);
        renderPass.end();

        commandEncoder.copyTextureToBuffer(
            { texture: outputTexture },
            { buffer: outputBuffer, bytesPerRow: bufferRowLength },
            [width, height],
        );

        renderDevice.submitCommandBuffers(commandEncoder.finish());

        await outputBuffer.mapAsync(GPUMapMode.READ);

        const bufferTexels = new Float32Array(outputBuffer.getMappedRange());
        const outputTexels: number[] = [];

        for (let rowIndex = 0; rowIndex < height; rowIndex++) {
            const rowStart = rowIndex * bufferRowLength / Float32Array.BYTES_PER_ELEMENT;

            outputTexels.push(...bufferTexels.subarray(rowStart, rowStart + 4 * width));
        }

        outputBuffer.destroy();
        outputTexture.destroy();
        inputTexture.destroy();

        return outputTexels;
    }

    it('returns a shader that maps each texel of the HDR texture into the texel at the same position', async () => {
        const inputTexels = [
            0.1, 0.3, 0.5, 1,
            0.2, 0.3, 0.5, 1,
            0.3, 0.3, 0.5, 1,
            0.4, 0.3, 0.5, 1,
            0.5, 0.3, 0.5, 1,
            0.6, 0.3, 0.5, 1,
        ];

        const outputTexels = await renderToneMapping(ToneMapper.PBR_NEUTRAL, 3, inputTexels);

        assertArrayClose(outputTexels, [
            0.06, 0.26, 0.46, 1,
            0.16, 0.26, 0.46, 1,
            0.26, 0.26, 0.46, 1,
            0.36, 0.26, 0.46, 1,
            0.46, 0.26, 0.46, 1,
            0.56, 0.26, 0.46, 1,
        ], TOLERANCE);
    });

    it('returns shaders that map black to black', async () => {
        for (const toneMapper of TONE_MAPPERS) {
            const outputTexels = await renderToneMapping(toneMapper, 1, [0, 0, 0, 1]);

            assertArrayClose(outputTexels, [0, 0, 0, 1], TOLERANCE);
        }
    });

    it('returns for PBR_NEUTRAL a shader that maps colors as its specification defines', async () => {
        const inputTexels = [
            0.0625, 0.25, 0.5, 1,
            0.5, 0.5, 0.5, 1,
            1, 1, 1, 1,
            4, 1, 0.25, 1,
            16, 4, 1, 1,
        ];

        const outputTexels = await renderToneMapping(ToneMapper.PBR_NEUTRAL, 5, inputTexels);

        assertArrayClose(outputTexels, [
            0.02441406, 0.2119141, 0.4619141, 1,
            0.46, 0.46, 0.46, 1,
            0.8690909, 0.8690909, 0.8690909, 1,
            0.9832558, 0.4682992, 0.33956, 1,
            0.9962694, 0.7653984, 0.7076807, 1,
        ], TOLERANCE);
    });

    it('returns for ACES a shader that maps colors as its fit defines', async () => {
        const inputTexels = [
            0.0625, 0.25, 0.5, 1,
            0.5, 0.5, 0.5, 1,
            1, 1, 1, 1,
            4, 1, 0.25, 1,
            16, 4, 1, 1,
        ];

        const outputTexels = await renderToneMapping(ToneMapper.ACES, 5, inputTexels);

        assertArrayClose(outputTexels, [
            0.01948439, 0.1656582, 0.3549171, 1,
            0.3743083, 0.3743083, 0.3743046, 1,
            0.6191154, 0.6191154, 0.6191092, 1,
            0.9948911, 0.6633806, 0.3166845, 1,
            1, 0.9240169, 0.773325, 1,
        ], TOLERANCE);
    });

    it('returns for AGX a shader that maps colors as its approximation defines', async () => {
        const inputTexels = [
            0.0625, 0.25, 0.5, 1,
            0.5, 0.5, 0.5, 1,
            1, 1, 1, 1,
            4, 1, 0.25, 1,
        ];

        const outputTexels = await renderToneMapping(ToneMapper.AGX, 4, inputTexels);

        assertArrayClose(outputTexels, [
            0.11388, 0.2819563, 0.4386287, 1,
            0.4250225, 0.4251746, 0.4251841, 1,
            0.589977, 0.5902072, 0.5902215, 1,
            0.9179269, 0.6157966, 0.3749311, 1,
        ], TOLERANCE);
    });

    it('returns for AGX a shader that clamps a channel above the range of a display to 1', async () => {
        const outputTexels = await renderToneMapping(ToneMapper.AGX, 1, [16, 4, 1, 1]);

        assertArrayClose(outputTexels, [1, 0.8786242, 0.7048034, 1], TOLERANCE);
    });
});
