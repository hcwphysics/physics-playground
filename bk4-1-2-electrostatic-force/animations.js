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
    subLabel(ctx, value, 729, y, paint, 21, "right");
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
    const pause = (parent,state) => {
      const toggle = button(parent,"pause","暫停",() => { state.paused = !state.paused; });
      updates.push(() => {
        toggle.hidden = !state.run;
        toggle.textContent = state.paused ? "繼續" : "暫停";
        toggle.setAttribute("aria-pressed",String(state.paused));
      });
    };
    return {row,button,group,pause,observe(update) { updates.push(update); },
      update(view) {
        for (const read of updates) read(view);
        if (status.textContent!==view.status) status.textContent = view.status;
      }};
  }

  const K = 1 / (4 * Math.PI * 8.85e-12);
  const SUPERSCRIPT = {"-":"⁻","0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵","6":"⁶","7":"⁷","8":"⁸","9":"⁹"};
  const superscript = n => String(n).split("").map(d => SUPERSCRIPT[d]).join("");
  const chargePaint = q => q === 0 ? MUTED : q > 0 ? POS : NEG;
  const rounded = n => Math.round(n * 100) / 100 || 0;
  const progress = state => state.run ? unit(state.run.elapsed/state.run.duration) : 1;

  function scientific(value, digits = 3) {
    if (!value) return "0";
    const [coefficient, exponent] = Math.abs(value).toExponential(digits-1).split("e");
    const minus = value < 0 ? "−" : "";
    return minus + coefficient + "×10" + superscript(Number(exponent));
  }

  function relativeForce(value) {
    if (!value) return "0";
    if (Math.abs(value)>=100) return scientific(Math.abs(value)) + " F_0";
    return Number(Math.abs(value).toPrecision(3)) + " F_0";
  }

  function distanceReadout(x) {
    const values = {"0.5":"d/2","-0.5":"−d/2","1.5":"3d/2","0.25":"d/4","0.75":"3d/4"};
    return values[String(x)] ?? String(x).replace("-", "−") + "d";
  }

  function range(ui, row, state, config, change) {
    const slot = document.createElement("div");
    slot.className = "range-slot";
    const control = document.createElement("input");
    control.type = "range";
    control.id = config.id;
    control.dataset.motionAction = config.action;
    control.min = String(config.min);
    control.max = String(config.max);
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
      control.value = String(state[config.key]);
      readout.value = config.read(state[config.key]);
      control.setAttribute("aria-valuetext",readout.value);
    });
  }

  const initialCoulomb = () => ({q1:2,q2:1,r:2,example:false});
  function coulombView(state) {
    const {q1,q2,r,example}=state;
    const peak=K*Math.abs(q1*q2)*1e-12;
    const strength=peak/r**2;
    const exponent=peak ? Math.floor(Math.log10(peak)) : -6;
    const decade=10**exponent;
    const top=peak ? Math.ceil(peak/decade)*decade : decade;
    const left=example ? "X" : "Q_1";
    const right=example ? (q2<0?"Z":"Y") : "Q_2";
    const forces=example ? ["F_X"+right,"F_"+right+"X"] : ["F_12","F_21"];
    const attract=Boolean(strength && q1*q2<0);
    return {model:"a1",q1,q2,r,left,right,forces,attract,
      strength,peak,exponent,top,ticks:[0,1,2,3,4].map(i=>top*i/4), canDouble:r<=2,
      status:!strength?"有一點電量為 0，兩道力均為 0。"
        : r>2?"距離超過 2.00 m。請調回 2.00 m 或以下再加倍。"
          : attract?"異號相吸。兩支箭嘴等長反向，各作用於一個電荷。"
            :"同號相斥。兩支箭嘴等長反向，各作用於一個電荷。",
    };
  }

  function drawCurve(ctx, view) {
    const x0=479, x1=722, top=94, bottom=259;
    const px=r=>lerp(x0,x1,(r-1)/3);
    const py=f=>lerp(bottom,top,f/view.top);
    label(ctx,"F（N）",376,76,MUTED,17);
    for (const [i,tick] of view.ticks.entries()) {
      const y=py(tick);
      line(ctx,[[x0-5,y],[x1,y]],i?RULE:MUTED,i?1:1.7);
      label(ctx,tick ? scientific(tick,2) : "0",465,y+5,MUTED,16,"right");
    }
    for(const meters of [1,2,3,4]){
      const x=px(meters);
      line(ctx,[[x,top],[x,bottom+6]],meters===1?MUTED:RULE,meters===1?1.7:1);
      label(ctx,meters,x,bottom+25,MUTED,17,"center");
    }
    label(ctx,"r（m）",722,313,NEG,17,"right");
    const trace=Array.from({length:81},(_,i)=>{
      const r=1+3*i/80;
      return [px(r),py(view.peak/r**2)];
    });
    line(ctx,trace,NEG,3.3);
    const x=px(view.r), y=py(view.strength);
    if (view.strength>0) line(ctx,[[x,y+9],[x,bottom]],EARTH,1.5,true);
    circle(ctx,x,y,7,EARTH,"#fffdf7");
    label(ctx,"F = "+scientific(view.strength)+" N",377,313,EARTH,19);
  }

  function drawCoulomb(ctx,state,view) {
    ctx.clearRect(0,0,WIDTH,HEIGHT);
    ctx.fillStyle=CREAM;
    ctx.fillRect(0,0,WIDTH,HEIGHT);
    box(ctx,12,12,332,326,"#fffdf7");
    box(ctx,356,12,392,326,"#eff5f3");
    label(ctx,"兩點電荷互相施力",29,46,INK,22);
    label(ctx,"靜電力量值與間距",376,45,INK,22);
    const xs=[75+(4-view.r)*6,278-(4-view.r)*6];
    const quantity=[view.q1,view.q2];
    for (const [i,x] of xs.entries()) {
      const q=quantity[i];
      const hue=chargePaint(q);
      subLabel(ctx,[view.left,view.right][i],x,100,INK,22,"center");
      if(q) token(ctx,x,139,Math.sign(q),20);
      else {
        circle(ctx,x,139,20,"#e7ebeb",RULE);
        label(ctx,"0",x,145,MUTED,19,"center");
      }
      label(ctx,signed(q)+" µC",x,182,hue,18,"center");
    }
    const direction=view.attract?1:-1;
    if(view.strength) {
      const length=22+42*unit((Math.log10(view.strength)+10)/10);
      arrow(ctx,xs[0],217,xs[0]+direction*length,217,POS);
      arrow(ctx,xs[1],217,xs[1]-direction*length,217,NEG);
    }
    subLabel(ctx,view.forces[0],xs[0],250,POS,18,"center");
    subLabel(ctx,view.forces[1],xs[1],250,NEG,18,"center");
    line(ctx,[[xs[0],277],[xs[1],277]],NEG,1.7,true);
    label(ctx,"r = "+view.r.toFixed(2)+" m",(xs[0]+xs[1])/2,310,NEG,19,"center");
    drawCurve(ctx,view);
    caption(ctx,view.status,EARTH);
  }

  function configureCoulomb(state, ui, change) {
    const first=ui.row();
    for(const [name,title] of [["q1","Q₁"],["q2","Q₂"]]) {
      range(ui,first,state,{id:"coulomb-"+name, action:name, key:name, title,
        min:-4,max:4,step:.01,read:v=>signed(v)+" µC"},change);
    }
    range(ui,first,state,{id:"coulomb-distance",action:"distance",key:"r",title:"r",
      min:1,max:4,step:.05,read:v=>v.toFixed(2)+" m"},change);
    const second=ui.row();
    ui.button(second,"example","例題 4",() => Object.assign(state,{q1:.02,q2:.01,r:2,example:true}));
    const double=ui.button(second,"double","r 加倍（F/4）",() => {
      if(state.r<=2) state.r=rounded(2*state.r);
    });
    ui.button(second,"zero-charge","零電量",() => {state.q1=0; state.example=false;});
    ui.button(second,"reset","重設",() => Object.assign(state,initialCoulomb()));
    ui.observe(view => {
      double.disabled=!view.canDouble;
      double.title=view.canDouble?"距離加倍，力的量值為四分之一":"起始距離須為 2.00 m 或以下";
    });
  }

  const RATIOS={
    equal:[1,1],
    left:[1,9],
    right:[9,1],
  };
  const initialLine=() => ({mode:"example",multiplier:1,polarity:"same",ratio:"equal",x:.35});

  function avoidSource(x, previous) {
    for(const at of [0,1]) {
      if (Math.abs(x-at)<.039) return rounded(at+(x>=previous ? .04 : -.04));
    }
    return x;
  }

  function forceAxis(x, charge, origin) {
    const delta=x-origin;
    return charge * Math.sign(delta)/delta**2;
  }

  function lineView(state) {
    if(state.mode==="example") {
      const factor=state.multiplier;
      return {model:"a2",mode:"example",factor,components:[-factor,factor],net:0,
        status:"X 所受兩道力等大反向。X 電量加倍，兩道力都加倍。"};
    }
    const [left,right]=RATIOS[state.ratio];
    const opposite=state.polarity==="opposite";
    const a=Math.sqrt(left), b=Math.sqrt(right);
    const root=opposite ? (a===b ? null : a/(a-b)) : a/(a+b);
    const values=[forceAxis(state.x,left,0),forceAxis(state.x,opposite?-right:right,1)];
    const rawNet=values[0]+values[1];
    const net=Math.abs(rawNet)<=Math.max(...values.map(Math.abs))*1e-12 ? 0 : rawNet;
    const region=root===null?null:root<0?"PQ":root>1?"RS":"QR";
    const status=root===null?"異號且等量：沒有有限零力點。"
      : net===0 ? "合力為 0：兩道力的量值相同，方向相反。"
        : opposite?"異號：零點在較小量值的電荷外側。":"同號：只有 QR 內的兩道力可能反向。";
    return {model:"a2",mode:"probe",polarity:state.polarity,ratio:state.ratio,left,right,opposite,x:state.x,
      zero:root,region,components:values,net,canAlign:root!==null,status};
  }

  function arrowLanes(ctx,vals,ys,paints,scale=Math.max(...vals.map(Math.abs),.001)) {
    for (const [i,value] of vals.entries()) {
      const x=250, y=ys[i];
      line(ctx,[[103,y],[398,y]],RULE,1.3,true);
      circle(ctx,x,y,6,"#fffdf7",MUTED);
      if (value) arrow(ctx,x,y,x+118*value/scale,y,paints[i],3.4,
        Math.min(10,Math.max(2,59*Math.abs(value)/scale)));
    }
  }

  function drawLineExample(ctx,view) {
    frame(ctx,"例題 6｜作用於 X 的兩道力","讀數與方向");
    const nodes=[[99,"X",view.factor],[250,"Y",1],[401,"Z",-4]];
    line(ctx,[[72,119],[434,119]],RULE,2,true);
    for(const [x,name,charge] of nodes) {
      label(ctx,name,x,91,INK,19,"center");
      token(ctx,x,119,Math.sign(charge),13);
      label(ctx,signed(charge)+"q",x,151,chargePaint(charge),18,"center");
    }
    label(ctx,"d",174.5,174,MUTED,17,"center");
    label(ctx,"d",325.5,174,MUTED,17,"center");
    arrowLanes(ctx,view.components,[216,265],[POS,NEG],2);
    label(ctx,"兩箭嘴都從受力者 X 量起",250,313,MUTED,17,"center");
    metric(ctx,"F_XY",relativeForce(view.factor)+" ←",96,POS);
    metric(ctx,"F_XZ",relativeForce(view.factor)+" →",147,NEG);
    metric(ctx,"F_合","0",198,EARTH);
    metric(ctx,"F_0","kq² / d²",262);
    caption(ctx,view.status,EARTH);
  }

  function drawProbe(ctx,view) {
    frame(ctx,"快測 6｜在直線上探測零力","讀數與方向");
    const map=x=>53+135*(x+1);
    const periods=[[-1,0,"PQ"],[0,1,"QR"],[1,2,"RS"]];
    for(const [a,b,name] of periods){
      const active=name===view.region;
      if(active) box(ctx,map(a),111,map(b)-map(a),29,GREEN_WASH,null,5);
      label(ctx,name,(map(a)+map(b))/2,105,active?EARTH:MUTED,16,"center");
    }
    line(ctx,[[map(-1),126],[map(2),126]],INK,1.7);
    for(const [coordinate,name] of [[-1,"P"],[0,"Q"],[1,"R"],[2,"S"]]){
      if(coordinate===0 || coordinate===1) token(ctx,map(coordinate),126,coordinate===1&&view.opposite?-1:1,12);
      else circle(ctx,map(coordinate),126,4,INK);
      label(ctx,name,map(coordinate),157,INK,18,"center");
    }
    label(ctx,"X "+signed(view.left),map(0),80,POS,19,"center");
    label(ctx,"Y "+signed(view.opposite?-view.right:view.right),map(1),80,view.opposite?NEG:POS,19,"center");
    const marker=map(view.x);
    line(ctx,[[marker,162],[marker,174]],EARTH,1.8);
    circle(ctx,marker,174,8,view.net===0?EARTH:NEG);
    label(ctx,"q",marker+13,181,EARTH,19);
    arrowLanes(ctx,[...view.components,view.net],[211,254,297],[POS,NEG,EARTH]);
    label(ctx,"同一受力者 q",266,323,MUTED,16,"center");
    const arrowText=value=>value ? relativeForce(value)+(value>0?" →":" ←") : "0";
    metric(ctx,"F_qX",arrowText(view.components[0]),92,POS);
    metric(ctx,"F_qY",arrowText(view.components[1]),135,NEG);
    metric(ctx,"F_合",arrowText(view.net),180,EARTH);
    metric(ctx,"位置",distanceReadout(view.x),232);
    metric(ctx,"零力點",view.zero===null?"無有限點":distanceReadout(view.zero),280,EARTH);
    subLabel(ctx,"F_0：單位源電量、間距 d",525,315,MUTED,16);
    caption(ctx,view.status,EARTH);
  }

  function drawLine(ctx,state,view) {
    if(view.mode==="probe") drawProbe(ctx,view);
    else drawLineExample(ctx,view);
  }

  function configureLine(state,ui,change) {
    const first=ui.row();
    ui.group(first,"mode","直線實驗模式",[["example","例題 6"],["probe","快測 6 零力點"]],
      () => state.mode, mode => {state.mode=mode;});
    ui.button(first,"reset","重設",() => Object.assign(state,initialLine()));
    const example=ui.row();
    ui.group(example,"x","X 的電量",[[1,"X = +q"],[2,"X = +2q"]],() => state.multiplier,
      value => {state.multiplier=value;});
    const probe=ui.row();
    ui.group(probe,"polarity","源電荷正負",[["same","同號 X＋、Y＋"],["opposite","異號 X＋、Y−"]],
      () => state.polarity,value => {state.polarity=value;});
    ui.group(probe,"ratio","X 比 Y 的電量量值",[["equal","1 : 1"],["left","1 : 9"],["right","9 : 1"]],
      () => state.ratio,value => {state.ratio=value;});
    const track=ui.row();
    track.classList.add("probe-row");
    range(ui,track,state,{id:"probe-position",action:"position",key:"x",title:"q 的位置",min:-1,max:2,
      step:.01,read:distanceReadout,snap:avoidSource},change);
    const align=ui.button(track,"align-zero","對準零點",() => {
      const {zero}=lineView(state);
      if(zero!==null) state.x=zero;
    });
    align.classList.add("primary-control");
    ui.observe(view => {
      const probing=state.mode==="probe";
      probe.hidden=track.hidden=!probing;
      example.hidden=probing;
      align.disabled=!view.canAlign;
      align.title=view.canAlign?"把 q 移到 "+distanceReadout(view.zero):"異號且等量，沒有有限零力點";
    });
  }

  const PLANAR_CASES={
    seven:{
      name:"例題 7｜直角三角形", target:[243,233,"X",1],
      sites:[[339,233,"Y",1],[243,105,"Z",-1]],
      vectors:[[-K*1e-16/.03**2,0],[0,K*4e-16/.04**2]],
      labels:["F_XY","F_XZ"], reference:"west", bearing:"左水平線以上",
    },
    square:{
      name:"快測 6 Q3｜正方形", target:[252,201,"Z",1],
      sites:[[252,105,"X",1],[155,201,"Y",-1]],
      vectors:[[0,-1],[-1,0]],
      labels:["F_ZX","F_ZY"], reference:"west", bearing:"西南 · 沿 OG", normalized:true,
    },
    southwest:{
      name:"練習 5 Q2(a)｜西南", target:[348,150,"B",null],
      sites:[[145,150,"A",null],[348,292,"C",null]],
      vectors:[[-.05,0],[0,-.05]],
      labels:["F_BA","F_BC"], reference:"west", bearing:"西南",
    },
    northwest:{
      name:"練習 5 Q2(b)｜由北量角", target:[348,204,"B",null],
      sites:[[145,204,"A",null],[348,299,"C",null]],
      vectors:[[-.003,0],[0,.004]],
      labels:["F_BA","F_BC"], reference:"north", bearing:"N36.9°W",
    },
  };
  const CASE_OPTIONS=[
    ["seven","例題 7"],["square","快測 6 Q3"],["southwest","練習 5 Q2(a)"],["northwest","練習 5 Q2(b)"],
  ];
  const initialPlane=() => ({caseKey:"seven",stage:0});

  function planarView(state) {
    const preset=PLANAR_CASES[state.caseKey];
    const [a,b]=preset.vectors;
    const net=[a[0]+b[0],a[1]+b[1]];
    const magnitude=Math.hypot(...net);
    const angle=preset.reference==="north"
      ? Math.atan2(Math.abs(net[0]),net[1])*180/Math.PI
      : Math.atan2(Math.abs(net[1]),-net[0])*180/Math.PI;
    const statuses=[
      "先確定同一個受力者，再畫出它所受的兩道力。",
      "兩分力均由受力點畫出，長度使用相同尺度。",
      "兩分力的平行四邊形，對角線是合力。",
      "由"+(preset.reference==="north"?"北向西":"左水平線向合力")+"量角："+angle.toFixed(1)+"°。",
    ];
    return {model:"a3",caseKey:state.caseKey,stage:state.stage,net,magnitude,angle,
      vectors:preset.vectors,ref:preset.reference,bearing:preset.bearing,played:progress(state),
      status:statuses[state.stage]};
  }

  function planarValue(value, preset) {
    if(preset.normalized) return Number(value.toPrecision(3))+" F_0";
    if(preset===PLANAR_CASES.seven) return scientific(value,4)+" N";
    if(value<.01) return scientific(value)+" N";
    return Number(value.toPrecision(3))+" N";
  }

  function geometry(ctx,preset) {
    const [cx,cy]=preset.target;
    if(preset.normalized) {
      const edge=97;
      line(ctx,[[cx-edge,cy-edge],[cx+edge,cy-edge],[cx+edge,cy+edge],[cx-edge,cy+edge],[cx-edge,cy-edge]],RULE,1.8);
      label(ctx,"G",cx-edge-17,cy+edge+15,MUTED,17);
    }
    for (const [x,y,name,sign] of preset.sites) {
      line(ctx,[[cx,cy],[x,y]],RULE,1.7,true);
      if(sign===null) circle(ctx,x,y,12,"#e5edeb","#7d9896");
      else token(ctx,x,y,sign,12);
      label(ctx,name,x+19,y-9,INK,18);
    }
    if(preset===PLANAR_CASES.seven) {
      label(ctx,"3 cm",291,278,NEG,17,"center");
      label(ctx,"4 cm",267,168,NEG,17);
    }
    if(preset.reference==="north") {
      arrow(ctx,67,139,67,103,EARTH,2.2,7);
      label(ctx,"北",67,93,EARTH,17,"center");
    }
  }

  function angleArc(ctx, preset, cx, cy, net) {
    const end=Math.atan2(-net[1],net[0]);
    const west=preset.reference==="west";
    const start=west ? (net[1]>0?-Math.PI:Math.PI) : -Math.PI/2;
    const ccw=end<start;
    ctx.beginPath();
    ctx.arc(cx,cy,42,start,end,ccw);
    ctx.strokeStyle=EARTH;
    ctx.lineWidth=2.1;
    ctx.stroke();
    const half=(start+end)/2;
    label(ctx,"θ",cx+55*Math.cos(half),cy+55*Math.sin(half)+6,EARTH,19,"center");
  }

  function drawPlane(ctx,state,view) {
    const preset=PLANAR_CASES[view.caseKey];
    frame(ctx,preset.name,"分力與合力");
    geometry(ctx,preset);
    const [cx,cy,name,sign]=preset.target;
    const projection=108/view.magnitude;
    const canvasVector=([x,y])=>[cx+projection*x,cy-projection*y];
    const [fromA,fromB]=view.vectors.map(canvasVector);
    const result=canvasVector(view.net);
    if(view.stage>=2) {
      line(ctx,[fromA,result],MUTED,1.5,true);
      line(ctx,[fromB,result],MUTED,1.5,true);
    }
    if (view.stage>=1) {
      arrow(ctx,cx,cy,...fromA,POS,3.5);
      arrow(ctx,cx,cy,...fromB,NEG,3.5);
    }
    if(view.stage>=2 && view.played>0) {
      const end=canvasVector(view.net.map(value=>value*view.played));
      if(Math.hypot(end[0]-cx,end[1]-cy)>5) arrow(ctx,cx,cy,...end,EARTH,4.0);
    }
    if(view.stage>=3) angleArc(ctx,preset,cx,cy,view.net);
    const pointLabel=(preset.normalized?"O · ":"")+name+(sign===null?"":" ("+symbol(sign)+")");
    circle(ctx,cx,cy,5,sign===null?INK:color(sign),"#fffdf7");
    label(ctx,pointLabel,cx+13,cy+22,INK,19);
    for (const [i,vec] of view.vectors.entries()) {
      let value="—";
      if(view.stage>=1) {
        const dir=vec[0]<0 ? "←" : vec[0]>0 ? "→" : vec[1]>0 ? "↑" : "↓";
        value=planarValue(Math.hypot(...vec),preset)+" "+dir;
      }
      metric(ctx,preset.labels[i],value,92+47*i,i?NEG:POS);
    }
    const reading=view.stage>=2
      ? (preset===PLANAR_CASES.seven ? scientific(view.magnitude)+" N" : planarValue(view.magnitude,preset))
      : "—";
    metric(ctx,"F_合",reading,190,EARTH);
    metric(ctx,"θ",view.stage>=3?view.angle.toFixed(1)+"°":"—",236,EARTH);
    if(view.stage>=3) label(ctx,preset.bearing,525,285,EARTH,19);
    caption(ctx,view.status,EARTH);
  }

  function configurePlane(state,ui) {
    const first=ui.row();
    const reset=()=>{ cancel(state); state.stage=0; };
    ui.group(first,"case","平面合力預設",CASE_OPTIONS,() => state.caseKey,
      value=>{ state.caseKey=value; reset(); });
    const second=ui.row();
    ui.group(second,"step","矢量圖步驟",[[1,"顯示分力"],[2,"平行四邊形合成"],[3,"標示夾角 θ"]],
      ()=>state.stage, value=>{
        cancel(state);
        state.stage=value;
        if(value===2) animate(state,1400);
      });
    ui.button(second,"reset","重設",reset);
    ui.pause(second,state);
  }

  const MODELS = {
    a1:{init:initialCoulomb,controls:configureCoulomb,view:coulombView,draw:drawCoulomb},
    a2:{init:initialLine,controls:configureLine,view:lineView,draw:drawLine},
    a3:{init:initialPlane,controls:configurePlane,view:planarView,draw:drawPlane},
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
