import { ShaderBindGroupIndex } from './shader-bind-group-index.ts';

const LIGHTS_SHADER_CODE = `
    struct LightsMetadata {
        ambientLuminance      : vec3f,
        directionalLightCount : u32,
        pointLightCount       : u32,
        spotLightCount        : u32,
    }

    struct DirectionalLight {
        worldDirection : vec3f,
        color          : vec3f,
        illuminance    : f32,
    }

    struct PointLight {
        worldPosition : vec3f,
        inverseRange  : f32,
        color         : vec3f,
        intensity     : f32,
    }

    struct SpotLight {
        worldPosition     : vec3f,
        worldDirection    : vec3f,
        inverseRange      : f32,
        cosInnerConeAngle : f32,
        cosOuterConeAngle : f32,
        color             : vec3f,
        intensity         : f32,
    }

    @group(${ShaderBindGroupIndex.LIGHTS}) @binding(0) var<uniform>       lightsMetadata    : LightsMetadata;
    @group(${ShaderBindGroupIndex.LIGHTS}) @binding(1) var<storage, read> directionalLights : array<DirectionalLight>;
    @group(${ShaderBindGroupIndex.LIGHTS}) @binding(2) var<storage, read> pointLights       : array<PointLight>;
    @group(${ShaderBindGroupIndex.LIGHTS}) @binding(3) var<storage, read> spotLights        : array<SpotLight>;
`;

export { LIGHTS_SHADER_CODE };
