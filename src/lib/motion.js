/**
 * Motion constants and helpers shared between JS and CSS.
 *
 * tailwind.config.js reads DURATION to build the `duration-press`,
 * `duration-overlay-in` and `duration-overlay-out` utilities, so a timing
 * change here reaches both the classes and the code that waits on them.
 */

/** Durations in milliseconds. */
export const DURATION = {
  // Hover and press feedback on buttons and other controls.
  press: 150,
  // Drawers, panels, modals and their backdrops opening.
  overlayIn: 300,
  // The same overlays closing. Exits are quicker than entrances.
  overlayOut: 200,
};

// The modal provider unmounts the view after this, so it must match the
// modal's own exit transition.
export const MODAL_EXIT_DURATION = DURATION.overlayOut;

/**
 * Whether the user has asked the OS to reduce motion.
 * @returns {boolean} True when animations should be skipped or shortened.
 */
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
