# Plan

Status: research done, no product code yet. Written 17 December 2026, updated the same evening after a second review.

## Who it is for and what it answers

A developer who owns a plot in Bangkok and has not hired an architect yet.

The tool answers one question first: **what can I build here, and what is stopping me from building more?**

Done means: they draw the real outline, set the road and the building type, and see the legal space, two designs inside it, a checklist with the clause behind every line, and one plain sentence per design that says what stops it from being bigger.

## Zone

Y.10 (ย.10, dense residential), near Sukhumvit 39. P.3 (พ.3, commercial) stays in the same table of numbers and in the tests. See DECISIONS.md, D1.

## The law in force

- The 2013 city plan (Gazette vol. 130, part 41 ก, 16 May 2013). Its clause 1 says five years. Section 111 of the City Planning Act 2019 keeps it in force until a new plan covers the same area.
- A Bangkok ordinance of 13 March 2026 amends that plan. All 17 clauses were read. It changes only the factory rules. The floor area and open space numbers are unchanged.
- The Gazette correction of 9 October 2013 changes the first paragraph of clause 36, so the road rules cover any public road of the stated width.
- The 4th revision ended its 90 day public notice on 9 November 2026. It is not in force.

## Rule table

"Original" means read in the Gazette text or scan. "Consolidated" means read in the architects association (ASA) copy with later amendments merged in. Both kinds are in `law/`.

