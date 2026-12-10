// Types for web/thinking-orbs.js (and for the standalone and global builds made from it).

export type OrbState = 'working' | 'searching' | 'solving' | 'listening' | 'connecting' | 'weaving' | 'composing' | 'breathing' | 'shaping';

export interface OrbOptions {
  /** Which animation. Default 'working'. */
  state?: OrbState;
  /** The tuned drawing: 64 (avatar scale) or 20 (inline scale). Two separate designs, not a zoom. Default 64. */
  size?: 64 | 20;
  /** Size on screen in CSS px when it is not `size` itself: the tuned drawing is scaled. */
  box?: number;
  /** 'dark' = light dots for a dark surface, 'light' = dark dots, 'auto' = read from the page. Ignored when `ink` is set. */
  theme?: 'auto' | 'dark' | 'light';
  /** One colour for the dots: any CSS colour, or 'currentColor' to follow the text colour. */
  ink?: string;
  /** Multiplier on the preset's own speed. Default 1. */
  speed?: number;
  /** Hold the current frame. */
  paused?: boolean;
  /** Show the representative still frame (what prefers-reduced-motion shows). */
  still?: boolean;
  /** Accessible name. false or '' marks the orb as decorative. Default: the state's English label. */
  label?: string | false;
  /** Where the search for data-theme / .dark / .light starts. Default: the canvas. */
  themeFrom?: Element | null;
}

export interface Orb {
  readonly canvas: HTMLCanvasElement;
  readonly options: Required<Omit<OrbOptions, 'label' | 'themeFrom'>> & Pick<OrbOptions, 'label' | 'themeFrom'>;
  update(next: OrbOptions): Orb;
  pause(): Orb;
  play(): Orb;
  /** Read the colours of the page again. */
  refresh(): Orb;
  /** Stop and release everything; a canvas created by mountOrb is removed from the page. */
  destroy(): void;
}

export const ORB_STATES: readonly OrbState[];
export const ORB_LABELS: Readonly<Record<OrbState, string>>;

/**
 * Put an orb on the page. `target` is a <canvas> to draw on, or any element (or its selector) to append a canvas to.
 * Returns null on a server, or when the target or a 2D canvas is missing.
 */
export function mountOrb(target: Element | string, options?: OrbOptions): Orb | null;

/** Register the <thinking-orb> element (default tag name 'thinking-orb'). */
export function defineThinkingOrb(tag?: string): void;
