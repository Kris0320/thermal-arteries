// ── Presentation labels for contract enums ────────────────────────────────
import type { AssetId, HeatDestination, OperationalStatus } from '../state/twinStore';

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

/** A place named in a sentence: pressing it picks it out on the model. */
export interface Place { id: AssetId; name: string }
export const DESTINATION_NOTES: Record<HeatDestination, (string | Place)[]> = {
  battery: ['Heat is going into the ', { id: 'heat-battery', name: 'heat battery' }, ', which cools the tunnels.'],
  farms: ['Heat is going up the shafts to ', { id: 'farm-1', name: 'Farm 1' }, ', ', { id: 'farm-2', name: 'Farm 2' }, ' and ', { id: 'farm-3', name: 'Farm 3' }, '.'],
  estate: ['Heat is going to the ', { id: 'estate', name: 'housing estate' }, '.'],
  paused: ['Autopilot is off, so no heat is being moved.'],
};
