(() => {
  "use strict";

  const WIDTH = 760;
  const HEIGHT = 406;
  const INK = "#15283b";
  const MUTED = "#4d6170";
  const RULE = "#cbd4d0";
  const POS = "#973f2e";
  const NEG = "#175e7a";
  const SAFE = "#17685e";
  const CARD = "#fffdf7";
  const WARM_WASH = "#f4e8df";
  const BLUE_WASH = "#e6eff2";
  const GREEN_WASH = "#e6efeb";
  const FONT = '"Microsoft JhengHei","Noto Sans HK","PingFang HK",system-ui,sans-serif';
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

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
    const spans = pieces.flatMap((piece, index) => {
      if (!piece) return [];
      const lowered = Boolean(index % 2);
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

  function line(ctx, points, paint = INK, width = 2) {
    ctx.beginPath();
    for (const [index, [x, y]] of points.entries()) {
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = paint;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();
  }

  function circle(ctx, x, y, radius, fill, stroke = null) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function arrow(ctx, x1, y1, x2, y2, paint, width = 3, head = 10) {
    line(ctx, [[x1, y1], [x2, y2]], paint, width);
    const theta = Math.atan2(y2 - y1, x2 - x1);
    const dx = Math.cos(theta);
    const dy = Math.sin(theta);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - dx * head - dy * head * .56, y2 - dy * head + dx * head * .56);
    ctx.lineTo(x2 - dx * head + dy * head * .56, y2 - dy * head - dx * head * .56);
    ctx.closePath();
    ctx.fillStyle = paint;
    ctx.fill();
  }

  function frame(ctx, title, readout) {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = "#fdfdf8";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    box(ctx, 12, 12, 482, 326, CARD);
    box(ctx, 506, 12, 242, 326, "#eff5f3");
    label(ctx, title, 28, 47, INK, 23);
    label(ctx, readout, 525, 47, INK, 22);
    line(ctx, [[525, 61], [729, 61]], RULE);
  }

  function metric(ctx, name, value, y, paint = INK) {
    subLabel(ctx, name, 525, y, MUTED, 19);
    label(ctx, value, 729, y, paint, 19, "right");
  }

  function caption(ctx, value, paint = INK, fill = GREEN_WASH) {
    box(ctx, 12, 350, 736, 44, fill, null, 7);
    label(ctx, value, 27, 379, paint, 18);
  }

  function controls(container, change) {
    const updates = [];
    const status = document.createElement("span");
    status.className = "model-status";
    status.setAttribute("role", "status");
    container.append(status);

    function row() {
      const line = document.createElement("div");
      line.className = "control-line";
      container.append(line);
      return line;
    }

    function button(parent, key, title, action) {
      const control = document.createElement("button");
      control.type = "button";
      control.dataset.motionAction = key;
      control.textContent = title;
      control.addEventListener("click", () => { action(); change(); });
      parent.append(control);
      return control;
    }

    function group(parent, key, title, options, current, choose) {
      const chunk = document.createElement("div");
      chunk.className = "choice-row";
      chunk.setAttribute("role", "group");
      chunk.setAttribute("aria-label", title);
      const caption = document.createElement("span");
      caption.className = "mode-label";
      caption.textContent = title;
      chunk.append(caption);
      parent.append(chunk);
      for (const [value, name] of options) {
        const item = button(chunk, key+"-"+value, name, () => choose(value));
        updates.push(() => item.setAttribute("aria-pressed", String(current() === value)));
      }
    }

    function range(parent, id, title, bounds, get, set, format) {
      const slot = document.createElement("div");
      slot.className = "range-slot";
      const caption = document.createElement("label");
      caption.htmlFor = id;
      caption.textContent = title;
      const slider = document.createElement("input");
      slider.id = id;
      slider.type = "range";
      slider.dataset.motionAction = id;
      const readout = document.createElement("output");
      readout.setAttribute("for", id);
      readout.setAttribute("aria-live", "off");
      slider.addEventListener("input", () => {
        set(Number(slider.value));
        change();
      });
      for (const event of ["pointerup", "pointercancel"]) {
        slider.addEventListener(event, () => slider.blur());
      }
      slot.append(caption, slider, readout);
      parent.append(slot);
      updates.push(() => {
        const [min,max,step] = bounds();
        slider.min = String(min);
        slider.max = String(max);
        slider.step = String(step);
        slider.value = String(get());
        readout.value = format(get());
        slider.setAttribute("aria-valuetext", readout.value);
      });
    }

    return {
      row, button, group, range,
      observe(update) { updates.push(update); },
      update(view) {
        for (const update of updates) update();
        if (status.textContent !== view.status) status.textContent = view.status;
      },
    };
  }

  const SUPERSCRIPT = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const rangeBounds = (low, high) => () => [low, high, 1];
  const sequence = (low,high,step) => Array.from({length:1+Math.floor((high-low)/step)},(_,i)=>low+i*step);
  const resistanceTicks = [...sequence(1,50,1),...sequence(55,100,5),...sequence(110,200,10),...sequence(220,1000,20)];
  const parallel = (...values) => 1/values.reduce((sum,value)=>sum+1/value,0);

  function number(value,digits=3) {
    if (value===0) return "0";
    const [mantissa,power]=value.toPrecision(digits).split("e");
    if (power===undefined) return mantissa;
    const exponent=String(Number(power)).replace("-", "⁻").replace(/\d/g,digit=>SUPERSCRIPT[Number(digit)]);
    return mantissa+"×10"+exponent;
  }

  function ohms(value) {
    const integer=Math.round(value);
    const whole=Math.abs(value-integer)<=4*Number.EPSILON*Math.abs(value);
    return (whole ? String(integer) : number(value))+" Ω";
  }

  function amperes(value) {
    return value<.01 && value>0 ? number(value*1000)+" mA" : number(value)+" A";
  }

  function ratios(a,b) {
    let x=a,y=b;
    while (y) [x,y]=[y,x%y];
    return a/x+" : "+b/x;
  }

  function choose(parent,id,title,options,change) {
    const slot=document.createElement("label");
    slot.className="select-slot";
    const name=document.createElement("span");
    name.textContent=title;
    const menu=document.createElement("select");
    menu.dataset.motionAction=id;
    for (const [value,caption] of options) menu.add(new Option(caption,value));
    menu.addEventListener("change",()=>change(menu.value));
    slot.append(name,menu);
    parent.append(slot);
    return {slot,menu};
  }

  function resistor(ctx,x,y,w,mark,paint=INK,fill=CARD,size=16) {
    box(ctx,x-w/2,y-9,w,18,fill,paint,1);
    subLabel(ctx,mark,x,y-16,paint,size,"center");
  }

  function power(ctx,left,right,y,source,extra) {
    const mid=extra ? left+(right-left)*.40 : (left+right)/2;
    line(ctx,[[left,y],[mid-5,y]],INK,2.4);
    line(ctx,[[mid+5,y],[right,y]],INK,2.4);
    line(ctx,[[mid-5,y-14],[mid-5,y+14]],INK,3);
    line(ctx,[[mid+5,y-8],[mid+5,y+8]],INK,4);
    label(ctx,source,mid,y-22,MUTED,15,"center");
    if (extra) resistor(ctx,(mid+right)/2+2,y,40,extra,POS,WARM_WASH,16);
  }

  function network(ctx,{left,right,top,ys,rows,source=null,before=null,after=null,topLoad=null,flow=null,flowWidth=2.2,branch=null}) {
    const isParallel=ys.length>1;
    const entry=before ? left+Math.min(73,(right-left)*.31) : left+(source?0:18);
    const exit=after ? right-Math.min(73,(right-left)*.31) : right-(source?0:18);
    const middle=(ys[0]+ys.at(-1))/2;
    const railPaint=isParallel ? NEG : INK;
    if (source) {
      power(ctx,left,right,top,source,topLoad);
      line(ctx,[[left,top],[left,middle],[entry,middle]],INK,2.4);
      line(ctx,[[right,top],[right,middle],[exit,middle]],INK,2.4);
    } else {
      line(ctx,[[left,middle],[entry,middle]],INK,2.4);
      line(ctx,[[right,middle],[exit,middle]],INK,2.4);
      for (const [x,mark] of [[left,"A"],[right,"B"]]) {
        circle(ctx,x,middle,4,CARD,INK);
        label(ctx,mark,x,middle-13,INK,16,"center");
      }
    }
    if (before) resistor(ctx,(left+entry)/2,middle,35,before);
    if (after) resistor(ctx,(right+exit)/2,middle,35,after);
    if (isParallel) {
      line(ctx,[[entry,ys[0]],[entry,ys.at(-1)]],railPaint,2.4);
      line(ctx,[[exit,ys[0]],[exit,ys.at(-1)]],railPaint,2.4);
      circle(ctx,entry,middle,4,railPaint);
      circle(ctx,exit,middle,4,railPaint);
    }
    for (const [index,y] of ys.entries()) {
      const loads=rows[index];
      const tint=branch ? branch.colors[index] : INK;
      const pale=branch?.washes[index] ?? CARD;
      const span=exit-entry;
      line(ctx,[[entry,y],[exit,y]],branch ? tint : INK,branch?.widths[index] ?? 2.4);
      for (const [i,load] of loads.entries()) {
        const symbol=typeof load==="string"?{mark:load}:load;
        const center=entry+span*(i+1)/(loads.length+1);
        resistor(ctx,center,y,Math.min(56,span/(loads.length+1)*.64),symbol.mark,symbol.paint??tint,symbol.fill??pale,16);
      }
      if (branch) arrow(ctx,entry+19,y,entry+Math.min(53,span*.23),y,tint,branch.widths[index],11);
    }
    if (flow!==null) {
      const y=top+15+Math.max(0,ys[0]-top-29)*flow;
      arrow(ctx,left,y,left,y+10,SAFE,flowWidth,6);
      arrow(ctx,right,y+10,right,y,SAFE,flowWidth,6);
    }
  }

  // A1 — all three circuits use the same voltage and adjustable component value.
  const a1Initial=()=>({tick:12,equivalent:false,paused:true,phase:0});

  function a1View(state) {
    const r=state.tick/2;
    const effective=[r,2*r,r/2];
    const currents=effective.map(value=>6/value);
    return {r,v:6,effective,currents,equivalent:state.equivalent,phase:state.phase,
      status:(state.equivalent?"等效單電阻。":"原電路。")+"單顆 "+number(currents[0])+"、兩串 "
        +number(currents[1])+"、兩並 "+number(currents[2])+" A。"};
  }

  function a1Controls(state,ui) {
    const row=ui.row();
    ui.range(row,"a1-resistance","單顆電阻",rangeBounds(4,24),()=>state.tick,
      tick=>{state.tick=tick;},tick=>(tick/2).toFixed(1)+" Ω");
    const toggle=ui.button(row,"a1-equivalent","換等效單阻",()=>{state.equivalent=!state.equivalent;});
    const play=ui.button(row,"a1-play","播放流動",()=>{state.paused=!state.paused;});
    ui.button(row,"a1-step","單步",()=>{
      state.paused=true;
      state.phase+=1/8;
    });
    ui.button(row,"a1-reset","重設",()=>Object.assign(state,a1Initial()));
    ui.observe(()=>{
      toggle.textContent=state.equivalent?"返回原電路":"換等效單阻";
      toggle.setAttribute("aria-pressed",String(state.equivalent));
      play.disabled=reducedMotion.matches;
      play.textContent=reducedMotion.matches?"少動態・用單步":state.paused?"播放流動":"暫停";
    });
  }

  function wireStrip(ctx,x,y,width,fill,paint) {
    box(ctx,x,y,width,8,fill,paint,4);
  }

  function drawA1(ctx,state,view) {
    const titles=["單顆","兩顆串聯","兩顆並聯"];
    const names=["R_單","R_串","R_並"];
    const shapeRows=[
      [[ohms(view.r)]],
      [[ohms(view.r),ohms(view.r)]],
      [[ohms(view.r)],[ohms(view.r)]],
    ];
    for (const [i,title] of titles.entries()) {
      const x=12+i*250;
      const middle=x+118;
      box(ctx,x,12,236,326,i===2?GREEN_WASH:CARD);
      label(ctx,title,middle,46,INK,22,"center");
      const ys=i===2 && !view.equivalent?[164,221]:[207];
      const rows=view.equivalent?[["R_eq"]]:shapeRows[i];
      network(ctx,{left:x+49,right:x+210,top:109,ys,rows,source:"6.0 V",
        flow:(state.phase*view.currents[i]/2+.15)%1,flowWidth:1.8+.45*view.currents[i]});
      subLabel(ctx,"I_"+(i+1),x+28,151,SAFE,18,"center");
      subLabel(ctx,names[i]+" = "+ohms(view.effective[i]),middle,256,INK,19,"center");
      label(ctx,number(view.currents[i])+" A",middle,282,SAFE,21,"center");
      // Equal length and section for each component. Combining the lines changes geometry.
      const half=49;
      if (i===0) wireStrip(ctx,middle-half/2,307,half,WARM_WASH,POS);
      if (i===1) {
        wireStrip(ctx,middle-half,307,half,WARM_WASH,POS);
        wireStrip(ctx,middle,307,half,WARM_WASH,POS);
      }
      if (i===2) for (const dy of [-5,5]) wireStrip(ctx,middle-half/2,307+dy,half,WARM_WASH,POS);
    }
    box(ctx,12,350,736,44,GREEN_WASH,null,7);
    subLabel(ctx,"I_3 > I_1 > I_2",28,379,SAFE,19);
    label(ctx,view.equivalent?"取代前後，外端電壓及總電流相同。":"同料同溫：同截面接長；同長度並排。",275,379,INK,17);
  }

  // A2 and A3 share the approved integer-indexed resistance and voltage scales.
  const seriesPresets={
    example:{r1:2,r2:4,vtick:120},
    q8:{r1:10,r2:20,vtick:90},
    extreme:{r1:1000,r2:5,vtick:60},
  };
  const parallelPresets={
    example:{r1:30,r2:20,vtick:60},
    q9:{r1:7,r2:600,vtick:60},
  };
  const a2Initial=()=>({...seriesPresets.example,recipe:"example"});

  function resistanceRange(ui,row,key,labelText,state,name,changed) {
    ui.range(row,key,labelText,rangeBounds(0,resistanceTicks.length-1),
      ()=>resistanceTicks.indexOf(state[name]),index=>{
        state[name]=resistanceTicks[index];
        changed();
      },index=>ohms(resistanceTicks[index]));
  }

  function voltsRange(ui,row,key,get,set) {
    ui.range(row,key,"電源 V",rangeBounds(10,120),get,set,tick=>(tick/10).toFixed(1)+" V");
  }

  function a2View(state) {
    const {r1,r2,recipe}=state;
    const v=state.vtick/10, eq=r1+r2, current=v/eq;
    return {r1,r2,v,eq,current,v1:current*r1,v2:current*r2,ratio:ratios(r1,r2),recipe,
      status:"共用電流 "+amperes(current)+"。總阻 "+ohms(eq)+"。兩個電壓比為 "+ratios(r1,r2)+"。"};
  }

  function a2Controls(state,ui) {
    const r=ui.row();
    const clear=()=>{state.recipe="manual";};
    resistanceRange(ui,r,"a2-r1","電阻 R₁",state,"r1",clear);
    resistanceRange(ui,r,"a2-r2","電阻 R₂",state,"r2",clear);
    const v=ui.row();
    voltsRange(ui,v,"a2-voltage",()=>state.vtick,tick=>{state.vtick=tick;clear();});
    const row=ui.row();
    for (const [key,title] of [["example","例題 9"],["q8","快測 8 Q4(b)"],["extreme","極端大阻"]]) {
      const button=ui.button(row,"a2-"+key,title,()=>Object.assign(state,seriesPresets[key],{recipe:key}));
      ui.observe(()=>button.setAttribute("aria-pressed",String(state.recipe===key)));
    }
    ui.button(row,"a2-reset","重設",()=>Object.assign(state,a2Initial()));
  }

  function drawA2(ctx,_,v) {
    frame(ctx,"串聯分壓","伏安讀數");
    const left=61,right=442,top=113,y=208;
    network(ctx,{left,right,top,ys:[y],source:v.v.toFixed(1)+" V",flow:.45,
      rows:[[{mark:"R_1",paint:NEG,fill:BLUE_WASH},{mark:"R_2",paint:POS,fill:WARM_WASH}]]});
    label(ctx,ohms(v.r1),left+(right-left)/3,238,NEG,16,"center");
    label(ctx,ohms(v.r2),left+2*(right-left)/3,238,POS,16,"center");
    label(ctx,"電壓比例",31,272,MUTED,17);
    const start=31, length=444, first=length*v.r1/v.eq;
    ctx.fillStyle=NEG;
    ctx.fillRect(start,281,first,17);
    ctx.fillStyle=POS;
    ctx.fillRect(start+first,281,length-first,17);
    subLabel(ctx,"V_1",31,323,NEG,17);
    subLabel(ctx,"V_2",475,323,POS,17,"right");
    metric(ctx,"V_源",v.v.toFixed(1)+" V",91);
    metric(ctx,"R_eq",ohms(v.eq),130);
    metric(ctx,"I_共",amperes(v.current),169,SAFE);
    line(ctx,[[525,185],[729,185]],RULE);
    metric(ctx,"V_1",number(v.v1)+" V",217,NEG);
    metric(ctx,"V_2",number(v.v2)+" V",253,POS);
    subLabel(ctx,"V_1 : V_2",525,295,MUTED,17);
    label(ctx,v.ratio,729,295,INK,16,"right");
    caption(ctx,v.recipe==="extreme"
      ?"先讀精確的 1005 Ω。1000 Ω 遠大於 5 Ω，總阻接近 1000 Ω。"
      :"同一電流穿過兩顆電阻。電阻較大的一顆分得較多電壓。");
  }


  function a3Initial() {
    return {mode:"pair",pair:{...parallelPresets.example,recipe:"example"},n:2,identicalVoltage:60};
  }

  function a3View(state) {
    const identical=state.mode==="identical";
    const resistances=identical ? Array(state.n).fill(5) : [state.pair.r1,state.pair.r2];
    const v=(identical?state.identicalVoltage:state.pair.vtick)/10;
    const inverse=resistances.reduce((total,r)=>total+1/r,0);
    const eq=1/inverse;
    const currents=resistances.map(r=>v/r);
    const total=currents.reduce((sum,current)=>sum+current,0);
    return {identical,n:resistances.length,resistances,v,inverse,eq,currents,total,
      ratio:identical?null:ratios(resistances[1],resistances[0]),recipe:state.pair.recipe,
      status:"共用電壓 "+v.toFixed(1)+" V。倒數和 "+number(inverse)+" 每歐姆。等效電阻 "
        +ohms(eq)+"。總電流 "+amperes(total)+"。"};
  }

  function a3Controls(state,ui) {
    const mode=ui.row();
    ui.group(mode,"a3-mode","接法",[["pair","兩電阻"],["identical","相同 5 Ω 並聯"]],
      ()=>state.mode,value=>{state.mode=value;});
    for (const [key,title] of [["example","例題 10"],["q9","快測 9"]]) {
      const button=ui.button(mode,"a3-"+key,title,()=>{
        Object.assign(state.pair,parallelPresets[key],{recipe:key});
        state.mode="pair";
      });
      ui.observe(()=>button.setAttribute("aria-pressed",String(state.mode==="pair" && state.pair.recipe===key)));
    }
    ui.button(mode,"a3-reset","重設",()=>{
      const originalPair=state.pair;
      Object.assign(originalPair,parallelPresets.example,{recipe:"example"});
      Object.assign(state,{mode:"pair",pair:originalPair,n:2,identicalVoltage:60});
    });
    const pairRow=ui.row();
    const clear=()=>{state.pair.recipe="manual";};
    resistanceRange(ui,pairRow,"a3-r1","電阻 R₁",state.pair,"r1",clear);
    resistanceRange(ui,pairRow,"a3-r2","電阻 R₂",state.pair,"r2",clear);
    const countRow=ui.row();
    const fixed=document.createElement("span");
    fixed.className="fixed-branch-label";
    fixed.textContent="每支 5 Ω";
    countRow.append(fixed);
    ui.range(countRow,"a3-count","支路數 n",rangeBounds(1,5),()=>state.n,n=>{state.n=n;},n=>n+" 條");
    const voltageRow=ui.row();
    voltsRange(ui,voltageRow,"a3-voltage",()=>state.mode==="pair"?state.pair.vtick:state.identicalVoltage,tick=>{
      if (state.mode==="pair") {
        state.pair.vtick=tick;
        clear();
      } else state.identicalVoltage=tick;
    });
    ui.observe(()=>{
      pairRow.hidden=state.mode!=="pair";
      countRow.hidden=state.mode!=="identical";
    });
  }

  function drawA3(ctx,_,v) {
    frame(ctx,v.identical?"相同 5 Ω 支路":"並聯分流","倒數與讀數");
    const n=v.n;
    const ys=n===1?[193]:Array.from({length:n},(_,i)=>137+i*140/(n-1));
    const rows=v.resistances.map((r,i)=>[v.identical?"5 Ω":"R_"+(i+1)]);
    const colors=v.resistances.map((r,i)=>i%2===0?NEG:POS);
    const washes=colors.map(paint=>paint===NEG?BLUE_WASH:WARM_WASH);
    const peak=Math.max(...v.currents);
    const widths=v.currents.map(amps=>1.6+5*amps/peak);
    network(ctx,{left:63,right:441,top:98,ys,rows,source:v.v.toFixed(1)+" V",
      flow:.45,branch:{colors,washes,widths}});
    if (!v.identical) {
      for (const [i,y] of ys.entries()) {
        subLabel(ctx,"I_"+(i+1),137,y-15,colors[i],16,"center");
        label(ctx,ohms(v.resistances[i]),353,y-15,colors[i],16,"center");
      }
    }
    label(ctx,n===1?"單一通路":"每條支路共用兩端點",252,320,MUTED,17,"center");
    label(ctx,"先求倒數和",525,83,MUTED,15);
    metric(ctx,"1/R_eq",number(v.inverse)+" Ω⁻¹",111,NEG);
    label(ctx,"取倒數",525,141,MUTED,15);
    metric(ctx,"R_eq",ohms(v.eq),169,SAFE);
    line(ctx,[[525,186],[729,186]],RULE);
    if (v.identical) {
      metric(ctx,"V_共",v.v.toFixed(1)+" V",216);
      metric(ctx,"I_支",amperes(v.currents[0]),248,NEG);
      metric(ctx,"I_總",amperes(v.total),285,SAFE);
      label(ctx,"總阻 ＝ 5 Ω ÷ "+v.n,525,317,MUTED,15);
      caption(ctx,v.n===1?"一顆電阻時，等效電阻等於單顆阻值。":"增加同值支路時，等效電阻減小，每支電流保持。");
    } else {
      metric(ctx,"V_共",v.v.toFixed(1)+" V",211);
      metric(ctx,"I_1",amperes(v.currents[0]),241,NEG);
      metric(ctx,"I_2",amperes(v.currents[1]),270,POS);
      metric(ctx,"I_總",amperes(v.total),307,SAFE);
      box(ctx,12,350,736,44,GREEN_WASH,null,7);
      subLabel(ctx,"I_1 : I_2 = R_2 : R_1 = "+v.ratio,28,379,SAFE,17);
      label(ctx,"等效電阻小於兩個支路電阻。",453,379,INK,17);
    }
  }

  // A4 — the exercise tables supply either the three component values or the port resistance.
  const problems={
    example:{title:"例題 11",values:{a:[4,8,12]},topology:"branches"},
    q1:{title:"快測 10 Q1",values:{a:[5,15,6],b:[1,null,5]},given:5.75,topology:"parallel-first"},
    q2:{title:"快測 10 Q2",values:{a:[10,10,20],b:[8,null,5]},given:4,topology:"branches"},
  };
  const added={
    "42":{title:"p.42・幹線加串",oldFactor:2,newFactor:3,oldText:"2r",newText:"3r",ratio:"2/3"},
    "43":{title:"p.43・跨接一阻",oldFactor:2,newFactor:1.5,oldText:"2r",newText:"1.5r",ratio:"4/3"},
    "44":{title:"p.44・再並一支",oldFactor:.5,newFactor:1/3,oldText:"r/2",newText:"r/3",ratio:"3/2"},
    "45":{title:"p.45・幹線加串",oldFactor:.5,newFactor:1.5,oldText:"r/2",newText:"1.5r",ratio:"1/3"},
  };

  const a4Initial=()=>({mode:"simplify",problem:"example",part:"a",step:0,addCase:"42"});

  function setA4Preset(state,key) {
    if (key==="example") {
      Object.assign(state,{mode:"simplify",problem:"example",part:"a",step:0});
      return true;
    }
    const matched=/^(q[12])-(a|b)$/.exec(key);
    if (matched) {
      Object.assign(state,{mode:"simplify",problem:matched[1],part:matched[2],step:0});
      return true;
    }
    const add=/^add-(4[2-5])$/.exec(key);
    if (add) {
      Object.assign(state,{mode:"add",addCase:add[1]});
      return true;
    }
    return false;
  }

  function a4View(state) {
    if (state.mode==="add") {
      const entry=added[state.addCase];
      const before=6*entry.oldFactor,after=6*entry.newFactor;
      return {...entry,mode:state.mode,addCase:state.addCase,before,after,iBefore:6/before,iAfter:6/after,
        status:entry.title+"。總電阻由 "+ohms(before)+" 變為 "+ohms(after)+"。電流為原來的 "+entry.ratio+"。"};
    }
    const item=problems[state.problem];
    const [r1,givenR2,r3]=item.values[state.part];
    const parallelFirst=item.topology==="parallel-first";
    const isExample=state.problem==="example";
    const given=state.part==="b"?item.given:null;
    const knownLocal=given===null?null:parallelFirst ? given-r3 : given*r1/(r1-given);
    const r2=givenR2 ?? (parallelFirst ? knownLocal*r1/(r1-knownLocal) : knownLocal-r3);
    const local=parallelFirst?parallel(r1,r2):isExample?r1+r2:r2+r3;
    const eq=parallelFirst?local+r3:parallel(local,isExample?r3:r1);
    const iTotal=6/eq;
    let currents, voltages, localVoltage;
    if (parallelFirst) {
      localVoltage=iTotal*local;
      currents=[localVoltage/r1,localVoltage/r2,iTotal];
      voltages=[localVoltage,localVoltage,iTotal*r3];
    } else if (isExample) {
      localVoltage=6;
      currents=[6/local,6/local,6/r3];
      voltages=[currents[0]*r1,currents[1]*r2,6];
    } else {
      localVoltage=6;
      currents=[6/r1,6/local,6/local];
      voltages=[6,currents[1]*r2,currents[2]*r3];
    }
    const status=[given===null?"辨認原圖的兩端點。":"已知整體等效電阻 "+ohms(given)+"，求 R₂。",
      "局部等效電阻 "+ohms(local)+"。","整體等效電阻 "+ohms(eq)+"，幹線 "+amperes(iTotal)+"。"];
    return {mode:state.mode,problem:state.problem,part:state.part,step:state.step,title:item.title,r1,r2,r3,
      parallelFirst,isExample,given,local,eq,iTotal,currents,voltages,localVoltage,
      status:item.title+"，步驟 "+state.step+"。"+status[state.step]};
  }

  function a4Controls(state,ui,_,change) {
    const mode=ui.row();
    ui.group(mode,"a4-mode","模式",[["simplify","逐步化簡"],["add","加一顆電阻"]],
      ()=>state.mode,value=>{state.mode=value;});
    ui.button(mode,"a4-reset","重設",()=>Object.assign(state,a4Initial()));
    const chooseRow=ui.row();
    const problem=choose(chooseRow,"a4-problem","題組",
      Object.entries(problems).map(([key,value])=>[key,value.title]),key=>{
        state.problem=key;
        state.part="a";
        state.step=0;
        change();
      });
    const part=choose(chooseRow,"a4-part","小題",[["a","(a)"],["b","(b)"]],key=>{
      state.part=key;
      state.step=0;
      change();
    });
    const previous=ui.button(chooseRow,"a4-previous","上一步",()=>{state.step=Math.max(0,state.step-1);});
    const next=ui.button(chooseRow,"a4-next","下一步",()=>{state.step=Math.min(2,state.step+1);});
    next.classList.add("primary-control");
    const addedRow=ui.row();
    const selection=choose(addedRow,"a4-case","加阻題",
      Object.entries(added).map(([key,value])=>[key,value.title]),key=>{state.addCase=key;change();});
    ui.observe(()=>{
      chooseRow.hidden=state.mode!=="simplify";
      addedRow.hidden=state.mode!=="add";
      problem.menu.value=state.problem;
      part.menu.value=state.part;
      part.slot.hidden=state.problem==="example";
      selection.menu.value=state.addCase;
      previous.disabled=state.step===0;
      next.disabled=state.step===2;
    });
  }


  function customPanels(ctx,first,second) {
    box(ctx,12,12,418,326,CARD);
    box(ctx,442,12,306,326,"#eff5f3");
    label(ctx,first,27,46,INK,22);
    label(ctx,second,460,46,INK,21);
    line(ctx,[[460,61],[732,61]],RULE);
  }

  function valueAt(ctx,key,value,x,right,y,paint=INK) {
    subLabel(ctx,key,x,y,MUTED,18);
    label(ctx,value,right,y,paint,18,"right");
  }

  function outlined(ctx,x,y,w,h) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,8);
    ctx.setLineDash([7,5]);
    ctx.lineWidth=2;
    ctx.strokeStyle=NEG;
    ctx.stroke();
    ctx.restore();
  }

  function drawOriginalNetwork(ctx,v) {
    const r2=v.given!==null && v.step<2 ? "R_2 = ？" : ohms(v.r2);
    const parts=[ohms(v.r1),r2,ohms(v.r3)];
    const diagram=v.isExample ? {rows:[[parts[2]],[parts[0],parts[1]]],source:"6.0 V"}
      : v.parallelFirst ? {rows:[[parts[0]],[parts[1]]],after:parts[2]}
      : {rows:[[parts[0]],[parts[1],parts[2]]]};
    network(ctx,{left:50,right:395,top:110,ys:[153,229],...diagram});
    if (v.step===1) {
      if (v.parallelFirst) outlined(ctx,61,117,271,131);
      else outlined(ctx,85,198,271,54);
    }
    if (v.given!==null && v.step<2) valueAt(ctx,"題給 R_eq",ohms(v.given),30,409,283,SAFE);
    if (v.step===2) {
      valueAt(ctx,v.problem==="q2"?"V_23":"V_12",number(v.localVoltage)+" V",31,178,289,SAFE);
      valueAt(ctx,"V_3",number(v.voltages[2])+" V",226,406,289,NEG);
      label(ctx,v.isExample?"全路使用原題的 6.0 V":"A、B 之間以 6.0 V 作回算示教",30,320,MUTED,15);
    } else {
      label(ctx,v.isExample?"上下支路接在同一對外端":"A、B 為原題端點",30,320,MUTED,15);
    }
  }

  function drawLocalNetwork(ctx,v) {
    const branch=v.parallelFirst
      ? {ys:[176],rows:[["R_局",ohms(v.r3)]]}
      : {ys:[145,212],rows:[[v.isExample?ohms(v.r3):ohms(v.r1)],["R_局"]]};
    network(ctx,{left:471,right:719,top:102,...branch});
    valueAt(ctx,"R_局",ohms(v.local),461,728,267,SAFE);
    if (v.isExample) subLabel(ctx,"R_局 = 4 Ω + 8 Ω",461,310,INK,16);
    else if (v.parallelFirst) {
      subLabel(ctx,v.part==="a" ? "R_12 = 5 × 15 ÷ (5 + 15)" : "R_12 = 5.75 Ω − 5 Ω",461,310,INK,16);
    } else {
      subLabel(ctx,v.part==="a" ? "R_23 = 10 Ω + 20 Ω" : "R_23 = [1/4 − 1/8]⁻¹ Ω",461,310,INK,16);
    }
  }

  function drawBackCalculation(ctx,v) {
    valueAt(ctx,"R_eq",ohms(v.eq),461,729,94,SAFE);
    valueAt(ctx,"I_源",amperes(v.iTotal),461,729,126,SAFE);
    line(ctx,[[460,142],[731,142]],RULE);
    label(ctx,"電阻",462,168,MUTED,16);
    label(ctx,"流過的電流",609,168,MUTED,16,"right");
    label(ctx,"兩端電壓",730,168,MUTED,16,"right");
    const positions=v.parallelFirst?["上支","下支","幹線"]:v.isExample?["下左","下右","上支"]:["上支","下左","下右"];
    for (const [i,r] of [v.r1,v.r2,v.r3].entries()) {
      const y=204+i*45;
      label(ctx,positions[i]+" "+ohms(r),462,y,i===1 && v.given!==null?SAFE:INK,16);
      label(ctx,amperes(v.currents[i]),609,y,INK,18,"right");
      label(ctx,number(v.voltages[i])+" V",730,y,NEG,18,"right");
      line(ctx,[[460,y+13],[731,y+13]],RULE,1);
    }
  }

  function drawSimplify(ctx,v) {
    const stage=["步驟 0・原網絡","步驟 1・局部等效","步驟 2・整體與回算"];
    const title=v.title+(v.isExample?"":" ("+v.part+")");
    customPanels(ctx,title,stage[v.step]);
    drawOriginalNetwork(ctx,v);
    if (v.step===0) {
      label(ctx,v.parallelFirst?"先辨認中間的並聯組合":"先沿上、下支路追線",461,121,INK,18);
      label(ctx,"找可先換成單一電阻的部分。",461,158,INK,17);
      label(ctx,"按「下一步」查看局部等效。",461,293,MUTED,16);
      caption(ctx,"先辨認外端與節點，再決定哪一段可先化簡。");
    } else if (v.step===1) {
      drawLocalNetwork(ctx,v);
      caption(ctx,"把虛線框的部分換成一顆等效電阻，外端接線保持相同。");
    } else {
      drawBackCalculation(ctx,v);
      caption(ctx,v.given===null?"先以總阻求幹線電流，再回到原網絡求各電阻的讀數。"
        :"已知 A、B 的總阻，可倒推局部，再求原題的未知 R₂。");
    }
  }

  function drawAdded(ctx,v) {
    const serialStart=Number(v.addCase)<=43;
    for (const [i,title] of ["加阻前","加阻後"].entries()) {
      const x=12+i*374, left=x+36, right=x+329;
      box(ctx,x,12,362,326,i===0?CARD:"#eff5f3");
      label(ctx,title,x+16,45,INK,22);
      const serial=serialStart && (i===0 || v.addCase==="42");
      const n=i===1 && v.addCase==="44" ? 3 : 2;
      const ys=serial?[218]:n===3?[144,188,232]:[160,229];
      const rows=serial?[["r","r"]]:Array.from({length:n},()=>["r"]);
      const before=i===1 && v.addCase==="43"?"r":null;
      const topLoad=i===1 && (v.addCase==="42" || v.addCase==="45")?"r":null;
      network(ctx,{left,right,top:104,ys,rows,source:"ε = 6.0 V",before,topLoad,flow:.40});
      valueAt(ctx,i===0?"R_前":"R_後",(i===0?v.oldText:v.newText)+" = "+ohms(i===0?v.before:v.after),x+17,x+340,275,NEG);
      valueAt(ctx,i===0?"I_前":"I_後",amperes(i===0?v.iBefore:v.iAfter),x+17,x+340,312,SAFE);
    }
    box(ctx,12,350,736,44,GREEN_WASH,null,7);
    subLabel(ctx,"I_後 / I_前 = "+v.ratio,28,379,SAFE,20);
    label(ctx,"同一理想電源。每顆 r = 6.0 Ω（示教）。",321,379,INK,17);
  }

  function drawA4(ctx,_,view) {
    if (view.mode==="add") drawAdded(ctx,view);
    else drawSimplify(ctx,view);
  }

  const MODELS={
    a1:{init:a1Initial,controls:a1Controls,view:a1View,draw:drawA1,animated:true},
    a2:{init:a2Initial,controls:a2Controls,view:a2View,draw:drawA2},
    a3:{init:a3Initial,controls:a3Controls,view:a3View,draw:drawA3},
    a4:{init:a4Initial,controls:a4Controls,view:a4View,draw:drawA4,preset:setA4Preset},
  };

  function mount() {
    const models=new Map();
    let active=null,suspended=false,focused=document.hasFocus(),request=0,last=0;

    function running() {
      return Boolean(active?.spec.animated && !active.state.paused && !suspended && focused
        && !document.hidden && !reducedMotion.matches);
    }

    function draw(model,updateControls=true) {
      const view=model.spec.view(model.state);
      const ctx=model.ctx;
      model.figure.dataset.playing=String(model===active && running());
      if (updateControls) model.ui.update(view);
      ctx.clearRect(0,0,WIDTH,HEIGHT);
      ctx.fillStyle="#fdfdf8";
      ctx.fillRect(0,0,WIDTH,HEIGHT);
      model.spec.draw(ctx,model.state,view);
    }

    function frameTick(now) {
      request=0;
      if (!running()) return;
      if (last) active.state.phase+=Math.min(now-last,70)/1800;
      last=now;
      draw(active,false);
      request=requestAnimationFrame(frameTick);
    }

    function sync() {
      cancelAnimationFrame(request);
      request=last=0;
      if (active) draw(active);
      if (running()) request=requestAnimationFrame(frameTick);
    }

    function stop() {
      if (active?.spec.animated) active.state.paused=true;
    }

    for (const figure of document.querySelectorAll(".animation[data-model]")) {
      const spec=MODELS[figure.dataset.model];
      const ctx=figure.querySelector("canvas").getContext("2d");
      const state=spec.init();
      const change=()=>active===model?sync():draw(model);
      const ui=controls(figure.querySelector(".motion-controls"),change);
      const model={figure,ctx,spec,state,ui};
      spec.controls(state,ui,ctx.canvas,change);
      models.set(figure.closest("[data-coordinate]"),model);
      draw(model);
    }
    window.addEventListener("focus",()=>{focused=true;sync();});
    window.addEventListener("blur",()=>{focused=false;stop();sync();});
    document.addEventListener("visibilitychange",()=>{if (document.hidden) stop();sync();});
    reducedMotion.addEventListener("change",()=>{if (reducedMotion.matches) stop();sync();});
    document.fonts.ready.then(sync);

    return {
      activate(slide) {
        const target=models.get(slide) ?? null;
        if (active && target!==active) {
          stop();
          active.figure.dataset.playing="false";
        }
        active=target;
        sync();
      },
      step() {},
      suspend(value) {suspended=value;if (suspended) stop();sync();},
      jumpPreset(key) {
        if (!active?.spec.preset?.(active.state,key)) return false;
        sync();
        return true;
      },
      inspect() {
        return active ? {...active.spec.view(active.state),playing:running(),paused:Boolean(active.state.paused),
          reduced:reducedMotion.matches} : null;
      },
    };
  }

  window.OxfordMotion={mount};
})();
