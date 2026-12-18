# Decisions

Each one: the call, the reason, what was rejected, what would change it. "Mine" is Devdatta's call. "Proposed" waits for a yes.

## D1. Zone: Y.10 ships (mine, 17 December, 19:35)
- **Call:** Y.10, near Sukhumvit 39. Devdatta ended the wait for a P.3 plot before the 21:00 cutoff. They check the sample plot on the city's map. Until they confirm it, the page says "Not confirmed here".
- **P.3 stays in the same table** and in the tests, so the switch remains one line of data.
- **Confirmed, 17 December, about 21:10:** Devdatta checked the sample plot on the city's map. It is Y.10. The page says so for that outline only. Any other outline still says "Not confirmed here".

What this replaces:
- **Call:** P.3. If no real P.3 plot is found on the city map by 21:00 on 17 December, ship Y.10 near Sukhumvit 39. The first cutoff was 18:41; Devdatta moved it the same evening.
- **In the meantime:** step 1 does not need the zone, so it is built on the Phrom Phong map. The zone's numbers sit in one table, so the switch is a change of data. One zone ships.
- **Reason:** in P.3 road width and distance to a station change what a condo can be, so the rules visibly matter. For the fallback, the Phrom Phong map data is already downloaded.
- **Rejected:** Y.10 first. Its zone rules have no condo size steps.
- **Would change it:** no confirmed plot in time. The Y.10 spot rests on a sale listing. Devdatta checks it on the city map too.

## D2. The law is the 2013 plan with its 2026 amendment
- **Reason:** section 111 of the 2019 Act keeps it in force. The ordinance of 13 March 2026 amends it and touches only factories.
- **Rejected:** the 4th revision. It has no legal force yet.
- **Would change it:** a new plan in the Gazette.

## D3. Where two texts differ, use the stricter one
- **Reason:** open space is 30% of the plot in the ordinance and Regulation 33, and 30% of the largest floor in Regulation 55. The plot is the larger base.
- **Rejected:** picking the text that allows more.
- **Would change it:** a written ruling from the city.

## D4. Choose the building class first, then go storey by storey
- **Reason:** the 6 m rule applies to the whole tower from the ground up.
- **Rejected:** a setback that grows with height. It would draw an illegal base.

## D5. Parking inside the building counts as floor area
- **Reason:** the definition counts every floor people can use. Plan clause 54 exempts only extra public parking.
- **Status:** our reading, labelled as an assumption in the tool. No ruling found.
- **Would change it:** a ruling from the Department of Public Works.

## D6. Map data ships as a file
- **Reason:** ten well formed requests to three public map servers returned no data on 17 December. Overture release 2026-12-16.0 downloaded without trouble.
- **Rejected:** live queries from the page.
- **Cost:** outside the shipped area there is no city around the plot.

## D7. Road width is asked, not read from the map
- **Reason:** 0 of 365 car roads at Asok and 0 of 270 at Phrom Phong have a width in the data. Width decides most rules.
- **Rejected:** guessing from the road class.

## D8. "Not checked" is its own state
- **Reason:** a missing check shown as a pass could cost the user money.
- **Applies to:** Don Mueang height zone, other roadside ordinances, zone outside the confirmed spot.

## D9. A 1.2 m parapet counts towards the height slope (accepted)
- **Reason:** the slope is measured to the top of the building.
- **Would change it:** a ruling. It is an assumption and is labelled as one.

## D10. Floor area bonuses are left out
- **Reason:** each depends on a promise the tool cannot check.

## D11. Research and building are separate sessions (mine)
- **Reason:** the transcripts asked for are the research and planning ones, unedited. Code written in the same session could not be taken out later.

## D12. Only the access key is removed from the transcripts
- **Reason:** we are told to keep it private. The doc says it was removed.
- **Rejected:** sharing it, or any other edit.

