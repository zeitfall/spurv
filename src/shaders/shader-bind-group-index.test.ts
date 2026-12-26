import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CAMERA_SHADER_CODE } from './camera-shader-code.ts';
import { INSTANCES_SHADER_CODE } from './instances-shader-code.ts';
import { ShaderBindGroupIndex } from './shader-bind-group-index.ts';

describe('ShaderBindGroupIndex', () => {
    it('assigns the indices 0 to 3 to the camera, the instances, the material, and the lights', () => {
        assert.deepEqual(ShaderBindGroupIndex, {
            CAMERA: 0,
            INSTANCES: 1,
            MATERIAL: 2,
            LIGHTS: 3,
        });
    });

    it('provides the indices of the bind groups that the shared code declares', () => {
        assert.match(CAMERA_SHADER_CODE, /@group\(0\) @binding\(0\) var<uniform> camera /);
        assert.match(INSTANCES_SHADER_CODE, /@group\(1\) @binding\(0\) var<storage, read> instances /);
    });
});
