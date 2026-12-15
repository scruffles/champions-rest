# Changelog

## 2026-12-14

### Added
- Pictures page: two photographs offered by the dealer JO Sports, as thumbnails that link to their listings: a full-length studio photograph the dealer dates to the 1870s, and Charley Mitchell's 1894 training camp on the beach, where the dealer puts Allen fifth from the left. Both identifications are the dealer's

### Changed
- Local builds no longer copy `public/images` (about 9 GB) into `dist`; the images reach the site only through `npm run upload-images`, as before

## 2026-12-01

### Added
- Pictures page (`/media`, in the menu): six featured pictures, cleaned from the best scans, and 23 thumbnails of Tom Allen, his fights and Champion's Rest, each with its paper and date and, where there is one, a link to its article (`data/media.js`)
- `scripts/build-media.cjs` makes the page's images from the uncleaned cuts (trim, tone, spots, thin scratches, print dots; nothing redrawn); `npm run upload-images` now syncs `public/images/pictures/media/` too
- Front page: Map and Pictures cards under "In this edition", in full rows of three, two or one

### Changed
- Menu: five links (Biography, Record, Map, Pictures, Articles), down from seven with Pictures. The title links home, "About this site" moves to the top line in place of "The life of Tom Allen 1839–1903", and the search box says "search the archive…" instead of having a label
- Menu, small screens: all five links stay on one line down to 320px, in the scrolled bar too, where the title is shortened to "C.R." at 960px and below; phones no longer show the date; on tablets search stays on the same line as the links
- Backlog: added a British Newspaper Archive subscription and the search for the photograph behind the January 1865 engraving (267)

## 2026-11-30

### Added
- Map, city and river level: zoom out past downtown and the St. Louis map switches to the whole city and its stretch of the Mississippi, from Chouteau Island down to Carroll Island and from Kirkwood to Belleville; the 1870 river, islands, back channels and built-up town traced from the Studley 1870 map (`mapdata/stl-city-1870.geojson`), with the parks, cemeteries and county roads of the time, the 1876 city limits, and railroads open by 1877; "Compare with today" works there too, against today's river, interstates and main roads (OpenStreetMap)
- Map: East St. Louis, Belleville, Venice and the river fight sites get their own pins on the city level (the America map still folds them into its St. Louis marker)
- Map, America view: railroads open by 1877, from Jeremy Atack's historical railroad database (Vanderbilt)
- Map places: Chouteau Island moved to where the 1870 map and today's map put it (the pin sat on Cabaret Island); Carroll Island, the Rhodes' Point fight, Bissell's Point, the Baptist Hospital and the Gravois road training camp now have locations
- Map, city level: the Studley scan is lined up with a rubber-sheet warp (`scripts/lifemap/studley-warp.cjs`: a polynomial plus a thin-plate spline through the control points), with the Eads Bridge abutments as control points in place of the courthouse star; the traced river is carried through it, so the downtown riverfront now meets the Eads Bridge instead of sitting ~400 m off. The 1876 city limits stop at the 1870 riverbank instead of following today's waterfront. The back channels behind Chouteau and Carroll islands open into the river at both ends, the river's outlines are smoothed, and a notch where two tracing tiles met is gone
- Map, city level: the river, islands and sand bars now come from the Mississippi River Commission's survey (St. Louis sheets 1880–81, 1:20,000, as digitized by the USGS) instead of the hand tracing of the Studley map, so the banks are accurate to tens of metres and match the downtown drawing at the switch; East St. Louis, Brooklyn, Venice and Cahokia get their built-up outlines from the same survey. The level now reaches south past Kimmswick
- Map places: the survey's charts name Carroll Island (chart 114, opposite Jefferson Barracks) and Foster's Island (chart 113, below Kimmswick, 22 river miles down), so both fight sites are now placed from the charts; town names on the map no longer give way to pin labels
- Map: arrow keys and Page Up/Down pan the map once it has focus, + and − zoom; the compare handle takes Home/End and Page Up/Down and reads out how much of each map shows
- Map: fights on a place card link to their entry on the Record page, which opens and scrolls to it (`/record?fight=<id>`)
- Map, city level, today: every named park, nature reserve and cemetery over about 0.1 km² is drawn (the Gateway Arch grounds, the riverfront and county parks), not just the historic ones, and the Gateway Arch is named, so the city keeps its landmarks when zoomed out
- Map build: `scripts/lifemap/mrc-river.cjs` (the survey's river), `scripts/lifemap/osm-city.cjs` (today's city from OpenStreetMap), `scripts/lifemap/railroads.cjs` (the railroad database for both maps), `trace-city-1870.cjs` (the hand-traced 1870 river, smoothed), `check-overlay.cjs city-1875|city-today` and `studley-tile.mjs` for checking and tracing against the Studley scan (`mapdata/reference/studley1870-control.json`)

