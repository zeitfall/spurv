import { RenderDeviceBuffer } from './render-device-buffer.ts';
import { RenderDeviceTexture } from './render-device-texture.ts';
import { RenderDeviceEventType } from './render-device-event-type.ts';
import { RenderDeviceState } from './render-device-state.ts';

import type { RenderDeviceEventListener } from './types.ts';

interface RenderDeviceOptions {
    adapterOptions?: GPURequestAdapterOptions;
    deviceDescriptor?: GPUDeviceDescriptor;
}

/**
 * A connection to the GPU that creates GPU resources and reports GPU errors.
 */
class RenderDevice {
    /**
     * Creates a render device with the given options.
     *
     * @param options - The settings of the adapter and the device.
     *
     * @throws Error if WebGPU or a GPU adapter is unavailable.
     */
    static async create(options: RenderDeviceOptions = {}) {
        const gpu = navigator.gpu;

        if (gpu === undefined || gpu === null) {
            throw new Error('RenderDevice.create: expected an environment with WebGPU, received an environment without it.');
        }

        const gpuAdapter = await gpu.requestAdapter(options.adapterOptions);

        if (gpuAdapter === null) {
            throw new Error('RenderDevice.create: expected a GPU adapter, received null.');
        }

        const gpuDevice = await gpuAdapter.requestDevice(options.deviceDescriptor);
        const gpuPreferredCanvasFormat = gpu.getPreferredCanvasFormat();

        return new RenderDevice(gpuDevice, gpuPreferredCanvasFormat);
    }

    #gpuDevice: GPUDevice;
    #gpuPreferredCanvasFormat: GPUTextureFormat;
    #gpuPreferredCanvasViewFormat: GPUTextureFormat;

    #eventTarget: EventTarget;

    #state: RenderDeviceState;

    /**
     * Creates a render device with the given WebGPU device and preferred canvas format.
     *
     * @param gpuDevice - The WebGPU device to wrap.
     * @param gpuPreferredCanvasFormat - The texture format that the browser prefers for a canvas.
     */
    constructor(gpuDevice: GPUDevice, gpuPreferredCanvasFormat: GPUTextureFormat) {
        this.#gpuDevice = gpuDevice;
        this.#gpuPreferredCanvasFormat = gpuPreferredCanvasFormat;
        this.#gpuPreferredCanvasViewFormat = getCanvasViewFormat(gpuPreferredCanvasFormat);

        this.#eventTarget = new EventTarget();

        this.#state = RenderDeviceState.ACTIVE;

        gpuDevice.lost.then((info) => this.#handleDeviceLost(info));
        gpuDevice.addEventListener('uncapturederror', (event) => this.#handleUncapturedError(event));
    }

    /**
     * The limits of this render device.
     */
    get limits() {
        return this.#gpuDevice.limits;
    }

    /**
     * The texture format that the browser prefers for a canvas.
     */
    get preferredCanvasFormat() {
        return this.#gpuPreferredCanvasFormat;
    }

    /**
     * The format of a view through which a pass writes to a canvas of the preferred format.
     *
     * @remarks The format is the `-srgb` variant of the preferred canvas format, so the GPU encodes every
     * written value with the sRGB transfer function.
     */
    get preferredCanvasViewFormat() {
        return this.#gpuPreferredCanvasViewFormat;
    }

    /**
     * The state of this render device.
     */
    get state() {
        return this.#state;
    }

    // Events -----------------------------------------------------------------

    /**
     * Appends the given listener to the listeners of the given event type.
     *
     * @typeParam T - The event type.
     *
     * @param eventType - The event type to listen to.
     * @param eventListener - The listener to append.
     * @param eventListenerOptions - The options of the listener.
     *
     * @remarks `devicelost` reports an unexpected loss of the device.
     * @remarks `uncapturederror` reports a GPU error that no other code has handled.
     * @remarks `compilationerror` reports a problem in the source code of a shader.
     */
    addEventListener<T extends RenderDeviceEventType>(
        eventType: T,
        eventListener: RenderDeviceEventListener<T>,
        eventListenerOptions: EventListenerOptions = {},
    ) {
        this.#eventTarget.addEventListener(
            eventType,
            eventListener as EventListener,
            eventListenerOptions,
        );
    }

    /**
     * Removes the given listener from the listeners of the given event type.
     *
     * @typeParam T - The event type.
     *
     * @param eventType - The event type to stop listening to.
     * @param eventListener - The listener to remove.
     * @param eventListenerOptions - The options of the listener.
     */
    removeEventListener<T extends RenderDeviceEventType>(
        eventType: T,
        eventListener: RenderDeviceEventListener<T>,
        eventListenerOptions: EventListenerOptions = {},
    ) {
        this.#eventTarget.removeEventListener(
            eventType,
            eventListener as EventListener,
            eventListenerOptions,
        );
    }