| # | Rule | Value | When it applies | Document and clause | Thai line | Plain English | Read in |
|---|---|---|---|---|---|---|---|
| 1 | Floor area limit | 7 times the plot | P.3, everything except detached and twin houses | Plan cl. 20 (1) | มีอัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดินไม่เกิน ๗ : ๑ | All floors together are at most 7 times the land | Original |
| 2 | Open space, plan | 4.5% of floor area | P.3 | Plan cl. 20 (2) | มีอัตราส่วนของที่ว่างต่อพื้นที่อาคารรวมไม่น้อยกว่าร้อยละสี่จุดห้า | More floor area needs more open ground | Original |
| 3 | Open space, minimum | 30% of the plot for housing, 10% for other uses | Always. The larger of 2 and 3 wins | Ordinance cl. 52 (1) (2); Reg. 33 cl. 6 | ต้องมีที่ว่างไม่น้อยกว่า 30 ใน 100 ส่วนของพื้นที่ที่ดิน | Housing leaves at least 30% of the land open | Consolidated |
| 4 | Ground for trees | Half of the open space. Our reading: half of the open space the law requires, and paved ground does not count | P.3 and Y.10 | Plan cl. 20 (2), cl. 17 (2) | ให้มีพื้นที่น้ำซึมผ่านได้เพื่อปลูกต้นไม้ไม่น้อยกว่าร้อยละห้าสิบของพื้นที่ว่าง | Half the open space lets water soak in | Original |
| 5 | Condo over 5,000 m² | 16 m road, or station within 500 m | P.3 | Plan cl. 20 (9)(ก) | ที่ตั้งอยู่ริมถนนสาธารณะที่มีขนาดเขตทางไม่น้อยกว่า ๑๖ เมตร หรือตั้งอยู่ภายในระยะ ๕๐๐ เมตร | Up to 10,000 m² needs one of the two | Original |
| 6 | Condo over 10,000 m² | 30 m road, or station within 500 m | P.3 | Plan cl. 20 (9)(ข) | ที่มีขนาดเขตทางไม่น้อยกว่า ๓๐ เมตร หรือตั้งอยู่ภายในระยะ ๕๐๐ เมตร | A big condo needs a very wide road or a station | Original |
| 7 | Office | Over 5,000 m²: 16 m road. Over 10,000 m²: 30 m road. Or a station | P.3 | Plan cl. 20 (11) | สำนักงานที่มีพื้นที่ประกอบการเกิน ๕,๐๐๐ ตารางเมตร | Same steps as a condo, counted on business area | Original |
| 8 | Hotel over 80 rooms | 16 m road, or station | P.3 | Plan cl. 20 (8) | โรงแรมที่มีจำนวนห้องพักเกิน ๘๐ ห้อง | A hotel is counted in rooms | Original |
| 9 | What counts as being on a wide road | 16 m road: 16 m of frontage, the far end joins a road of 12 m or more, plot within 300 m. 30 m road: 30 m of frontage, far end 16 m or more, within 500 m | Rules 5 to 8 by road | Plan cl. 36 (3) (4), as corrected | มีด้านใดด้านหนึ่งกว้างไม่น้อยกว่า ๑๖ เมตร ติดถนนสาธารณะ | Touching the road with a narrow strip is not enough | Original |
| 10 | Distance to a station | 500 m from the platform edge | Rules 5 to 8 by station | Plan cl. 37 | ให้วัดระยะจากแนวเขตชานชาลาสถานีรถไฟฟ้าขนส่งมวลชน | Not from the station name on the map | Original |
| 11 | High rise line | 23 m to the roof deck, or 10,000 m² and over | All uses | Reg. 33 cl. 1; ordinance cl. 5 (102) (110) | ให้วัดจากระดับพื้นดินที่ก่อสร้างถึงพื้นดาดฟ้า | From here the tower rules apply | Consolidated |
| 12 | Road for a high rise | 12 m of frontage on a 10 m road that stays 10 m wide until it joins another. Over 30,000 m²: 18 m | High rise or 10,000 m² and over | Reg. 33 cl. 2 | ยาวไม่น้อยกว่า 12.00 เมตร ติดถนนสาธารณะที่มีเขตทางกว้างไม่น้อยกว่า 10.00 เมตร | No tower on a small lane | Consolidated |
| 13 | Fire engine road | 6 m of driving surface, open to the sky, all round. May lie inside the setback. Not for low buildings | Same as 12 | Reg. 33 cl. 3 | ถนนที่มีผิวการจราจรกว้างไม่น้อยกว่า 6.00 เมตร | Fire engines reach every side | Consolidated |
| 14 | Clear distance | 6 m from neighbours and from the public road, above and below ground | Same as 12 | Reg. 33 cl. 4 | ต้องห่างจากเขตที่ดินของผู้อื่นหรือถนนสาธารณะไม่น้อยกว่า 6.00 เมตร | 6 m on every side from the ground up | Consolidated |
| 15 | Height slope | Twice the distance to the far side of the road, to the top of the building | Always | Reg. 55 cl. 44; ordinance cl. 49 | ต้องไม่เกินสองเท่าของระยะราบ | Further from the road means higher | Consolidated |
| 16 | Front setback | Road under 10 m: 6 m from the road centre. 10 to 20 m: a tenth of the width. Over 20 m: 2 m | Over 2 storeys or 8 m. Small housing up to 3 storeys, 10 m and 1,000 m² is exempt | Ordinance cl. 50 | ให้ร่นแนวอาคารห่างจากเขตถนนสาธารณะอย่างน้อย 1 ใน 10 ของความกว้างของถนนสาธารณะ | Not a steady rule: 1 m on a 10 m road, 2 m on a 20 m road | Consolidated |
| 17 | Walls with windows | 2 m up to 9 m high, 3 m above | Under 23 m | Reg. 55 cl. 50; ordinance cl. 54 | ผนังหรือระเบียงต้องอยู่ห่างเขตที่ดินไม่น้อยกว่า 3 เมตร | Windows need distance from the neighbour | Consolidated |
| 18 | Space around the building | 1 m up to 15 m high, 2 m above | Blank walls too | Ordinance cl. 55 | ต้องมีที่ว่างโดยรอบอาคารไม่น้อยกว่า 2 เมตร | A blank wall may be closer, not touching | Consolidated |
| 19 | Plot between two roads | Use the wider road | Roads 60 m apart or less, building 60 m wide or less | Reg. 55 cl. 45 | ของสายที่กว้างกว่า | This gives height back | Consolidated |
| 20 | Corner plot | Use the wider road | Building 60 m long or less on the narrow road | Reg. 55 cl. 46 | ตามแนวถนนสาธารณะที่แคบกว่าต้องไม่เกิน 60 เมตร | This gives height back | Consolidated |
| 21 | Road of 80 m or more | Height may be taken from it | Within 100 m, with a 12 m way out to it | Ordinance cl. 49 | ถนนสาธารณะที่กว้างไม่น้อยกว่า 80 เมตร | Rare | Consolidated |
| 22 | Canal or river | 3 m if under 10 m wide, 6 m if wider | Plot beside public water | Reg. 55 cl. 42 | ต้องร่นแนวอาคารให้ห่างจากเขตแหล่งน้ำสาธารณะ | Water is an edge with its own setback | Consolidated |
| 23 | Parking | Condo: 1 per unit of 60 m² or more; large building also 1 per 120 m². Office: 1 per 60 m² (clause 84 (6)); larger number wins, fractions round up | Large building: over 2,000 m², or 15 m high and over 1,000 m² | Ordinance cl. 83 (3) (16), 84 (3) (16), 85, 5 (101) | 1 คันต่อพื้นที่อาคาร 120 ตารางเมตร | Small units do not remove the parking | Consolidated |
| 24 | Environmental review | 80 units, or 4,000 m² of usable area | Condo or apartment. Hotel: 80 rooms or 4,000 m² | EIA notice 2023, rows 30 and 31 | ที่มีจำนวนห้องชุดหรือห้องพักตั้งแต่ ๘๐ ห้องขึ้นไป หรือมีพื้นที่ใช้สอยตั้งแต่ ๔,๐๐๐ ตารางเมตรขึ้นไป | Not a limit on size. It costs time. Shown as "needed", not as a fail | Original |
| 25 | Ratchadaphisek strip | No large building, hotel, shophouse or commercial building within 15 m of the road | Both sides, Sunthonkosa Road to Sukhumvit | Bangkok ordinance 1987 cl. 3 | ภายในระยะ ๑๕ เมตร จากเขตถนนทั้งสองฟากของถนนรัชดาภิเษก | Applies near Asok only | Original |
| 26 | Benjakitti Park | 23 m | Inside the park zone only | Ordinance 2004 cl. 4, as amended 2014 | อาคารที่มีความสูงเกิน 23 เมตร | The 45 m cap around the park was repealed in 2014 | Original for 2014 |

