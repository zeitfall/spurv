class FakeCanvasContext {
    #canvasElement: HTMLCanvasElement;
    #canvasConfiguration: GPUCanvasConfiguration | null;
    #canvasTexture: GPUTexture | null;

    constructor(canvasElement: HTMLCanvasElement) {
        this.#canvasElement = canvasElement;
        this.#canvasConfiguration = null;
        this.#canvasTexture = null;
    }

    get canvas() {
        return this.#canvasElement;
    }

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

    unconfigure() {
        if (this.#canvasTexture !== null) {
            this.#canvasTexture.destroy();
        }

        this.#canvasConfiguration = null;
        this.#canvasTexture = null;
    }

    getConfiguration() {
        return this.#canvasConfiguration;
    }

    getCurrentTexture() {
        if (this.#canvasTexture === null) {
            throw new Error('FakeCanvasContext.getCurrentTexture: expected a configured context, received none.');
        }

        return this.#canvasTexture;
    }
}

export { FakeCanvasContext };