    // Canvas -----------------------------------------------------------------

    /**
     * Creates a WebGPU context of the given canvas with the given configuration.
     *
     * @param canvasElement - The canvas to render to.
     * @param canvasConfiguration - The configuration of the context.
     *
     * @throws Error if the given canvas provides no WebGPU context.
     *
     * @remarks A configuration without a format uses the preferred canvas format.
     * @remarks A configuration without view formats permits views in the `-srgb` variant of its format.
     */
    createCanvasContext(
        canvasElement: HTMLCanvasElement,
        canvasConfiguration: Partial<Omit<GPUCanvasConfiguration, 'device'>> = {},
    ) {
        const canvasContext = canvasElement.getContext('webgpu');

        if (canvasContext === null) {
            throw new Error('RenderDevice.createCanvasContext: expected a canvas that provides a WebGPU context, received a canvas that does not.');
        }

        const canvasFormat = canvasConfiguration.format ?? this.#gpuPreferredCanvasFormat;
        const canvasViewFormat = getCanvasViewFormat(canvasFormat);

        canvasContext.configure({
            format: canvasFormat,
            viewFormats: [canvasViewFormat],
            ...canvasConfiguration,
            device: this.#gpuDevice,
        });

        return canvasContext;
    }

    // Buffers ----------------------------------------------------------------