| 27 | Space in front, if not beside the road | 12 m wide if over 3 storeys, 6 m if lower. At least 1/6 of the building's outline long (side space may be added). Joined to the public road by an inside road 6 m wide, with 5 m of headroom if it runs under a building | Over 2 storeys or 8 m, except housing up to 3 storeys | Ordinance cl. 52 (6) | ถ้าสูงเกิน 3 ชั้น ให้มีที่ว่างกว้างไม่น้อยกว่า 12 เมตร | A building at the back of a plot needs a forecourt | Consolidated |
| 28 | What counts as beside the road | The wall facing the road is longer than 1/8 of the outline, and within 20 m of the road | Decides rule 27 | Ordinance cl. 53 | ต้องมีความยาวมากกว่า 1 ใน 8 ส่วนของความยาวเส้นรอบรูปภายนอกของอาคาร | A flag plot or a deep plot usually fails this | Consolidated |
| 29 | Passage behind | 2 m, uncovered, nothing in the way | Commercial buildings, factories and public buildings. A hotel is a public building. A condo is not on the list | Ordinance cl. 52 (7) | ทางเดินหลังอาคารได้ถึงกัน กว้างไม่น้อยกว่า 2 เมตร | Offices and hotels keep a clear path at the back | Consolidated |
| 30 | Planned road, the land | The strip inside the planned width is lost | Beside a road in the plan's list. Class ก 12 m, class ข 16 m | Plan cl. 44, 45 | ให้ใช้ประโยชน์เพื่อการคมนาคมขนส่งและสาธารณประโยชน์เท่านั้น | Land for the future road cannot carry a building | Original |
| 31 | Planned road, the line | Setbacks, the 6 m around a tower and the height slope start at the planned line | Existing roads that the plan widens, class ก and ข | Plan cl. 36, last paragraph | ให้ถือแนวเขตทางของถนนโครงการ ... เป็นแนวเขตทางของถนนสาธารณะ สำหรับใช้ในการกำหนดแนวอาคารและระยะต่าง ๆ | The road counts as if it were already widened | Original |

