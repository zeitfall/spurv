import type { RenderDeviceEventType } from './render-device-event-type.ts';

/**
 * A function that receives the events of one type that a render device reports.
 *
 * @typeParam T - The event type.
 */
type RenderDeviceEventListener<T extends RenderDeviceEventType = RenderDeviceEventType> = (
    event: RenderDeviceEventMap[T],
) => void;

interface RenderDeviceEventMap {
    [RenderDeviceEventType.DEVICE_LOST]: CustomEvent<GPUDeviceLostInfo>;
    [RenderDeviceEventType.UNCAPTURED_ERROR]: CustomEvent<GPUError>;
    [RenderDeviceEventType.COMPILATION_ERROR]: CustomEvent<GPUCompilationInfo>;
}

export type { RenderDeviceEventListener };
