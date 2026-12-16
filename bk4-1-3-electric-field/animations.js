(() => {
  "use strict";

  const WIDTH = 760;
  const HEIGHT = 406;
  const INK = "#15283b";
  const MUTED = "#4d6170";
  const RULE = "#cbd4d0";
  const POS = "#973f2e";
  const NEG = "#175e7a";
  const EARTH = "#17685e";
  const CREAM = "#fdfdf8";
  const BLUE_WASH = "#e6eff2";
  const WARM_WASH = "#f4e8df";
  const GREEN_WASH = "#e6efeb";
  const FONT = '"Microsoft JhengHei","Noto Sans HK","PingFang HK",system-ui,sans-serif';

  const lerp = (a, b, t) => a + (b - a) * t;
  const unit = t => Math.max(0, Math.min(1, t));
  const symbol = charge => charge === 0 ? "0" : charge > 0 ? "+" : "−";
  const color = charge => charge === 0 ? INK : charge > 0 ? POS : NEG;
  const signed = value => value === 0 ? "0" : symbol(value) + Math.abs(value);

  function typeface(ctx, size, weight = 690) {
    ctx.font = weight + " " + size + "px " + FONT;
  }

  function label(ctx, value, x, y, paint = INK, size = 20, align = "left", weight = 690) {
    typeface(ctx, size, weight);
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = align;
    ctx.fillStyle = paint;
    ctx.fillText(String(value), x, y);
  }

  function subLabel(ctx, value, x, y, paint = INK, size = 20, align = "left") {
    const pieces = value.split(/_([A-Za-z0-9\u4e00-\u9fff]+)/);
    if (pieces.length === 1) {
      label(ctx, value, x, y, paint, size, align);
      return;
    }
    const spans = pieces.flatMap((piece, i) => {
      if (!piece) return [];
      const lowered = Boolean(i % 2);
      const fontSize = lowered ? Math.round(size * .68) : size;
      typeface(ctx, fontSize);
      return [{ piece, lowered, fontSize, width: ctx.measureText(piece).width }];
    });
    const gap = 2;
    const total = spans.reduce((sum, span) => sum + span.width, 0) + gap * (spans.length - 1);
    let start = align === "right" ? x - total : align === "center" ? x - total / 2 : x;
    for (const span of spans) {
      label(ctx, span.piece, start, y + (span.lowered ? size * .24 : 0), paint, span.fontSize);
      start += span.width + gap;
    }
  }

  function box(ctx, x, y, w, h, fill, stroke = RULE, radius = 10) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function line(ctx, points, paint = INK, width = 2, dashed = false) {
    ctx.beginPath();
    ctx.setLineDash(dashed ? [5, 6] : []);
    for (const [index, [x, y]] of points.entries()) {
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = paint;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function circle(ctx, x, y, radius, fill, stroke = null) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function token(ctx, x, y, sign, radius = 11) {
    circle(ctx, x, y, radius, sign > 0 ? WARM_WASH : BLUE_WASH, color(sign));
    label(ctx, symbol(sign), x, y + radius * .43, color(sign), Math.round(radius * 1.55), "center", 780);
  }

  function arrow(ctx, x1, y1, x2, y2, paint, width = 3.2, head = 10) {
    line(ctx, [[x1, y1], [x2, y2]], paint, width);
    const theta = Math.atan2(y2 - y1, x2 - x1);
    const dx = Math.cos(theta);
    const dy = Math.sin(theta);
    ctx.beginPath();
    ctx.moveTo(x2 + dx * 1.4, y2 + dy * 1.4);
    ctx.lineTo(x2 - dx * head - dy * head * .56, y2 - dy * head + dx * head * .56);
    ctx.lineTo(x2 - dx * head + dy * head * .56, y2 - dy * head - dx * head * .56);
    ctx.closePath();
    ctx.fillStyle = paint;
    ctx.fill();
  }

  function frame(ctx, title, readout) {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = CREAM;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    box(ctx, 12, 12, 482, 326, "#fffdf7");
    box(ctx, 506, 12, 242, 326, "#eff5f3");
    label(ctx, title, 28, 47, INK, 22);
    label(ctx, readout, 525, 47, INK, 22);
    line(ctx, [[525, 61], [729, 61]], RULE);
  }

  function metric(ctx, name, value, y, paint = INK) {
    subLabel(ctx, name, 525, y, MUTED, 19);
    subLabel(ctx, value, 729, y, paint, 19, "right");
  }

  function caption(ctx, value, paint = INK) {
    box(ctx, 12, 350, 736, 44, "#edf2ed", null, 7);
    label(ctx, value, 27, 379, paint, 18);
  }

  function finish(state, reduced = false) {
    const job = state.run;
    state.run = null;
    state.paused = false;
    if (job) (reduced && job.reduced ? job.reduced : job.done)?.();
  }

  function cancel(state) {
    state.run = null;
    state.paused = false;
  }

  function animate(state, duration, done, reduced) {
    state.run = { duration, elapsed: 0, done, reduced };
    state.paused = false;
  }

  function controls(container, change) {
    const updates = [];
    const status = document.createElement("span");
    status.className = "model-status";
    status.setAttribute("role","status");
    container.append(status);
    const row = () => {
      const line = document.createElement("div");
      line.className = "control-line";
      container.append(line);
      return line;
    };
    const button = (parent, key, title, action) => {
      const control = document.createElement("button");
      control.type = "button";
      control.dataset.motionAction = key;
      control.textContent = title;
      control.addEventListener("click",() => { action(); change(); });
      parent.append(control);
      return control;
    };
    const group = (parent, key, title, options, current, choose) => {
      const chunk = document.createElement("div");
      chunk.className = "choice-row";
      chunk.setAttribute("role","group");
      chunk.setAttribute("aria-label",title);
      parent.append(chunk);
      for (const [value,name] of options) {
        const control = button(chunk,key+"-"+value,name,() => choose(value));
        updates.push(() => control.setAttribute("aria-pressed",String(current()===value)));
      }
      return chunk;
    };
    return {row,button,group,observe(update) { updates.push(update); },
      update(view) {
        for (const read of updates) read(view);
        if (status.textContent!==view.status) status.textContent = view.status;
      }};
  }

  const K = 1 / (4 * Math.PI * 8.85e-12);
  const SUPERSCRIPT = {"-":"⁻","0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵","6":"⁶","7":"⁷","8":"⁸","9":"⁹"};
  const superscript = n => String(n).split("").map(d => SUPERSCRIPT[d]).join("");
  const chargePaint = q => q === 0 ? MUTED : q > 0 ? POS : NEG;

  function scientific(value, digits = 3) {
    if (!value) return "0";
    const [coefficient, exponent] = Math.abs(value).toExponential(digits-1).split("e");
    const minus = value < 0 ? "−" : "";
    return minus + coefficient + "×10" + superscript(Number(exponent));
  }

  function range(ui, row, state, config, change) {
    const slot = document.createElement("div");
    slot.className = "range-slot";
    const control = document.createElement("input");
    control.type = "range";
    control.id = config.id;
    control.dataset.motionAction = config.action;
    control.step = String(config.step);
    const title = document.createElement("label");
    title.htmlFor = control.id;
    title.textContent = config.title;
    const readout = document.createElement("output");
    readout.setAttribute("for",control.id);
    control.addEventListener("input",() => {
      const attempted=Number(control.value);
      state[config.key] = config.snap ? config.snap(attempted,state[config.key]) : attempted;
      change();
    });
    for (const name of ["pointerup","pointercancel"]) control.addEventListener(name,() => control.blur());
    slot.append(title,control,readout);
    row.append(slot);
    ui.observe(() => {
      const [min,max]=config.limits ? config.limits() : [config.min,config.max];
      control.min=String(min);
      control.max=String(max);
      control.value = String(state[config.key]);
      readout.value = config.read(state[config.key]);
      control.setAttribute("aria-valuetext",readout.value);
    });
  }

  const FIELD_UNIT="N C⁻¹";
  const strength=(nano,meters)=>K*Math.abs(nano)*1e-9/meters**2;
  const arrowSign=value=>value>0?" →":value<0?" ←":"";
  const readHorizontal=value=>scientific(Math.abs(value))+arrowSign(value);
  const shortNumber=(value,places=2)=>String(Number(value.toFixed(places))).replace("-","−");

  const initialTester=()=>({q:2});
  const TEST_CHARGES=[[1,"+1 × 10⁻⁸ C"],[2,"+2 × 10⁻⁸ C"],[4,"+4 × 10⁻⁸ C"],
    [-2,"−2 × 10⁻⁸ C"],[-4,"−4 × 10⁻⁸ C"]];
  function testerView(state) {
    const field=120000;
    const force=state.q*1e-8*field;
    return {model:"a1",q:state.q,field,force,ratio:Math.abs(force/(state.q*1e-8)),
      status:"同一位置的電場固定。電量改變時，電力的量值或方向改變。"};
  }

  function drawTester(ctx,state,view) {
    frame(ctx,"同一位置的電場與受力","讀數");
    label(ctx,"電場方向",34,94,MUTED,19);
    label(ctx,"檢驗電荷受力",34,218,MUTED,19);
    for(const y of [128,257]) {
      line(ctx,[[54,y],[452,y]],RULE,1.4,true);
      circle(ctx,245,y,5,"#fffdf7",MUTED);
    }
    arrow(ctx,245,128,359,128,POS,3.7);
    const paint=chargePaint(view.q);
    arrow(ctx,245,257,245+view.force*25000,257,paint,3.7);
    token(ctx,244,185,Math.sign(view.q),14);
    label(ctx,signed(view.q)+" × 10⁻⁸ C",272,193,paint,18);
    subLabel(ctx,"F_電",244,296,paint,18,"center");
    metric(ctx,"q",signed(view.q)+" × 10⁻⁸ C",105,paint);
    metric(ctx,"E",scientific(view.field)+" "+FIELD_UNIT,160,POS);
    metric(ctx,"F_電",scientific(Math.abs(view.force))+" N"+arrowSign(view.force),215,paint);
    metric(ctx,"F / |q|",scientific(view.ratio)+" "+FIELD_UNIT,273,EARTH);
    caption(ctx,view.status,EARTH);
  }

  function configureTester(state,ui) {
    const row=ui.row();
    ui.group(row,"q","檢驗電量",TEST_CHARGES,()=>state.q,value=>{state.q=value;});
    ui.button(row,"reset","重設",()=>Object.assign(state,initialTester()));
  }

  const initialRadial=()=>({q:10,r:10});
  function radialView(state) {
    const {q,r}=state;
    const field=strength(q,r/100);
    const peak=strength(q,.05);
    const decade=peak ? 10**Math.floor(Math.log10(peak)) : 1000;
    const top=peak ? Math.ceil(peak/decade)*decade : decade;
    return {model:"a2",q,r,field,top,ticks:[0,.25,.5,.75,1].map(part=>top*part),
      direction:-Math.sign(q),
      status:q===0?"源電量為零。整條曲線及 X 點的場強都為零。"
        :"以正檢驗電荷定方向。保持源電量，距離加倍，場強變為四分之一。"};
  }

  function drawRadial(ctx,state,view) {
    ctx.clearRect(0,0,WIDTH,HEIGHT);
    ctx.fillStyle=CREAM;
    ctx.fillRect(0,0,WIDTH,HEIGHT);
    box(ctx,12,12,330,326,"#fffdf7");
    box(ctx,354,12,394,326,"#eff5f3");
    label(ctx,"點電荷與觀察點 X",30,45,INK,22);
    label(ctx,"場強量值與距離",375,45,INK,22);
    const center=[182,137];
    for(let i=0;i<8 && view.q;i++) {
      const theta=(i+.5)*Math.PI/4;
      const near=[center[0]+30*Math.cos(theta),center[1]+30*Math.sin(theta)];
      const far=[center[0]+76*Math.cos(theta),center[1]+76*Math.sin(theta)];
      const ends=view.q>0?[near,far]:[far,near];
      arrow(ctx,...ends[0],...ends[1],POS,1.8,7);
    }
    token(ctx,...center,Math.sign(view.q),17);
    label(ctx,"Q = "+signed(view.q)+" nC",325,228,chargePaint(view.q),19,"right");
    const sampleX=lerp(148,56,(view.r-5)/25);
    line(ctx,[[sampleX,137],[182,137]],RULE,1.5,true);
    circle(ctx,sampleX,137,5,EARTH);
    line(ctx,[[sampleX,146],[sampleX,208]],RULE,1.3,true);
    label(ctx,"X",sampleX,230,INK,18,"center");
    line(ctx,[[61,268],[294,268]],RULE,1.5,true);
    circle(ctx,182,268,4,"#fffdf7",MUTED);
    if(view.field) arrow(ctx,182,268,182+view.direction*83,268,POS,3.4);
    label(ctx,"X 的電場",182,311,MUTED,18,"center");

    const chart={left:477,right:724,top:94,bottom:254};
    const px=r=>lerp(chart.left,chart.right,(r-5)/25);
    const py=e=>lerp(chart.bottom,chart.top,e/view.top);
    label(ctx,"E（"+FIELD_UNIT+"）",376,74,MUTED,17);
    for(const tick of view.ticks){
      const y=py(tick);
      line(ctx,[[chart.left-5,y],[chart.right,y]],tick?RULE:MUTED,tick?1:1.5);
      label(ctx,scientific(tick,2),465,y+5,MUTED,16,"right");
    }
    for(const cm of [5,10,15,20,25,30]){
      const x=px(cm);
      line(ctx,[[x,chart.top],[x,chart.bottom+5]],cm===5?MUTED:RULE,1.3);
      label(ctx,cm,x,chart.bottom+22,MUTED,16,"center");
    }
    const points=Array.from({length:81},(_,i)=>{
      const cm=5+25*i/80;
      return [px(cm),py(strength(view.q,cm/100))];
    });
    line(ctx,points,POS,3.1);
    const x=px(view.r), y=py(view.field);
    if (y<chart.bottom-8) line(ctx,[[x,y+7],[x,chart.bottom]],EARTH,1.4,true);
    circle(ctx,x,y,6,EARTH,"#fffdf7");
    label(ctx,"E = "+scientific(view.field)+" "+FIELD_UNIT,376,309,EARTH,18);
    label(ctx,"r（cm）",723,309,NEG,17,"right");
    caption(ctx,view.status,EARTH);
  }

  function configureRadial(state,ui,change) {
    const track=ui.row();
    range(ui,track,state,{id:"radial-q",action:"charge",key:"q",title:"Q",
      min:-20,max:20,step:1,read:v=>signed(v)+" nC"},change);
    range(ui,track,state,{id:"radial-r",action:"radius",key:"r",title:"r",
      min:5,max:30,step:1,read:v=>v+" cm"},change);
    const presets=ui.row();
    ui.button(presets,"example-positive","例題 9(a) +10 nC",()=>Object.assign(state,{q:10,r:10}));
    ui.button(presets,"example-negative","例題 9(b) −5 nC",()=>Object.assign(state,{q:-5,r:10}));
    ui.button(presets,"reset","重設",()=>Object.assign(state,initialRadial()));
  }

  const COLLINEAR={
    example:{title:"例題 10｜異號兩源",charges:[40,-10],sources:[0,.4],y:.15,limits:[-.2,1]},
    think:{title:"想一想｜同號兩源",charges:[40,10],sources:[0,.4],y:.15,limits:[-.2,1]},
    practice:{title:"練習 7｜原圖數線",charges:[1,-4],sources:[.03,.06],y:.04,limits:[0,.08]},
  };
  const LINE_CHOICES=[["example","例題 10"],["think","想一想"],["practice","練習 7"]];
  const initialLine=()=>({preset:"example",equal:false,x:.15});
  const coordinateReadout=(state,x)=>state.preset==="practice"
    ? shortNumber(x*100,2)+" cm":shortNumber(x,3)+" m";

  function lineField(q,x,origin) {
    const delta=x-origin;
    return K*q*1e-9*Math.sign(delta)/delta**2;
  }

  function avoidLineSource(state,attempted,previous) {
    const guard=state.preset==="practice"?.001:.01;
    for(const origin of COLLINEAR[state.preset].sources) {
      if(Math.abs(attempted-origin)<guard) {
        const side=Math.sign(attempted-origin) || Math.sign(previous-origin) || 1;
        return origin+side*guard;
      }
    }
    return attempted;
  }

  function collinearView(state) {
    const preset=COLLINEAR[state.preset], [x1,x2]=preset.sources;
    const charges=state.equal?[40,-40]:preset.charges;
    const [q1,q2]=charges;
    const [a,b]=charges.map(q=>Math.sqrt(Math.abs(q)));
    const like=q1*q2>0;
    const root=like?x1+(x2-x1)*a/(a+b):a===b?null:x1+(x2-x1)*a/(a-b);
    const fields=charges.map((q,i)=>lineField(q,state.x,preset.sources[i]));
    const raw=fields[0]+fields[1];
    const net=Math.abs(raw)<=Math.max(...fields.map(Math.abs))*1e-12?0:raw;
    return {model:"a3",preset:state.preset,equal:state.equal,x:state.x,y:preset.y,
      charges,sources:preset.sources,fields,net,root,
      status:root===null?"異號且等量。沒有有限中和點。":!net
        ?"兩分場等大反向，合電場為零。"
        :"在同一觀察點比較兩個分場，再按方向求合電場。"};
  }

  function horizontalLanes(ctx,values,ys,colors) {
    const scale=Math.max(...values.map(Math.abs),1e-12);
    for(const [i,value] of values.entries()){
      const [x,y]=[246,ys[i]];
      line(ctx,[[102,y],[390,y]],RULE,1.4,true);
      circle(ctx,x,y,4,"#fffdf7",MUTED);
      const length=121*value/scale;
      if(Math.abs(length)>1) arrow(ctx,x,y,x+length,y,colors[i],3.2,Math.min(9,Math.abs(length)*.48));
    }
  }

  function drawCollinear(ctx,state,view) {
    const preset=COLLINEAR[state.preset];
    frame(ctx,state.equal?"對照｜等量異號兩源":preset.title,"場強（"+FIELD_UNIT+"）");
    const x=v=>lerp(57,453,(v-preset.limits[0])/(preset.limits[1]-preset.limits[0]));
    const isPractice=state.preset==="practice";
    line(ctx,[[57,124],[453,124]],RULE,2);
    for(const [i,origin] of view.sources.entries()){
      const position=x(origin), charge=view.charges[i], paint=chargePaint(charge);
      const name=isPractice?["A","B"][i]:["Q_1","Q_2"][i];
      subLabel(ctx,name,position,90,INK,19,"center");
      token(ctx,position,124,Math.sign(charge),13);
      label(ctx,signed(charge)+" nC",position,156,paint,16,"center");
    }
    if(view.root!==null) circle(ctx,x(view.root),124,5,EARTH,"#fffdf7");
    const probe=x(view.x);
    line(ctx,[[probe,163],[probe,174]],EARTH,1.7);
    circle(ctx,probe,174,6,view.net===0?EARTH:INK);
    label(ctx,view.x===view.y?"Y":"探點",probe+9,181,EARTH,16);
    horizontalLanes(ctx,[...view.fields,view.net],[216,258,301],[POS,NEG,EARTH]);
    const labels=isPractice?["E_A","E_B"]:["E_1","E_2"];
    metric(ctx,labels[0],readHorizontal(view.fields[0]),98,POS);
    metric(ctx,labels[1],readHorizontal(view.fields[1]),144,NEG);
    metric(ctx,"E_R",readHorizontal(view.net),192,EARTH);
    metric(ctx,"位置",coordinateReadout(state,view.x),242);
    metric(ctx,"中和點",view.root===null?"無有限點":coordinateReadout(state,view.root),292,EARTH);
    caption(ctx,view.status,EARTH);
  }

  function configureCollinear(state,ui,change) {
    const presets=ui.row();
    ui.group(presets,"preset","一維場原題",LINE_CHOICES,()=>state.preset,preset=>{
      Object.assign(state,{preset,equal:false,x:COLLINEAR[preset].y});
    });
    const equal=ui.button(presets,"equal-opposite","異號等量對照",()=>{state.equal=!state.equal;});
    ui.button(presets,"reset","重設",()=>Object.assign(state,initialLine()));
    const track=ui.row();
    track.classList.add("wide-range");
    range(ui,track,state,{id:"collinear-x",action:"position",key:"x",title:"探點位置",
      limits:()=>COLLINEAR[state.preset].limits,step:"any",read:value=>coordinateReadout(state,value),
      snap:(attempted,previous)=>avoidLineSource(state,attempted,previous)},change);
    ui.button(track,"point-y","Y 點",()=>{state.x=COLLINEAR[state.preset].y;});
    const align=ui.button(track,"align-zero","對準中和點",()=>{
      const {root}=collinearView(state);
      if(root!==null) state.x=root;
    });
    align.classList.add("primary-control");
    ui.observe(view=>{
      equal.disabled=state.preset!=="example";
      equal.setAttribute("aria-pressed",String(state.equal));
      align.disabled=view.root===null;
      align.title=view.root===null?"異號等量，沒有有限中和點":coordinateReadout(state,view.root);
    });
  }

  const PLATE_PRESETS={
    parallel:{name:"例題 12｜帶電平行板",voltage:2000,gap:20,charge:3e-9,sign:1},
    oil:{name:"密立根油滴｜帶電平行板",voltage:1224,gap:6,charge:(2e-14*9.81)/204000,sign:-1},
  };
  const PLATE_POSITIONS=[[.2,"近正板"],[.5,"中央"],[.8,"近負板"]];
  const SIGNS=[[1,"正電荷"],[-1,"負電荷"]];
  const initialPlate=(preset="parallel")=>{
    const {voltage,gap,sign}=PLATE_PRESETS[preset];
    return {preset,voltage,gap,sign,position:.5};
  };
  function plateView(state) {
    const preset=PLATE_PRESETS[state.preset];
    const vertical=state.preset==="oil";
    const field=state.voltage/(state.gap/1000);
    const charge=state.sign*preset.charge;
    const force=field*charge;
    return {model:"a4",...state,field,force,charge,vertical,
      status:field===0?"兩板同電位。電場及電力均為零。"
        :"保持電壓、板距和電量。移動檢驗電荷時，板間中央的場與力均維持。"};
  }

  function plateGeometry(ctx,view) {
    const {vertical,voltage,gap,position}=view;
    const half=vertical?lerp(62,93,(gap-4)/36):lerp(98,161,(gap-4)/36);
    const middle=vertical?177:250;
    const high=middle-half, low=middle+half;
    const paints=voltage?[POS,NEG]:[MUTED,MUTED];
    const fills=voltage?[WARM_WASH,BLUE_WASH]:["#e7ebeb","#e7ebeb"];
    const spot=lerp(high,low,position);
    if(vertical) {
      for(const [i,y] of [high,low].entries()){
        box(ctx,74,y-6,352,12,fills[i],paints[i],3);
        label(ctx,i===0?"上板":"下板",431,y+4,paints[i],16);
      }
      if(voltage) for(const x of [97,149,201,253,305,357,409])
        arrow(ctx,x,high+12,x,low-12,EARTH,1.5,5);
      token(ctx,227,spot,view.sign,11);
    } else {
      for(const [i,x] of [high,low].entries()){
        box(ctx,x-7,96,14,165,fills[i],paints[i],3);
        label(ctx,i===0?"A":"B",x,86,paints[i],18,"center");
      }
      if(voltage) for(const y of [113,146,179,212,245])
        arrow(ctx,high+13,y,low-13,y,EARTH,1.5,5);
      token(ctx,spot,193,view.sign,11);
    }
    const places=PLATE_POSITIONS.find(([value])=>value===position)[1];
    label(ctx,places+"　d = "+gap+" mm",45,310,MUTED,18);
  }

  function drawPlate(ctx,state,view) {
    frame(ctx,PLATE_PRESETS[state.preset].name,"場與受力");
    plateGeometry(ctx,view);
    const fieldDir=view.vertical?" ↓":" →";
    const forceDir=view.vertical?(view.force>0?" ↓":" ↑"):arrowSign(view.force);
    const paint=chargePaint(view.sign);
    metric(ctx,"V",view.voltage+" V",99);
    metric(ctx,"E",scientific(view.field)+" "+FIELD_UNIT+(view.field?fieldDir:""),145,EARTH);
    metric(ctx,"q",scientific(view.charge)+" C",193,paint);
    metric(ctx,"F_電",scientific(Math.abs(view.force))+" N"+(view.force?forceDir:""),241,paint);
    if(view.force) {
      const sign=Math.sign(view.force);
      if(view.vertical) arrow(ctx,682,296-sign*21,682,296+sign*21,paint,3.2);
      else arrow(ctx,661-sign*21,296,661+sign*21,296,paint,3.2);
    }
    label(ctx,"電力方向",525,302,MUTED,17);
    caption(ctx,view.status,EARTH);
  }

  function configurePlate(state,ui,change) {
    const presets=ui.row();
    ui.group(presets,"preset","平行板原題",[["parallel","例題 12"],["oil","密立根油滴"]],()=>state.preset,
      preset=>Object.assign(state,initialPlate(preset)));
    ui.button(presets,"reset","重設",()=>Object.assign(state,initialPlate()));
    const track=ui.row();
    range(ui,track,state,{id:"plate-voltage",action:"voltage",key:"voltage",title:"V",
      min:0,max:2400,step:1,read:v=>v+" V"},change);
    range(ui,track,state,{id:"plate-gap",action:"gap",key:"gap",title:"d",
      min:4,max:40,step:1,read:v=>v+" mm"},change);
    const choices=ui.row();
    ui.group(choices,"place","沿電場方向的位置",PLATE_POSITIONS,()=>state.position,value=>{state.position=value;});
    ui.group(choices,"sign","檢驗電荷正負",SIGNS,()=>state.sign,value=>{state.sign=value;});
  }

  const FIELD_SCENES={
    positive:{name:"單正電荷",sources:[[0,0,1]],offLine:[.074,.019]},
    negative:{name:"單負電荷",sources:[[0,0,-1]],offLine:[.074,.019]},
    dipole:{name:"異號偶極",sources:[[-.04,0,-1],[.04,0,1]],offLine:[-.003,.043]},
    twin:{name:"同號雙正",sources:[[-.04,0,1],[.04,0,1]],offLine:[0,.033]},
    plates:{name:"平行板",sources:[],offLine:[.028,.013]},
  };
  const TRACE_LIMIT=720;
  const TRACE_STEP=.0006;
  const TRACE_MIN_FIELD=190;
  const TRACE_SOURCE_RADIUS=.005;
  const PROBE_SOURCE_RADIUS=.012;
  const X_MAX=.12, Y_MAX=.072;
  const fieldCache=new Map();

  function fieldAt(sources,x,y) {
    let ex=0, ey=0;
    for(const [sx,sy,q] of sources) {
      const dx=x-sx, dy=y-sy, r=Math.hypot(dx,dy);
      const coefficient=K*q*1e-9/(r**3);
      ex+=coefficient*dx;
      ey+=coefficient*dy;
    }
    return [ex,ey];
  }

  function traceDirection(sources,x,y) {
    if(Math.abs(x)>=X_MAX || Math.abs(y)>=Y_MAX) return {stop:"edge"};
    if(sources.some(([sx,sy])=>Math.hypot(x-sx,y-sy)<=TRACE_SOURCE_RADIUS)) return {stop:"source"};
    const [ex,ey]=fieldAt(sources,x,y);
    const magnitude=Math.hypot(ex,ey);
    if(magnitude<=TRACE_MIN_FIELD) return {stop:"weak"};
    return {ux:ex/magnitude,uy:ey/magnitude};
  }

  function traceField(sources,seed,sign) {
    const points=[seed];
    const stride=TRACE_STEP*sign;
    for(let step=0;step<TRACE_LIMIT;step++) {
      const [x,y]=points.at(-1);
      const direction=traceDirection(sources,x,y);
      if(direction.stop) return {points,stop:direction.stop};
      const atHalf=traceDirection(sources,x+stride*direction.ux/2,y+stride*direction.uy/2);
      if(atHalf.stop) return {points,stop:atHalf.stop};
      const next=[x+stride*atHalf.ux,y+stride*atHalf.uy];
      // Stop before entering a source disk, leaving the stage or entering the
      // slow region around a cancellation point.
      const atNext=traceDirection(sources,...next);
      if(atNext.stop) return {points,stop:atNext.stop};
      points.push(next);
    }
    return {points,stop:"limit"};
  }

  function sceneTraces(mode) {
    if(fieldCache.has(mode)) return fieldCache.get(mode);
    const {sources}=FIELD_SCENES[mode];
    const traces=[];
    const emitters=sources.length===1?sources:sources.filter(([, ,q])=>q>0);
    for(const [x,y,q] of emitters) {
      const count=mode==="twin"?12:16;
      for(let i=0;i<count;i++){
        const angle=i*2*Math.PI/count;
        const start=[x+.009*Math.cos(angle),y+.009*Math.sin(angle)];
        traces.push(traceField(sources,start,Math.sign(q)));
      }
    }
    const stops={edge:0,source:0,weak:0,limit:0};
    for(const trace of traces) stops[trace.stop]++;
    const seed=traces.find(trace=>{
      const point=trace.points.at(50);
      return point && Math.abs(point[0])<=.10 && Math.abs(point[1])<=.052;
    });
    const scene={traces,stops,
      onLine:seed?.points[50]??[.028,.026],
      maxSteps:Math.max(0,...traces.map(trace=>trace.points.length-1))};
    fieldCache.set(mode,scene);
    return scene;
  }

  function fieldPreset(mode) {
    const [x,y]=FIELD_SCENES[mode].offLine;
    return {mode,x,y};
  }

  function safeAxis(state,axis,next,previous) {
    const isX=axis==="x";
    const other=isX?state.y:state.x;
    for(const [sx,sy] of FIELD_SCENES[state.mode].sources) {
      const center=isX?sx:sy;
      const cross=other-(isX?sy:sx);
      if(Math.hypot(next-center,cross)<PROBE_SOURCE_RADIUS) {
        const radius=Math.sqrt(PROBE_SOURCE_RADIUS**2-cross**2);
        const sign=Math.sign(next-center)||Math.sign(previous-center)||1;
        return center+sign*(radius+.000001);
      }
    }
    return next;
  }

  function fieldView(state) {
    const {mode,x,y}=state;
    const scene=FIELD_SCENES[mode], traceData=sceneTraces(mode);
    const field=mode==="plates"?[100000,0]:fieldAt(scene.sources,x,y);
    const magnitude=Math.hypot(...field);
    const neutral=mode==="twin" && magnitude===0;
    return {model:"a5",mode,x,y,field,magnitude,neutral,sources:scene.sources,
      maxSteps:traceData.maxSteps,stepLimit:TRACE_LIMIT,stops:traceData.stops,
      status:neutral?"中和點 (0, 0)。合電場為零，沒有方向箭嘴。"
        :"探針可在線上或線間量場強。局部切線指出電場方向。"};
  }

  const FIELD_SCALE=1790;
  const fieldPoint=([x,y])=>[253+FIELD_SCALE*x,197-FIELD_SCALE*y];
  function fieldStrokes(ctx,view,scene) {
    if(view.mode==="plates") {
      for(const [i,x] of [-.114,.114].entries()){
        const [px]=fieldPoint([x,0]);
        const paint=i===0?POS:NEG;
        box(ctx,px-5,81,10,228,i===0?WARM_WASH:BLUE_WASH,paint,2);
        label(ctx,i===0?"+":"−",px,75,paint,17,"center");
      }
      for(const y of [.052,.026,0,-.026,-.052]) {
        line(ctx,[fieldPoint([-.11,y]),fieldPoint([.11,y])],"#b27462",1.35);
        arrow(ctx,...fieldPoint([.037,y]),...fieldPoint([.043,y]),POS,1.4,5);
      }
      return;
    }
    for(const {points} of scene.traces){
      if(points.length<5) continue;
      line(ctx,points.map(fieldPoint),"#b27462",1.35);
      const position=points[Math.floor(points.length*.58)];
      const field=fieldAt(view.sources,...position);
      const magnitude=Math.hypot(...field);
      const origin=fieldPoint(position);
      if(magnitude) arrow(ctx,...origin,origin[0]+field[0]*8/magnitude,origin[1]-field[1]*8/magnitude,POS,1.4,5.5);
    }
    for(const [x,y,q] of view.sources){
      const [cx,cy]=fieldPoint([x,y]);
      token(ctx,cx,cy,Math.sign(q),12.5);
    }
    if(view.mode==="twin") circle(ctx,...fieldPoint([0,0]),7,"#fffdf7",EARTH);
  }

  function clearProbeRay(sources,x,y,ux,uy,length) {
    const symbolRadius=15;
    for(const [sx,sy] of sources) {
      const [cx,cy]=fieldPoint([sx,sy]);
      const [dx,dy]=[cx-x,cy-y];
      const along=dx*ux+dy*uy;
      const cross=dx*uy-dy*ux;
      if(along>0 && Math.abs(cross)<symbolRadius)
        length=Math.min(length,along-Math.sqrt(symbolRadius**2-cross**2));
    }
    return length;
  }

  function drawFieldProbe(ctx,view) {
    const [x,y]=fieldPoint([view.x,view.y]);
    if(view.magnitude) {
      const [ux,uy]=[view.field[0]/view.magnitude,-view.field[1]/view.magnitude];
      // Preserve the arrowhead as a probe approaches any side of the plot.
      const roomX=ux>0?(468-x)/ux:ux<0?(x-38)/-ux:Infinity;
      const roomY=uy>0?(324-y)/uy:uy<0?(y-69)/-uy:Infinity;
      const forward=clearProbeRay(view.sources,x,y,ux,uy,Math.min(65,roomX,roomY));
      const backward=clearProbeRay(view.sources,x,y,-ux,-uy,24);
      line(ctx,[[x-ux*backward,y-uy*backward],[x+ux*forward,y+uy*forward]],EARTH,1.6,true);
      arrow(ctx,x,y,x+ux*forward,y+uy*forward,EARTH,3.6,Math.min(10,forward*.55));
    }
    circle(ctx,x,y,view.neutral?6:4,view.neutral?EARTH:INK,"#fffdf7");
    if(view.neutral) circle(ctx,x,y,10,"#17685e33",EARTH);
  }

  function drawInteractiveField(ctx,state,view) {
    frame(ctx,FIELD_SCENES[view.mode].name+"｜場力線","探針讀數");
    ctx.save();
    ctx.beginPath();
    ctx.rect(32,67,442,261);
    ctx.clip();
    fieldStrokes(ctx,view,sceneTraces(state.mode));
    drawFieldProbe(ctx,view);
    ctx.restore();
    metric(ctx,"E_合",view.magnitude?scientific(view.magnitude)+" "+FIELD_UNIT:"0",99,EARTH);
    metric(ctx,"x",shortNumber(view.x*100,2)+" cm",151);
    metric(ctx,"y",shortNumber(view.y*100,2)+" cm",197);
    label(ctx,view.neutral?"沒有方向":"綠箭嘴沿該點切線",525,252,EARTH,19);
    if(view.sources.length===2) {
      for(const [i,[, ,q]] of view.sources.entries()) {
        const column=525+i*105;
        subLabel(ctx,i===0?"Q_X":"Q_Y",column,294,chargePaint(q),17);
        label(ctx,signed(q)+" nC",column+29,294,chargePaint(q),17);
      }
    } else {
      label(ctx,"x 向右，y 向上",525,293,MUTED,17);
    }
    caption(ctx,view.status,EARTH);
  }

  function configureInteractiveField(state,ui,change) {
    const options=ui.row();
    ui.group(options,"shape","電場圖形",Object.entries(FIELD_SCENES).map(([key,scene])=>[key,scene.name]),
      ()=>state.mode,mode=>Object.assign(state,fieldPreset(mode)));
    ui.button(options,"reset","重設",()=>Object.assign(state,fieldPreset("positive")));
    const track=ui.row();
    for(const [axis,min,max] of [["x",-.10,.10],["y",-.052,.052]]) {
      range(ui,track,state,{id:"field-probe-"+axis,action:"probe-"+axis,key:axis,title:axis.toUpperCase(),
        min,max,step:"any",read:v=>shortNumber(v*100,2)+" cm",
        snap:(attempted,previous)=>safeAxis(state,axis,attempted,previous)},change);
    }
    const probes=ui.row();
    ui.button(probes,"on-line","線上探點",()=>{
      [state.x,state.y]=sceneTraces(state.mode).onLine;
    });
    ui.button(probes,"between-lines","線間探點",()=>{
      [state.x,state.y]=FIELD_SCENES[state.mode].offLine;
    });
    const middle=ui.button(probes,"neutral-point","中和點 (0, 0)",()=>{state.x=0;state.y=0;});
    middle.classList.add("primary-control");
    ui.observe(()=>{middle.disabled=state.mode!=="twin";});
  }

  const DURATION=3000;
  const STOP_TIME=.002;
  const TRAJECTORY_FIELD=100000;
  const TRAJECTORY_CHARGE=2e-9;
  const TRAJECTORY_MASS=1e-8;
  const initialTrajectory=()=>({sign:1,launch:"horizontal",time:0});
  function positionAt(t,speed,acceleration) {
    return [speed*t,acceleration*t*t/2];
  }

  function trajectoryView(state) {
    const speed=state.launch==="horizontal"?20:0;
    const acceleration=state.sign*TRAJECTORY_FIELD*TRAJECTORY_CHARGE/TRAJECTORY_MASS;
    const t=state.run?STOP_TIME*unit(state.run.elapsed/state.run.duration):state.time;
    const [x,y]=positionAt(t,speed,acceleration);
    return {model:"a6",sign:state.sign,launch:state.launch,
      speed,acceleration,force:TRAJECTORY_MASS*acceleration,t,x,y,vy:acceleration*t,
      status:state.launch==="horizontal"?"水平速度維持。電場提供垂直加速度，路徑是拋物線。"
        :"由靜止釋放時，速度沿電力方向增加，路徑是直線。"};
  }

  function drawTrajectory(ctx,state,view) {
    frame(ctx,"勻強場中的粒子運動","慢鏡讀數");
    for(const [i,y] of [82,316].entries()){
      box(ctx,39,y-4,430,8,i===0?WARM_WASH:BLUE_WASH,i===0?POS:NEG,2);
      label(ctx,i===0?"+":"−",28,y+6,i===0?POS:NEG,17);
    }
    for(const x of [68,119,170,221,272,323,374,425]){
      line(ctx,[[x,90],[x,308]],"#d4b0a5",1.45);
      arrow(ctx,x,105,x,132,"#a97b6b",1.3,5.5);
    }
    const px=([x,y])=>[187+x*1770,199+y*1770];
    const path=Array.from({length:41},(_,i)=>px(positionAt(view.t*i/40,view.speed,view.acceleration)));
    if(view.t) {
      line(ctx,path,EARTH,3);
      for(let i=1;i<=4;i++) {
        if(view.t>=STOP_TIME*i/4){
          circle(ctx,...px(positionAt(STOP_TIME*i/4,view.speed,view.acceleration)),3.1,EARTH,"#fffdf7");
        }
      }
    }
    const [cx,cy]=px([view.x,view.y]);
    const paint=chargePaint(view.sign);
    const sign=view.sign;
    arrow(ctx,cx,cy+sign*10,cx,cy+sign*34,paint,3.1);
    const vMag=Math.hypot(view.speed,view.vy);
    if(vMag) arrow(ctx,cx+14,cy,cx+14+view.speed*29/vMag,cy+view.vy*29/vMag,INK,2.7,8);
    token(ctx,cx,cy,sign,9);
    metric(ctx,"E",scientific(TRAJECTORY_FIELD)+" "+FIELD_UNIT+" ↓",99,POS);
    metric(ctx,"F_電",scientific(Math.abs(view.force))+" N"+(view.sign>0?" ↓":" ↑"),142,paint);
    metric(ctx,"v_0",view.speed?"20 m s⁻¹ →":"0 m s⁻¹",184);
    metric(ctx,"時間",(view.t*1000).toFixed(2)+" ms",226);
    metric(ctx,"x / y",shortNumber(view.x*100)+" / "+shortNumber(view.y*100)+" cm",267,EARTH);
    label(ctx,"x 向右，y 向下",525,290,MUTED,15);
    label(ctx,"彩色箭嘴為電力，深墨箭嘴為速度",525,315,MUTED,15);
    caption(ctx,view.status,EARTH);
  }

  function configureTrajectory(state,ui) {
    const resetTime=()=>{cancel(state);state.time=0;};
    const begin=()=>{
      resetTime();
      animate(state,DURATION,()=>{state.time=STOP_TIME;});
    };
    const modes=ui.row();
    ui.group(modes,"sign","電荷正負",SIGNS,()=>state.sign,sign=>{state.sign=sign;resetTime();});
    ui.group(modes,"launch","初速", [["horizontal","水平射入"],["rest","由靜止釋放"]],
      ()=>state.launch,mode=>{state.launch=mode;resetTime();});
    const playback=ui.row();
    const play=ui.button(playback,"play","播放",()=>{
      if(state.run) state.paused=!state.paused;
      else begin();
    });
    play.classList.add("primary-control");
    ui.button(playback,"replay","重播",begin);
    ui.button(playback,"reset","重設",()=>{resetTime();Object.assign(state,initialTrajectory());});
    ui.observe(()=>{
      play.textContent=state.paused?"繼續":state.run?"暫停":"播放";
      play.setAttribute("aria-pressed",String(Boolean(state.run && !state.paused)));
    });
  }

  const MODELS={
    a1:{init:initialTester,controls:configureTester,view:testerView,draw:drawTester},
    a2:{init:initialRadial,controls:configureRadial,view:radialView,draw:drawRadial},
    a3:{init:initialLine,controls:configureCollinear,view:collinearView,draw:drawCollinear},
    a4:{init:initialPlate,controls:configurePlate,view:plateView,draw:drawPlate},
    a5:{init:()=>fieldPreset("positive"),controls:configureInteractiveField,view:fieldView,draw:drawInteractiveField},
    a6:{init:initialTrajectory,controls:configureTrajectory,view:trajectoryView,draw:drawTrajectory},
  };

  function mount() {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const models = new Map();
    let active = null;
    let suspended = false;
    let focused = true;
    let frameId = 0;
    let lastFrame = 0;

    function canAnimate() {
      return Boolean(active?.state.run && !active.state.paused && !suspended && focused && !document.hidden && !preference.matches);
    }

    function draw(model) {
      const view = model.spec.view(model.state);
      model.figure.dataset.playing = String(model===active && canAnimate());
      model.ui.update(view);
      model.spec.draw(model.context,model.state,view);
    }

    function tick(time) {
      frameId=0;
      if (!canAnimate()) return;
      const state=active.state;
      state.run.elapsed += lastFrame ? Math.min(time-lastFrame,70) : 0;
      lastFrame=time;
      if (state.run.elapsed>=state.run.duration) finish(state);
      draw(active);
      if (canAnimate()) frameId=requestAnimationFrame(tick);
    }

    function sync() {
      if (frameId) cancelAnimationFrame(frameId);
      frameId=0;
      lastFrame=0;
      if (active) {
        if (preference.matches && active.state.run) finish(active.state,true);
        draw(active);
        if (canAnimate()) frameId=requestAnimationFrame(tick);
      }
    }

    for (const figure of document.querySelectorAll(".animation[data-model]")) {
      const spec=MODELS[figure.dataset.model];
      const canvas=figure.querySelector("canvas");
      const context=canvas.getContext("2d");
      const state=spec.init();
      let model;
      const change=() => {
        if (model===active) sync();
        else draw(model);
      };
      const ui=controls(figure.querySelector(".motion-controls"),change);
      model={figure,context,spec,state,ui};
      spec.controls(state,ui,change);
      models.set(figure.closest("[data-coordinate]"),model);
      draw(model);
    }

    window.addEventListener("focus",() => { focused=true; sync(); });
    window.addEventListener("blur",() => { focused=false; sync(); });
    document.addEventListener("visibilitychange",sync);
    preference.addEventListener("change",sync);
    document.fonts.ready.then(sync);

    return {
      activate(slide) {
        if (active) active.figure.dataset.playing="false";
        active=models.get(slide) ?? null;
        sync();
      },
      step() {},
      suspend(value) { suspended=value; sync(); },
      inspect() {
        if (!active) return null;
        return { ...active.spec.view(active.state), playing:canAnimate(), reduced:preference.matches,
          paused:Boolean(active.state.paused), elapsed:active.state.run?.elapsed ?? null };
      },
    };
  }

  window.OxfordMotion={mount};
})();
