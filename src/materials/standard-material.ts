import { Color } from '../math/index.ts';

import { VertexAttributeName } from '../geometry/index.ts';

import {
    getVertexAttributeShaderLocation,
    CAMERA_SHADER_CODE,
    INSTANCES_SHADER_CODE,
    LIGHTS_SHADER_CODE,
    ShaderBindGroupIndex,
} from '../shaders/index.ts';

import { Material } from './material.ts';
import { setMaterialDriver } from './material-drivers.ts';

import type { MaterialShaderDescriptor } from './types.ts';

/**
 * A physically based material of an opaque surface, such as metal, plastic, or wood.
 */
class StandardMaterial extends Material {
    #baseColor: Color;
    #metallic: number;
    #roughness: number;
    #reflectance: number;

    #snapshotBaseColor: Color;

    #version: number;

    /**
     * Creates a white standard material.
     *
     * @remarks A new standard material is a non-metal with a roughness of 0.5 and a reflectance of 0.04.
     */
    constructor() {
        super();

        this.#baseColor = new Color(1, 1, 1);
        this.#metallic = 0;
        this.#roughness = 0.5;
        this.#reflectance = 0.04;

        this.#snapshotBaseColor = this.#baseColor.clone();

        this.#version = 0;

        setMaterialDriver(this, {
            updateVersion: () => this.#updateVersion(),
            writeParametersToArray: (array) => this.#writeParametersToArray(array),
        });
    }

    /**
     * The color of the light that this material scatters as a non-metal or reflects as a metal.
     *
     * @remarks The components are linear and are expected to be between zero and one.
     */
    get baseColor() {
        return this.#baseColor;
    }

    /**
     * The degree to which this material is a metal, from 0 for a non-metal to 1 for a metal.
     */
    get metallic() {
        return this.#metallic;
    }

    /**
     * The roughness of the surface, from 0 for a smooth surface to 1 for a rough surface.
     *
     * @remarks The roughness is perceptual, so equal steps appear as similar changes of the surface.
     */
    get roughness() {
        return this.#roughness;
    }

    /**
     * The share of light that this material reflects as a non-metal when the light arrives perpendicular to the
     * surface.
     *
     * @remarks A metal ignores the reflectance.
     */
    get reflectance() {
        return this.#reflectance;
    }

    /**
     * The shader that draws a surface with this material.
     */
    override get shader() {
        return STANDARD_MATERIAL_SHADER;
    }

    /**
     * Sets this material to the given metallic value.
     *
     * @param metallic - The degree to which the material is a metal.
     *
     * @throws RangeError if the given metallic value is not between zero and one, inclusive.
     */
    setMetallic(metallic: number) {
        assertParameter(metallic, 'setMetallic');

        this.#metallic = metallic;

        this.#version++;

        return this;
    }

    /**
     * Sets this material to the given roughness.
     *
     * @param roughness - The roughness of the surface.
     *
     * @throws RangeError if the given roughness is not between zero and one, inclusive.
     */
    setRoughness(roughness: number) {
        assertParameter(roughness, 'setRoughness');

        this.#roughness = roughness;

        this.#version++;

        return this;
    }

    /**
     * Sets this material to the given reflectance.
     *
     * @param reflectance - The share of light that the material reflects as a non-metal.
     *
     * @throws RangeError if the given reflectance is not between zero and one, inclusive.
     */
    setReflectance(reflectance: number) {
        assertParameter(reflectance, 'setReflectance');

        this.#reflectance = reflectance;

        this.#version++;

        return this;
    }

    /**
     * Sets this material to the reflectance of a non-metal with the given index of refraction.
     *
     * @param ior - The index of refraction.
     *
     * @throws RangeError if the given index of refraction is less than one or not finite.
     *
     * @remarks An index of refraction of 1.5, such as that of glass, yields a reflectance of 0.04.
     * @remarks The index of refraction of a metal does not suit this method, because a metal reflects its base color.
     */
    setReflectanceFromIOR(ior: number) {
        if (Number.isFinite(ior) === false || ior < 1) {
            throw new RangeError(`StandardMaterial.setReflectanceFromIOR: expected a finite index of refraction of at least 1, received ${ior}.`);
        }

        this.#reflectance = Math.pow((ior - 1) / (ior + 1), 2);

        this.#version++;

        return this;
    }