    /**
     * Creates a vertex buffer with the given size.
     *
     * @param size - The size of the buffer.
     *
     * @remarks The size is in bytes.
     */
    createVertexBuffer(size: number) {
        return RenderDeviceBuffer.create(this.#gpuDevice, size, GPUBufferUsage.VERTEX);
    }

    /**
     * Creates a vertex buffer with the given data.
     *
     * @param data - The initial contents of the buffer.
     *
     * @remarks The size of the buffer is the byte length of the data rounded up to a multiple of 4.
     */
    createVertexBufferWithData(data: ArrayBufferView) {
        return RenderDeviceBuffer.createWithData(this.#gpuDevice, data, GPUBufferUsage.VERTEX);
    }

    /**
     * Creates an index buffer with the given size.
     *
     * @param size - The size of the buffer.
     *
     * @remarks The size is in bytes.
     */
    createIndexBuffer(size: number) {
        return RenderDeviceBuffer.create(this.#gpuDevice, size, GPUBufferUsage.INDEX);
    }

    /**
     * Creates an index buffer with the given data.
     *
     * @param data - The initial contents of the buffer.
     *
     * @remarks The size of the buffer is the byte length of the data rounded up to a multiple of 4.
     */
    createIndexBufferWithData(data: ArrayBufferView) {
        return RenderDeviceBuffer.createWithData(this.#gpuDevice, data, GPUBufferUsage.INDEX);
    }

    /**
     * Creates a uniform buffer with the given size.
     *
     * @param size - The size of the buffer.
     *
     * @remarks The size is in bytes.
     */
    createUniformBuffer(size: number) {
        return RenderDeviceBuffer.create(this.#gpuDevice, size, GPUBufferUsage.UNIFORM);
    }

    /**
     * Creates a uniform buffer with the given data.
     *
     * @param data - The initial contents of the buffer.
     *
     * @remarks The size of the buffer is the byte length of the data rounded up to a multiple of 4.
     */
    createUniformBufferWithData(data: ArrayBufferView) {
        return RenderDeviceBuffer.createWithData(this.#gpuDevice, data, GPUBufferUsage.UNIFORM);
    }

    /**
     * Creates a storage buffer with the given size.
     *
     * @param size - The size of the buffer.
     *
     * @remarks The size is in bytes.
     */
    createStorageBuffer(size: number) {
        return RenderDeviceBuffer.create(this.#gpuDevice, size, GPUBufferUsage.STORAGE);
    }

    /**
     * Creates a storage buffer with the given data.
     *
     * @param data - The initial contents of the buffer.
     *
     * @remarks The size of the buffer is the byte length of the data rounded up to a multiple of 4.
     */
    createStorageBufferWithData(data: ArrayBufferView) {
        return RenderDeviceBuffer.createWithData(this.#gpuDevice, data, GPUBufferUsage.STORAGE);
    }

    // Textures ---------------------------------------------------------------

    /**
     * Creates a mipmapped texture with the given width, height, and format.
     *
     * @param width - The width of the texture.
     * @param height - The height of the texture.
     * @param format - The format of the texture.
     *
     * @remarks The width and the height are in texels.
     * @remarks The texture has all mip levels, down to a size of 1 by 1 texel.
     * @remarks Every mip level contains zeros until the caller fills it.
     * @remarks A render pass writes to the texture as a color attachment, and a shader reads from it through a
     * texture binding.
     */
    createMipmappedTexture(width: number, height: number, format: GPUTextureFormat) {
        const mipLevelCount = 1 + Math.floor(Math.log2(Math.max(width, height)));

        return RenderDeviceTexture.create(this.#gpuDevice, {
            size: [width, height],
            format,
            mipLevelCount,
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
        });
    }

    /**
     * Creates a color target texture with the given width, height, and format.
     *
     * @param width - The width of the texture.
     * @param height - The height of the texture.
     * @param format - The format of the texture.
     *
     * @remarks The width and the height are in texels.
     * @remarks A render pass writes to the texture as a color attachment, and a shader reads from it through a
     * texture binding.
     */
    createColorTargetTexture(width: number, height: number, format: GPUTextureFormat) {
        return RenderDeviceTexture.create(this.#gpuDevice, {
            size: [width, height],
            format,
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
        });
    }

    /**
     * Creates a multisampled texture with the given width, height, format, and sample count.
     *
     * @param width - The width of the texture.
     * @param height - The height of the texture.
     * @param format - The format of the texture.
     * @param sampleCount - The number of samples per texel.
     *
     * @remarks The width and the height are in texels.
     * @remarks A render pass writes to the texture as a color attachment.
     * @remarks A render pass clears the texture when it begins and discards the contents when it ends.
     * @remarks A shader cannot read the texture.
     */
    createMultisampledTexture(
        width: number,
        height: number,
        format: GPUTextureFormat,
        sampleCount: number,
    ) {
        return RenderDeviceTexture.create(this.#gpuDevice, {
            size: [width, height],
            format,
            sampleCount,
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TRANSIENT_ATTACHMENT,
        });
    }

    /**
     * Creates a depth texture with the given width, height, and sample count.
     *
     * @param width - The width of the texture.
     * @param height - The height of the texture.
     * @param sampleCount - The number of samples per texel.
     *
     * @remarks The width and the height are in texels.
     * @remarks A render pass clears the texture when it begins and discards the contents when it ends.
     * @remarks A shader cannot read the texture.
     */
    createDepthTexture(width: number, height: number, sampleCount = 1) {
        return RenderDeviceTexture.create(this.#gpuDevice, {
            size: [width, height],
            format: 'depth32float',
            sampleCount,
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TRANSIENT_ATTACHMENT,
        });
    }

    /**
     * Creates a sampler with the given descriptor.
     *
     * @param descriptor - The description of the sampler.
     */
    createSampler(descriptor: GPUSamplerDescriptor) {
        return this.#gpuDevice.createSampler(descriptor);
    }

    // Pipelines --------------------------------------------------------------

    /**
     * Creates a shader module with the given WGSL source code.
     *
     * @param shaderCode - The WGSL source code.
     *
     * @remarks A problem in the source code is reported by a `compilationerror` event after this method
     * returns.
     */
    createShaderModule(shaderCode: string) {
        const shaderModule = this.#gpuDevice.createShaderModule({ code: shaderCode });

        shaderModule.getCompilationInfo().then((info) => this.#handleCompilationError(info));

        return shaderModule;
    }

    /**
     * Creates a bind group layout with the given descriptor.
     *
     * @param descriptor - The description of the bind group layout.
     */
    createBindGroupLayout(descriptor: GPUBindGroupLayoutDescriptor) {
        return this.#gpuDevice.createBindGroupLayout(descriptor);
    }

    /**
     * Creates a bind group with the given descriptor.
     *
     * @param descriptor - The description of the bind group.
     */
    createBindGroup(descriptor: GPUBindGroupDescriptor) {
        return this.#gpuDevice.createBindGroup(descriptor);
    }

    /**
     * Creates a pipeline layout with the given descriptor.
     *
     * @param descriptor - The description of the pipeline layout.
     */
    createPipelineLayout(descriptor: GPUPipelineLayoutDescriptor) {
        return this.#gpuDevice.createPipelineLayout(descriptor);
    }

    /**
     * Creates a render pipeline with the given descriptor.
     *
     * @param descriptor - The description of the render pipeline.
     */
    createRenderPipeline(descriptor: GPURenderPipelineDescriptor) {
        return this.#gpuDevice.createRenderPipeline(descriptor);
    }

    // Commands ---------------------------------------------------------------

    /**
     * Creates a command encoder with the given descriptor.
     *
     * @param descriptor - The description of the command encoder.
     */
    createCommandEncoder(descriptor: GPUCommandEncoderDescriptor = {}) {
        return this.#gpuDevice.createCommandEncoder(descriptor);
    }

    /**
     * Submits the given command buffers to the queue of this render device.
     *
     * @param buffers - The command buffers to submit, in the order of their execution.
     */
    submitCommandBuffers(...buffers: GPUCommandBuffer[]) {
        this.#gpuDevice.queue.submit(buffers);
    }

    // Lifecycle --------------------------------------------------------------

    /**
     * Destroys this render device and releases its GPU resources.
     *
     * @remarks This method does not cause a `devicelost` event.
     */
    destroy() {
        this.#state = RenderDeviceState.DESTROYED;

        this.#gpuDevice.destroy();
    }

    // Private ----------------------------------------------------------------

    #handleDeviceLost(info: GPUDeviceLostInfo) {
        if (this.#state === RenderDeviceState.DESTROYED || info.reason === 'destroyed') {
            return;
        }

        const gpuDeviceLostEvent = new CustomEvent<GPUDeviceLostInfo>(
            RenderDeviceEventType.DEVICE_LOST,
            { detail: info },
        );

        this.#state = RenderDeviceState.LOST;

        this.#eventTarget.dispatchEvent(gpuDeviceLostEvent);
    }

    #handleUncapturedError(event: GPUUncapturedErrorEvent) {
        const uncapturedErrorEvent = new CustomEvent<GPUError>(
            RenderDeviceEventType.UNCAPTURED_ERROR,
            { detail: event.error },
        );

        this.#eventTarget.dispatchEvent(uncapturedErrorEvent);
    }

    #handleCompilationError(info: GPUCompilationInfo) {
        const compilationErrorMessages = info.messages.filter((message) => message.type === 'error');

        if (compilationErrorMessages.length > 0) {
            const compilationErrorInfo: GPUCompilationInfo = {
                ...info,
                messages: compilationErrorMessages,
            };

            const compilationErrorEvent = new CustomEvent<GPUCompilationInfo>(
                RenderDeviceEventType.COMPILATION_ERROR,
                { detail: compilationErrorInfo },
            );

            this.#eventTarget.dispatchEvent(compilationErrorEvent);
        }
    }
}

function getCanvasViewFormat(format: GPUTextureFormat) {
    switch (format) {
        case 'bgra8unorm':
            return 'bgra8unorm-srgb';

        case 'rgba8unorm':
            return 'rgba8unorm-srgb';

        default:
            return format;
    }
}

export { RenderDevice };
