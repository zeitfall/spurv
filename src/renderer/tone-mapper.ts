/**
 * The tone mappers with which a render view maps the colors of its scene to the range that a display can show.
 */
const ToneMapper = Object.freeze({
    PBR_NEUTRAL: 'PBR_NEUTRAL',
    ACES: 'ACES',
    AGX: 'AGX',
});

type ToneMapper = (typeof ToneMapper)[keyof typeof ToneMapper];

export { ToneMapper };
