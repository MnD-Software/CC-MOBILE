// Builds an offline creative handoff. Does not publish or alter the app.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'downloads','CakeCity-Marketing-Pack-2026-12-02');
for(const d of ['assets','artwork','copy','planning','claude'])fs.mkdirSync(path.join(out,d),{recursive:true});
const write=(file,text)=>fs.writeFileSync(path.join(out,file),text,'utf8');
for(const name of ['cake-city-logo.png','cake-city-celebration-hero.png'])fs.copyFileSync(path.join(root,'assets',name),path.join(out,'assets',name));
const h=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const csv=rows=>rows.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
write('START-HERE.txt',`CAKECITY — YOUR CELEBRATION STARTS HERE
Creative pack / 2 December 2026 / REVIEW COPY

Open REVIEW.html in a browser to inspect the artwork and download the written briefs.

CREATED
• 3 editable promotional designs in feed and story formats (6 HTML source files, with native-size PNG review exports after rendering).
• 5 corporate carousel slides, a branch counter display and a box-insert design.
• Campaign strategy; a 30-day calendar with captions, hooks and calls to action.
• A timecoded launch-film script; six feature-video scripts; four creator scripts.
• Kitchen/customer shoot list, product-photo shot list, distribution/measurement plan.
• Original music-production brief and commercial-audio clearance register.
• Claude master prompt, role briefs, acceptance checklist and source-asset register.

NOT YET CREATED
No finished MP4, recorded voiceover, licensed song, new customer footage or full product-photo library is included. The app recordings and real cake footage must be supplied or captured. Existing reels are reference material; HTML animation is not an MP4. No material has been posted, and no generation credits or music fees have been spent. The invideo CLI access check reports that this session is not signed in.

REVIEW BEFORE PUBLICATION
App installation links, launch date, welcome-offer eligibility, inventory, branch details and permissions for people/companies must be confirmed. Do not use store badges until the relevant listing is live. DIY, Club and tracking scripts are conditional on release verification. Corporate discounts follow the owner's per-order cake-weight bands: 2–5 kg = 5%; above 5 kg = 10%; below 2 kg = no stated discount. Confirm eligible products and stacking before publication.

CLAUDE COLLABORATION
Open claude/MASTER-PROMPT.txt and attach the pack to Claude, or point Claude Code at this folder. Claude has not been contacted by this generator. Keep app credentials, private customer records, payment data, LOGIN.txt and environment files out of all uploads. Claude output is a second creative pass, not evidence that the app works.
`);
write('planning/CAMPAIGN-STRATEGY.txt',`CAKECITY / CAMPAIGN STRATEGY / 2 DECEMBER 2026

Position: Your celebration starts here.
Audience: people planning birthdays, graduates, friends buying surprises, office organisers and existing CakeCity shoppers. Start within verified service areas; widen when fulfilment capacity is proven.
Outcome: first completed app orders and profitable repeat orders.

Creative platform 1 — YOUR CAKE. YOUR WAY.
Show a real person choosing a flavour and finish, then the actual cake. Use DIY footage only after the published flow is verified. Never imply a 3D preview guarantees exact decoration.
Creative platform 2 — SMALL WINS DESERVE CAKE.
First salary, a finished project, an exam result, a promotion, a reunion. Product and emotion first; app convenience second.
Creative platform 3 — THE BIRTHDAY GROUP CHAT.
Friends over-planning a surprise; one person orders. Fictional messages and actors, with no real customer data. The joke is shared confusion, not incompetence.
Creative platform 4 — A LITTLE WELCOME TREAT.
KES 100 off the first eligible app order, only after production offer rules are confirmed. No invented deadlines or scarcity.
Creative platform 5 — YOUR NEXT SWEET CHAPTER.
Show real Club progress and available benefits, never imply a paid subscription or promise unconfirmed rewards.
Creative platform 6 — OFFICE CELEBRATIONS, SORTED.
Target HR, office admins, procurement and executive assistants. Lead with branding, quotations and coordination; confirm portal access before showing a client session.

Visual system
White #FFFFFF canvas; pink #EC008C and berry #B80068 for emphasis; dark cocoa #32172D text. Bright reflected edges, soft shadows and restrained glossy panels. One large headline and one clear action per asset. Real food texture and people balance the polished brand pieces. Never use fake food imagery as a promised product.

Channel sequence
Before release: product stories, kitchen proof and a legitimate launch-interest route. After release: install/order demonstrations and validated welcome offer. Then: retarget interested audiences and support repeat orders. Use existing branch customers as the first audience; do not require scanning as the only route.
Organic: four short videos a week plus Stories on publishing days. Paid: test different opening pictures and messages, not colour swaps. Use opt-in owned channels for reminders.

Suggested initial media allocation (recommendation, no spend authorised)
50% customer acquisition; 25% creator-content amplification; 15% retargeting where eligible audience size and consent allow; 10% creative experiments. Keep corporate lead generation a separate campaign with its own budget and conversion definition. Rebalance by contribution after discounts, delivery costs and media, not cheap views alone.

Cadence
Week 1: desire and trust. Week 2: simple ordering proof. Week 3: celebrations and creators. Week 4: Club, repeat use and corporate enquiries. The calendar uses days relative to an approved launch, avoiding invented launch dates.
`);
const posts=[
['Product','Small win. Big slice.','Milestone','First salary? Finished exams? Some moments deserve cake. What are you celebrating?','Tell us your small win','Cake texture and friends'],
['Story','Caramel or chocolate?','Flavour vote','Two very good choices. One celebration. Pick your team.','Vote in Stories','Two real cake shots'],
['Video','The birthday group chat has 87 messages.','Group chat','The cake conversation can be shorter. Pick a flavour, confirm the details and let the surprise begin.','See how ordering works','Actors and verified ordering capture'],
['Carousel','What size cake does your gathering need?','Useful search','Start with your guest count. Browse the published size options and ask us when you need help.','Save this for party planning','Confirmed serving guide'],
['Video','From our kitchen to your moment.','Kitchen proof','A little look at the care behind your celebration.','Meet the team','Staff and kitchen permission'],
['Story','Your celebration playlist needs a flavour.','Conversation','If your weekend had a cake flavour, what would it be?','Reply with your flavour','Food close-up'],
['Review','What made people stop scrolling?','Internal optimisation','Review viewing retention, product interest and completed orders. Publish no invented results.','Choose next week’s hook','Campaign analytics'],
['Video','Your cake. Your way.','DIY','Choose your flavour. Explore your finish. Make the moment yours.','Explore DIY when available','Verified DIY recording'],
['Story','A little welcome treat.','Welcome','Your first eligible app order could be KES 100 sweeter. Check the available offer in your account.','View your offer','Live offer and eligibility proof'],
['Video','Ordering a surprise? Start here.','Order demo','A few clear choices, one lovely surprise. Here is how to order through CakeCity.','Start your celebration','Released checkout flow'],
['Carousel','Three cakes. Three moods.','Flavour discovery','Something creamy, something chocolatey, something fruity. Which mood are you bringing?','Explore the collection','Confirmed featured products'],
['Video','The box-opening moment.','Unboxing','The best part is seeing their face.','Share with your celebration partner','Consenting recipient and real cake'],
['Story','Ask the kitchen.','Questions','What have you always wanted to ask our cake team?','Send your question','Staff member'],
['Review','One useful change for next week.','Internal optimisation','Compare hooks with comparable reach and spend. Keep the clearest purchase path.','Update the next creative','Analytics'],
['Video','POV: you became the office birthday person.','Creator','One cake. A whole office ready for a break.','Share with your office organiser','Actors and office permission'],
['Story','Which finishing touch would you choose?','DIY vote','Keep it simple or add a little celebration?','Vote for a finish','Published inventory options'],
['Video','Cake sounds better up close.','ASMR','Cream, crumbs and a very good reason to pause.','Save your next cake idea','Real slicing and piping audio'],
['Carousel','Office celebrations, sorted.','Corporate','Bring your team’s moments together with CakeCity. Ask about corporate ordering and branded cakes.','Enquire about corporate ordering','Approved company and product imagery'],
['Video','The surprise they did not see coming.','Creator reaction','The planning was quiet. The reaction was everything.','Plan your next surprise','Consenting adult cast'],
['Story','What should we make next?','Comment-led','Tell the cake team the flavour pairing you would love to see.','Send your pairing','Kitchen answer'],
['Review','Which audience bought again?','Internal optimisation','Separate new customers, repeat purchasers and corporate leads. Do not infer loyalty from views.','Review repeat orders','Consented measurement'],
['Video','Your next sweet chapter.','Club','Every eligible purchase moves your CakeCity story forward. Open Club to see your progress and available benefits.','Open your Club','Verified Club account capture'],
['Story','Your next celebration is closer than you think.','Reminder','Whose birthday is coming up? Start planning something thoughtful.','Save a cake idea','Product image'],
['Video','Pickup can be part of your plan.','Pickup demo','Choose an available pickup branch and time while ordering.','Check available pickup options','Live branches and slot availability'],
['Carousel','Meet your celebration favourites.','Customer proof','Real cakes, real moments. A few favourites from this month.','Choose your next flavour','Customer permission and accurate attribution'],
['Video','Follow the journey of your order.','Tracking','See your order updates in the app. Rider location appears when sharing is active.','Open your order','Verified tracking capture; private details hidden'],
['Story','Deals & Steals, when you fancy a treat.','Offers','Explore the offers available to your account today.','View available offers','Current offer inventory'],
['Review','What did the campaign earn?','Internal optimisation','Review contribution, discount use, customer care, repeat orders and fulfilment capacity.','Set next month’s creative','Business report'],
['Video','Some moments need no special occasion.','Hero cutdown','You bring the people. We will help with the cake.','Start your celebration','Cake and gathering footage'],
['Carousel','Your celebration starts here.','Campaign close','From a little win to a big gathering, make it a CakeCity moment.','Explore CakeCity','Approved installation or ordering destination']
];
write('planning/30-DAY-CALENDAR.csv',csv([['Launch-relative day','Format','Opening hook','Campaign','Caption','Single CTA','Required asset / verification'],...posts.map((p,i)=>[i+1,...p])]));
const films=[
['L01','Launch film',30,'Your celebration starts here.','0–3: open on a cake box being opened. 3–8: first-salary, graduation and office moments in three human shots. 8–14: a real app flavour/size selection. 14–20: kitchen finishing and careful boxing. 20–25: the recipient’s reaction; hold the smile. 25–30: cake, logo and one confirmed destination.','A little win. A big day. Someone you love. Whatever you are celebrating, make it yours. CakeCity. Your celebration starts here.','Real product and people; app ordering verified; destination confirmed'],
['F01','DIY',15,'Your cake. Your way.','0–2: real cake close-up. 2–6: select a published flavour. 6–10: choose an available finish. 10–12: preview and confirmed price. 12–15: final cake and CTA.','Choose the flavour. Find your finish. Make the moment yours.','Verified DIY flow; preview described as illustrative'],
['F02','Ordering',15,'One lovely surprise. A few clear choices.','0–3: surprise being planned. 3–8: choose product/options. 8–12: review real checkout details. 12–15: confirmation and one CTA.','Pick your cake. Confirm the details. Let the surprise begin.','Record released payment flow; never imply test checkout is a public free offer'],
['F03','Pickup',12,'A cake stop in your day.','0–3: customer entering real branch. 3–7: select available pickup branch/time. 7–10: handover. 10–12: cake and CTA.','Choose your pickup. Collect your moment.','Live branch list, slot availability and filming permission'],
['F04','Tracking',15,'A little anticipation. A clear update.','0–3: awaiting a celebration. 3–8: confirmed/kitchen/dispatch stages. 8–12: real rider location only when actively shared. 12–15: delivered cake.','From the kitchen to your doorstep, follow the updates in your order.','No staged live GPS; anonymise contacts, route and address'],
['F05','Welcome offer',12,'A little welcome treat.','0–3: KES 100 offer typography. 3–8: show eligible offer selection in actual checkout. 8–12: applied discount, cake and CTA.','Your first eligible app order, a little sweeter. Check your welcome offer.','Production coupon active; terms/stacking confirmed'],
['F06','Club',15,'Your next sweet chapter.','0–3: physical-looking Club card in actual app. 3–8: purchase progress. 8–12: actual available benefit and celebration. 12–15: Club CTA.','Make a memory. Follow your progress. See what your next chapter holds.','Only actual eligible rewards; do not invent free cake or universal benefit']
];
write('copy/VIDEO-SCRIPTS.txt',films.map(([id,title,duration,hook,visual,vo,gate])=>`${id} / ${title.toUpperCase()} / ${duration}s / 9:16
HOOK: ${hook}
PICTURE: ${visual}
VOICEOVER: ${vo}
SOUND: Original instrumental, tactile food sounds above the bed, one short CakeCity sound signature on the final card. Deliver a silent/captioned master too.
VERIFY: ${gate}
ALT OPENING: ${id==='L01'?'Start on a graduate lifting the cake box instead of an app screen.':'Start on the human reason for this feature, then show one clear action.'}
`).join('\n'));
write('copy/CREATOR-BRIEFS.txt',`FOUR CREATOR VIDEOS / 15–25 SECONDS EACH
Use real people and real product. The lines below are scripts for actors/creators, not testimonials. Creators should use their own natural English/Swahili register; do not force Sheng. Disclose commercial partnerships as required. Obtain paid-use and edit permissions before amplification.

C01 — THE BIRTHDAY GROUP CHAT
0–3s: phone notification pile-up; “We have discussed this birthday for three days.”
3–9s: creator: “Let me sort the cake.” Show three clear choices in verified ordering.
9–17s: group reaches the surprise, cake opens.
17–21s: “Now who is bringing the candles?” Show only accessories actually included/ordered.
CTA: “Start with the cake.”
Props: fictional group chat; real product; actor friends. No invented speed claim.

C02 — FIRST SALARY, FIRST SLICE
0–3s: creator places a cake on a small table: “I said I would celebrate this.”
3–10s: one true personal achievement, told in the creator’s words.
10–18s: slice, friend’s toast, genuine moment.
18–22s: “What is your small win?”
CTA: tell us your milestone. Do not fabricate employment or earnings.

C03 — THE OFFICE BIRTHDAY PERSON
0–3s: “Somehow, I am now in charge of every office birthday.”
3–10s: a short planning checklist; ask about corporate ordering.
10–18s: the team gathers around a branded cake.
18–23s: “At least this meeting has cake.”
CTA: enquire about corporate celebrations. Employer/logo permission required.

C04 — THE SURPRISE REVEAL
0–3s: start mid-reaction, no long intro.
3–8s: organiser tells the real reason for the surprise.
8–17s: box opening and recipient reaction.
17–22s: “This was the moment I wanted.” Only use this line if it is truthful.
CTA: share with your celebration partner. Adults only unless guardian consent is documented.

Deliver: captioned and clean versions, three alternate hooks, raw footage, music-free master and release documentation. Agree fee, territory, campaign duration, exclusivity, edit rights and paid usage before filming.
`);
write('planning/SHOOT-AND-ASSETS.txt',`HALF-DAY CAPTURE PLAN / PROPOSED

Before shoot: choose available products with the kitchen; approve cast/branch; confirm filming area, privacy and food handling. No customer/employee records on screens. Record the app on a clean account using an approved release. Current reference captures may be old and must be replaced for final feature advertising.

09:00–09:45 Product table
Each featured cake: whole cake at 45 degrees, overhead, a real slice, texture macro, hand for scale, packaging closed and open. Photograph neutral colour accurately; no generated toppings. Shoot one consistent setup for uniform framing. Add captions/alt text naming the actual flavour. Full product library is a separate inventory-sized shoot.
09:45–10:30 Kitchen
Piping detail, caramel pour, finishing touch, checking order details without customer contacts, cake board, careful boxing, handover. Capture clean natural sound for 10 seconds each. Do not stage a safety procedure incorrectly.
10:30–11:30 People
Graduate/friends; small-win table; office celebration; surprise recipient. One genuine emotion per scene. Shoot vertical wide, medium and detail; repeat for 4:5 without cutting faces/cake.
11:30–12:00 Branch / pickup
Exterior identity, counter, collection handover, cake-box insert in use. Use only verified branches; no HQ Wambugu or former Athi River listing.
12:00–12:30 App captures
Browse/select, released checkout, pickup/time slots, verified DIY, actual coupon selection, Club progress, actual tracking with permission. Hide private contacts/addresses and notification contents.

Essential assets to collect
Logo originals; approved typography/font files and licences; current product catalogue; brand packaging; clean phone recordings; branch footage; real company-logo permissions; customer/actor releases; commercial music permissions; verified landing/store destinations; current promotion rules.

Export targets
Feed: 1080×1350. Vertical: 1080×1920. Keep essential Reel copy within central safe space; check live placement previews because UI overlays change. H.264 MP4 plus AAC audio for final video; deliver separate clean and captioned masters. Native cake colours and readable text must survive warm screens and small phones.
`);
write('planning/DISTRIBUTION-AND-MEASUREMENT.txt',`LAUNCH OPERATIONS
1. Verify ordering, pickup, dispatch, notifications and support on released Android/iOS clients.
2. Confirm production coupon rules and use one campaign identifier per creative.
3. Route customers to an approved working destination. Until listings are live, use launch-interest/branch enquiry copy; no invented download URLs or fake QR codes.
4. Publish organic concepts first, then test materially different hooks with comparable media budgets.
5. Define an attribution window and report its limits. Use consented aggregate app events; never export contacts into creative tools.

TRACK
Asset ID; placement; spend; impressions; 3-second views; watch completion; outbound clicks; store/landing visits; installs if measured; registrations; first completed app orders; discount value; paid-order revenue; cancellation/refund; repeat orders; customer care.
Primary: cost per first completed app order; contribution after discount/fulfilment/media; repeat purchase by cohort. Corporate: qualified enquiries → quote → accepted order → payment, tracked separately.
Do not optimise solely for views. A conversion outage is an operational problem: pause acquisition and correct it.

SEGMENTS
New shoppers: explain ease, show actual welcome offer.
Repeat shoppers: relevant flavours and reorder convenience.
High-value clients: thoughtful service and celebration planning; no intrusive public labels.
Lapsed clients: one useful reason to return.
Corporate organisers: branding, quote clarity and dependable coordination.
Abandoned checkout: only eligible opted-in reminders, with suppression after purchase and controlled frequency; avoid announcing customer basket contents on shared devices.

DAILY REVIEW
Creative fatigue, customer comments, coupon errors, stock/slots and fulfilment. Weekly: cohort performance and new hooks. Confirm all public claims against current app behaviour before scheduling.
`);
write('planning/MUSIC-BRIEF.txt',`CAKECITY ORIGINAL SOUND / PRODUCTION BRIEF
Reference mood: warm Kenyan celebration, crisp hip-hop drums, light Afro-house percussion, tactile sparkle. Original composition; do not imitate a named artist or reproduce a song melody/recording.
Version A: 100 BPM, 30 seconds, 4/4. Restrained keys, warm bass, playful hand percussion, room for speech. First accent at 0.5s, slight build 8–16s, half-beat breath before the cake reveal, calm final 5s.
Version B: 112 BPM, 15 seconds, more buoyant for DIY reveal.
Sound mark: a newly composed three-note finish, paired with a soft box-open/celebration chime. Producer supplies separate mark, stems and usage rights.
Deliverables: WAV master, stems (drums/bass/harmony/signature), 30/15/6s edits, instrumental-only, clean loop and a rights statement covering intended territories/platforms/paid use.

POPULAR TRACK CANDIDATES — AUDITION, NOT CLEARED
Omoka — Bien: milestone/celebration concept.
Kaumbete — Bien & Coster Ojwang: playful creator concept.
Gratitude — Asake: appreciation/year-end concept.
I'll Be Okay — Bien: emotional story only if the selected section fits.
These were proposed from 1 December 2026 chart evidence, not confirmed as today's trends or commercially licensed. Recheck before scheduling. No audio files or lyrics are included.

TikTok business content: check the Commercial Music Library, region and usable placements. Meta: use approved Sound Collection tracks for the relevant placements. Do not assume rights transfer across platforms, paid/organic uses, presentations or exported video.
Sources:
https://ads.tiktok.com/resources/help/article/commercial-music-library?lang=en
https://ads.tiktok.com/resources/help/article/how-to-use-the-commercial-music-library
https://secure.facebook.com/business/ads/facebook-instagram-reels-ads
https://chartex.com/tiktok/sounds/7-days/kenya
https://muzicfanatic.com/charts/kenya/
`);
write('planning/RIGHTS-REGISTER.csv',csv([['Asset','Provenance','Usage status','Action'],['CakeCity logo','Existing owner workspace asset','Owner supplied; confirm brand permission','Preserve unchanged'],['Celebration hero','Existing brand illustration','Brand artwork, not verified product photography','Use as illustration only'],['App screens / recordings','To capture from released app','Pending recording and privacy review','Use clean authorised account'],['People / office logos','To film','Pending releases','Obtain edit, territory, duration and paid usage permission'],['Popular song candidates','Named in music brief only','NOT CLEARED','Do not embed or publish without rights'],['Original CakeCity music','To commission','Not produced','Obtain composition and recording rights'],['Generated actors / voice','Not commissioned','Not produced','Disclose where required; no fake customer testimony']]));
write('claude/MASTER-PROMPT.txt',`You are helping create CakeCity's Kenyan app-launch campaign with Codex. Read START-HERE.txt and planning/CAMPAIGN-STRATEGY.txt, then inspect REVIEW.html and the copy/planning files. Work only inside a separate Claude-Review subfolder of this marketing pack. Do not alter app code, existing reels or original assets.

Art direction: glossy white #FFFFFF, CakeCity pink #EC008C / berry #B80068, dark cocoa #32172D, bright reflected edges and crisp food imagery. The work should feel warm, distinctive, witty and celebratory. Keep the real CakeCity logo unchanged. Real people and real cake proof should balance the polish.

Deliver a SECOND CREATIVE PASS, not generic advice:
1. Review all 30 calendar entries. Rewrite weak hooks/captions in natural Kenyan English; include optional Swahili only where it reads naturally. State why each changed concept will be clearer.
2. Refine L01 and F01–F06 into timecoded shooting/editing scripts with on-screen text, voiceover, shot source, transition and single CTA. Keep runtime feasible at a conversational reading pace.
3. Improve all four creator concepts; add three visually different openings each. Scripts are fictional/actor briefs, never fabricated customer testimonials.
4. Inspect the 13 artwork sources; improve hierarchy, spacing, contrast and product/brand balance. Keep each source editable. Produce an offline contact sheet and change log. Do not claim HTML is a playable MP4.
5. Prepare an invideo-ready edit brief using the same asset IDs. Work on a branch when connected; check current invideo tool instructions. Price generation before running and cap credits only after an agreed budget. No paid generation is authorised by this prompt.
6. Complete ACCEPTANCE-CHECKLIST.txt; mark missing material plainly.

Hard boundaries: no fake store badges, URLs/QRs, app capabilities, prices, serving counts, turnaround promises, scarcity, launch date, discounts or company/customer endorsements. Welcome offer is KES 100 off the first eligible app order, publication held until rules are confirmed. Corporate owner bands: 2–5kg = 5%, above 5kg = 10%; eligibility/stacking require confirmation. Keep the retired Christmas log cake out. Do not show simulated checkout as a public free-purchase offer. Show tracking GPS only if actually active. Treat DIY 3D as illustrative, not a promise of exact fulfilment. Never read/upload LOGIN.txt, .env, keys, backend databases or private customer contacts.

Use genuine provided assets. Do not invent photography or claim to have filmed/recorded an app. No publishing, account messages, purchases or external spending. Return a concrete file manifest, review notes, outstanding inputs and proof of the formats you actually produced. Return the edited folder so Codex can compare and integrate it.
`);
write('claude/ACCEPTANCE-CHECKLIST.txt',`CREATIVE ACCEPTANCE
[ ] Each asset has one audience, one point, one CTA.
[ ] Hook works in the first 2 seconds and when muted.
[ ] Logo is original and undistorted; white canvas and readable contrast preserved.
[ ] No customer/private data appears in imagery, filenames or scripts.
[ ] All footage/photo sources and cast/brand permissions are recorded.
[ ] Welcome offer and corporate terms checked in production before publication.
[ ] App installation/ordering destination tested on both platforms.
[ ] Actual release capabilities match each app demonstration.
[ ] Food images match the offered product; DIY visuals labelled appropriately.
[ ] No retired Christmas log cake or obsolete branch appears.
[ ] Audio rights verified for each platform, territory and paid/organic placement.
[ ] Captioned/clean versions, original editable files and actual video exports differentiated.
[ ] All required input gaps listed; no invented testimonials or performance claims.
[ ] Final render inspected at full resolution and at phone size.
[ ] No spend or public publishing without explicit authorisation.
`);
// Self-contained HTML sources remain editable and can be captured at their native size.
const logo=fs.readFileSync(path.join(out,'assets/cake-city-logo.png')).toString('base64');
const art=[
['welcome','A LITTLE WELCOME TREAT','Your first order,<br>a little sweeter.','KES 100','OFF YOUR FIRST ELIGIBLE APP ORDER','View your welcome offer','Eligible first app order. See offer details in app.','pink'],
['deals','DEALS & STEALS','A good day<br>for a little cake.','Sweet<br>finds.','A REASON TO CELEBRATE','Explore available offers','Availability and offer terms apply.','white'],
['club','CAKE CITY CLUB','Your next<br>sweet chapter.','Make<br>memories.','FOLLOW YOUR CLUB PROGRESS','Open your Club','Benefits depend on your eligibility and current Club terms.','white'],
];
const files=[];
function page(id,width,height,kicker,title,hero,sub,cta,terms,theme='white'){
 const story=height===1920;const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(id)}</title><style>
