<!-- Generated from src/content/designRules.ts by `npx vitest run -u`. Edit that file instead. -->
# Colour and shape rules

Each colour has one job, and always comes with the same shape, icon or words. Nothing is told by colour alone.

| Colour | Means | Where, and in what shape |
| --- | --- | --- |
| Blue to orange | Temperature, from cool to warm | Pipes, and the tunnel temperature reading |
| Orange | Heat arriving, or heat in store | Light rising from the ground; the filled part of the heat battery |
| White | Selected, switched on, or what to press next | A still white edge: down the left of a goal, all round a building or its card; a switch that is on; the solid button for the next step |
| Orange pulses | Heat on the move, and which way | Bands with a pale core that travel along pipes and shafts |
| Green | In good condition | Passenger comfort, at 50% or more |
| Red | Something needs attention | Always with a warning icon and words, only in the panels |
| Blue-grey | Background, or a reading with no judgement | The city, energy reserves, past quarters |

Real things keep their own colours: crops are a dull green, lit windows a pale yellow, and soil brown. They say nothing about the network.

## Why

**Warm is orange, not green.** The original demo drew warm pipes in green. Green usually means “fine”, so the heat was hard to see. Blue to orange is easier to read, also for people who confuse red and green.

**A white edge, not a filled card.** The selected goal used to be solid white. It was the brightest thing on the screen and pulled the eye from the model. A tick looked like a finished task. Now a goal gets a white edge and two lit corners, and a building gets a white outline.

**The next step is lit.** Every panel used to look the same, so it was hard to tell what could be changed from what could only be read. Now the choices come first, the button to go on stands right below them, and the result is on the other side, without a frame. Whichever comes next lights up.

**Moving heat is orange.** The pulses used to be white. In winter the pipes turn blue, so sending heat to homes looked like sending cold air. Orange pulses show the heat, while the pipe keeps the colour of its temperature. White is now kept for what you picked and what to press next.

**Rising light, not rings.** White rings used to show where heat was going. They did not look like heat, and were easy to mistake for the selection.

**Red for warnings.** Warnings used to be amber, which is too close to orange. Red leaves orange for heat alone.

Colour values live in `src/ui/tokens.ts` and `src/ui/tokens.css`.
