// At which road widths and plot depths does the height slope decide, and not the floor area limit?
// Prints the tables in PLAN.md from the same calculation the page uses. Run: node scripts/slope-table.ts
import { ZONES } from '../src/law.ts';
import { study } from '../src/space.ts';
import { site } from '../test/sites.ts';

const roads = [10, 12, 16, 20, 30];
for (const zone of [ZONES.Y10, ZONES.P3]) {
  console.log(`\n**${zone.name}** (limit ${zone.floorRatio} times the plot)\n\n| Plot depth | ${roads.map((r) => `${r} m road`).join(' | ')} |\n|${'---|'.repeat(roads.length + 1)}`);
  for (const depth of [25, 30, 35, 40, 45, 50, 60]) {
    const cells = roads.map((width) => {
      const { plot, tower } = study(site({ zone, width, size: [40, depth] }));
      if (!tower.most) return 'no tower';
      const { stop, total, floors } = tower.most;
      return stop === 'floorArea' ? `limit, ${floors.length}` : `${stop} ${(total / plot).toFixed(2)}`;
    });
    console.log(`| ${depth} m | ${cells.join(' | ')} |`);
  }
}
