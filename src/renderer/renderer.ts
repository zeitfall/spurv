import {
    RenderDevice,
    RenderDeviceState,
    type RenderDeviceEventType,
    type RenderDeviceEventListener,
} from '../gpu/index.ts';

import { RendererExtractPhase } from './renderer-extract-phase.ts';
import { RendererPreparePhase } from './renderer-prepare-phase.ts';
import { RendererQueuePhase } from './renderer-queue-phase.ts';
import { RendererRenderPhase } from './renderer-render-phase.ts';

import type { RenderView } from './render-view.ts';

/**
 * A renderer that draws a scene to a canvas.
 */
class Renderer {
    /**
     * Creates a renderer with the given canvas.
     *
     * @param canvasElement - The canvas to render to.
     *
     * @throws Error if WebGPU, a GPU adapter, or a WebGPU context of the given canvas is unavailable.
     */
    static async create(canvasElement: HTMLCanvasElement) {
        const renderDevice = await RenderDevice.create();
        const canvasContext = renderDevice.createCanvasContext(canvasElement);

        return new Renderer(renderDevice, canvasContext);
    }

    #renderDevice: RenderDevice;
    #canvasContext: GPUCanvasContext;

    #extractPhase: RendererExtractPhase;
    #preparePhase: RendererPreparePhase;
    #queuePhase: RendererQueuePhase;
    #renderPhase: RendererRenderPhase;

    /**
     * Creates a renderer with the given render device and canvas context.
     *
     * @param renderDevice - The render device of the renderer.
     * @param canvasContext - The WebGPU context of the canvas to render to.
     */
    constructor(renderDevice: RenderDevice, canvasContext: GPUCanvasContext) {
        this.#renderDevice = renderDevice;
        this.#canvasContext = canvasContext;

        this.#extractPhase = new RendererExtractPhase();
        this.#preparePhase = new RendererPreparePhase(renderDevice);
        this.#queuePhase = new RendererQueuePhase();
        this.#renderPhase = new RendererRenderPhase(renderDevice, canvasContext);
    }

    /**
     * The largest width and the largest height of a canvas that this renderer supports.
     *
     * @remarks The size is in pixels.
     */
    get maxCanvasSizePerDimension() {
        return this.#renderDevice.limits.maxTextureDimension2D;
    }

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
        this.#renderDevice.addEventListener(
            eventType,
            eventListener,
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
        this.#renderDevice.removeEventListener(
            eventType,
            eventListener,
            eventListenerOptions,
        );
    }

    /**
     * Updates the canvas of this renderer from the given render view.
     *
     * @param renderView - The render view to draw.
     *
     * @throws Error if this renderer is destroyed, if the camera of the given render view is not attached to a node,
     * if a geometry of its scene lacks a vertex attribute that the shader of its material requires, or if a texture
     * with new pixels holds an image bitmap that is closed.
     * @throws SecurityError if the browser does not permit the page to read the pixels of an image bitmap.
     *
     * @remarks A renderer that has lost its device draws nothing.
     * @remarks A canvas without area is left unchanged.
     */
    render(renderView: RenderView) {
        const renderDevice = this.#renderDevice;
        const renderDeviceState = renderDevice.state;

        if (renderDeviceState === RenderDeviceState.DESTROYED) {
            throw new Error('Renderer.render: expected an active renderer, received a destroyed renderer.');
        }

        if (renderDeviceState === RenderDeviceState.LOST) {
            return;
        }

        const canvasElement = this.#canvasContext.canvas;
        const canvasWidth = canvasElement.width;
        const canvasHeight = canvasElement.height;

        if (canvasWidth === 0 || canvasHeight === 0) {
            return;
        }

        const canvasAspectRatio = canvasWidth / canvasHeight;

        const framePacket = this.#extractPhase.execute(renderView, canvasAspectRatio);
        const frameResources = this.#preparePhase.execute(framePacket, canvasWidth, canvasHeight);
        const frameDrawList = this.#queuePhase.execute(framePacket, frameResources);

        this.#renderPhase.execute(framePacket, frameResources, frameDrawList);
    }

    /**
     * Destroys this renderer and releases its GPU resources.
     */
    destroy() {
        this.#renderDevice.destroy();
    }
}

export { Renderer };
