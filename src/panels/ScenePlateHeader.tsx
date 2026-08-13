import { useTwin } from '../state/twinStore';
import { assetLabel } from './labels';

/**
 * Contents of the ScenePlate's external header row (~40–44px), rendered as
 * DOM ABOVE the canvas — never as an overlay inside it.
 *
 * The row height is fixed per tier, so the manual-hold indicator appearing or
 * disappearing on `toggleAto` cannot resize the WebGL box.
 */
export function ScenePlateHeader() {
  const selectedAssetId = useTwin((s) => s.selectedAssetId);
  const farms = useTwin((s) => s.farms);
  const atoEnabled = useTwin((s) => s.atoEnabled);

  return (
    <>
      <span className="mono plate__title">Thermal Arteries · Subsurface Twin</span>
      {selectedAssetId && (
        <span className="mono plate__selected">{assetLabel(selectedAssetId, farms)}</span>
      )}
      {!atoEnabled && <span className="mono plate__hold">Manual hold</span>}
      <span className="mono plate__hint">Drag to orbit</span>
    </>
  );
}