On a flag plot, rule 12 also asks a tower for a strip 12 m wide, kept clear, all the way from the road to the building.

### Y.10, the zone that ships

Floor area 8 times the plot and open space 4% of floor area (plan cl. 17). No condo size steps. Offices over 10,000 m² and hotels over 80 rooms need a 12 m road or a station. All building rules above stay the same.

### Shown as "not checked", never as a pass

| Item | Why it is open |
|---|---|
| Don Mueang airport height zone | The aviation authority's site refuses downloads and the Gazette notice was not found. The Suvarnabhumi notice (2008) was read: it names its sub-districts, and none is in Watthana or Khlong Toei |
| Other roadside no build ordinances | A 2017 Chula thesis counts 37 roads. The council's list was searched for Asok, Sukhumvit, Ratchadaphisek, Khlong Toei and Watthana only |
| Whether the 1987 Ratchadaphisek ordinance was changed later | It is not among the 11 repealed in 2023. No later change was found, which is not proof |
| Zone of a drawn plot | We confirm one spot by eye on the city map. Elsewhere the tool says "zone not confirmed here" |
| Road keeps its width to the next road | The user must answer. Map data has no road widths |
| Car entrance | Its centre must be 20 m or more from a junction, and 15 or more spaces need a public road at least 6 m wide (ordinance cl. 89, 90). The tool does not place the entrance |

## The directions, checked against the law

**Right as written:** open space is two rules with the switch at 6.67 times (P.3) and 7.5 times (Y.10); platform edge; tower rules; two height measures; front setback; window walls.

**Right but incomplete**
- Frontage: the far end of the road may be narrower (12 m for a 16 m road, 16 m for a 30 m road), and the plot must be within 300 m or 500 m of it.
- The 30% rule is for housing. For an office the minimum is 10%, so in P.3 the 4.5% rule takes over from 2.22 times the plot.
- Parking: the 60 m² trigger is in clause 83. Regulation 7 says the same, and its 2012 amendment changed only hotels and halls. No later change found.
- Parking floors count as floor area. That is our reading: the definition counts every floor people can use, and clause 54 exempts only extra public parking.

**Needs changing in the build directions**
1. *Setbacks per storey.* A building of 23 m or more needs 6 m clear from the ground up. Giving low storeys 3 m and high storeys 6 m would be illegal. So: pick the class first (low or tower), then go storey by storey. There are two legal spaces, not one.
2. *"Switching a rule on never adds space"* holds for limits only. Being near a station and the wider road on a corner plot give space back. Those are facts about the site, not switches, and the test must leave them out.
3. *The floor area limit in the worked case* needs a station within 500 m. On a 16 m road alone, P.3 stops a condo at 10,000 m².
4. *The rough slope model* is not the law. See the numbers below.

**Second review, checked the same way**
- The planted ground hole is real. The 28 by 28 m tower was not legal. A 24.7 m square, about 610 m² a floor, is right.
- The limit is reached on floor 20, not 19. Dividing 11,200 by 610.8 gives 18.3, but that skips the height slope, which trims every floor from 14 or 15 up.
- A square in the middle leaves a garden 1.64 m wide all round. The entrance has to cross it, which leaves 242 m² of the 252 m² needed. One garden along the side gives the same floor size, a garden 6.3 m wide, and no crossing.
- Clauses 52 (6) and 53 are right and were missing. Added from the text: the 1/6 length, the 5 m headroom, and the exception for housing up to 3 storeys.
- Clause 52 (7) also covers factories and public buildings, so it applies to hotels. It does not apply to a condo.

## Assumptions, shown as assumptions

| Assumption | Why | If it is wrong |
|---|---|---|
| Paved fire road is not planted ground | It needs a driving surface | The tower grows back towards 28 by 28 m |
| Planted ground is half of the open space the law **requires** | The plan says "half of the open space" and no ruling was found | If it means half of **all** ground left open, the biggest tower here falls from 11,200 to about 7,360 m², with floors at least 12 m deep |
| Fire road keeps square corners | Fire engines turn there | Rounding frees about 31 m² |
| 1.2 m parapet counts in the slope | The slope is measured to the highest part | Each floor under the slope gets 0.6 m deeper |
| Parking floors count as floor area | The definition has no exception for them | About a quarter of the floor area comes back |
| 30 m² per parking space | A 2.4 by 5 m bay plus half of a 6 m lane is 19.2 m² (ordinance cl. 86, 88). Ramps, columns and turning take the rest | At 25 to 35 m², parking takes 21 to 29% |
| Storeys of 3.2 m | Common for condos. The user can change it | Fewer or more floors under the slope |