### Changed
- Map: his grave is now placed in Bellefontaine Cemetery instead of between Bellefontaine and Calvary: Find a Grave has his headstone there, agreeing with article 209 (article 208 says Calvary)
- The map page loads on first visit instead of with the rest of the site: the main bundle drops from 3.5 MB to 2.7 MB (1.25 MB to 0.93 MB gzipped); the map's styles moved with it, sharing colours and type through `src/styles/vars.less`
- Files: everything now sits in three places: source in git, site images in `public/images/` (real files, no longer links into `~/projects/claude-ancestry`), and everything else worth keeping in a new gitignored `unpublished/` folder (see its `README.md`); `review/work/` is scratch again
- `npm run upload-images` syncs `public/images/articles/` instead of the old staging folder
- `scripts/import_articles.js` reads new articles from `unpublished/new-articles/`
- Record page: 64 entries down to 44 and "Questionable" from 33 to 7. Garbled or unnamed opponents are matched to the real bout ("Geo Tex" and "George Nes" are George Iles, "Bob Sails" is Bob Smith, "Jim Sella" is Jim Gallagher), lists of several men are split into their bouts, and entries that aren't bouts (the 1883 saloon wrestling match, a weigh-in) are dropped; added Rooke 1877 and the India off-hand matches; Dan Daly 1888 is no longer marked Questionable
- `bout-seeds.json` can now fix single fight entries (`fixes`: assign, split, drop) and mark a seeded bout `questionable`

