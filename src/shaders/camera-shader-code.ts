import { ShaderBindGroupIndex } from './shader-bind-group-index.ts';

const CAMERA_SHADER_CODE = `
    struct Camera {
        viewProjectionMatrix : mat4x4f,
        worldPosition        : vec3f,
        exposure             : f32,
    }

    @group(${ShaderBindGroupIndex.CAMERA}) @binding(0) var<uniform> camera : Camera;
`;

export { CAMERA_SHADER_CODE };
