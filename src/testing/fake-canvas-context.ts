/**
 * A stand-in for the WebGPU context of a canvas, whose texture a test can read.
 */
class FakeCanvasContext {
    #canvasElement: HTMLCanvasElement;
    #canvasConfiguration: GPUCanvasConfiguration | null;
    #canvasTexture: GPUTexture | null;

    /**
     * Creates a fake canvas context with the given canvas.
     *
     * @param canvasElement - The canvas that provides the context.
     */
    constructor(canvasElement: HTMLCanvasElement) {
        this.#canvasElement = canvasElement;
        this.#canvasConfiguration = null;
        this.#canvasTexture = null;
    }

    /**
     * The canvas that provides this context.
     */
    get canvas() {
        return this.#canvasElement;
    }

    /**
     * Updates the texture of this context from the given configuration.
     *
     * @param canvasConfiguration - The configuration of the context.
     *
     * @remarks The texture has the size of the canvas at the time of the call.
     * @remarks The texture permits copies from it in addition to the configured usage, which defaults to a render
     * attachment.
     */
    configure(canvasConfiguration: GPUCanvasConfiguration) {
        this.unconfigure();

        const canvasTextureUsage = canvasConfiguration.usage ?? GPUTextureUsage.RENDER_ATTACHMENT;

        this.#canvasConfiguration = canvasConfiguration;
        this.#canvasTexture = canvasConfiguration.device.createTexture({
            size: [this.#canvasElement.width, this.#canvasElement.height],
            format: canvasConfiguration.format,
            usage: canvasTextureUsage | GPUTextureUsage.COPY_SRC,
            viewFormats: canvasConfiguration.viewFormats ?? [],
        });
    }

    /**
     * Destroys the texture of this context and removes its configuration.
     */
    unconfigure() {
        if (this.#canvasTexture !== null) {
            this.#canvasTexture.destroy();
        }

        this.#canvasConfiguration = null;
        this.#canvasTexture = null;
    }

    /**
     * Looks up the configuration that this context received from `configure`.
     *
     * @remarks A context that is not configured returns null.
     */
    getConfiguration() {
        return this.#canvasConfiguration;
    }

    /**
     * Looks up the texture of this context.
     *
     * @throws Error if this context is not configured.
     */
    getCurrentTexture() {
        if (this.#canvasTexture === null) {
            throw new Error('FakeCanvasContext.getCurrentTexture: expected a configured context, received none.');
        }

        return this.#canvasTexture;
    }
}

export { FakeCanvasContext };
