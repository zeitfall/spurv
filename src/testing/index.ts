export { assertClose, assertArrayClose } from './assert-close.ts';
export { assertGoldenImage } from './assert-golden-image.ts';
export { assertArrayIdentical } from './assert-identical.ts';
export { createFakeCanvas } from './create-fake-canvas.ts';
export { createFakeGPUDevice } from './create-fake-gpu-device.ts';
export { createTestRenderDevice } from './create-test-render-device.ts';
export {
    readVertexVectors,
    readTriangles,
    computeFaceNormal,
} from './geometry-triangles.ts';
export { readCanvasImage } from './read-canvas-image.ts';
export { readGPUDevice } from './read-gpu-device.ts';
export { readTextureMipLevel } from './read-texture-mip-level.ts';

export type { RGBAImage } from './types.ts';
