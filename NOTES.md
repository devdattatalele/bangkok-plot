# Notes

**Done:** step 1 on 17 December, 19:08. Step 2 the same evening: all rules for zone Y.10 with the planned road widening, the allowed space and the largest building in it, updating while you drag, each rule with the floor area it costs, a link for every plot, and street names in the search.
**Evidence:** the hand worked cases in PLAN.md are tests. A brute force over every rectangle agrees within 0.6% on 190 plot and road sizes. Every test was broken on purpose once and caught (`npm run break`). Dragging a corner for 5 seconds with everything recalculated: 16.7 ms a frame, the slowest 33 ms in 3D and 50 ms on the map, on an Apple M3.
**Live:** https://bangkok-plot.vercel.app
**Next:** both designs, the checklist with its Thai and English clauses, then the check against real buildings.

## Where the agent broke

1. **Empty locations.** A loop relied on bash splitting words. The shell here is zsh, which does not, so a batch of map queries went out with no location. *Caught:* the next tool rejected its area setting with a clear error. *Rule:* pass arguments one by one, and print the first request before sending a batch.
2. **Blamed the servers first.** The errors from that batch looked like server faults. Some were ours. *Rule:* on a 400, read our own request before the server's status.
3. **Open space was half the rule.** The answer gave 4.5% and left out the 30% minimum, which decides until 6.67 times the plot. The clause had been read. *Caught:* by Devdatta, with a second session. *Rule:* when a clause says "but not less than", the other rule goes in the same line.
4. **Parking was wrong.** The answer said one space per condo unit. The 60 m² trigger is one clause earlier, in 83. Only 84 had been read. *Caught:* same review. *Rule:* read the clause that says who a rule applies to before the one that says how much.
5. **Other points the last answer missed:** frontage of 16 m or 30 m for a road to count, 500 m measured from the platform, 12 m of frontage and a fire road for towers, plots on two roads. *Caught:* same review.
6. **A file named from a guess.** An ordinance was saved as "Benjakitti" because of a search summary. It was about Kanlapaphruek Road. *Caught:* on reading its first line. *Rule:* name a source after opening it.
7. **Nearly used a repealed limit.** The 2004 ordinance caps the area east of Ratchadaphisek at 45 m. A 2014 amendment repealed it. *Caught:* by looking for later versions on the council's list. *Rule:* no local limit goes in without a search for its amendments.
8. **Found the 2026 amendment late.** The 2013 plan had been called current before the list of its amendments was checked. A search summary even said no such ordinance existed. *Caught:* on the architects association's index. It changes only factories, so no number moved. *Rule:* check the index of amendments first, news second.
9. **An empty search was nearly read as "nothing there".** Some Gazette files extract as garbage, so searching them for "80 units" found nothing. *Caught:* the text looked wrong, so the pages were read as images. *Rule:* check that the text is readable before trusting a search of it.
10. **The tower broke a rule in our own table.** Design B was 28 by 28 m. Its fire road took all 816 m² of open ground, so nothing was left to plant, and rule 4 asks for half. Each rule had been checked alone, never together. *Caught:* by the second review. *Rule:* add up the ground. Building, fire road, garden and entrance must equal the plot.
11. **A rule was missing.** Ordinance clauses 52 (6) and 53 ask for a 12 m forecourt when a building is not beside the road. Only parts (1) and (2) of clause 52 had made it into the table. *Caught:* by the second review. *Rule:* go through a clause part by part and write down why each one is in or out.
12. **Agreement was taken as proof.** The plan said "this matches the other session's numbers" about the tower in point 10. Both had left out the same rule. *Caught:* same review. *Rule:* two matching answers prove nothing unless both checked every rule.
13. **A check that failed did not stop the commit.** Before the first commit, the search for keys and marker comments died on an unquoted `*` in zsh. The commands were joined so that the commit ran anyway. *Caught:* by reading the error in the output. Both searches were run again and were clean. *Rule:* quote every pattern, and join a check to the commit so that a failed check stops it.
14. **The break runner read nothing and called it a result.** It said all ten broken versions went uncaught. The reporter flag came after the file names, so Node ignored it and the runner parsed the wrong format. *Caught:* ten out of ten was not believable, and the raw output showed it. *Rule:* a runner first proves it can see a pass on unbroken code, and stops if it cannot read the output.
15. **A test that could not fail.** The test for points in the notch of an L shape still passed with the inside check broken, because the point chosen crosses no edges. *Caught:* by the break runner. *Rule:* pick the point that makes the code do its work.
16. **A browser check that expected the wrong thing.** It dragged a corner and expected "the outline crosses itself", but that shape only has a dent and crosses nothing. The app was right. *Caught:* by working out the sides by hand before touching the app. *Rule:* when a check fails, prove which side is wrong first.
17. **"Clearest side" that was not.** The opening 3D view was chosen by testing four corners near the ground. A tall neighbour covered part of the roof, which was never tested. It had been reported as fixed from a screenshot that showed the covered part. *Caught:* by Devdatta on the live page. *Rule:* test what the eye sees, roof and walls, and look at the screenshot for what is missing.
18. **The old table counted land it could not use.** PLAN.md gave 6.54 times the plot for a 40 by 40 m plot on a 10 m road. That script put part of the garden in front of the tower without keeping the 12 m way in clear that Regulation 33 clause 2 asks for. With it, the best is 6.30. *Caught:* a test built on the old number failed, and a separate brute force over every rectangle settled it. *Rule:* a number from a throwaway script is not an expected value until a second method gives it too.
19. **The first search missed better buildings.** It only tried a garden along one side, and found 6.24 where 6.30 is possible by also standing back from the road. *Caught:* by the same brute force. It now stays in the tests. *Rule:* check "the most" against trying everything.
20. **A tower that stopped being one.** With a limit switched off, floors got bigger, the total was reached below 23 m, and the result dropped to nothing. *Caught:* by the test that a limit never adds space. The tower is now built slimmer until it is at least 23 m high.
21. **A number written before it was measured.** A test said "10,438, from the brute force" before the brute force had run. It gives 10,425. *Caught:* by running it a minute later. *Rule:* run first, then write the number.
22. **Random plots that repeated.** The generator in the tests lost its low bits in JavaScript numbers and came round again after 16 plots. "250 random plots" were about 16, and the library comparison in D24 used the same one. *Caught:* plots 13, 29 and 45 printed the same corners. A proper generator is in, the tests now fail if two plots are alike, and the comparison was run again: same conclusion, new numbers. *Rule:* count the different cases, not the runs.
23. **The fire road test could not fail.** It checked that the garden and the fire road do not overlap, using the fire road the code reported. With the fire road forgotten, both checks were on nothing and passed. *Caught:* by the break runner. The test now measures the 6 m from the trees to the wall itself. *Rule:* a test never takes the code's own word for the thing it checks.
24. **A street test that passed without its main check.** Nothing tested that a side must look towards the street, only that the street is near. *Caught:* by the break runner. A 6 m deep plot now covers it.
25. **A whole rule was missing: planned roads.** All 17 clauses of the 2026 amendment were read, but clauses 44 and 45 of the plan itself never made the rule table, and neither did the last paragraph of clause 36, although its first paragraph was quoted. *Caught:* by Devdatta, with another session. *Rule:* this is mistake 11 again. Go through the plan clause by clause and write down why each one is in or out.
26. **The hand case was not the largest.** For Y.10 the hand figure put the tower 6 m from the road: 12,284 m². The code gave 12,303. *Caught:* by the test, and brute force sided with the code. Worked again by hand at 7.5 m it gives 12,303.2. *Rule:* a hand case proves the sum, not that nothing better exists. The brute force proves that.
27. **Fewer floors were never tried.** When the ground could not serve a full height building, the search only made it thinner, and gave up when it got too thin. *Caught:* by the test that a limit never adds space. Open space now caps the floor area directly.
28. **Two equal roads, decided by rounding.** On a plot between two roads of the same width, the way in went to whichever came out longer by a hair, so turning the plot changed the total by 1%. *Caught:* by the test that turns the plot. It now takes the shortest way out.
29. **The page named the wrong culprit.** It said the ground for trees stops the tower. Three rules cost exactly the same there, and it showed the first. *Caught:* by reading the page. The calculation now names the rule itself (D28).
30. **Small plots refused for no reason.** On a 26 by 28 m plot the tool said no tower fits. One does, with the garden round two sides. Our search only used one. *Caught:* by comparing 192 plot and road sizes with brute force, after a hand example in a test turned out wrong twice. It is now within 0.6% of brute force on every size compared. *Rule:* test the edges of a search, not only the case it was written for.
31. **Three wrong examples in one test.** Plots of 26, 29 by 40 and 29 m were written down as "trees decide here" without trying to beat them. Each had a better layout. *Caught:* by the test each time. *Rule:* for an example about a maximum, work out the bound first (here: plot minus 24 by 24 m), then pick the size.
32. **A drag test that dragged nothing.** The 3D drag measurement reported a perfect frame rate, but the mouse had missed the corner. *Caught:* the floor area never changed. *Rule:* a speed test also prints proof that the work happened.
33. **"Every break caught" was written before the run had finished.** The notes were committed with that line while the break runner was still going. It then missed one: the test for a road that is only wide enough in the plan also had a narrow far end, which refused the tower by itself. *Caught:* by waiting for the result before reporting. *Rule:* a claim goes into the notes after its output, not before. Mistake 21 again.