### Fixed
- The compact navbar (and the map's full-screen header) no longer wraps or cuts off search between phone and desktop widths: the links tighten, the search box shrinks, and below 980px the bar's title gives way so all six links show
- Unknown map views (`/map/<anything>`) go to the St. Louis map, keeping `?place=`
- Full-page links for 9 articles (062, 088, 091, 149, 206, 213, 218, 240, 250) pointed at files that didn't exist; they now point at the page on file

## 2026-11-18

### Added
- Map, today's layer: Gateway Arch National Park with its ponds and trails, the Arch, the Arch museum entrance, the Old Courthouse and Busch Stadium with its field, each labelled (OpenStreetMap)

### Changed
- Map: pin and street labels no longer overlap; where two would collide the less important one waits for hover or focus, and the selected place's label always shows
- Map: timeline periods show their full name, short name or nothing, whichever fits, instead of cutting the name off (Cleveland)
- Map: the St. Louis view keeps the same point in the middle when the window resizes or full screen turns on or off
- Map: zoom, the compare switch and the swipe position survive a visit to the America tab

## 2026-11-17

### Added
- Map page (`/map`): Tom Allen's downtown St. Louis places on our own drawing of the 1875 city, with a swipe comparison against a drawing of today's streets (OpenStreetMap data), clickable pins, place cards with facts and sources, zoom and pan, and a clickable timeline of where he lived
- `data/places.js`: 40 located places (saloons, venues, fight sites, travels), generated from `review/places/places.json` by `scripts/lifemap/places.cjs`
- Map build (`npm run build-map`, `scripts/lifemap/`): today's streets fetched from OpenStreetMap, turned into 1875 by hand edits (`mapdata/stl-1875-edits.json`) checked against the 1875 Wm. C. Wilson & Bro. map; the scan is only a tracing reference and isn't published
- `npm test`: unit tests for the map scripts and helpers (Node's built-in test runner)
- Map: America view (`/map/america`): every town the papers put him in, drawn from Natural Earth outlines, with arcs from St. Louis (solid to fights, dashed to other trips), a St. Louis marker that lists the nearby places, and an Across the Atlantic box for Birmingham and London; timeline periods open whichever view holds their place
- Map: full-screen mode that fits the navbar, map, place card and timeline in a laptop window without scrolling; remembered per browser, Esc to exit, off on small screens

### Changed
- The article viewer's zoom gestures moved to `shared.jsx` so the map can use them too

## 2026-11-16

### Changed
- Article viewer: pinch (trackpad or touch) and Ctrl/⌘ + scroll-wheel zoom on clippings and full pages, keeping the point under the pointer in place; plain scrolling still scrolls
- "On this day": Home and the Articles hero now share one rule (`todaysPick`): lead with the most important article from the date, falling back to Article of the day only when nothing ran that date. They disagreed on 56 days a year
- `data/facts.js`, `data/fights.js` and new `data/quotes.js` replaced with the generated facts index (1,030 facts, 64 fight entries, 225 quotes); disputed facts are separate versions that point at each other
- Record page: shows the result most sources give, flags "Result disputed" and lists the other results with their sources under "Also reported"; Biography footnotes list the other versions of a disputed fact or fight

## 2026-11-15

### Added
- 47 re-cut clippings installed and uploaded to S3, each with a rebuilt thumbnail: 1000, 1004, 1009, 185, 186, 252, 407, 478, 493, 498, 506, 520, 525, 526, 539, 570, 573, 587, 633, 647, 667, 675, 681, 685, 699, 701 (crop from 702), 712, 739, 771, 777, 837, 859, 876, 891, 896, 897, 898, 906, 924, 930, 931, 942, 955, 962, 965, 974, 985
- Crop of 307 (`image-307c.jpg`) uploaded to S3; its thumbnail rebuilt
- `review/MISSING-PAGES.md`: articles whose clipping is missing a page, torn or cut short
- Facts index (`review/facts/`, `review/facts-index/`): every article re-read for facts, quotes and fights, each claim with an excerpt checked against the text (3,571 claims, 225 quotes, 783 fight entries); claims grouped into 1,027 facts and 64 bouts, with conflicts noted; disputed facts split into versions that reference each other, and fights list every disputed result. Tools: `scripts/facts-tools.cjs`, `scripts/facts-names.cjs`, `scripts/facts-group.cjs`; instructions in `.claude/skills/index-facts/`
- Draft `facts.js`, `fights.js` and `quotes.js` in `review/facts-index/draft/` (copied to `data/`); every Biography `<Ref>` and `<Fight>` id resolves in them

### Changed
- Duplicates merged and removed: 943 into 942, 986 into 985, 1005 and 1006 into 1004, 1010 into 1009
- `scripts/cut-clipping.cjs` trims horizontal rules and blank bands at each segment's ends (`--legacy=1` for the old trim); `scripts/clip-tools.cjs` and the `crop-clipping` skill added
- Search index rebuilt
- Hand-cut clippings installed and uploaded: 909 (`image-909c.jpg`), 926 (`image-926c.jpg`), 969 (`image-969c.jpg`); thumbnails rebuilt
- Merged: 906 text replaced by the full transcript and 907 removed; 909 text replaced by the full feature and 910–914 removed; 926 text replaced by the full column and 927 removed; 970 removed (same article as 969)
- `scripts/upload-images.cjs` also syncs the re-cut clippings (`image-NNNc.jpg`) from `public/images/articles`
- Article review finished and merged into the site data: new summaries for 933 articles, title fixes for 434, focus levels for 573, and tags for every article
- The records of 33 articles whose text or source changed were redone before the merge
- Hand transcripts for the Allen passages the OCR lost: 036, 045, 190, 274, 445, 892, 988
- Hand transcripts replace unusable OCR for 21 articles: 088, 094, 106, 145, 146, 147, 201, 242, 243, 255, 303, 508, 678, 891, 906, 909, 924, 926, 974, 985, 1009
- Transcript errors fixed: 106 (Egan, not Brooks, was knocked out), 109 ("both" principals arrested), 617 ($250 fine, 250 days); facts index note for 203 corrected (1869, not 1979)
- 59 more re-cut clippings installed, with thumbnails: the 44 that had passed with doubts, 145, 146, 147 and 201 (their old crops were whole pages), the re-cut fails 1017, 196, 221, 686, 723, 873, 902, 923, 963, 996, and 058. Every listed cut-off clipping is now re-cut except 769 (torn scan)
- 403 removed (reprint of 402). Dates corrected from the masthead: 030, 185, 398, 405
- `review/ISSUES.md` regenerated: no unusable transcripts and one crop left (769)

## 2026-11-14

### Added
- 467, 468 and 469 are one article over two pages: the combined crop is `image-467d.jpg` (page 5 columns 1-3 and page 8); 467 lists both full pages. The text is joined in reading order and 469 is removed. The earlier combined crop `image-467c.jpg` is kept on the site folder
- 467 and 468 are one article over two pages: the combined crop is `image-467c.jpg`, and 467 lists both full pages (`image-467b.jpg`, `image-468b.jpg`). The text is joined and 468 is removed
- Hand-cut clipping of 466 (`image-466c.jpg`); thumbnail rebuilt
- Hand-cut clipping of 452 (`image-452c.jpg`); thumbnail rebuilt
- Hand-cut clipping of 445 (`image-445c.jpg`); thumbnail rebuilt. Transcript replaced: the old text was the post-office tables
- Cut-off clipping of 441 re-cut from the full page (approved candidate): `image-441c.jpg`; thumbnail rebuilt
- Hand-cut clipping of 401 (`image-401c.jpg`); thumbnail rebuilt
- Hand-cut clipping of 354 (Missouri Republican, 1869-08-18): `image-354c.jpg`; thumbnail rebuilt
- Checked and kept: the current clippings of 338, 348, 352, 367, 400 and 455 (removed from the re-crop list)
- Cut-off clipping of 323 (Missouri Republican, 1869-06-16) re-cut from the full page: `image-323c.jpg`; thumbnail rebuilt
- Hand-cut clipping of 302 ("Tom Allen's Fight" listing, Missouri Republican 1869-01-11), now `image-302c.jpg`; thumbnail rebuilt
- 297 and 298 are one article: the merged crop is `image-298c.jpg`; 298 now holds the joined text and 297 is removed
- Re-crop of 303 (the Allen-Davis fight report, 1869-01-13): `image-303c.jpg`; thumbnail rebuilt
- Re-crop of 918 ("Bob Farrell, ex-lightweight", Post-Dispatch 1895-10-20) with its headline: `image-918c.jpg`; thumbnail rebuilt
- Re-crops: 105 (the Veteran article, `image-105c.jpg`), 133 ("Big ears of crazy men": both columns joined in reading order, `image-133c.jpg`), 615 (`image-615c.jpg`), 621 (`image-621c.jpg`) and 689 (`image-689c.jpg`); thumbnails rebuilt

### Changed
- Review notes audited against the data: records for crops and transcripts fixed after review are updated; `review/ISSUES.md` no longer lists removed articles; `review/FINDINGS.md` has a resolved section at the top

### Removed
- Duplicates 328, 518, 549, 834, 958, 1008, 646, 1001, 428, 609, 778 and 688 (header now in 689); each one's complete twin is kept
- Articles not about Allen: 614, 780, 901, 232, 233, 998
- Heading-only item 622 (its blurb text is 621)
- Article 408 (the same as 407), as you asked
- Article 304 (the same as 303), as you asked
- Articles 239, 246, 332, 362, 683 and 714, as you asked. Local and staging files are in the Trash; their S3 objects are still up (the deploy user lacks `s3:DeleteObject`)

## 2026-11-12

### Added
- Article 242's clipping: the crop of both pages (`image-242c.jpg`) replaces the full page as its clipping; the thumbnail is rebuilt from it
- Hand-cut clippings for 088, 218, 240 and 250 (`image-088c.jpg`, `image-218c.jpg`, `image-240c.jpg`, `image-250c.jpg`), replacing the old files; thumbnails rebuilt. Article 088 had no clipping on the site before

## 2026-11-10

### Fixed
- Article 195's title now matches its clipping ("Veteran Tom Allen confined to his bed")
- Article 073's summary no longer mentions McCoole, who isn't in the text

## 2026-11-08

### Added
- Article 242 has a second full page (`image-242b.jpg`). `localCopyFull` can now list several pages, and the page tab shows them in order with a "Page 1 of 2" label
- Hand crops of 13 step-1d articles (088, 091, 145, 146, 147, 149, 187, 201, 206, 218, 240, 246, 250) in `review/work/<id>/crop-by-hand.jpg`; not yet on the site
- `review/work/index.html`: local index of the step-1d pages with their file paths (gitignored)

### Removed
- Articles 232 and 233 (not about Allen) and 237 (probably a duplicate of 236) from `data/database.js`, `data/new_articles.json` and the search index. Their S3 images are still up: the deploy user lacks `s3:DeleteObject`
- Article 998 (not about Allen) from `data/database.js`, `data/new_articles.json` and the search index. Its local and staging images were moved to the Trash (`998-staging-*`). Its 4 S3 objects are still up: the deploy user lacks `s3:DeleteObject`

## 2026-11-06

### Added
- Source images from newspapers.com for the 10 articles that had none (055, 072, 073, 076, 095, 098, 105, 128, 195, 239): full page and crop for each, with thumbnails
- Transcripts for all ten new-source articles (055, 072, 073, 076, 095, 098, 105, 128, 195, 239), typed from the crops and full pages, not OCR; to be checked against the page
- Re-cut crops of 073, 095 and 195 from the full pages, which were cut off (uploaded)
- Re-cut edge-trimmed clippings 340, 345, 405 and 429 from the full pages (uploaded). Their crops live in the staging folder, which is the upload source
- Re-cut edge-trimmed or cut-off clippings 536, 549, 611, 644, 655, 687, 774, 800 and 957 from the full pages (uploaded)
- Full OCR text for 279 articles (000–281) in `data/new_articles.json`, so search covers them; 088 and 237 have no crop on disk and are still missing. Search index rebuilt

### Fixed
- `image-105.jpg` and `image-128.jpg` were copies of articles 102 and 125, so 105 and 128 showed the wrong thumbnails; replaced with their real sources
- Thumbnails are built from each article's crop (`localCopyEdited`) instead of `image-NNN.jpg`, so articles 000–281 no longer show the full-page masthead; all 1,008 rebuilt and uploaded
- Articles 055, 072, 073, 076, 095, 098, 105, 128, 195 and 239 point at their new crop and full page instead of placeholder paths
- `npm run upload-images` only synced `~/projects/claude-ancestry/staging`; run with `STAGING_DIR=public/images/articles` to upload the local article images. This sent the 20 new source files and `our-children-of-the-slums.jpg`, which was missing from S3

### Changed
- `.claude/CLAUDE.md`: image naming, working locations and the working rules for browser downloads, cropping, commits and subagents

## 2026-11-04

### Added
- Article review pipeline (`npm run review`): a restartable checklist of all 1,010 articles, a review rubric, per-article review records, a generated issues list and a findings file
- Pilot review of 20 key articles (crop, OCR, title, summary, importance, tags, paper name and extracted facts)
- Full review of all 1,010 articles: 2,194 extracted facts (455 linked to existing facts, 230 quotes), proposed title/summary/paper fixes, 440 articles flagged for new screenshots or checks in `review/ISSUES.md`, cross-article conflicts in `review/FINDINGS.md`. Not yet merged into the site data

## 2026-11-03

### Added
- Broadsheet redesign of the whole site: aged newsprint texture, worn blackletter masthead, blackletter drop caps, column rules
- New front page with lead story, "At a glance" facts, "On this day" and section teasers
- Articles split into a highlights page (article of the day / on this day hero, featured row, curated shelves) and an archive page
- Archive timeline by chapter of his life and year, with key/everything toggle and topic filters kept in the URL
- Article detail page with clipping, transcript (full OCR text for new articles) and full page views, zoom, earlier/later navigation, citation and related articles
- Fight record regrouped by period with filters, a results tally and expandable rows linking to sources
- Header search across all articles
- Thumbnail build script (`npm run build-thumbnails`) and curated collections in `data/collections.js`
- `npm run upload-images` checks AWS sign-in, builds missing thumbnails and uploads articles and thumbnails to S3

### Changed
- Article totals and year ranges are calculated from the data instead of hard-coded
- Biography keeps its full text and source footnotes, restyled to match
- Reviewed the 39 articles flagged `not_tom`: removed the 7 that are about other people or a horse, and restored the 32 that are about him with corrected titles, summaries, importance and tags (including the 1867 Goss fight report, the 1869 Gallagher rematch challenge and the 1873 indictments)
- Article 517 re-cropped to "A Card From Tom Allen" with a hand-checked transcript
- Articles can carry a `tags` field, which replaces the keyword-guessed topics
- Removed Bootstrap and Font Awesome
- Header search restyled as a printed form's fill-in-the-blank line
- Compact header (small nameplate, nav and search) slides in at the top once the full masthead scrolls away
- Deploy workflow updated to current GitHub Actions (checkout v7, setup-node v7, configure-aws-credentials v6)
- Node 24 for local development and the deploy build, set once in `.nvmrc`
- Deploys set cache headers so CloudFront picks up new versions: `index.html` is never cached, hashed build files are cached for a year, other files for five minutes
- Replaced Fuse.js with MiniSearch for full-text article search
- Search index is now built at build time and lazy-loaded (~960KB gzipped) on first search open
- Full OCR text of all 1,017 articles is searchable with fuzzy matching and prefix search

## 2026-11-02

### Added
- 736 newspaper articles (IDs 282-1017) from St. Louis Globe-Democrat, St. Louis Post-Dispatch, and St. Louis Republic (1867-1905)
- Each article includes cropped single-column image, full newspaper page image, and OCR text
- New metadata fields: `focus` (primary/secondary/passing), `tier` (1/2), `not_tom`
- Full OCR text preserved in `data/new_articles.json` for future use
- `visual-redesign` branch with dark navbar and updated color system (not yet shipped)

## Backlog

### Biography
- Rewrite the Biography from the facts index, section by section: cite the new articles as sources and add what the old text misses (the Indian Mutiny account of his army service, married or widowed, arrests, benefits, the saloon years), showing disputed facts as disputed
- Burial (Calvary or Bellefontaine) isn't stated in any article text; find the source before citing either

### Facts Index
- 219 facts still carry a free-text `conflict` note; split any that matter into versions with `review/facts-index/fact-disputes.json`
- Maybe later: a facts page and a quotes page built from the index (`data/facts.js`, `data/quotes.js`); in the menu they go under Sources (see Menu)

### Record Page
- 7 entries are still Questionable (one unclear source each: Patsy Reardon, Johnny Dyer, John Dwyer, "Jones", Dublin Tricks, Bob Farrell, the India matches); confirm or drop them if better sources turn up
- 16 undated fight mentions of men he fought more than once (McCoole, Goss, Posh Price, the Gallaghers, Davis) can't be placed and are left off; assign them in `bout-seeds.json` `fixes` where the article makes the bout clear
- "Young Gould" is taken to be Jack Gould; the old hand-made list had a separate win over "Young". Check if a source settles it
- Add more textual summaries and quotes to each entry (quotes are now in `data/quotes.js`)

### Menu
The menu is option D, so far with no groups. Keep five main links: add new pages in groups, not as a sixth link. Mockups are in `unpublished/design/menu-options/` (not in git); `options-2026-12-01.png` shows every option as first drawn. Its HTML files load the site's current styles, so they no longer match.

Where new pages go (group names are suggestions, not final):

| Main link | Pages, in order |
|---|---|
| **His life** (now Biography) | Biography · Timeline · People · The saloon |
| **Record** | on its own |
| **Map** | on its own |
| **Pictures** | on its own |
| **Sources** (now Articles) | Articles · Quotes · Facts |

- **When to group:** rename Biography to "His life" when its first new page (Timeline, People or the saloon) is ready, and Articles to "Sources" when Quotes or Facts is. Not "Archive": the full article list is already "The Archive". Existing page addresses stay the same
- **How groups work (not built yet):** no drop-downs. The main link opens the group's first page and stays highlighted on all of its pages, including each person's page. The group's pages are listed on a line below the menu, with the current one marked; Record, Map and Pictures have no such line. It isn't in the scrolled bar or the map's full-screen header. On phones it goes below search
- **Room:** His life's four links nearly fill a 390px phone (the group line hasn't been checked on narrower ones), so a fifth needs another look. People is one link to a list of people; each person's page is reached from there
- **Timeline:** decide first what it adds to the map's timeline of his life (legal troubles, saloon openings). If it becomes a section of the Biography, it needs no menu link
- **Front page:** add an "In this edition" card for each new main page, and keep the rows full (six cards now). Grouped pages are less visible in the menu, so the cards matter more
- **Option B (liked, kept as the alternative):** three items, **His life ▾ · Articles · About**. His life is a drop-down with Biography, Record, Map and Pictures, and would also get Timeline, People and the saloon (seven in all). Quotes and Facts would need a place, such as a drop-down under Articles. The title links home, and the scrolled bar shortens it to "C.R." on phones. *For:* the shortest menu, and it keeps About in it. *Against:* Biography, Record, Map and Pictures each take two clicks, seven is a long drop-down, and it has to work by touch, keyboard and screen reader (open and close, Escape, click outside). *Reconsider it* when the new pages are built, if D's second line feels crowded or groups need more pages than fit on it
- **Other options not chosen:** C, one "☰ Contents" button that opens a list of pages with short descriptions (most room, but hides every page; a mix of A on desktop and C on phones means maintaining two menus). A, all pages as separate links (with all five possible new pages, ten links: they wrap, and the scrolled bar cuts some off)
- **Not done:** the scrolled bar has no search on phones (as before) and no About link; its links are about 12px on a 390px phone and 10px at 320px

### New Pages
- **Timeline:** Tom Allen's life in order (fights, saloon openings, legal troubles, death), as its own page or a section (menu: His life)
- **People:** a page per notable figure (Jem Mace, Joe Goss, John L. Sullivan, Mike McCoole, etc.) with a mini-bio, their relationship to Allen through linked articles, and external links (menu: His life)
- **Champion's Rest saloon:** a page for the Market Street saloon (legal incidents, patrons, entertainment, closure) (menu: His life)
- **Map:** downtown St. Louis (`/map`), the city and river level, the America view (`/map/america`) with 1877 railroads, and full-screen mode are done. Still to do on the city level: the old county roads, parks and cemeteries are drawn with today's routes and outlines (Calvary has grown since 1875); Horseshoe Lake is today's shape (the survey doesn't reach it); the Eight-Mile House and Mount Olive House camps aren't located.
- **Map pictures:** optional pictures on place cards, captioned as the block or corner unless the building is certain. Candidates are in `unpublished/media/place-photos/` (`sources.json` has links, dates, rights and cautions): good ones for 417 Washington, Fourth and Washington, Hennessy's and the Daly fight; check each one's rights and credit before publishing. The headstone photo on Find a Grave needs its photographer's permission (or take our own). Still looking for 619 Market (try the Missouri Historical Society catalogue in a browser), Mozart Hall, the Fifth Street saloon and the Baptist Hospital
- **Masonic Hall:** check whether the hall where he umpired in January 1883 is the one photographed at Seventh and Market in 1880, and add it to the map if so
- **Biography, headstone:** it says a benefit paid for his headstone, with no source; article 208 only says the benefit was planned. Find out who put up the present stone and when
- **Pictures page:** the pictures printed in 1934 (247) and 1941 (255, including a featured one) were kept on the page, but their rights still need checking. The two JO Sports photos are the dealer's own listing pictures: ask JO Sports for permission, or take them down if they object. Watch eBay and other cheaper sellers for copies of either photo (listings and PDFs of their pages are in `unpublished/media/pictures/josports/`); decide whether the Biography should use these larger copies

### Articles & Scans
- **Go through `unpublished/`** (its `README.md` lists what is where) and decide for each item: put it on the site, keep it archived, or delete it. Known items:
  - 59 newspaper pages and PDFs from the old NAS "not uploaded" folder (Post-Dispatch 1903–1971 and others, `unpublished/media/incoming/unsorted/not uploaded/`). None are on the site; 12 have a date matching an existing article. Check each for a Tom Allen item and add the new ones as articles
  - 9 hand crops and 5 cut clippings in `unpublished/articles/<id>/` differ from the clipping the site shows; check whether any is better
  - 12 full pages downloaded from newspapers.com (`unpublished/articles/<id>/page-full.jpg`) for articles that already have a full page; check whether any is a better scan
  - 72 newspapers.com pages from the October search that never became articles (`unpublished/newspaper-pages/`, indexed in `unpublished/claude-ancestry/newspaper-pages-index.csv`); check the weaker hits for missed Tom Allen items
  - The enhanced portrait `unpublished/extras/image-255-remini-enhanced.pxd`, for the Media page or the picture archive
- Add newly found articles (review them, then extract and index their facts as described in `.claude/CLAUDE.md`). New pages go in `unpublished/new-articles/` for `scripts/import_articles.js`
- 25 articles link to a full page that isn't on file anywhere (not on this Mac, the NAS copy or S3): 023, 026, 031, 064, 083, 089, 101, 108, 110, 116, 120, 121, 122, 126, 139, 144, 166, 193, 207, 222, 231, 244, 245, 248, 254. Download them from newspapers.com or clear the link; another 15 never had one
- **British Newspaper Archive** (https://www.britishnewspaperarchive.com/): get a subscription some day and look for more articles, most of all on his years in England before July 1867 and his later fights there (such as Jim Stewart, March 1879). It has the *Illustrated Sporting News* (1862–70). Try *Bell's Life*, *Sporting Life* and the Birmingham papers if it has them, and watch for other Allens, such as the race walker James (Jem) Allen. Check its terms before putting any scans on the site
- **Photograph behind the January 1865 engraving (267):** find the original, and a copy to buy if there is one. Not found yet: neither the British Newspaper Archive nor newspapers.com had the picture (both checked 2026-12-01). With a British Newspaper Archive subscription, look for anything naming the photographer, and for ads by George Newbold or Ashford Brothers that list boxers (possible publishers, not confirmed). Still to check: the National Portrait Gallery's Newbold portraits, eBay, and dealers and auction houses. Leads and links, including a $2,000 photo the dealer says is Allen (not this one, not verified), are in `unpublished/media/photo-hunt-1865/notes.md`
- Download better scans for the pages in `review/MISSING-PAGES.md` where it would help, most of all 974 ("Tom Allen Badly Beaten"), 931 and 769
- **Pictures, left to check:** full pages from before 1884 (504 articles; only their clippings were checked); the 1884-and-later articles with no full page; sources for the site's `image-255b.jpg` (a fight drawing) and `tom-allen2.jpg`; a better scan of the *Famous Fights in the Prize Ring* engraving and the 1864 *Illustrated Sporting News* portrait; the St. Louis Star of 4 February 1912 (Part II of the Allen-Mace story, promised with pictures by George Grinham); the full-length 1869 photo by Louis Umber (article 330). Articles 1000 and 1004: re-cut the clippings to include his photo
- **619 Market:** the 1901 photo in article 996 shows the Champion's Rest sign on Market Street, and article 203 (1903) shows its front; use them on the map's place card
- **Picture archive:** 47 pictures are in `unpublished/media/pictures/` (originals, cleaned copies, catalog; look through `review.html`) and 31 are on the Pictures page (the two JO Sports photos aren't in `catalog.json`). Left out: opponents, other people, extra copies, and the fight drawing with no known source. Still to do: add rights for each, and bring in period maps and other scans

### Site & Infrastructure
- Test the redesign in Safari and on iPhone (only desktop Chrome has been checked), including the new pinch zoom in the article viewer
- Pages opened directly by URL (e.g. `/articles/579`) return HTTP 404 while still rendering, because S3 serves the app as its error page. Search engines may treat them as missing; fix with a CloudFront rule that rewrites them to 200
- First load is 2.4 MB (about 900 KB compressed), mostly the article database bundled up front. Split it or load it on demand
- Resolve the 55 Dependabot security alerts on old dependencies
- Delete the S3 objects of removed articles (the deploy user needs `s3:DeleteObject`)
- Look into viewership metrics

## Status

As of 2026-11-30. Update these numbers whenever articles, crops, pages or transcripts change.

| | Count | Notes |
|---|---|---|
| Published articles | 957 | All unique: duplicates and reprints are merged or removed |
| With text | 957 | 686 good (72%; a hand transcript or clean OCR), 271 rough OCR (28%): readable but with garbled words |
| With a clipping | 956 | 074's crop is the same file as its full page; 769's clip is cut short by a tear; 222 show the whole column, not just the Allen item (accepted) |
| With the full page | 917 (96%) | 40 have none on file, all early articles (ids under 260): 25 link to a missing page, 15 never had one |
| Reviewed and merged | 957 | Titles, summaries, focus and tags from `review/records/` |
| Missing or damaged pages | 20 | Listed in `review/MISSING-PAGES.md` |
| Indexed for facts | 957 | 3,571 claims grouped into 1,027 facts, 44 bouts and 225 quotes (`review/facts-index/`); 3 facts split into disputed versions, 219 carry a conflict note |
