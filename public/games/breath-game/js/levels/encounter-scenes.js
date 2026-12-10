/* Wordless encounters, scheduled by material identity across both training actions. */
(function () {
  "use strict";
  const art = {
    branches:"assets/encounters/refined/reef-branches.webp", fan:"assets/encounters/refined/reef-fan.webp",
    sponge:"assets/encounters/refined/reef-sponge.webp", clam:"assets/encounters/refined/common-clam.webp",
    clamOpen:"assets/encounters/refined/common-clam-open.webp", anemone:"assets/encounters/refined/reef-anemone.webp",
    split:"assets/encounters/refined/canyon-split.webp", vent:"assets/encounters/refined/canyon-vent.webp",
    driftwood:"assets/encounters/refined/canyon-driftwood.webp", geode:"assets/encounters/refined/cave-geode.webp",
    ruin:"assets/encounters/refined/cave-ruin.webp", altar:"assets/encounters/refined/cave-altar.webp",
    amphora:"assets/encounters/refined/cave-amphora.webp", bloom:"assets/encounters/refined/cave-bloom.webp",
    canyonRock:"assets/encounters/refined/canyon-rock.webp", seahorse:"assets/collection/03-seahorse.webp",
    crab:"assets/collection/02-crab.webp", jellyfish:"assets/collection/04-jellyfish.webp",
    pufferfish:"assets/collection/06-pufferfish.webp", anglerfish:"assets/collection/08-anglerfish.webp",
    prism:"assets/levels/level-07/environment/crystal-up-a.webp", prismB:"assets/levels/level-07/environment/crystal-up-b.webp",
    prismDown:"assets/levels/level-07/environment/crystal-down-a.webp", prismDownB:"assets/levels/level-07/environment/crystal-down-b.webp"
  };
  // Source-pixel alpha measurements. Replacing an image requires remeasuring its silhouette.
  const metrics = {"branches":{"size":[1254,1254],"ink":[36,201,1217,1187],"nose":[59,517]},"fan":{"size":[1254,1254],"ink":[32,164,1222,1163],"nose":[123,484]},"sponge":{"size":[1254,1254],"ink":[150,139,1092,1171],"nose":[207,469]},"clam":{"size":[1254,1254],"ink":[73,228,1180,1074],"nose":[478,313],"root":[620,1074]},"clamOpen":{"size":[1254,1254],"ink":[119,76,1124,1075],"root":[620,1075]},"anemone":{"size":[1254,1254],"ink":[60,167,1198,1127],"nose":[163,311]},"split":{"size":[1254,1254],"ink":[38,160,1217,1095],"nose":[81,394]},"vent":{"size":[1254,1254],"ink":[34,364,1214,945],"nose":[433,451]},"driftwood":{"size":[1254,1254],"ink":[54,372,1216,1012],"nose":[201,564]},"geode":{"size":[1254,1254],"ink":[120,218,1134,1067],"nose":[235,456]},"ruin":{"size":[1254,1254],"ink":[31,326,1228,1037],"nose":[187,504]},"altar":{"size":[1254,1254],"ink":[29,524,1226,1004],"nose":[136,553]},"amphora":{"size":[1254,1254],"ink":[121,231,1115,1062],"nose":[371,397]},"bloom":{"size":[1254,1254],"ink":[38,421,1216,1033],"nose":[380,556]},"canyonRock":{"size":[1254,1254],"ink":[34,200,1218,1066],"nose":[329,373]},"seahorse":{"size":[900,900],"ink":[180,30,721,870],"nose":[198,324]},"crab":{"size":[1254,1254],"ink":[42,167,1208,1087]},"jellyfish":{"size":[1254,1254],"ink":[85,62,1143,1209],"nose":[161,406]},"pufferfish":{"size":[1254,1254],"ink":[41,205,1213,1044],"nose":[49,591]},"anglerfish":{"size":[1254,1254],"ink":[70,261,1214,993],"nose":[347,686]},"prism":{"size":[384,555],"ink":[35,35,349,520],"nose":[102,156]},"prismB":{"size":[349,581],"ink":[35,35,314,545]},"prismDown":{"size":[412,573],"ink":[35,35,377,538]},"prismDownB":{"size":[365,612],"ink":[35,36,330,576]}};
  const definitions = {
    "reef-canopy":{assetKey:"reef-branches",art:"branches",mode:"reefCanopy",box:[65,-260,310,230],contact:[0,1],passage:"under"},
    "reef-canopy-fan":{assetKey:"reef-fan",art:"fan",mode:"reefCanopy",box:[65,-260,310,230],contact:[0,1],passage:"under"},
    "reef-branches":{assetKey:"reef-branches",art:"branches",mode:"coral",box:[48,118,346,312],contact:[.04,.32],passage:"over"},
    "reef-fan":{assetKey:"reef-fan",art:"fan",mode:"fan",box:[42,123,360,307],contact:[.04,.32],passage:"over"},
    "reef-sponge":{assetKey:"reef-sponge",art:"sponge",mode:"sponge",box:[85,128,275,302],contact:[.04,.32],passage:"over"},
    "common-clam":{assetKey:"common-clam",art:"clam",mode:"clam",box:[20,130,400,300],contact:[.04,.1],passage:"over"},
    "reef-anemone":{assetKey:"reef-anemone",art:"anemone",mode:"anemone",box:[-10,150,460,280],contact:[.04,.15],passage:"over"},
    "weed-rescue":{assetKey:"weed-rescue",mode:"rescue",box:[42,115,360,315],contact:[.05,.36],passage:"through"},
    "seahorse":{assetKey:"seahorse",art:"seahorse",mode:"creature",box:[115,58,190,242],contact:[.02,.35],passage:"through"},
    "jellyfish":{assetKey:"jellyfish",art:"jellyfish",mode:"creature",box:[104,52,235,252],contact:[.04,.3],passage:"through"},
    "pufferfish":{assetKey:"pufferfish",art:"pufferfish",mode:"creature",box:[92,56,265,248],contact:[.015,.46],passage:"through"},
    "anglerfish":{assetKey:"anglerfish",art:"anglerfish",mode:"creature",box:[88,60,282,240],contact:[.05,.58],passage:"through"},
    "canyon-rock":{assetKey:"canyon-rock",art:"canyonRock",mode:"rock",box:[30,150,380,280],contact:[.04,.2],passage:"over"},
    "canyon-split":{assetKey:"canyon-split",art:"split",mode:"split",box:[30,148,380,282],contact:[.035,.25],passage:"over"},
    "canyon-vent":{assetKey:"canyon-vent",art:"vent",mode:"vent",box:[-20,130,480,300],contact:[.04,.15],passage:"over"},
    "canyon-driftwood":{assetKey:"canyon-driftwood",art:"driftwood",mode:"wood",box:[-55,150,550,280],contact:[.04,.3],passage:"over"},
    "cave-geode":{assetKey:"cave-geode",art:"geode",mode:"geode",box:[52,163,336,267],contact:[.04,.28],passage:"over"},
    "cave-ruin":{assetKey:"cave-ruin",art:"ruin",mode:"ruin",box:[-30,130,500,300],contact:[.04,.25],passage:"over"},
    "cave-altar":{assetKey:"cave-altar",art:"altar",mode:"altar",box:[-30,150,500,280],contact:[.04,.06],passage:"over"},
    "cave-amphora":{assetKey:"cave-amphora",art:"amphora",mode:"amphora",box:[55,150,330,280],contact:[.04,.2],passage:"over"},
    "cave-bloom":{assetKey:"cave-bloom",art:"bloom",mode:"bloom",box:[-30,130,500,300],contact:[.04,.22],passage:"over"},
    "crystal-prism":{assetKey:"cave-prism",art:"prism",mode:"prism",box:[101,150,250,280],contact:[.04,.25],passage:"over"},
    "crystal-hang":{assetKey:"cave-prism",art:"prismDown",mode:"hanging",box:[45,-285,350,220],contact:[0,1],passage:"under"}
  };
  const chapterArt=window.LEVEL_ART||{levels:{},creatures:{}};
  Object.entries(chapterArt.levels).forEach(([level,entries])=>Object.entries(entries).forEach(([name,entry])=>{const key='chapter'+level+'-'+name;art[key]=entry.path;metrics[key]=entry.metric;}));
  Object.entries(chapterArt.creatures).forEach(([key,entry])=>{art[key]=entry.path;metrics[key]=entry.metric;});
  const records=new WeakMap(),clamp=n=>Math.max(0,Math.min(1,Number(n)||0)),smooth=n=>n*n*(3-2*n),num=n=>Math.round(n*100)/100;
  function layout(key,box,grounded) {
    const m=metrics[key]||{size:[1024,1024],ink:[0,0,1024,1024]};
    if(key==="clamOpen"&&metrics.clam&&metrics.clamOpen){
      const ref=layout("clam",box,grounded),base=metrics.clam,s=ref.w/base.size[0];
      const x=ref.x+(base.root[0]-m.root[0])*s,y=ref.y+(base.root[1]-m.root[1])*s;
      return {x,y,w:m.size[0]*s,h:m.size[1]*s,visible:{left:x+m.ink[0]*s,top:y+m.ink[1]*s,right:x+m.ink[2]*s,bottom:y+m.ink[3]*s}};
    }
    const [l,t,r,b]=m.ink,w=r-l,h=b-t,scale=Math.min(box[2]/w,box[3]/h);
    const v={left:box[0]+(box[2]-w*scale)/2,top:box[1]+(grounded?box[3]-h*scale:(box[3]-h*scale)/2)};
    v.right=v.left+w*scale;v.bottom=v.top+h*scale;
    return {x:v.left-l*scale,y:v.top-t*scale,w:m.size[0]*scale,h:m.size[1]*scale,visible:v};
  }
  function selection(config) {
    config=config||{};const levelId=Math.max(1,Math.min(9,Math.floor(Number(config.levelId)||1)));
    const level=window.LEVEL_VISUAL_CONFIGS&&window.LEVEL_VISUAL_CONFIGS[levelId],stepIndex=Math.max(0,Math.floor(Number(config.stepIndex)||0));
    const tokens=level&&level.rounds?level.rounds.flat():[],sequenceIndex=tokens.slice(0,stepIndex).filter(token=>/^[RB]/.test(token)).length;
    const entry=level&&level.encounterSequence&&level.encounterSequence[sequenceIndex]||"R:reef-branches",kind=entry.slice(entry.indexOf(":")+1);
    const definition=Object.assign({},definitions[kind]),variants=chapterArt.levels[levelId]||{};
    let variant=definition.mode==='reefCanopy'?(kind==='reef-canopy-fan'?'ceilingFan':'ceiling'):definition.mode==='hanging'?'ceilingCrystal':definition.art;
    if(variants[variant]){
      definition.art='chapter'+levelId+'-'+variant;definition.assetKey=definition.art;
      if(variant.startsWith('ceiling')){definition.mode='ceilingArt';definition.box=[-55,-930,600,variant==='ceilingCrystal'?940:900];}
    }
    return {levelId,stepIndex,sequenceIndex,kind,action:entry.charAt(0)==="B"?"blow":"resist",definition};
  }
  function geometry(item) {
    const d=item.definition;
    if(d.mode==='ceilingArt'){
      const f=layout(d.art,d.box,true),v=f.visible,m=metrics[d.art];
      return {bounds:{left:v.left,top:v.top,right:v.right,bottom:v.bottom},interaction:{x:f.x+(m.tipX||((m.ink[0]+m.ink[2])*.5))*f.w/m.size[0],y:v.bottom+22,gap:60}};
    }
    if(d.mode==="rescue")return {bounds:{left:42,top:115,right:402,bottom:430},interaction:{x:139,y:215,gap:42}};
    if(d.mode==="hanging") {
      const pieces=hangingPieces().map(p=>{const f=layout(p.key,p.box,false),v=f.visible;return {left:2*f.x+f.w-v.right,right:2*f.x+f.w-v.left,top:2*f.y+f.h-v.bottom,bottom:2*f.y+f.h-v.top};});
      const bottom=Math.max(-164,...pieces.map(p=>p.bottom));
      return {bounds:{left:Math.min(20,...pieces.map(p=>p.left)),top:-285,right:Math.max(420,...pieces.map(p=>p.right)),bottom:bottom},interaction:{x:pieces[0].left,y:bottom+22,gap:42}};
    }
    const v=layout(d.art,d.box,d.mode!=="creature").visible;
    let bounds={left:v.left-8,top:v.top-10,right:v.right+16,bottom:v.bottom+3};
    if(d.mode==="clam"){const open=layout("clamOpen",d.box,true).visible;bounds={left:Math.min(bounds.left,open.left-8),top:Math.min(bounds.top,open.top-10),right:Math.max(bounds.right,open.right+16),bottom:Math.max(bounds.bottom,open.bottom+3)};}
    if(d.mode==="clam"&&item.action==="resist"){
      // Alpha-measured left edge of the fully opened lid at the same contact
      // height. The lid must not grow into a dolphin holding its position.
      const open=layout("clamOpen",d.box,true),m=metrics.clamOpen;
      return {bounds,interaction:{x:open.x+201*open.w/m.size[0],y:open.y+314*open.h/m.size[1],gap:72}};
    }
    const m=metrics[d.art],f=layout(d.art,d.box,d.mode!=="creature"),gap=d.mode==="clam"?72:d.art.startsWith('chapter')?62:42;
    // Stationary-effort anchors include the lower fin's measured sweep beside
    // the jar shoulder and spreading crystal petals, with a small clearance.
    const heldNoses={amphora:[311,397],bloom:[172,556],'chapter2-branches':[95,493],'chapter5-canyonRock':[400,454],'chapter6-canyonRock':[355,482],'chapter8-altar':[330,426],'chapter9-altar':[265,411],'chapter9-bloom':[169,509]};
    const nose=item.action==="resist"&&heldNoses[d.art]||m&&m.nose;
    return {bounds,interaction:nose?{x:f.x+nose[0]*f.w/m.size[0],y:f.y+nose[1]*f.h/m.size[1],gap}:{x:v.left+(v.right-v.left)*d.contact[0],y:v.top+(v.bottom-v.top)*d.contact[1],gap}};
  }
  function describe(config) {const i=selection(config),g=geometry(i),d=i.definition;
    if(d.mode==="reefCanopy"){g.bounds={left:65,top:-900,right:375,bottom:-30};g.interaction=d.art==="fan"?{x:110,y:-94,gap:60}:{x:90,y:-8,gap:60};}
    const level=window.LEVEL_VISUAL_CONFIGS[i.levelId],lift=level.encounterLifts&&level.encounterLifts[i.sequenceIndex]||0;
    return {kind:i.kind,assetKey:d.assetKey,sequenceIndex:i.sequenceIndex,lift,passage:d.passage,height:g.bounds.bottom-g.bounds.top,bounds:g.bounds,interaction:g.interaction};}
  function img(key,cls,box,grounded,extra) {
    const f=layout(key,box,grounded);
    return '<img class="story-image '+cls+'" data-story-main="'+key+'" data-main-source="'+art[key]+'" src="'+art[key]+'" alt="" draggable="false" style="--sx:'+num(f.x)+';--sy:'+num(f.y)+';--sw:'+num(f.w)+';--sh:'+num(f.h)+';'+(extra||'')+'">';
  }
  function svg(content,cls){return '<svg class="story-art '+(cls||'')+'" viewBox="0 -320 440 800" aria-hidden="true">'+content+'</svg>';}
  function rootArt(d) {
    if(["coral","fan","sponge","anemone","bloom"].includes(d.mode)){
      const m=metrics[d.art],cut=m?100*(m.ink[3]-(m.ink[3]-m.ink[1])*.17)/m.size[1]:83;
      return '<div class="story-rooted story-rooted--'+d.mode+'" style="--root-cut:'+num(cut)+'%">'+img(d.art,"story-root-part",d.box,true)+img(d.art,"story-crown",d.box,true)+'</div>';
    }
    if(d.mode==="clam")return img("clam","story-clam-closed",d.box,true)+img("clamOpen","story-clam-open",d.box,true);
    return img(d.art,"story-solid",d.box,true);
  }
  function leafPath(leaf,ratio) {
    const e=smooth(ratio),x=leaf.x,y=leaf.y,s=leaf.side,h=leaf.h,w=leaf.w,tx=x+leaf.lean+s*e*(105+h*.3),ty=y-h+e*h*.67,mx=x-leaf.lean*.8+s*e*96,my=y-h*.55+e*h*.24;
    return 'M'+num(x-w*.26)+' '+y+'C'+num(x-w*.7)+' '+num(y-h*.19)+' '+num(mx-w*.7)+' '+num(my+h*.16)+' '+num(mx-w*.48)+' '+num(my)+'C'+num(mx-w*.25)+' '+num(my-h*.17)+' '+num(tx-w*.4)+' '+num(ty+h*.13)+' '+num(tx-4)+' '+num(ty+4)+'Q'+num(tx)+' '+num(ty-4)+' '+num(tx+4)+' '+num(ty+4)+'C'+num(tx+w*.21)+' '+num(ty+h*.15)+' '+num(mx+w*.9)+' '+num(my-h*.1)+' '+num(mx+w*.6)+' '+num(my+h*.04)+'C'+num(mx+w*.28)+' '+num(my+h*.2)+' '+num(x+w*.55)+' '+num(y-h*.13)+' '+num(x+w*.26)+' '+y+'Z';
  }
  function life(key,box){return '<span class="story-life story-life--'+key+'" data-story-life="'+key+'">'+img(key,"story-creature",box,false)+'</span>';}
  function rescue() {
    const leaves=[];[97,329].forEach((root,sideIndex)=>{for(let i=0;i<4;i++)leaves.push({x:root+(i-1.5)*15,y:427+i%2*3,side:sideIndex?1:-1,h:205+(i*43+sideIndex*31)%112,w:23+i%3*7,lean:(sideIndex?-1:1)*[-36,31,77,12][i]});});
    return {leaves,html:life("crab",[131,150,207,153])+svg(leaves.map((leaf,i)=>'<path class="story-leaf story-leaf--'+i%3+'" data-story-leaf="'+i+'" d="'+leafPath(leaf,0)+'"/>').join(""),"story-weeds")};
  }
  function bubbles(mode) {
    const points=mode==="vent"?[[151,233,14],[240,205,18],[300,255,11]]:[[130,164,14],[254,119,18],[313,196,11]];
    return svg(points.map((p,i)=>'<circle class="story-pressure-bubble" data-story-bubble="'+i+'" cx="'+p[0]+'" cy="'+p[1]+'" r="'+p[2]+'"/>').join(""),"story-pressure");
  }
  function sediment(mode){return svg('<g class="story-sediment"><path d="M123 394C130 375 154 366 177 374C196 353 224 356 244 374C269 362 299 370 312 389C336 391 341 410 320 419C291 430 269 415 246 421C213 432 188 417 165 423C140 425 111 410 123 394Z"/></g>',"story-sediment-art story-sediment-art--"+mode);}
  function sockets(){return svg([[112,302],[231,295],[336,297]].map((p,i)=>'<g class="story-socket" data-story-node="'+i+'" transform="translate('+p.join(" ")+')"><path class="story-socket-fill" d="'+["M-29 3-7-11 27-2 4 10Z","M-30 1-5-12 31-1 8 10Z","M-28 2-4-12 28-2 6 10Z"][i]+'"/></g>').join(""),"story-sockets");}
  function fragments(mode){return svg([[151,413,18],[222,401,22],[294,415,17]].map((p,i)=>'<g class="story-loose-fragment" data-story-fragment="'+i+'" transform="translate('+p[0]+' '+p[1]+')"><path d="m-'+p[2]+' 9 8-'+p[2]+' '+p[2]+'-8 '+(p[2]+3)+' 23-13 22-30-3Z"/><path class="story-fragment-face" d="m-'+p[2]+' 9 8-'+p[2]+' '+p[2]+'-8-5 22-18 11Z"/></g>').join(""),"story-fragments story-fragments--"+mode);}
  function crystalFoot(){return svg('<path class="story-foot-shadow" d="m121 430 10-17 21-3 17 20 12-9 22 9 17-20 24 6 17 14 13-10 27 1 14 9Z"/><path class="story-foot-face" d="m131 413 21-3 8 10-15-3-14 7Zm89-3 24 6 8 10-22-8-15 5Zm54 10 27 1 8 6-23-2Z"/>',"story-crystal-foot");}
  function hangingPieces(){return Array.from({length:4},(_,i)=>({key:i%2?"prismDownB":"prismDown",box:[45+i*82,-285,106,220-i%2*24]}));}
  function canopy() {
    let html="<svg class=\"story-ceiling-shaft\" viewBox=\"-600 -1800 1640 1660\" aria-hidden=\"true\"><path class=\"story-shaft-face\" d=\"M-600-1800H1040L960-1440 862-1130 878-990 741-778 697-608 601-507 570-443 489-366 451-297 420-249 389-189 330-173 292-190 237-171 192-180 142-164 88-184 38-210 20-265-27-321-42-369-122-438-168-558-279-651-316-829-421-1008-409-1180-528-1454Z\"/><path class=\"story-shaft-shade\" d=\"M548-1800H1040L960-1440 862-1130 878-990 741-778 697-608 601-507 570-443 489-366 451-297 420-249 389-189 330-173 292-190 309-246 356-338 338-409 429-538 417-704 501-958 479-1195 565-1440Z\"/><path class=\"story-shaft-light\" d=\"M-600-1800H-86L-99-1459 3-1166-30-976 54-745 37-591 113-429 91-302 119-232 88-184 38-210 20-265-27-321-42-369-122-438-168-558-279-651-316-829-421-1008-409-1180-528-1454Z\"/><path class=\"story-shaft-fracture\" d=\"m-168-558 104 50 55 79-63-67-96-49Zm769 51-93 29-47 80 35-89 97-31Z\"/><g class=\"story-ceiling-tip\"><path class=\"story-shaft-shade\" d=\"m20-265 99 33 44-13 79 23 67-24 80 57-59 16-38-17-55 19-45-9-50 16-54-20-50-26Z\"/><path class=\"story-shaft-light\" d=\"m119-232 44-13 79 23-50 42-50 16 9-34Z\"/></g></svg>";
    hangingPieces().forEach((p,i)=>{html+=img(p.key,"story-hanging-prism",p.box,false,"--prism-order:"+i+";");});
    return html;
  }
  function decorate(encounter,config) {
    if(!encounter||!config)return;
    const old=encounter.querySelector(":scope > .story-world");if(old)old.remove();
    const item=selection(config),d=item.definition,description=describe(config),sea=Math.floor((item.levelId-1)/3);let html="",leaves=[];
    if(d.mode==="rescue"){const result=rescue();html=result.html;leaves=result.leaves;}
    else if(d.mode==="creature"){html=life(d.art,d.box);if(item.kind==="jellyfish"||item.kind==="seahorse")html+=bubbles("creature");}
    else if(d.mode==='ceilingArt')html=img(d.art,'story-ceiling-integrated',d.box,true);
    else if(d.mode==="hanging")html=canopy();
    else if(d.mode==="reefCanopy"){
      html='<svg class="reef-ceiling-root" viewBox="-500 0 1440 1000"><path fill="#799fce" d="M-500 0H940V630C890 700 755 698 685 740C611 785 585 836 500 855C412 874 360 952 280 977Q232 992 186 976C121 949 81 880 15 857C-85 822-116 740-222 713C-341 684-414 708-500 642Z"/><path fill="#9ac6e2" d="M-500 600C-355 677-264 633-147 704C-23 766 1 835 100 863C164 886 166 953 236 981Q204 985 186 976C121 949 81 880 15 857C-85 822-116 740-222 713C-341 684-414 708-500 642Z"/><path fill="#7094c4" d="M940 594V630C890 700 755 698 685 740C611 785 585 836 500 855C412 874 360 952 280 977C365 908 352 860 455 829C563 796 588 710 698 686C788 667 873 667 940 594Z"/></svg><div class="reef-hanging-coral">'+rootArt(Object.assign({},d,{mode:d.art==='fan'?'fan':'coral',box:[65,30,310,230]}))+'</div>';
    }
    else {html=rootArt(d);if(["sponge","vent"].includes(d.mode))html+=bubbles(d.mode);if(["geode","ruin"].includes(d.mode))html+=sediment(d.mode)+fragments(d.mode);if(d.mode==="prism")html+=crystalFoot();if(d.mode==="altar")html+=sockets();}
    if(d.mode==='reefCanopy'){
      const palette=[['#879fe0','#89b3df','#729fce'],['#82b3db','#89c2df','#63a2cb'],['#76bfdf','#8dcee8','#5eacd0']][item.levelId-1];
      const gradient='roof-'+item.levelId+'-'+item.sequenceIndex;
      html=html.replace('<path fill="#799fce"','<defs><linearGradient id="'+gradient+'" x1="0" y1="0" x2=".3" y2="1"><stop stop-color="'+palette[0]+'"/><stop offset="1" stop-color="'+palette[2]+'"/></linearGradient></defs><path fill="url(#'+gradient+')"').replace('#9ac6e2',palette[1]).replace('#7094c4',palette[2]);
    }
    const world=document.createElement("div");world.className="story-world story-world--"+["reef","canyon","cave"][sea];world.setAttribute("aria-hidden","true");world.innerHTML=html;
    encounter.dataset.storyKind=item.kind;encounter.dataset.storyAsset=d.assetKey;encounter.dataset.storyMode=d.mode;encounter.dataset.storyLevel=String(item.levelId);encounter.dataset.storyPassage=d.passage;
    encounter.classList.remove("story-resolved","story-engaged");encounter.appendChild(world);
    encounter.style.bottom='calc('+ (120+description.lift) +' * var(--du))';
    records.set(encounter,{item,world,ratio:0,approach:0,resolved:false,leaves,leafElements:[...world.querySelectorAll("[data-story-leaf]")],life:[...world.querySelectorAll("[data-story-life]")],nodes:[...world.querySelectorAll("[data-story-node]")],bubbles:[...world.querySelectorAll("[data-story-bubble]")],fragments:[...world.querySelectorAll("[data-story-fragment]")]});
    progress(encounter,0);return description;
  }
  function progress(encounter,value) {
    const r=records.get(encounter);if(!r)return;const ratio=Math.max(r.ratio,clamp(value)),e=smooth(ratio);r.ratio=ratio;
    encounter.style.setProperty("--story-progress",num(ratio));encounter.style.setProperty("--story-open",num(e));encounter.style.setProperty("--story-approach",num(r.approach));
    encounter.classList.toggle("story-engaged",ratio>0&&ratio<1);encounter.dataset.storyState=r.resolved?"released":ratio>0?"responding":r.approach>0?"attentive":"idle";
    r.leafElements.forEach((el,i)=>el.setAttribute("d",leafPath(r.leaves[i],ratio)));
    r.life.forEach(el=>{const key=el.dataset.storyLife,crab=key==="crab";el.style.setProperty("--life-x",num(-r.approach*(crab?8:14)+e*(crab?10:14)));el.style.setProperty("--life-y",num(Math.sin(ratio*Math.PI)*(crab?-6:-12)));el.style.setProperty("--life-turn",num(Math.sin(ratio*Math.PI)*(crab?3:-5))+"deg");el.style.setProperty("--life-scale",key==="pufferfish"?num(1+Math.sin(ratio*Math.PI)*.055):1);});
    r.nodes.forEach((el,i)=>{const charge=clamp(ratio*r.nodes.length-i);el.style.setProperty("--node-charge",num(charge));el.classList.toggle("is-lit",charge>.98);});
    r.bubbles.forEach((el,i)=>el.style.setProperty("--bubble-release",num(smooth(clamp((ratio-i*.14)/.7)))));
    r.fragments.forEach((el,i)=>{const drop=smooth(clamp((ratio-.15-i*.16)/.5));el.style.setProperty("--fragment-x",num((i-1)*drop*33));el.style.setProperty("--fragment-y",num(drop*(38+i*7)));el.style.setProperty("--fragment-turn",num((i-1)*drop*13)+"deg");});
  }
  function approach(encounter,value){const r=records.get(encounter);if(!r)return;r.approach=clamp(value);progress(encounter,r.ratio);}
  function collectPearl(encounter) {
    const stage=encounter.closest('.level-stage'),hero=stage&&stage.querySelector('.hero-wrap'),shell=encounter.querySelector('.story-clam-open');
    if(!stage||!hero||!shell)return;
    const a=stage.getBoundingClientRect(),b=shell.getBoundingClientRect(),h=hero.getBoundingClientRect();
    const pearl=document.createElement('span');pearl.className='story-pearl-pickup';pearl.setAttribute('aria-hidden','true');
    // Animate in the dolphin's local space: the endpoint follows its vault,
    // and the scene's existing pause/resume also pauses this Web Animation.
    const scale=a.width/stage.clientWidth,matrix=new DOMMatrix(getComputedStyle(hero).transform);
    const angle=Math.atan2(matrix.b,matrix.a),x=(b.left+b.width*.53-h.left-h.width/2)/scale,y=(b.top+b.height*.62-h.top-h.height/2)/scale;
    const dx=x*Math.cos(angle)+y*Math.sin(angle)-hero.clientWidth*.22,dy=-x*Math.sin(angle)+y*Math.cos(angle)+hero.clientHeight*.02;
    pearl.style.left='72%';pearl.style.top='48%';hero.appendChild(pearl);
    const quiet=matchMedia('(prefers-reduced-motion:reduce)').matches;
    const animation=pearl.animate(quiet?[{opacity:1},{opacity:0}]:[
      {transform:'translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px)) scale(.4)',opacity:0,offset:0},
      {transform:'translate(calc(-50% + '+(dx*.85)+'px),calc(-50% + '+(dy-38)+'px)) scale(1)',opacity:1,offset:.22},
      {transform:'translate(-50%,-50%) scale(.35)',opacity:1,offset:.9},
      {transform:'translate(-50%,-50%) scale(.15)',opacity:0,offset:1}
    ],{duration:quiet?250:1200,easing:'cubic-bezier(.25,.55,.4,1)',fill:'forwards'});
    animation.finished.then(()=>pearl.remove(),()=>pearl.remove());
  }
  function resolve(encounter){const r=records.get(encounter);if(!r||r.resolved)return;r.resolved=true;progress(encounter,1);encounter.classList.add('story-resolved');if(r.item.kind==='common-clam'){collectPearl(encounter);return 'pearl';}}
  function collectReward(stage,goal){
    if(goal.dataset.collected)return;goal.dataset.collected='true';
    const hero=stage.querySelector('.hero-wrap'),source=goal.querySelector('img');if(!hero||!source)return;
    const a=stage.getBoundingClientRect(),b=source.getBoundingClientRect(),h=hero.getBoundingClientRect(),scale=a.width/stage.clientWidth,m=new DOMMatrix(getComputedStyle(hero).transform),angle=Math.atan2(m.b,m.a);
    const x=(b.left+b.width/2-h.left-h.width/2)/scale,y=(b.top+b.height/2-h.top-h.height/2)/scale,dx=x*Math.cos(angle)+y*Math.sin(angle)-hero.clientWidth*.22,dy=-x*Math.sin(angle)+y*Math.cos(angle)+hero.clientHeight*.02;
    const reward=document.createElement('img');reward.src=source.src;reward.alt='';reward.className='story-reward-pickup';reward.style.width=(b.width/scale)+'px';reward.style.height=(b.height/scale)+'px';hero.appendChild(reward);goal.classList.add('is-collected');
    const quiet=matchMedia('(prefers-reduced-motion:reduce)').matches;
    const flight=reward.animate(quiet?[{opacity:1},{opacity:0}]:[
      {transform:'translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px)) rotate('+(-angle)+'rad) scale(.9)',opacity:0,offset:0},
      {transform:'translate(calc(-50% + '+dx+'px),calc(-50% + '+(dy-38)+'px)) rotate('+(-angle)+'rad) scale(1.08)',opacity:1,offset:.2},
      {transform:'translate(calc(-50% + '+(dx*.6)+'px),calc(-50% + '+(dy*.6-62)+'px)) rotate(-8deg) scale(.85)',opacity:1,offset:.5},
      {transform:'translate(-50%,-50%) rotate(8deg) scale(.24)',opacity:1,offset:.88},
      {transform:'translate(-50%,-50%) rotate(8deg) scale(.12)',opacity:0,offset:1}
    ],{duration:quiet?700:2200,easing:'cubic-bezier(.25,.45,.45,1)',fill:'forwards'});
    flight.finished.then(()=>reward.remove(),()=>reward.remove());
  }
  window.EncounterScenes={describe,decorate,approach,progress,resolve,collectReward,assets:Object.values(art)};
})();