## What failed or stayed closed

- Public map servers: ten well formed requests to three servers, no data. Cause not found. Two early ones were answered "at capacity".
- The city planning site and its map: a bot check. Not worked around.
- The aviation authority: refuses downloads. So Don Mueang stays "not checked".

## Corrected from the other session

- The rough slope model assumed floors at least 12 m deep without saying so. It also had no planted ground and no parapet. Our first correction missed the planted ground too, so it was wrong as well. With all three, the slope decides up to 35 m deep on a 16 m road and up to 40 m on a 10 or 12 m road. Tables in PLAN.md.
- Setbacks that change storey by storey would give a tower an illegal base.
- The second review had the limit on floor 19. With the height slope it is floor 20.

## Measurements

| What | Asok | Phrom Phong |
|---|---|---|
| Buildings in the file | 1,034 | 1,099 |
| With a height or floor count | 280 (27%) | 54 (5%) |
| Height now from satellite, 2 m or more | 708 | 987 |
| Still no useful height | 46 | 58 |
| Car roads | 365 | 270 |
| With a width | 0 | 0 |
| Station platform outlines | 2 | 2 |

Area: about 900 by 900 m each. Source: Overture Maps, release 2026-12-16.0. Building sources inside it: OpenStreetMap, Google Open Buildings, Microsoft. Credit all of them on the page.