    #updateVersion() {
        if (this.#baseColor.notEquals(this.#snapshotBaseColor)) {
            this.#snapshotBaseColor.copy(this.#baseColor);

            this.#version++;
        }

        return this.#version;
    }

    #writeParametersToArray(array: Float32Array) {
        this.#baseColor.writeToArray(array);

        array[3] = this.#metallic;
        array[4] = this.#roughness;
        array[5] = this.#reflectance;

        return array;
    }
}

function assertParameter(parameter: number, caller: string) {
    if (Number.isNaN(parameter) || parameter < 0 || parameter > 1) {
        throw new RangeError(`StandardMaterial.${caller}: expected a value in [0, 1], received ${parameter}.`);
    }
}

const POSITION_LOCATION = getVertexAttributeShaderLocation(VertexAttributeName.POSITION);
const NORMAL_LOCATION = getVertexAttributeShaderLocation(VertexAttributeName.NORMAL);

const STANDARD_MATERIAL_SHADER_CODE = `
    ${CAMERA_SHADER_CODE}

    ${INSTANCES_SHADER_CODE}

    struct VertexStageInput {
        @builtin(instance_index)        instanceIndex : u32,
        @location(${POSITION_LOCATION}) position      : vec3f,
        @location(${NORMAL_LOCATION})   normal        : vec3f,
    }

    struct VertexStageOutput {
        @builtin(position) position      : vec4f,
        @location(0)       worldPosition : vec3f,
        @location(1)       worldNormal   : vec3f,
    }

    @vertex
    fn vertexStage(input : VertexStageInput) -> VertexStageOutput {
        var output : VertexStageOutput;

        let instance            = instances[input.instanceIndex];
        let instanceWorldMatrix = instance.worldMatrix;

        let vertexWorldPosition = instanceWorldMatrix * vec4f(input.position, 1.0);

        output.position      = camera.viewProjectionMatrix * vertexWorldPosition;
        output.worldPosition = vertexWorldPosition.xyz;
        output.worldNormal   = computeWorldNormal(instanceWorldMatrix, input.normal);

        return output;
    }

    ${LIGHTS_SHADER_CODE}

    const PI                    = 3.14159265;
    const MIN_ROUGHNESS         = 0.045;
    const MIN_DENOMINATOR       = 0.00001;
    const MIN_LIGHT_DISTANCE    = 0.01;
    const MAX_EXPOSED_LUMINANCE = 65504.0;

    struct Material {
        baseColor   : vec3f,
        metallic    : f32,
        roughness   : f32,
        reflectance : f32,
    }

    @group(${ShaderBindGroupIndex.MATERIAL}) @binding(0) var<uniform> material : Material;

    @fragment
    fn fragmentStage(input : VertexStageOutput) -> @location(0) vec4f {
        let v = normalizeSafe(camera.worldPosition - input.worldPosition);
        let n = normalizeSafe(input.worldNormal);

        let a            = pow(max(material.roughness, MIN_ROUGHNESS), 2.0);
        let f0           = mix(vec3f(material.reflectance), material.baseColor, material.metallic);
        let diffuseColor = (1 - material.metallic) * material.baseColor;

        var L = lightsMetadata.ambientLuminance * (f0 + (1 - material.reflectance) * diffuseColor);

        for (var i = 0u; i < lightsMetadata.directionalLightCount; i++) {
            let light = directionalLights[i];

            let l = normalize(-light.worldDirection);

            let fr = computeBRDF(v, n, l, a, f0, material.reflectance, diffuseColor);

            let E = light.color * light.illuminance * saturate(dot(n, l));

            L += fr * E;
        }

        for (var i = 0u; i < lightsMetadata.pointLightCount; i++) {
            let light = pointLights[i];

            let d = max(distance(light.worldPosition, input.worldPosition), MIN_LIGHT_DISTANCE);
            let l = (light.worldPosition - input.worldPosition) / d;

            let fr = computeBRDF(v, n, l, a, f0, material.reflectance, diffuseColor);

            let A = computeDistanceAttenuation(d, light.inverseRange);
            let E = light.color * light.intensity * A * saturate(dot(n, l));

            L += fr * E;
        }

        for (var i = 0u; i < lightsMetadata.spotLightCount; i++) {
            let light = spotLights[i];

            let d = max(distance(light.worldPosition, input.worldPosition), MIN_LIGHT_DISTANCE);
            let l = (light.worldPosition - input.worldPosition) / d;

            let fr = computeBRDF(v, n, l, a, f0, material.reflectance, diffuseColor);

            let cosConeAngle      = dot(-l, light.worldDirection);
            let cosConeDifference = max(light.cosInnerConeAngle - light.cosOuterConeAngle, MIN_DENOMINATOR);

            let S = pow(saturate(1.0 - (light.cosInnerConeAngle - cosConeAngle) / cosConeDifference), 2);
            let A = computeDistanceAttenuation(d, light.inverseRange);
            let E = light.color * light.intensity * S * A * saturate(dot(n, l));

            L += fr * E;
        }

        return vec4f(min(camera.exposure * L, vec3f(MAX_EXPOSED_LUMINANCE)), 1.0);
    }

    fn computeBRDF(
        v            : vec3f,
        n            : vec3f,
        l            : vec3f,
        a            : f32,
        f0           : vec3f,
        reflectance  : f32,
        diffuseColor : vec3f,
    ) -> vec3f {
        let h = normalizeSafe(v + l);

        let Fd = computeFresnelReflectance(v, h, vec3f(reflectance), vec3f(1.0));
        let fd = (1 - Fd) * diffuseColor / PI;

        let D  = computeMicrofacetDistribution(n, h, a);
        let V  = computeMicrofacetVisibility(v, n, l, a);
        let F  = computeFresnelReflectance(v, h, f0, vec3f(1.0));
        let fs = D * V * F;

        return fd + fs;
    }

    fn computeFresnelReflectance(v : vec3f, h : vec3f, f0 : vec3f, f90 : vec3f) -> vec3f {
        let voh = saturate(dot(v, h));

        return f0 + (f90 - f0) * pow(1.0 - voh, 5.0);
    }

    fn computeMicrofacetDistribution(n : vec3f, h : vec3f, a : f32) -> f32 {
        let noh  = saturate(dot(n, h));
        let noha = noh * a;
        let k    = a / (1.0 - noh * noh + noha * noha);

        return k * k / PI;
    }

    fn computeMicrofacetVisibility(v : vec3f, n : vec3f, l : vec3f, a : f32) -> f32 {
        let a2  = a * a;
        let nov = saturate(dot(n, v));
        let nol = saturate(dot(n, l));

        let GGXV = nol * sqrt((1.0 - a2) * nov * nov + a2);
        let GGXL = nov * sqrt((1.0 - a2) * nol * nol + a2);

        return 0.5 / max(GGXV + GGXL, MIN_DENOMINATOR);
    }

    fn computeDistanceAttenuation(d : f32, inverseRange : f32) -> f32 {
        let R = pow(saturate(1.0 - pow(d * inverseRange, 4)), 2);

        return R / (d * d);
    }

    fn normalizeSafe(vector : vec3f) -> vec3f {
        let vectorLength = length(vector);

        if (vectorLength == 0.0) {
            return vec3f(0.0);
        }

        return vector / vectorLength;
    }
`;

const STANDARD_MATERIAL_SHADER: Readonly<MaterialShaderDescriptor> = Object.freeze({
    code: STANDARD_MATERIAL_SHADER_CODE,
    vertexStageEntryPoint: 'vertexStage',
    fragmentStageEntryPoint: 'fragmentStage',
    requiredAttributeNames: Object.freeze([VertexAttributeName.POSITION, VertexAttributeName.NORMAL]),
    parametersByteSize: 32,
    requiresLights: true,
});

export { StandardMaterial };