## Worked case by hand, Y.10

Plot 40 by 40 m. Neighbours on three sides. Condo, storeys of 3.2 m.

### On a 16 m road

**Limits**
1. Plot: 1,600 m². Floor area limit: 8 × 1,600 = 12,800 m².
2. Open space: 30% × 1,600 = 480 m². The 4% rule passes that at 480 ÷ 0.04 = 12,000 m².
3. No size steps for a condo. A station changes nothing.

**Under 23 m:** the same as in P.3. 7 floors of 1,120 m² = **7,840 m²**.

**Tower**
1. The slope leaves this depth behind a front wall standing 7.5 m from the road: 26.5 m up to floor 14, then 25.4, 23.8, 22.2, 20.6, 19.0, 17.4, 15.8, 14.2 and 12.6 m. Floor 24 would be 11.0 m deep, under our 12 m. So 23 floors, 542 m of depth in all.
2. Call the tower w wide. Its floor area is 542 w. Ground for trees is half of 4% of that: 10.84 w.
3. The ground: tower and fire road take (w + 12) × 38.5. The way in takes 12 × 1.5 = 18 m². The rest is garden.
4. 1,600 − 38.5 w − 462 − 18 = 10.84 w, so w = 1,120 ÷ 49.34 = 22.70 m.
5. Total: 542 × 22.70 = **12,303 m²**, 7.69 times the plot. Under the limit of 12,800, so **the height slope decides**.
6. Our first try put the wall 6 m from the road and gave 12,284 m². Trying every rectangle one by one showed that 7.5 m is better.

### On a 12 m road that the plan widens to 16 m. This is Soi Sukhumvit 39

1. The plot loses (16 − 12) ÷ 2 = 2 m along the road: 80 m². Left: 40 × 38 = 1,520 m².
2. Floor area limit: 8 × 1,520 = 12,160 m².
3. Under 23 m: 70% × 1,520 = 1,064 m² a floor, 7 floors, **7,448 m²**.
4. Tower, 6 m behind the planned line: 26 m deep up to floor 13, then 25.0, 23.4, 21.8, 20.2, 18.6, 17.0, 15.4, 13.8 and 12.2 m. 22 floors, 505.4 m of depth.
5. Open space: 30% × 1,520 = 456 m², trees 228 m², so a garden of 228 ÷ 38 = 6 m. The tower is 40 − 12 − 6 = 22 m wide.
6. Total: 505.4 × 22 = **11,119 m²** on 22 floors. The height slope decides.

## Worked case by hand, P.3


Plot 40 by 40 m. Road 16 m wide on one side, neighbours on three. Condo, P.3, storeys of 3.2 m.

**Limits**
1. Plot: 40 × 40 = 1,600 m². Floor area limit: 7 × 1,600 = 11,200 m².
2. Open space: 30% × 1,600 = 480 m². The 4.5% rule passes that at 480 ÷ 0.045 = 10,667 m². At 11,200 m² it asks for 504 m².
3. Planted ground: half of that. 252 m² at 11,200 m².
4. Road: 40 m of frontage is more than 16 m, so up to 10,000 m² is allowed. More needs a station within 500 m.