*{box-sizing:border-box}html,body{margin:0;width:${width}px;height:${height}px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#32172D;background:#fff}.stage{width:100%;height:100%;position:relative;overflow:hidden;padding:${story?'300px 80px 680px':'80px'};background:${theme==='pink'?'radial-gradient(ellipse at 85% 22%,#fff 0,#fff3fa 38%,#fff 74%)':'linear-gradient(145deg,#fff 20%,#fff 66%,#f3f6f8 100%)'}}.logo{position:absolute;top:${story?'80px':'50px'};left:80px;width:160px;height:100px;object-fit:contain}.orb{position:absolute;width:650px;height:650px;border-radius:50%;right:-240px;top:120px;background:radial-gradient(circle at 30% 20%,#fff 0,#fff9fd 24%,#f9d1e8 68%,#fff 100%);box-shadow:inset 5px 6px 10px white,inset -10px -20px 40px #ec008c14,0 28px 60px #32172d10;opacity:.65}.kicker{position:relative;font-size:22px;letter-spacing:5px;font-weight:800;color:#B80068;margin-top:${story?'0':'130px'}}h1{position:relative;font-size:76px;line-height:1.04;letter-spacing:-4px;margin:30px 0 35px;font-weight:900;max-width:900px}.glass{position:relative;margin-top:36px;border:2px solid #e8d4df;border-top-color:#fff;border-radius:44px;padding:40px;background:linear-gradient(160deg,#fff 0,#ffffffd9 45%,#e6eaf080 100%);box-shadow:inset 0 3px 3px white,0 22px 40px #32172d12;max-width:860px}.hero{font-size:100px;font-weight:900;line-height:1;letter-spacing:-5px;color:#B80068}.sub{font-size:20px;letter-spacing:2px;line-height:1.5;margin-top:18px;font-weight:700}.cta{position:relative;display:inline-block;background:linear-gradient(160deg,#fa4bad,#B80068 80%);box-shadow:inset 0 3px 1px #ffffff77,0 12px 28px #b8006828;border:1px solid #ffffff88;color:white;border-radius:50px;padding:24px 38px;font-size:27px;font-weight:700;margin-top:36px}.terms{position:relative;font-size:19px;line-height:1.4;max-width:850px;margin-top:22px;color:#66515f}.spark{position:absolute;width:12px;height:32px;background:#EC008C;transform:rotate(35deg);border-radius:5px;box-shadow:240px 100px 0 #00AEEF,100px 350px 0 #ffbd48,700px 340px 0 #EC008C;right:170px;top:190px}</style><main class="stage"><div class="orb"></div><div class="spark"></div><img class="logo" alt="CakeCity" src="data:image/png;base64,${logo}"><div class="kicker">${h(kicker)}</div><h1>${title}</h1><div class="glass"><div class="hero">${hero}</div><div class="sub">${h(sub)}</div></div><div class="cta">${h(cta)}</div><div class="terms">${h(terms)}</div></main></html>`;
 const filename=`artwork/${id}.html`;write(filename,html);files.push({id,file:filename,width,height,status:'Review artwork — confirm claims and destination before publication'});
}
for(const [id,k,t,hero,sub,cta,terms,theme] of art)for(const [format,height] of [['feed',1350],['story',1920]])page(`${id}-${format}`,1080,height,k,t,hero,sub,cta,terms,theme);
const corporate=[['Office celebrations,<br>sorted.','Bring<br>your team.','WE WILL HELP WITH THE CAKE','Explore corporate ordering'],['Make it<br>your company’s.','A personal<br>touch.','ASK ABOUT BRANDED CAKES','Tell us your brief'],['Start with<br>a clear brief.','Cake.<br>People.<br>Occasion.','REQUEST A TAILORED QUOTATION','Plan with our corporate team'],['A little more<br>for your gathering.','5% / 10%','2–5 KG: 5% · ABOVE 5 KG: 10%','Ask about eligible cake orders'],['Your next team<br>moment starts here.','Celebrate<br>together.','CAKECITY CORPORATE','Enquire about corporate ordering']];
corporate.forEach(([t,hero,sub,cta],i)=>page(`corporate-${i+1}`,1080,1350,'CAKECITY FOR YOUR TEAM',t,hero,sub,cta,i===3?'Per-order cake-weight bands. Eligibility, exclusions and stacking to be confirmed before publication.':'Corporate service and design availability subject to confirmation.'));
page('branch-counter',1080,1350,'YOUR CELEBRATION STARTS HERE','Your next cake<br>starts with you.','Pick your<br>moment.','EXPLORE CAKECITY','Ask our team for the app link','Use an approved installation destination when available.');
page('box-insert',1080,1350,'THAT FIRST SLICE FEELING','Made for<br>your moment.','Thank<br>you.','WE WOULD LOVE TO HEAR HOW IT WENT','Tell us about your experience','Contact CakeCity through your order or our verified support channels.');
write('planning/ARTWORK-MANIFEST.json',JSON.stringify(files,null,2));
write('assets/SOURCE-REGISTER.txt',`Logo: assets/cake-city-logo.png, copied unchanged from the owner workspace.
Celebration illustration: assets/cake-city-celebration-hero.png, copied unchanged; not a catalogue product guarantee.
Existing downloads/CakeCity-*-Reel-*.html: reference only, not modified or included as finished campaign videos.
No customer login, environment file, backend database or private customer image was read or copied.
`);
write('REVIEW.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CakeCity creative review</title><style>*{box-sizing:border-box}body{margin:0;background:#fff;color:#32172d;font:16px/1.5 Arial,sans-serif}header,main{max-width:1240px;margin:auto;padding:36px 24px}header img{width:120px}h1{font-size:clamp(32px,5vw,62px);line-height:1.04;letter-spacing:-2px;max-width:800px}p{max-width:850px;color:#66515f}.badge{color:#b80068;font-weight:700}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:24px}.card{padding:20px;border:1px solid #e3d7df;border-radius:24px;box-shadow:0 12px 30px #32172d0b;background:linear-gradient(160deg,#fff,#f8fafb)}.frame{position:relative;height:338px;overflow:hidden;border-radius:14px;border:1px solid #eee;background:white}iframe{width:1080px;height:1350px;transform:scale(.25);transform-origin:top left;border:0;pointer-events:none}a{color:#b80068}ul{padding-left:20px}.links{display:flex;gap:16px;flex-wrap:wrap}.links a{padding:12px 16px;background:#fff4fa;border-radius:18px}footer{padding:32px 24px;color:#66515f}</style><header><img src="assets/cake-city-logo.png" alt="CakeCity"><p class="badge">CREATIVE REVIEW · 2 DECEMBER 2026</p><h1>Your celebration<br>starts here.</h1><p>A coordinated campaign pack for CakeCity. These are editable review designs and production briefs. Finished videos, new photography, recorded music and public publishing are not included.</p><nav class="links"><a href="START-HERE.txt">Start here / scope</a><a href="planning/30-DAY-CALENDAR.csv">30-day calendar</a><a href="copy/VIDEO-SCRIPTS.txt">Video scripts</a><a href="copy/CREATOR-BRIEFS.txt">Creator briefs</a><a href="claude/MASTER-PROMPT.txt">Claude handoff</a><a href="planning/MUSIC-BRIEF.txt">Music brief</a></nav></header><main><h2>Promotions and corporate creative</h2><p>Open a source at its native size. Story layouts reserve extra space for platform controls. Public CTAs, discounts, app destinations and corporate terms need final confirmation.</p><div class="grid">${files.filter(f=>!f.id.endsWith('story')).map(f=>`<article class="card"><div class="frame"><iframe title="${h(f.id)} preview" src="${f.file}" loading="lazy"></iframe></div><h3>${h(f.id.replace(/-/g,' '))}</h3><a href="${f.file}">Open editable source</a>${f.id.endsWith('feed')?` · <a href="artwork/${f.id.replace('feed','story')}.html">Story version</a>`:''}</article>`).join('')}</div><h2>Production and approval</h2><ul><li><a href="planning/CAMPAIGN-STRATEGY.txt">Campaign strategy</a></li><li><a href="planning/SHOOT-AND-ASSETS.txt">Shoot plan and capture list</a></li><li><a href="planning/DISTRIBUTION-AND-MEASUREMENT.txt">Distribution and measurement</a></li><li><a href="planning/RIGHTS-REGISTER.csv">Rights register</a></li><li><a href="claude/ACCEPTANCE-CHECKLIST.txt">Acceptance checklist</a></li></ul></main><footer>Internal creative review. No generation credits, advertising spend or music fees incurred. Real customer stories and feature demonstrations require real footage and verification.</footer></html>`);
console.log(`Created ${files.length} editable artwork sources and campaign briefs at ${out}`);
