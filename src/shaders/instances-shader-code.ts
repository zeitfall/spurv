import { ShaderBindGroupIndex } from './shader-bind-group-index.ts';

const INSTANCES_SHADER_CODE = `
    struct Instance {
        worldMatrix : mat4x4f,
    }

    @group(${ShaderBindGroupIndex.INSTANCES}) @binding(0) var<storage, read> instances : array<Instance>;

    fn computeWorldNormal(worldMatrix : mat4x4f, localNormal : vec3f) -> vec3f {
        let i0 = worldMatrix[0].xyz;
        let j0 = worldMatrix[1].xyz;
        let k0 = worldMatrix[2].xyz;

        let i1 = cross(j0, k0);
        let j1 = cross(k0, i0);
        let k1 = cross(i0, j0);

        let normalMatrixSign = select(1.0, -1.0, dot(i0, i1) < 0.0);
        let normalMatrix     = normalMatrixSign * mat3x3f(i1, j1, k1);

        let worldNormal       = normalMatrix * localNormal;
        let worldNormalLength = length(worldNormal);

        if (worldNormalLength == 0.0) {
            return vec3f(0.0);
        }

        return worldNormal / worldNormalLength;
    }
`;

export { INSTANCES_SHADER_CODE };
