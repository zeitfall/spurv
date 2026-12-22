import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getToneMapperShader } from './tone-mapper-shaders.ts';
import { ToneMapper } from './tone-mapper.ts';

const TONE_MAPPERS = Object.freeze(Object.values(ToneMapper));

describe('getToneMapperShader()', () => {
    it('returns a frozen shader for each tone mapper', () => {
        for (const toneMapper of TONE_MAPPERS) {
            const toneMapperShader = getToneMapperShader(toneMapper);

            assert.equal(Object.isFrozen(toneMapperShader), true);
            assert.equal(Object.isFrozen(toneMapperShader.requiredAttributeNames), true);
        }
    });

    it('returns a different shader for each tone mapper', () => {
        const toneMapperShaderCodes = TONE_MAPPERS.map((toneMapper) => getToneMapperShader(toneMapper).code);

        assert.equal(new Set(toneMapperShaderCodes).size, TONE_MAPPERS.length);
    });

    it('returns shaders that require no vertex attributes', () => {
        for (const toneMapper of TONE_MAPPERS) {
            assert.deepEqual(getToneMapperShader(toneMapper).requiredAttributeNames, []);
        }
    });

    it('returns shaders whose entry points are the vertex stage and the fragment stage', () => {
        for (const toneMapper of TONE_MAPPERS) {
            const toneMapperShader = getToneMapperShader(toneMapper);

            assert.equal(toneMapperShader.vertexStageEntryPoint, 'vertexStage');
            assert.equal(toneMapperShader.fragmentStageEntryPoint, 'fragmentStage');
        }
    });
});