**Design A, under 23 m**
1. Front setback 16 ÷ 10 = 1.6 m by clause 50. Sides and back 3 m.
2. Space left: clause 55 asks for 2 m all round, the road side too (D20), so (40 − 6) × (40 − 2 − 3) = 34 × 35 = 1,190 m².
3. Open space allows at most 1,600 − 480 = 1,120 m² of cover. So each floor is 1,120 m².
4. Planted ground: half of 480 = 240 m². No fire road is needed under 23 m, so it fits in the 480 m² left open, with 240 m² for the entrance and paths.
5. Storeys: 7 × 3.2 = 22.4 m, under 23. Eight would be 25.6 m.
6. Slope at the front wall: 2 × (16 + 1.6) = 35.2 m. Not a limit here.
7. Total: 7 × 1,120 = **7,840 m²**, 4.9 times the plot.
8. Parking: 7,840 ÷ 120 = 65.3, so 66 spaces. 66 × 30 = about 1,980 m² of the 7,840.

**Design B, tower, with a station within 500 m**
1. Planted ground takes 252 m². The tower and its fire road share the rest: 1,600 − 252 = 1,348 m².
2. Put the garden along one side, the full 40 m deep: 252 ÷ 40 = 6.3 m wide.
3. Left for tower and fire road: 33.7 m wide, 40 m deep. Take 6 m off each side: the tower is 21.7 × 28 = **607.6 m²** a floor.
4. Check: tower 607.6 + fire road 740.4 + garden 252 = 1,600 m².
5. Slope at the front wall: 2 × (16 + 6) = 44 m. Floor 13 with its parapet tops out at 41.6 + 1.2 = 42.8 m. So floors 1 to 13 are full: 13 × 607.6 = 7,898.8 m².
6. Above that the front edge moves back to (top + 1.2) ÷ 2 − 16:

| Floor | Top | Front edge from the road | Depth | Floor area | Running total |
|---|---|---|---|---|---|
| 14 | 44.8 m | 7.0 m | 27.0 m | 585.9 | 8,484.7 |
| 15 | 48.0 m | 8.6 m | 25.4 m | 551.2 | 9,035.9 |
| 16 | 51.2 m | 10.2 m | 23.8 m | 516.5 | 9,552.3 |
| 17 | 54.4 m | 11.8 m | 22.2 m | 481.7 | 10,034.1 |
| 18 | 57.6 m | 13.4 m | 20.6 m | 447.0 | 10,481.1 |
| 19 | 60.8 m | 15.0 m | 19.0 m | 412.3 | 10,893.4 |
| 20 | 64.0 m | 16.6 m | 17.4 m | 306.6 used of 377.6 | **11,200.0** |

7. The floor area limit is reached on **floor 20**. Without the slope it would be floor 19.
8. Beside the road? The front wall is 21.7 m. One eighth of the outline is 99.4 ÷ 8 = 12.4 m. It stands 6 m from the road. Yes, so no 12 m forecourt.
9. Parking: 11,200 ÷ 120 = 93.3, so 94 spaces. 94 × 30 = about 2,820 m² of the 11,200.

**Design B without a station:** the limit is 10,000 m². Planted ground falls to 240 m², so the garden is 6 m and the tower 22 × 28 = 616 m². 10,000 m² is reached on floor 17.

A script written separately from the steps gives the same figures, and finds no rectangle that needs fewer than 20 floors.

## Slope or floor area: which one decides?

40 m wide plot, station nearby, 3.2 m storeys. Printed by `node scripts/slope-table.ts` from the calculation the page uses. "Slope" shows how many times the plot is reached before the slope stops the building. "Limit" means the floor area limit is reached, and on which floor.

**Y.10** (limit 8 times the plot)

| Plot depth | 10 m road | 12 m road | 16 m road | 20 m road | 30 m road |
|---|---|---|---|---|---|
| 25 m | slope 2.85 | slope 3.14 | slope 3.98 | slope 4.57 | slope 6.29 |
| 30 m | slope 4.07 | slope 4.43 | slope 5.36 | slope 6.08 | slope 7.95 |
| 35 m | slope 5.19 | slope 5.59 | slope 6.59 | slope 7.40 | limit, 23 |
| 40 m | slope 6.30 | slope 6.72 | slope 7.69 | limit, 23 | limit, 22 |
| 45 m | slope 7.44 | slope 7.92 | limit, 23 | limit, 21 | limit, 20 |
| 50 m | limit, 23 | limit, 23 | limit, 21 | limit, 20 | limit, 20 |
| 60 m | limit, 21 | limit, 20 | limit, 19 | limit, 18 | limit, 18 |

