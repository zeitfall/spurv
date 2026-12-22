/**
 * The housings of a spot light source, which decide what becomes of the light outside its cone.
 *
 * @remarks `REFLECTOR` directs all of the light into the cone, so a narrower cone is brighter at its center.
 * @remarks `ABSORBER` absorbs the light outside the cone, so a narrower cone emits less light and is equally bright
 * at its center.
 */
const SpotLightHousing = Object.freeze({
    REFLECTOR: 'REFLECTOR',
    ABSORBER: 'ABSORBER',
});

type SpotLightHousing = (typeof SpotLightHousing)[keyof typeof SpotLightHousing];

export { SpotLightHousing };
