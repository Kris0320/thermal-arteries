import { TwinCanvas } from './scene/TwinCanvas';
import { ScenePlate } from './ui/layout';
import { SceneBoundary } from './ui/SceneBoundary';
import {
  IdentityStatus,
  Revenue,
  AmbientTemp,
  Comfort,
  EnergyReserves,
  NetworkAssets,
  ScenePlateHeader,
  SceneLegend,
  Directives,
  GridIntelligence,
  FiscalTimeline,
  EstateFeed,
  OperationalHistory,
  UtilityRow,
} from './panels';

/**
 * Layout shell only — no panel markup, no numbers, no colour decisions.
 *
 * DOM order below IS the canonical reading order and the tab order:
 *
 *   monitor rail  identity → revenue → ambient → comfort → reserves → assets
 *   scene         plate header · canvas · plate legend
 *   control rail  directives+ATO → grid intelligence → timeline → estate → history
 *   utility       provenance + reset
 *
 * Tiers (index.css):
 *   ≥1330  three columns, rails scroll internally, no page scroll
 *   1024–1329  two columns — monitor rail becomes a band above scene + rail
 *   768–1023   one column, page scrolls
 *   <768       one column, scene first (visual order only, via CSS `order`)
 */
export default function App() {
  return (
    <div className="shell">
      <h1 className="visually-hidden">
        Thermal Arteries — Transport for London thermal grid operations
      </h1>

      <div className="rail rail--monitor">
        <IdentityStatus />
        <Revenue />
        <AmbientTemp />
        <Comfort />
        <EnergyReserves />
        <NetworkAssets />
      </div>

      <main className="plate-cell">
        <ScenePlate header={<ScenePlateHeader />} legend={<SceneLegend />}>
          {/* Only the canvas is inside the boundary: a WebGL failure must not
              take the eleven dashboard modules down with it. */}
          <SceneBoundary>
            <TwinCanvas />
          </SceneBoundary>
        </ScenePlate>
      </main>

      <div className="rail rail--control">
        <Directives />
        <GridIntelligence />
        <FiscalTimeline />
        <EstateFeed />
        <OperationalHistory />
      </div>

      <footer className="shell__utility">
        <UtilityRow />
      </footer>
    </div>
  );
}