Satellite heights: Google Open Buildings 2.5D Temporal, 2023, tile `30e2c_2023_06_30/tile_wHHmRWWfT5c.tif` in the public bucket `open-buildings-temporal-data`, band 2. For each building we keep the 90th percentile of the pixels inside its outline. Licence: CC BY 4.0 or ODbL, our choice. Credit Google on the page. `data/heights/` maps the Overture building id to metres.

| Against 334 known heights | Typical miss | Mean miss |
|---|---|---|
| Satellite | 5.0 m | 12.2 m |
| Flat guess, 4 storeys | 6.4 m | 23.0 m |

Known heights are OpenStreetMap heights, or floors times 3.2 m.

Phrom Phong covers only the lower part of Sukhumvit 39. A plot further north needs a new download.

## Facts for the write up (Devdatta writes it)

- Clock started 17 December 2026, 17:23 IST. Deadline 19 December, 17:23 IST.
- The 2013 plan says "five years" in its first clause and is still the law.
- Height is measured two ways in two rules.
- On a 40 by 40 m plot the garden, not the 6 m setback, sets the size of the tower: 608 m² a floor, not 784.
- A tower has room for about three quarters of its floor area as homes and shared space. About a quarter goes to parking, by our assumption.
- On a 16 m road without a station, P.3 stops a condo at 10,000 m², before the 7 times limit on a 1,600 m² plot.
- Road width is missing from all 635 car roads in the map data.

## Law files

| File | What it is | From |
|---|---|---|
| plan-2556-gazette.pdf | 2013 city plan with the correction notice | download.asa.or.th |
| plan-2556-transport-map-and-roads.pdf | The plan's transport map and its list of 136 planned roads | download.asa.or.th |
| plan-2569-ordinance.pdf | 2026 amendment, factories only | download.asa.or.th |
| plan-2556-asa-summary-table.pdf | Summary table, not used as a source | download.asa.or.th |
| city-planning-act-2562.pdf | 2019 Act, section 111 | yotathai.org |
| mr33, mr55 (consolidated), mr69, mr71, mr72 | Building regulations. 71 is waste water, 72 is solar panels | download.asa.or.th |
| mr7-2517-parking-consolidated-to-mr64.pdf | Parking regulation | download.asa.or.th |
| bma-ordinance-2544.pdf | Bangkok building ordinance 2001 | download.asa.or.th |
| bma-benjakitti-2547.pdf, bma-benjakitti-amend2-2557.pdf | Park area, and its 2014 repeal | ASA, bmc.go.th |
| bma-ratchadaphisek-khlongtoei-2530.pdf | 15 m strip, 1987 (scan) | bmc.go.th |
| eia-notice-2566.pdf, eia-notice-2-2568.pdf | Environmental review | download.asa.or.th |
| suvarnabhumi-airspace-2551.pdf | Airport zone | ratchakitcha.soc.go.th |

Text copies that came out garbled were deleted. Read those PDFs as images.
