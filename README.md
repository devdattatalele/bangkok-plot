# What can I build here?

A browser tool for someone who owns a plot in Bangkok. Draw the plot on the map and it shows the largest building the zoning and building rules allow, in 3D, and which rule stops it from being bigger.

Live: https://bangkok-plot.vercel.app

## What it does

- Opens on a sample plot of 40 by 40 m on Soi Sukhumvit 39, zone Y.10. The answer comes first: "About 22 floors fit. The height slope stops it."
- Draw your own plot, or drag a corner. Everything updates while you drag.
- Two classes of building: under 23 m, and a tower. If a tower is not allowed, it says why.
- Each rule that takes space away shows how many m² it costs. You can switch a rule off to see the space it takes.
- The city plan widens some roads. The land inside the planned road is taken off the plot, and setbacks start at the planned line.
- Every plot has its own link. A damaged link opens the sample with a plain message.
- Find a place by street name (English or Thai), station or coordinate.

## Not done yet

- The two designs that look like buildings, and the checklist with each clause in Thai and English.
- The check against real buildings near Phrom Phong.

## How it is checked

- Worked cases by hand are in PLAN.md and are tests.
- An independent brute force over every rectangle agrees with the search within 0.6% on 190 plot and road sizes.
- Every test was broken on purpose and shown to fail: `npm run break` changes one line of the code at a time and runs the test that should catch it.

## Run it

Node 24 or later.

```
npm install
npm run dev      # the page
npm test         # all tests
npm run break    # break the code on purpose, one line at a time
```

## Where things are

| File | What it holds |
|---|---|
| `src/law.ts` | The zone and building rules as data, with their clauses |
| `src/space.ts` | The one calculation: legal space, largest building, cost of each rule |
| `src/cut.ts` | Cutting shapes, on Clipper2 |
| `src/city.ts` | Streets, stations and planned road widths from the map |
| `src/link.ts` | The plot in the address, read as untrusted input |
| `src/scene.ts`, `src/overlay.ts`, `src/draw.ts`, `src/main.ts` | 3D view, map labels, drawing, the page |
| `PLAN.md` | Rule table with clauses, hand worked cases, slope tables |
| `DECISIONS.md` | Every call made without full information, and why |
| `NOTES.md` | Measurements, and every mistake the agent made |

## Sources

Map: © OpenStreetMap contributors, Microsoft and Google Open Buildings, through Overture Maps Foundation (ODbL). The law: the 2013 Bangkok city plan and its 2026 amendment, the Building Control Act regulations and the plan's transport map. PLAN.md names each document and clause.
