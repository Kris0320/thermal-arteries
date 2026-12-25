/** Zoom and reset asked for by the buttons; the camera rig takes it from here. */
export type ViewCommand = 'in' | 'out' | 'home';
export const view: { command: ViewCommand | null } = { command: null };
