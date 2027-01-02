import { VertexAttributeName } from '../geometry/index.ts';

import {
    getVertexAttributeShaderLocation,
    CAMERA_SHADER_CODE,
    INSTANCES_SHADER_CODE,
} from '../shaders/index.ts';

import { Material } from './material.ts';

import type { MaterialShaderDescriptor } from './types.ts';

/**
 * A material that colors a surface by the direction of its normal.
 */
class NormalMaterial extends Material {
    /**
     * The shader that draws a surface with this material.
     */
    override get shader() {
        return NORMAL_MATERIAL_SHADER;
    }
}

const POSITION_LOCATION = getVertexAttributeShaderLocation(VertexAttributeName.POSITION);
const NORMAL_LOCATION = getVertexAttributeShaderLocation(VertexAttributeName.NORMAL);

const NORMAL_MATERIAL_SHADER_CODE = `
    ${CAMERA_SHADER_CODE}

    ${INSTANCES_SHADER_CODE}

    struct VertexStageInput {
        @builtin(instance_index)        instanceIndex : u32,
        @location(${POSITION_LOCATION}) position      : vec3f,
        @location(${NORMAL_LOCATION})   normal        : vec3f,
    }

    struct VertexStageOutput {
        @builtin(position) position    : vec4f,
        @location(0)       worldNormal : vec3f,
    }

    @vertex
    fn vertexStage(input : VertexStageInput) -> VertexStageOutput {
        var output : VertexStageOutput;

        let instance            = instances[input.instanceIndex];
        let instanceWorldMatrix = instance.worldMatrix;

        output.position    = camera.viewProjectionMatrix * instanceWorldMatrix * vec4f(input.position, 1.0);
        output.worldNormal = computeWorldNormal(instanceWorldMatrix, input.normal);

        return output;
    }

    @fragment
    fn fragmentStage(input : VertexStageOutput) -> @location(0) vec4f {
        var worldNormal       = input.worldNormal;
        let worldNormalLength = length(worldNormal);

        if (worldNormalLength > 0.0) {
            worldNormal /= worldNormalLength;
        }

        return vec4f(0.5 * worldNormal + 0.5, 1.0);
    }
`;

const NORMAL_MATERIAL_SHADER: Readonly<MaterialShaderDescriptor> = Object.freeze({
    code: NORMAL_MATERIAL_SHADER_CODE,
    vertexStageEntryPoint: 'vertexStage',
    fragmentStageEntryPoint: 'fragmentStage',
    requiredAttributeNames: Object.freeze([VertexAttributeName.POSITION, VertexAttributeName.NORMAL]),
    parametersByteSize: 0,
    sampledTextureCount: 0,
    requiresLights: false,
});

export { NormalMaterial };
