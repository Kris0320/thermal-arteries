// Presentation-only label maps — the UI half of the "internal values stay
// semantic, labels are separate" rule already used by DIRECTIVE_LABELS /
// STATUS_LABELS / SEASON_LABELS in state/selectors.ts.
//
// Nothing here is state, and nothing here is derived: TwinState v2 is
// untouched. Farm labels are NOT duplicated — they are read from the store,
// which owns them (`Farm.label`).
import type { AssetId, Farm, GridStatus, HeatDestination } from '../state/twinStore';

export const GRID_STATUS_LABELS: Record<GridStatus, string> = {
  nominal: 'Nominal',
  load_shedding: 'Load shedding',
};

export const DESTINATION_LABELS: Record<HeatDestination, string> = {
  battery: 'Subterranean battery',
  farms: 'Vertical farms',
  estate: 'Housing estate',
  paused: 'Paused',
};

/** Farm names come from the store; only the two non-farm assets need labels. */
export function assetLabel(id: AssetId, farms: Farm[]): string {
  const farm = farms.find((f) => f.id === id);
  if (farm) return farm.label;
  return id === 'heat-battery' ? 'Heat Battery' : 'Estate Feed';
}
