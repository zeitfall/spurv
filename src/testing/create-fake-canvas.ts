import { FakeCanvasContext } from './fake-canvas-context.ts';

/**
 * Creates a stand-in for a canvas with the given width and height, whose WebGPU context renders into a texture that
 * a test can read.
 *
 * @param width - The width of the canvas.
 * @param height - The height of the canvas.
 *
 * @remarks The width and the height are in pixels.
 * @remarks The canvas provides only its width, its height, and a WebGPU context through `getContext`.
 */
function createFakeCanvas(width: number, height: number) {
    const canvasElement = { width, height, getContext } as unknown as HTMLCanvasElement;
    const canvasContext = new FakeCanvasContext(canvasElement);

    function getContext(contextId: string) {
        if (contextId !== 'webgpu') {
            return null;
        }

        return canvasContext;
    }

    return canvasElement;
}

export { createFakeCanvas };
