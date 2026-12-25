// ── Presentation labels for contract enums ────────────────────────────────
import type { HeatDestination, OperationalStatus } from '../state/twinStore';

/** Sentence fragments: "Heat is going to …". */
export const DESTINATION_LABELS: Record<HeatDestination, string> = {
  battery: 'Heat battery',
  farms: 'Vertical farms',
  estate: 'Housing estate',
  paused: 'Nowhere, on hold',
};

/** The contract's status names are operator jargon; visitors read these. */
export const STATUS_PLAIN: Record<OperationalStatus, string> = {
  subsurface_stabilisation: 'Heat stored underground',
  surface_extraction: 'Heat sent to the surface',
  manual_hold: 'On hold',
};

export const DESTINATION_NOTES: Record<HeatDestination, string> = {
  battery: 'Heat is being stored underground, which cools the tunnels.',
  farms: 'Heat is going up the shafts to the three farms.',
  estate: 'Heat is going to the housing estate.',
  paused: 'Autopilot is off, so no heat is being moved.',
};
