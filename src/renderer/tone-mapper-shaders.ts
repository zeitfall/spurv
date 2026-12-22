import type { ShaderDescriptor } from '../shaders/index.ts';

import { ToneMapper } from './tone-mapper.ts';

const TONE_MAPPING_SHADER_CODE = `
    struct VertexStageInput {
        @builtin(vertex_index) vertexIndex : u32,
    }

    struct VertexStageOutput {
        @builtin(position) position : vec4f,
    }

    @group(0) @binding(0) var hdrTexture : texture_2d<f32>;

    @vertex
    fn vertexStage(input : VertexStageInput) -> VertexStageOutput {
        var output : VertexStageOutput;

        let x = f32((input.vertexIndex & 2u) << 1u) - 1.0;
        let y = f32((input.vertexIndex & 1u) << 2u) - 1.0;

        output.position = vec4f(x, y, 0.0, 1.0);

        return output;
    }

    @fragment
    fn fragmentStage(input : VertexStageOutput) -> @location(0) vec4f {
        let texelCoordinates = vec2u(input.position.xy);
        let texelColor       = textureLoad(hdrTexture, texelCoordinates, 0);

        return vec4f(toneMap(texelColor.rgb), 1.0);
    }
`;

const PBR_NEUTRAL_TONE_MAPPER_SHADER_CODE = `
    ${TONE_MAPPING_SHADER_CODE}

    const FRESNEL_REFLECTANCE = 0.04;

    const COMPRESSION_START = 0.8 - FRESNEL_REFLECTANCE;
    const COMPRESSION_RANGE = 1.0 - COMPRESSION_START;

    const DESATURATION_SPEED = 0.15;

    fn toneMap(color : vec3f) -> vec3f {
        var mappedColor = color;

        let minChannel = min(mappedColor.r, min(mappedColor.g, mappedColor.b));
        let maxChannel = max(mappedColor.r, max(mappedColor.g, mappedColor.b));

        var colorOffset = FRESNEL_REFLECTANCE;

        if (minChannel < 2.0 * FRESNEL_REFLECTANCE) {
            colorOffset = minChannel - minChannel * minChannel / (4.0 * FRESNEL_REFLECTANCE);
        }

        mappedColor -= colorOffset;

        let peak       = maxChannel - colorOffset;
        let peakExcess = peak - COMPRESSION_START;

        if (peakExcess < 0.0) {
            return mappedColor;
        }

        let compressedPeak = 1.0 - COMPRESSION_RANGE * COMPRESSION_RANGE / (peakExcess + COMPRESSION_RANGE);

        mappedColor *= compressedPeak / peak;

        let desaturation = 1.0 - 1.0 / (DESATURATION_SPEED * (peak - compressedPeak) + 1.0);

        return mix(mappedColor, vec3f(compressedPeak), desaturation);
    }
`;

const PBR_NEUTRAL_TONE_MAPPER_SHADER: Readonly<ShaderDescriptor> = Object.freeze({
    code: PBR_NEUTRAL_TONE_MAPPER_SHADER_CODE,
    vertexStageEntryPoint: 'vertexStage',
    fragmentStageEntryPoint: 'fragmentStage',
    requiredAttributeNames: Object.freeze([]),
});

const ACES_TONE_MAPPER_SHADER_CODE = `
    ${TONE_MAPPING_SHADER_CODE}

    const ACES_INPUT_MATRIX = mat3x3f(
        0.59719, 0.07600, 0.02840,
        0.35458, 0.90834, 0.13383,
        0.04823, 0.01566, 0.83777,
    );

    const ACES_OUTPUT_MATRIX = mat3x3f(
         1.60475, -0.10208, -0.00327,
        -0.53108,  1.10813, -0.07276,
        -0.07367, -0.00605,  1.07602,
    );

    fn toneMap(color : vec3f) -> vec3f {
        var mappedColor = ACES_INPUT_MATRIX * color;

        let numerator   = mappedColor * (mappedColor + 0.0245786) - 0.000090537;
        let denominator = mappedColor * (0.983729 * mappedColor + 0.4329510) + 0.238081;

        mappedColor = numerator / denominator;

        return saturate(ACES_OUTPUT_MATRIX * mappedColor);
    }
`;

const ACES_TONE_MAPPER_SHADER: Readonly<ShaderDescriptor> = Object.freeze({
    code: ACES_TONE_MAPPER_SHADER_CODE,
    vertexStageEntryPoint: 'vertexStage',
    fragmentStageEntryPoint: 'fragmentStage',
    requiredAttributeNames: Object.freeze([]),
});

const AGX_TONE_MAPPER_SHADER_CODE = `
    ${TONE_MAPPING_SHADER_CODE}

    const AGX_INSET_MATRIX = mat3x3f(
        0.842479062253094,  0.0423282422610123, 0.0423756549057051,
        0.0784335999999992, 0.878468636469772,  0.0784336,
        0.0792237451477643, 0.0791661274605434, 0.879142973793104,
    );

    const AGX_OUTSET_MATRIX = mat3x3f(
         1.19687900512017,   -0.0528968517574562, -0.0529716355144438,
        -0.0980208811401368,  1.15190312990417,   -0.0980434501171241,
        -0.0990297440797205, -0.0989611768448433,  1.15107367264116,
    );

    const MIN_EXPOSURE_VALUE = -12.47393;
    const MAX_EXPOSURE_VALUE = 4.026069;

    const DISPLAY_GAMMA = 2.2;

    fn toneMap(color : vec3f) -> vec3f {
        var mappedColor = AGX_INSET_MATRIX * color;

        mappedColor = applyLogarithmicEncoding(mappedColor);
        mappedColor = applyContrastCurve(mappedColor);
        mappedColor = AGX_OUTSET_MATRIX * mappedColor;

        return pow(saturate(mappedColor), vec3f(DISPLAY_GAMMA));
    }

    fn applyLogarithmicEncoding(color : vec3f) -> vec3f {
        let clampedColor = clamp(color, vec3f(exp2(MIN_EXPOSURE_VALUE)), vec3f(exp2(MAX_EXPOSURE_VALUE)));

        return (log2(clampedColor) - MIN_EXPOSURE_VALUE) / (MAX_EXPOSURE_VALUE - MIN_EXPOSURE_VALUE);
    }

    fn applyContrastCurve(color : vec3f) -> vec3f {
        var curveValue = vec3f(15.5);

        curveValue = curveValue * color - 40.14;
        curveValue = curveValue * color + 31.96;
        curveValue = curveValue * color - 6.868;
        curveValue = curveValue * color + 0.4298;
        curveValue = curveValue * color + 0.1191;

        return curveValue * color - 0.00232;
    }
`;

const AGX_TONE_MAPPER_SHADER: Readonly<ShaderDescriptor> = Object.freeze({
    code: AGX_TONE_MAPPER_SHADER_CODE,
    vertexStageEntryPoint: 'vertexStage',
    fragmentStageEntryPoint: 'fragmentStage',
    requiredAttributeNames: Object.freeze([]),
});

const TONE_MAPPER_SHADERS = Object.freeze({
    [ToneMapper.PBR_NEUTRAL]: PBR_NEUTRAL_TONE_MAPPER_SHADER,
    [ToneMapper.ACES]: ACES_TONE_MAPPER_SHADER,
    [ToneMapper.AGX]: AGX_TONE_MAPPER_SHADER,
});

function getToneMapperShader(toneMapper: ToneMapper) {
    return TONE_MAPPER_SHADERS[toneMapper];
}

export { getToneMapperShader };
