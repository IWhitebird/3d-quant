// What a scene and a level are. A scene's slider values (`params`) are typed from its own `controls` list,
// so `p.sigma` is a number, a segmented switch is a union of its options, and a typo in a "try this" is a compile error.
import type * as THREE from 'three';

export type Vec3 = [x: number, y: number, z: number];
export type Tone = '' | 'good' | 'warn' | 'bad';

export interface Slider { key: string; label: string; min: number; max: number; step: number; value: number; fmt: (v: number) => string; type?: undefined }
export interface Seg { key: string; type: 'seg'; label?: string; value: string; options: readonly (readonly [value: string, text: string])[] }
export type Control = Slider | Seg;
/** The params object a list of controls produces: a number per slider, one of its option values per switch. */
export type ParamsOf<C extends readonly Control[]> = { [K in C[number] as K['key']]: K extends Seg ? K['options'][number][0] : number };

export interface Row { k: string; v: string; tone?: Tone; sw?: string }
/** The right-hand panel: one headline number, a few rows, and the matching Python call. */
export interface Readout { hero: { v: string; k: string; tone?: Tone }; rows: Row[]; code: string }
/** Called every frame with the eased slider values, the clock, the 0..1 build-up progress and the frame time. */
export type Update<P> = (params: P, time: number, reveal: number, dt: number) => void;

export interface Scene<P = Record<string, number | string>> {
  id: string; ref: string; nav: string; title: string; tex: string; plain: string; cam: Vec3;
  controls: readonly Control[];
  tries: readonly { label: string; set: Partial<P>; note?: string }[];
  init(group: THREE.Group): Update<P>;
  read(params: P): Readout;
}
export interface Level { n: number; name: string; tagline: string; scenes: Scene[] }
/** A scene as the app shell sees it: registered, and knowing its level. */
export type Staged = Scene & { lvl: Level };

/** Declares a scene. The params type is inferred from `controls`, nothing has to be written twice. */
export const defineScene = <const C extends readonly Control[]>(s: Omit<Scene<ParamsOf<C>>, 'controls'> & { controls: C }): Scene => s as unknown as Scene;
export const defineLevel = (l: Level): Level => l;