## D13. Stack: one Three.js scene (mine)
- **Condition:** the top view reads as a real map from step 1, with street and station names from our file, a scale bar, a north arrow and a box for a Google Maps coordinate.
- **Rejected:** MapLibre with Three.js on top. It needs a tile server.

## D14. The fire road is not planted ground (mine, our reading)
- **Reason:** Regulation 33 clause 3 asks for a driving surface. The plan asks for ground that soaks up water, to plant trees.
- **Effect:** the tower on the worked plot goes from 784 to about 608 m² a floor.
- **Would change it:** a ruling that planted paving counts.

## D15. Planted ground is half of the required open space (mine, our reading)
- **Reason:** the plan sets the open space as a minimum, then says half "of the open space". We read it as half of that minimum. No ruling found.
- **Rejected:** half of all ground left open. The biggest tower on the worked plot would fall to about 7,360 m² with floors at least 12 m deep, less than the low design.
- **Shown as:** our reading, with a line beside it that a stricter reading would make the tower smaller.
- **Would change it:** a ruling, or an architect who files in Bangkok.

## D16. Garden along one side, not a ring
- **Reason:** same floor size, a garden 6.3 m wide instead of 1.64 m, and the entrance does not cross it.
- **Rejected:** a square tower in the middle. With its entrance it is 10 m² short of planted ground.

## D17. 30 m² per parking space (assumption)
- **Reason:** bay plus half the lane is 19.2 m² by the ordinance. The rest is ramps, columns and turning.
- **Shown as:** "about X of your Y m² goes to parking", with the assumption beside it.

## D18. Satellite heights fill the gaps
- **Reason:** Google Open Buildings 2.5D Temporal, 2023, free under CC BY 4.0. On 334 buildings with a known height its typical miss is 5.0 m and its mean miss 12.2 m. A flat four storey guess misses by 6.4 m and 23.0 m.
- **Rejected:** a flat guess for all.
- **Limits:** low on towers over 90 m, and nothing built after 2023. Always drawn as an estimate.

## D19. CLAUDE.md goes public (mine)
- **Changed:** two lines. The email came out, and the line on a private repository now says public, because the brief asks for it.

## D20. Front setback of a low building over 15 m: 2 m, not 1.6 m (mine)
- **Reason:** ordinance clause 55 asks for 2 m of open space all round (โดยรอบอาคาร) any building over 15 m. Clause 50 alone gives 1.6 m on a 16 m road. D3 says take the stricter text.
- **Rejected:** clause 50 alone. Clause 55 has no exception for the road side.
- **Effect:** only on roads wider than 8 m and narrower than 20 m, where clause 50 asks for less than 2 m. Design A in the worked case stays at 7,840 m², because open space decides its floor, not the setback.
- **Would change it:** a ruling, or an architect who files in Bangkok.

## D21. If Y.10 ships, the station test uses an office on a 10 m road (mine)
- **Reason:** in Y.10 a station changes nothing for a condo. It does for an office over 10,000 m² and a hotel over 80 rooms, but a 12 m road satisfies the same clause (17 (8) and (10)). On the 16 m road of the worked case a station would still change nothing. A tower needs a road of 10 m or more, so the only road where a station matters is 10 m up to 12 m.

## D22. A building is cleared from the plot when its middle is inside the outline
- **Reason:** the map's outlines are a metre or two off, so a neighbour that slightly crosses the line should stay.
- **Shown as:** the page says how many buildings are hidden.

## D23. Hosted on Vercel as `bangkok-plot` (mine)
- **What is public:** the built page and the map file. The notes, law files and source are left out of the upload and answer 404.
- **Link to share:** https://bangkok-plot.vercel.app only. The long address of a single deploy asks for a sign in.