**P.3** (limit 7 times the plot)

| Plot depth | 10 m road | 12 m road | 16 m road | 20 m road | 30 m road |
|---|---|---|---|---|---|
| 25 m | slope 2.85 | slope 3.14 | slope 3.98 | slope 4.57 | slope 6.29 |
| 30 m | slope 4.07 | slope 4.43 | slope 5.36 | slope 6.08 | limit, 22 |
| 35 m | slope 5.19 | slope 5.59 | slope 6.59 | limit, 21 | limit, 20 |
| 40 m | slope 6.30 | slope 6.71 | limit, 20 | limit, 19 | limit, 19 |
| 45 m | limit, 21 | limit, 20 | limit, 19 | limit, 18 | limit, 18 |
| 50 m | limit, 19 | limit, 19 | limit, 18 | limit, 17 | limit, 17 |
| 60 m | limit, 17 | limit, 17 | limit, 16 | limit, 16 | limit, 16 |

**The answer for Y.10:** the height slope decides on plots up to 45 m deep on a 10 or 12 m road, 40 m on a 16 m road, 35 m on a 20 m road and 30 m on a 30 m road. From 50 m deep the floor area limit decides on every road from 10 m up.

**The answer for P.3:** up to 40 m deep on a 10 or 12 m road, 35 m on a 16 m road, 30 m on a 20 m road and 25 m on a 30 m road.

**What changed from the first tables.** They came from a separate script that let the garden sit in front of the tower and did not keep the 12 m way in clear.
- At 35 to 45 m deep the real numbers are up to 4% lower. Example: 40 m deep on a 10 m road gives 6.30, not 6.54.
- One cell changed sides. In Y.10 at 45 m deep, a 12 m road now gives the slope, not the limit.
- From 45 m deep, some cells reach the limit one or two floors later.
- At 25 and 30 m deep nothing moved by more than 0.01.

## How the space is worked out

1. Project to metres around the plot. Take off the strip inside a planned road.
2. Choose the class: low, or tower.
3. For each storey take the plot outline, remove a strip along each edge (its setback for that class), and remove the strip near the road where the storey's top breaks the slope. The slope is a setback that grows: `top ÷ 2 − road width`.
4. What is left is the legal floor. Its area is exact for any shape.
5. Place a design inside it. For a tower, take the 6 m fire road around the footprint and the entrance, and check that enough ground is left to plant. Shrink the footprint until it is.
6. Check rules 27 and 28. If the building is not beside the road, keep the forecourt and the inside road clear.
7. Designs, numbers and checklist all read from that one result.

## Map and heights

- Top view reads as a real map from step 1: street and station names from our file, a scale bar, a north arrow, and a box to paste a Google Maps coordinate. The names are there: 33 named roads at Asok (32 with an English name), 24 at Phrom Phong (22), and the stations.
- Building heights, in this order: the Overture height or floor count, then Google's satellite estimate (`data/heights/`, CC BY 4.0), then a flat guess. The last two look different from the first, and the key says so.
- Satellite heights run low on tall towers. Against 43 buildings known to be 90 m or more (115 m on average) they gave 87 m.

## Stack

One Three.js scene (chosen). Drawing happens in the top view of the same scene, on roads and buildings from our own file. TypeScript, Vite, `clipper2-ts` for the cutting (D24), no backend, hosted on Vercel. No map server at all.

Rejected: MapLibre with Three.js on top. It brings street names ready made, but needs a tile server and two systems kept aligned.

## What we leave out, and why

- **Floor area bonuses** (up to 20%, plan cl. 51 to 57): each needs a promise we cannot check. Mentioned, not counted.
- **Other zones:** one done properly.
- **Flats, lifts, stairs, structure, cost:** that is the architect's job.
- **Shophouses, factories, warehouses:** own rules, other users.
- **Permission to build:** this is a first look, not legal advice, and the page says so.

## Order

1. Map with names, scale bar, north arrow and coordinate box, drawing, a plain block, live.
2. All rules and the legal space, live updates, worked case passing.
3. Real site, both designs, checklists, the "what stops you" line.
4. Break it, fix it. Nothing new after Saturday 11:00.