## D24. Polygon library: `clipper2-ts` 3.0.0, not `polygon-clipping`
- **Reason:** the plan said to test `polygon-clipping` hard. On 1,500 random plots, with the cuts this tool needs, it threw an error on 199 (13%) and took up to 3.3 seconds on one. It works in floating point, and a 6 m setback followed by a 6 m fire road gives edges that almost coincide. Clipper2 works in whole numbers, here tenths of a millimetre. On 20,000 plots it gave no errors and no wrong areas, and all 200,000 random points were on the right side. Average cut: 0.01 ms against 1.9 ms.
- **Rejected:** catching the errors and trying again with moved corners. It hides the fault and changes the plot. `clipper-lib` is the older version of the same library.
- **Risk:** version 3.0.0 is two weeks old. The version is pinned, and our own tests check its areas.

## D25. Building types: condo and office
- **Reason:** both are counted in square metres, and both are needed: the condo for the main case, the office for the Y.10 station test.
- **Left out:** hotel. Its rule counts rooms (80), so it would need a guess at rooms per floor.
- **Parking differs:** one space per 120 m² for a condo, one per 60 m² for an office (ordinance clause 84 (6) and (16)). The plan's table had only the first.

## D26. Planned road widening
Soi Sukhumvit 39 is road ข ๓๘ in the list behind the plan's transport map: an existing road to be widened to 16 m, from Phetchaburi Road to Sukhumvit Road. Soi Sukhumvit 26 is road ข ๕๔, also 16 m. Both were read in the plan's own map and list. No other street on our map is in that list.

What the law says:
- Clause 45: land inside a planned road may only serve transport and the public. So the plot loses the strip.
- Clause 36, last paragraph: for roads of class ก and ข that are existing roads to be widened, the planned line is the road line "for setting building lines and distances under the building control law". So setbacks, the 6 m around a tower and the height slope start at the planned line. The same paragraph lets the planned width count for the size steps of the zone. The correction of October 2013 did not touch it.

Where the law is silent, our calls, labelled on the page:
- **The strip does not count as plot area.** The plan defines the ratio on "land used as the site of the building", and clause 45 bars that use. Rejected: counting it because the owner keeps the title. On the sample that would allow up to 640 m² more under the zone limit. Would change it: a ruling from the city.
- **A tower still needs 10 m of road today** (Reg. 33 clause 2). Clause 36 speaks of lines and distances, not of the road a fire engine drives on. In 2024 the city's planning director said permits look at the width that exists, about a planned road in the draft plan (opt-news.com/news/40701). Rejected: the planned width.
- **Half of the widening comes from each side.** The same statement puts the line 8 m from the centre of a 16 m planned road.

The width today, 12 m, is from the Watthana district office's street list, read in a search result because the city's site refuses automated requests. A valuer's note of 2013 says 10 to 12 m, and gives the same road number (area.co.th, notice 69/2556). Devdatta confirmed the 12 m on 17 December.

## D27. What other applicants published (mine)
Devdatta asked another Claude session to look at what other applicants have put online for this task. It read about 70 public READMEs and opened a few live tools. No code was taken, and this session has not opened any of them. Two things came out of it:
- The planned widening was missing from our rules. The facts were then checked in the plan itself (D26).
- The tool will be checked against real buildings nearby.
Devdatta says this in the write up too.

## D28. The page says one plain sentence first
- **Call:** "About 22 floors fit. The height slope stops it." Then the two classes, then each rule with the floor area it costs.
- **How the reason is chosen:** by the calculation, not by the page. The zone or road limit if the total reaches it, the slope if every floor it leaves is used, otherwise the open space or the trees.
- **Rejected:** naming the rule that costs the most. Several can cost exactly the same, because without any one of them the zone limit takes over.

## Open
- The real plot: its corners, road and zone.

## D29. What goes public (Devdatta's call, 19 December, 02:30)
- **Call:** the repository is public without the `law/` folder. PLAN.md names each document and clause, so a reader can find them.
- **Reason:** 19 MB, and some files are ASA copies that may not be ours to republish.
- **Rejected:** pushing the PDFs too.
- **Also:** the live page stays on the version that says "Not confirmed here" for the zone everywhere. The repository has one more commit that says "Y.10, confirmed" on the sample outline only.
- **Would change it:** Devdatta asks for the deploy.
