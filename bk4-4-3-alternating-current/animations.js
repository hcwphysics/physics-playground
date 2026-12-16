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
      const barred = piece.endsWith("\u0304");
      const visible = barred ? piece.slice(0,-1) : piece;
      typeface(ctx, fontSize);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      const bounds = ctx.measureText(visible);
      return [{ visible, barred, lowered, fontSize, bounds, width: Math.max(bounds.width,bounds.actualBoundingBoxRight) }];
    });
    const gap = 2;
    const total = spans.reduce((sum, span) => sum + span.width, 0) + gap * (spans.length - 1);
    let start = align === "right" ? x - total : align === "center" ? x - total / 2 : x;
    for (const span of spans) {
      const baseline = y + (span.lowered ? size * .24 : 0);
      label(ctx, span.visible, start, baseline, paint, span.fontSize);
      if (span.barred) {
        const top = Math.floor(baseline - span.bounds.actualBoundingBoxAscent - Math.max(3,span.fontSize*.15));
        line(ctx,[[start-span.bounds.actualBoundingBoxLeft,top],
                  [start+span.bounds.actualBoundingBoxRight,top]],paint,2);
      }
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

  const TAU=2*Math.PI;
  const ROOT2=Math.sqrt(2);
  const ticks=values=>()=>[0,values.length-1,1];
  const unit=(value,name,digits=4)=>Number(value.toPrecision(digits))+" "+name;
  const fraction=value=>((value%1)+1)%1;
  const signed=value=>Math.abs(value)<1e-9?0:value;

  function stopFlow(state) {
    state.paused=true;
    state.phase=.17;
  }

  function advanceFlow(state,elapsed) {
    state.phase=fraction(state.phase+Math.min(elapsed,70)/3000);
    return false;
  }

  function transport(ui,row,key,state,reset) {
    const group=document.createElement("div");
    group.className="choice-row transport";
    group.setAttribute("role","group");
    group.setAttribute("aria-label","動態控制");
    row.append(group);
    const play=ui.button(group,key+"-play","播放",()=>{state.paused=!state.paused;});
    ui.button(group,key+"-step","步進",()=>{
      state.paused=true;
      state.phase=fraction(state.phase+.055);
    });
    ui.button(group,key+"-reset","重設",reset);
    ui.observe(()=>{
      play.textContent=state.paused?"播放":"暫停";
      play.disabled=reducedMotion.matches;
      play.setAttribute("aria-pressed",String(!state.paused));
    });
  }

  function panel(ctx,x,y,w,h,title,fill=CARD) {
    box(ctx,x,y,w,h,fill);
    label(ctx,title,x+14,y+27,INK,20);
    line(ctx,[[x+13,y+38],[x+w-13,y+38]],RULE,1.1);
  }

  function banner(ctx,first,second="",paint=SAFE,fill=GREEN_WASH) {
    box(ctx,12,350,736,44,fill,null,7);
    label(ctx,first,26,377,paint,16);
    if (second) label(ctx,second,734,377,paint,16,"right");
  }

  function readout(ctx,name,value,left,right,y,paint=INK,size=17) {
    subLabel(ctx,name,left,y,MUTED,size);
    label(ctx,value,right,y,paint,size,"right");
  }

  function filament(ctx,x,y,power,maximum,radius=19) {
    const brightness=Math.sqrt(Math.max(0,Math.min(1,power/maximum)));
    const aura=ctx.createRadialGradient(x,y,radius*.6,x,y,radius*1.8);
    aura.addColorStop(0,"rgba(247,162,32,"+(.45*brightness)+")");
    aura.addColorStop(1,"rgba(247,162,32,0)");
    circle(ctx,x,y,radius*1.8,aura);
    const warm=(value,delta)=>Math.round(value+brightness*delta);
    circle(ctx,x,y,radius,"rgb("+warm(244,11)+","+warm(244,-30)+","+warm(237,-111)+")",INK);
    const d=radius*.46;
    line(ctx,[[x-d,y-d],[x+d,y+d]],INK,1.7);
    line(ctx,[[x-d,y+d],[x+d,y-d]],INK,1.7);
  }

  function rect(x,y,w,h,min,max) {
    return {x,y,w,h,at:position=>x+position*w,level:value=>y+h*(max-value)/(max-min)};
  }

  function chartGrid(ctx,plot,vertical=6,horizontal=2) {
    for (let i=0;i<=vertical;i++) {
      const x=plot.at(i/vertical);
      line(ctx,[[x,plot.y],[x,plot.y+plot.h]],RULE,1);
    }
    for (let i=0;i<=horizontal;i++) {
      const y=plot.y+plot.h*i/horizontal;
      line(ctx,[[plot.x,y],[plot.x+plot.w,y]],RULE,1);
    }
    line(ctx,[[plot.x,plot.y],[plot.x,plot.y+plot.h]],MUTED,1.5);
    const zero=plot.level(0);
    if (zero>=plot.y && zero<=plot.y+plot.h) {
      line(ctx,[[plot.x,zero],[plot.x+plot.w,zero]],MUTED,1.4);
    }
  }

  function markedTrace(ctx,plot,fn,position,paint=NEG,{samples=224,dot=true,guide=true}={}) {
    const points=[];
    for (let i=0;i<=samples;i++) {
      const value=i/samples;
      points.push([plot.at(value),plot.level(fn(value))]);
    }
    line(ctx,points,paint,2.7);
    if (guide) {
      const x=plot.at(position);
      line(ctx,[[x,plot.y],[x,plot.y+plot.h]],SAFE,1.15);
      if (dot) circle(ctx,x,plot.level(fn(position)),4.3,SAFE,CARD);
    }
  }

  function dashed(ctx,points,paint=MUTED,width=1.3) {
    ctx.save();
    ctx.setLineDash([5,4]);
    line(ctx,points,paint,width);
    ctx.restore();
  }

  function spanArrow(ctx,x1,y1,x2,y2,paint=SAFE) {
    arrow(ctx,x1,y1,x2,y2,paint,1.3,5);
    arrow(ctx,x2,y2,x1,y1,paint,1.3,5);
  }

  // A1 — the oscillator is physical time; the cursor is a slower teaching sweep.
  const a1Window=.06;
  const a1Frequency=[20,25,40,50,60,75,100];
  const waves={
    dc:{name:"恆定直流",max:12,min:12,meanPower:12,fn:()=>12},
    pulse:{name:"脈動直流",max:12,min:3,meanPower:5.53125,fn:p=>7.5+4.5*Math.sin(TAU*p)},
    sine:{name:"正弦交流",max:12,min:-12,meanPower:6,fn:p=>12*Math.sin(TAU*p)},
    square:{name:"方波交流",max:12,min:-12,meanPower:12,fn:p=>fraction(p)<.5?12:-12},
    triangle:{name:"三角波交流",max:12,min:-12,meanPower:4,fn:p=>24*Math.asin(Math.sin(TAU*p))/Math.PI},
  };
  const a1Initial=()=>({wave:"dc",index:3,polarity:1,phase:.17,paused:true});
  const a1Signal=(view,position)=>signed(waves[view.wave].fn(position*a1Window*(view.frequency ?? 0))*
    (view.wave==="dc"?view.polarity:1));

  function a1View(state) {
    const setup=waves[state.wave];
    const frequency=state.wave==="dc"?null:a1Frequency[state.index];
    const vp=frequency===null?null:setup.max;
    const vpp=setup.max-setup.min;
    const view={...state,name:setup.name,frequency,period:frequency===null?null:1/frequency,
      vp,vpp,ip:vp===null?null:vp/12,ipp:vpp/12,meanPower:setup.meanPower};
    const volts=a1Signal(view,state.phase);
    return {...view,volts,amps:volts/12,status:setup.name+"，瞬時電流 "+unit(volts/12,"A")};
  }

  function a1Controls(state,ui) {
    const wavesRow=ui.row(), tools=ui.row();
    ui.group(wavesRow,"a1-wave","波形",Object.entries(waves).map(([key,item])=>[key,item.name]),
      ()=>state.wave,wave=>{state.wave=wave;state.polarity=1;stopFlow(state);});
    ui.range(tools,"a1-f","頻率",ticks(a1Frequency),()=>state.index,index=>{state.index=index;},
      index=>state.wave==="dc"?"—":a1Frequency[index]+" Hz");
    const frequency=tools.querySelector("input");
    const reverse=ui.button(tools,"a1-reverse","反接電池",()=>{state.polarity*=-1;stopFlow(state);});
    ui.observe(()=>{
      frequency.disabled=state.wave==="dc";
      reverse.disabled=state.wave!=="dc";
      reverse.setAttribute("aria-pressed",String(state.wave==="dc" && state.polarity<0));
    });
    transport(ui,tools,"a1",state,()=>Object.assign(state,a1Initial()));
  }

  function a1Preset(state,key) {
    const wave=key.slice(3);
    if (!key.startsWith("a1-") || !Object.hasOwn(waves,wave)) return false;
    Object.assign(state,a1Initial(),{wave});
    return true;
  }

  function a1Circuit(ctx,view) {
    const positive=view.amps>0;
    const left=42,right=220,top=114,bottom=200,center=131;
    line(ctx,[[left,top],[left,bottom],[right,bottom],[right,top]],INK,2.4);
    line(ctx,[[left,top],[center-15,top]],INK,2.4);
    line(ctx,[[center+15,top],[right,top]],INK,2.4);
    if (view.wave==="dc") {
      const long=center+(positive?7:-7), short=center+(positive?-7:7);
      line(ctx,[[center-15,top],[center-7,top]],INK,2.4);
      line(ctx,[[center+7,top],[center+15,top]],INK,2.4);
      line(ctx,[[long,top-14],[long,top+14]],INK,2.6);
      line(ctx,[[short,top-8],[short,top+8]],INK,2.6);
    } else if (view.wave==="pulse") {
      circle(ctx,center-15,top,2.5,CARD,INK);
      circle(ctx,center+15,top,2.5,CARD,INK);
      line(ctx,[[center-9,top+6],[center-2,top-4],[center+5,top+4],[center+11,top-4]],NEG,1.8);
    } else {
      circle(ctx,center-15,top,2.5,CARD,INK);
      circle(ctx,center+15,top,2.5,CARD,INK);
      label(ctx,"∼",center,top+7,INK,22,"center");
    }
    if (view.amps!==0) {
      label(ctx,positive?"−":"+",left+12,94,MUTED,19);
      label(ctx,positive?"+":"−",right-11,94,POS,19,"right");
      arrow(ctx,left,positive?176:140,left,positive?140:176,NEG,2.8,8);
      arrow(ctx,right,positive?140:176,right,positive?176:140,NEG,2.8,8);
    }
    filament(ctx,center,bottom,view.meanPower,12);
    label(ctx,"固定負載 12 Ω",center,234,MUTED,15,"center");
    readout(ctx,"V_瞬",unit(view.volts,"V"),29,232,268,NEG);
    readout(ctx,"I_瞬",unit(view.amps,"A"),29,232,299,NEG);
    label(ctx,view.amps===0?"零電流":"約定電流 "+(positive?"順時針":"逆時針"),29,324,MUTED,15);
  }

  function drawA1(ctx,_,view) {
    panel(ctx,12,12,236,326,"燈泡與電流方向");
    panel(ctx,260,12,488,326,"電壓和電流共用時間軸",BLUE_WASH);
    a1Circuit(ctx,view);
    const v=rect(312,73,410,78,-13,13);
    const i=rect(312,173,410,78,-1.08,1.08);
    label(ctx,"V / V",312,67,MUTED,13);
    label(ctx,"I / A",312,166,MUTED,13);
    for (const [plot,amplitude] of [[v,12],[i,1]]) {
      chartGrid(ctx,plot);
      label(ctx,String(amplitude),302,plot.level(amplitude)+5,MUTED,13,"right");
      label(ctx,"0",302,plot.level(0)+5,MUTED,13,"right");
      label(ctx,"−"+amplitude,302,plot.level(-amplitude)+5,MUTED,13,"right");
    }
    markedTrace(ctx,v,p=>a1Signal(view,p),view.phase,NEG);
    markedTrace(ctx,i,p=>a1Signal(view,p)/12,view.phase,POS);
    if (view.period!==null) {
      const start=v.at(0),end=v.at(view.period/a1Window),measureY=155;
      for (const x of [start,end]) dashed(ctx,[[x,v.level(0)],[x,measureY+3]],SAFE);
      spanArrow(ctx,start+2,measureY,end-2,measureY);
      label(ctx,"T",(start+end)/2,167,SAFE,13,"center");
      const top=v.level(view.vp),bottom=v.level(view.vp-view.vpp),x=736;
      for (const y of [top,bottom]) dashed(ctx,[[v.at(1),y],[x,y]],NEG);
      spanArrow(ctx,x,top,x,bottom,NEG);
    }
    for (const time of [0,20,40,60]) label(ctx,String(time),i.at(time/60),271,MUTED,13,"center");
    label(ctx,"t / ms",520,284,MUTED,13,"center");
    readout(ctx,"V_p",view.vp===null?"—":unit(view.vp,"V"),278,472,305);
    readout(ctx,"V_pp",unit(view.vpp,"V"),495,729,305);
    readout(ctx,"I_p",view.ip===null?"—":unit(view.ip,"A"),278,472,328);
    readout(ctx,"I_pp",unit(view.ipp,"A"),495,729,328);
    banner(ctx,view.name,view.frequency===null?"f = —　T = —":
      "f = "+view.frequency+" Hz　T = "+unit(view.period*1000,"ms",3));
  }

  // A2 — area between instantaneous power and its exact period average.
  const voltageTicks=[60,90,110,120,150,220,240];
  const powerFrequency=[25,40,50,60,75,100];
  const powerResistance=[12,24,484/15,48,60,120,800];
  const a2Tasks={hk:[5,2],oven120:[3,3],same60:[5,3]};
  const a2Initial=()=>({wave:"sine",voltage:5,frequency:2,resistance:2,phase:.17,paused:true});
  const a2Signal=(view,p)=>view.wave==="sine"?view.vp*Math.sin(TAU*p):(fraction(p)<.5?view.vp:-view.vp);

  function a2View(state) {
    const vrms=voltageTicks[state.voltage],frequency=powerFrequency[state.frequency],r=powerResistance[state.resistance];
    const sine=state.wave==="sine",vp=vrms*(sine?ROOT2:1),average=vrms**2/r;
    const pp=average*(sine?2:1),area=sine?average/(Math.PI*frequency):0;
    const v=a2Signal({wave:state.wave,vp},state.phase);
    return {...state,vrms,frequency,r,period:1/frequency,vp,irms:vrms/r,average,pp,area,instant:v*v/r,
      status:"方均根 "+unit(vrms,"V")+"，平均功率 "+unit(average,"W")};
  }

  function choosePower(state,key) {
    Object.assign(state,a2Initial());
    const [v,f]=a2Tasks[key];
    state.voltage=v;
    state.frequency=f;
  }

  function a2Preset(state,key) {
    const task=key.slice(3);
    if (!key.startsWith("a2-") || !Object.hasOwn(a2Tasks,task)) return false;
    choosePower(state,task);
    return true;
  }

  function a2Controls(state,ui) {
    const choices=ui.row(),ranges=ui.row(),tools=ui.row();
    ranges.classList.add("triple-ranges");
    ui.group(choices,"a2-wave","波形",[["sine","正弦波"],["square","對稱方波"]],
      ()=>state.wave,wave=>{state.wave=wave;stopFlow(state);});
    for (const [id,name] of [["hk","香港 220 V 50 Hz"],["oven120","例題 7(c) 120 V"],["same60","同壓 60 Hz"]]) {
      ui.button(choices,"a2-"+id,name,()=>choosePower(state,id));
    }
    ui.range(ranges,"a2-v","方均根電壓",ticks(voltageTicks),()=>state.voltage,i=>{state.voltage=i;},i=>unit(voltageTicks[i],"V"));
    ui.range(ranges,"a2-f","頻率",ticks(powerFrequency),()=>state.frequency,i=>{state.frequency=i;},i=>unit(powerFrequency[i],"Hz"));
    ui.range(ranges,"a2-r","電阻",ticks(powerResistance),()=>state.resistance,i=>{state.resistance=i;},i=>unit(powerResistance[i],"Ω"));
    transport(ui,tools,"a2",state,()=>Object.assign(state,a2Initial()));
  }

  function shadeDeviation(ctx,plot,power,average,range,paint) {
    const [start,end]=range;
    ctx.beginPath();
    ctx.moveTo(plot.at(start),plot.level(average));
    for (let i=0;i<=36;i++) {
      const p=start+(end-start)*i/36;
      ctx.lineTo(plot.at(p),plot.level(power(p)));
    }
    ctx.lineTo(plot.at(end),plot.level(average));
    ctx.closePath();
    ctx.fillStyle=paint;
    ctx.fill();
  }

  function drawA2(ctx,_,view) {
    panel(ctx,12,12,736,152,"電壓與方均根值");
    panel(ctx,12,175,736,163,"瞬時功率與平均功率",BLUE_WASH);
    const v=rect(95,64,415,80,-1.09*view.vp,1.09*view.vp);
    const p=rect(95,231,415,78,0,1.1*view.pp);
    chartGrid(ctx,v,4);
    chartGrid(ctx,p,4);
    const voltage=q=>a2Signal(view,q), power=q=>voltage(q)**2/view.r;
    if (view.wave==="sine") {
      for (const interval of [[1/8,3/8],[5/8,7/8]]) shadeDeviation(ctx,p,power,view.average,interval,"#ebc7b3");
      for (const interval of [[0,1/8],[3/8,5/8],[7/8,1]]) shadeDeviation(ctx,p,power,view.average,interval,"#b9dcd0");
    }
    dashed(ctx,[[v.x,v.level(view.vrms)],[v.at(1),v.level(view.vrms)]],SAFE);
    dashed(ctx,[[p.x,p.level(view.average)],[p.at(1),p.level(view.average)]],SAFE);
    markedTrace(ctx,v,voltage,view.phase,NEG);
    markedTrace(ctx,p,power,view.phase,POS);
    label(ctx,"V / V",38,71,MUTED,14);
    label(ctx,"0",84,v.level(0)+5,MUTED,14,"right");
    label(ctx,"P / W",37,237,MUTED,14);
    label(ctx,"0",84,p.level(0)+5,MUTED,14,"right");
    for (const fraction of [0,.5,1]) {
      label(ctx,unit(view.period*1000*fraction,"ms",3),p.at(fraction),329,MUTED,13,fraction===1?"right":"center");
    }
    readout(ctx,"V_p",unit(view.vp,"V",view.vp<200?4:3),534,731,80,NEG);
    readout(ctx,"V_rms",unit(view.vrms,"V"),534,731,113,SAFE);
    readout(ctx,"I_rms",unit(view.irms,"A",3),534,731,146);
    readout(ctx,"P_瞬",unit(view.instant,"W",3),534,733,229,POS,16);
    readout(ctx,"P_p",unit(view.pp,"W",3),534,733,251,POS,16);
    readout(ctx,"P_平均",unit(view.average,"W",3),534,733,273,SAFE,16);
    readout(ctx,"A_上",unit(view.area,"J",3),534,733,297,POS,16);
    readout(ctx,"A_下",unit(view.area,"J",3),534,733,320,SAFE,16);
    banner(ctx,view.wave==="sine"?"正弦波：平均線的上、下陰影等面積":"對稱方波：功率線與平均線重合",
      "f = "+view.frequency+" Hz　R = "+unit(view.r,"Ω",3));
  }

  // A3 — X and Y are independent instruments with their own usable ranges.
  const gains=[.5,1,2,5,10];
  const timebases=[1,2,5,10,20];
  const scopes={
    lab:{vrms:12,frequency:50,hot:12,name:"12 V／50 Hz"},
    six:{vrms:6,frequency:50,hot:8,name:"6 V／50 Hz"},
    hundred:{vrms:12,frequency:100,hot:12,name:"12 V／100 Hz"},
  };
  const a3Initial=()=>({task:"lab",gain:3,timebase:2,timing:"hot",phase:.17,paused:true});

  function a3View(state) {
    const task=scopes[state.task], gain=gains[state.gain], base=timebases[state.timebase];
    const vp=task.vrms*ROOT2,vpp=2*vp,period=1000/task.frequency;
    const ny=vpp/gain,nx=period/base;
    const yOver=ny>8,xOver=nx>10;
    const average=task.vrms**2/task.hot,energy=300*average,cold=1.2;
    const measuredR=state.timing==="hot"?task.hot:cold;
    const osc=yOver?null:vp/ROOT2,calculated=Math.sqrt(average*measuredR);
    return {...state,...task,gain,base,vp,vpp,period,ny,nx,yOver,xOver,average,energy,cold,measuredR,osc,calculated,
      status:task.name+"。"+(yOver?"縱向超量程。":"")+(xOver?"橫向超量程。":"")+"熱功率法 "+unit(calculated,"V",3)};
  }

  function chooseScope(state,task) {
    Object.assign(state,a3Initial(),{task});
  }

  function a3Preset(state,key) {
    const task=key.slice(3);
    if (!key.startsWith("a3-") || !Object.hasOwn(scopes,task)) return false;
    chooseScope(state,task);
    return true;
  }

  function a3Controls(state,ui) {
    const options=ui.row(),tools=ui.row();
    ui.group(options,"a3-signal","訊號",Object.entries(scopes).map(([key,item])=>[key,item.name]),
      ()=>state.task,task=>chooseScope(state,task));
    ui.group(options,"a3-thermal","量阻",[["hot","立即量熱阻"],["cold","延遲量冷阻"]],
      ()=>state.timing,timing=>{state.timing=timing;stopFlow(state);});
    ui.range(tools,"a3-y","Y 增益",ticks(gains),()=>state.gain,i=>{state.gain=i;},i=>unit(gains[i],"V/div"));
    ui.range(tools,"a3-time","時基",ticks(timebases),()=>state.timebase,i=>{state.timebase=i;},i=>unit(timebases[i],"ms/div"));
    transport(ui,tools,"a3",state,()=>Object.assign(state,a3Initial()));
  }

  function drawScope(ctx,view) {
    const scope=rect(52,61,300,240,-4,4);
    box(ctx,scope.x-1,scope.y-1,scope.w+2,scope.h+2,"#e1eee2","#9eb7a7",2);
    chartGrid(ctx,scope,10,8);
    const offset=view.xOver?5-view.nx/4:5-view.nx/2;
    const trace=p=>{
      const angle=TAU*(10*p-offset)/view.nx;
      return view.ny/2*(view.xOver?Math.cos(angle):Math.sin(angle));
    };
    ctx.save();
    ctx.beginPath();
    ctx.rect(scope.x,scope.y,scope.w,scope.h);
    ctx.clip();
    markedTrace(ctx,scope,trace,view.phase,SAFE,{samples:360,dot:true,guide:false});
    const dot=trace(view.phase);
    if (Math.abs(dot)<=4) circle(ctx,scope.at(view.phase),scope.level(dot),4,SAFE,CARD);
    ctx.restore();
    if (!view.yOver) {
      const high=scope.level(view.ny/2),low=scope.level(-view.ny/2),x=scope.at(.92);
      dashed(ctx,[[scope.x,high],[x,high]],NEG);
      dashed(ctx,[[scope.x,low],[x,low]],NEG);
      spanArrow(ctx,x,high,x,low,NEG);
    }
    if (!view.xOver) {
      const start=scope.at(offset/10),end=scope.at((offset+view.nx)/10),zero=scope.level(0);
      const bottom=scope.y+scope.h-10;
      dashed(ctx,[[start,zero],[start,bottom]],MUTED);
      dashed(ctx,[[end,zero],[end,bottom]],MUTED);
      spanArrow(ctx,start+2,bottom,end-2,bottom);
      circle(ctx,start,zero,2.6,SAFE);
      circle(ctx,end,zero,2.6,SAFE);
    }
    label(ctx,"縱向 "+unit(view.gain,"V/div"),26,326,view.yOver?POS:MUTED,14);
    label(ctx,"橫向 "+unit(view.base,"ms/div"),366,326,view.xOver?POS:MUTED,14,"right");
  }

  function drawA3(ctx,_,view) {
    panel(ctx,12,12,370,326,"示波器｜10 橫格 × 8 縱格");
    panel(ctx,394,12,354,326,"示波器與五分鐘電能",BLUE_WASH);
    drawScope(ctx,view);
    readout(ctx,"N_y",view.yOver?"超出 8 格":unit(view.ny,"格",3),408,550,76,view.yOver?POS:NEG,15);
    readout(ctx,"N_x",view.xOver?"超出 10 格":unit(view.nx,"格",3),573,732,76,view.xOver?POS:NEG,15);
    readout(ctx,"V_pp",view.yOver?"—":unit(view.vpp,"V",3),408,550,103,NEG,15);
    readout(ctx,"T",view.xOver?"—":unit(view.period,"ms"),573,732,103,NEG,15);
    readout(ctx,"V_p",view.yOver?"—":unit(view.vp,"V",3),408,550,130,NEG,15);
    readout(ctx,"f",view.xOver?"—":unit(view.frequency,"Hz"),573,732,130,NEG,15);
    line(ctx,[[408,143],[733,143]],RULE,1.1);
    readout(ctx,"輸入 V_rms",unit(view.vrms,"V"),408,732,165,NEG,15);
    readout(ctx,"E_5min",unit(view.energy,"J"),408,550,191,NEG,15);
    readout(ctx,"P_平均",unit(view.average,"W"),573,732,191,NEG,15);
    readout(ctx,"R_熱",unit(view.hot,"Ω"),408,550,217,view.timing==="hot"?SAFE:MUTED,15);
    readout(ctx,"R_冷",unit(view.cold,"Ω"),573,732,217,view.timing==="cold"?POS:MUTED,15);
    line(ctx,[[408,232],[733,232]],RULE,1.1);
    readout(ctx,"V_示波",view.osc===null?"—":unit(view.osc,"V",3),408,732,258,NEG,18);
    readout(ctx,"V_功率",unit(view.calculated,"V",3),408,732,292,view.timing==="cold"?POS:SAFE,18);
    label(ctx,view.timing==="hot"?"量阻時機：斷電後立即":"量阻時機：延遲冷卻後",408,319,MUTED,15);
    if (view.yOver || view.xOver) {
      banner(ctx,view.yOver?"縱向超量程：調大 Y 增益":"",view.xOver?"橫向超量程：調大時基":"",POS,WARM_WASH);
    } else {
      banner(ctx,view.timing==="hot"?"同一電能，以近似熱阻驗證":"同一電能，冷阻使方均根讀數偏低",view.name);
    }
  }

  // A4 — the DC branch stays the reference when the AC lamp is swapped.
  const highResistance=[18,24,36];
  const a4Initial=()=>({task:"a",equal:false,index:1,phase:.17,paused:true});
  const a4Names={a:"(a) 交流功率為 2P",b:"(b) 峯值加倍、頻率減半",c:"(c) 改用較高電阻"};

  function a4View(state) {
    const v1=6,rDC=12,pDC=v1*v1/rDC,v2=ROOT2*v1,v3=2*v2;
    const vrms=state.equal?v1:(state.task==="b"?v3:v2);
    const acR=!state.equal && state.task==="c"?highResistance[state.index]:rDC;
    const frequency=!state.equal && state.task==="b"?25:50,pAC=vrms**2/acR;
    return {...state,v1,rDC,pDC,v2,v3,vrms,vp:vrms*ROOT2,acR,frequency,period:1/frequency,pAC,ratio:pAC/pDC,
      name:state.equal?"等功對照":a4Names[state.task],status:"交流平均功率 "+unit(pAC,"W")+"，功率比 "+String(Number((pAC/pDC).toPrecision(3)))};
  }

  function chooseLighting(state,task) {
    Object.assign(state,a4Initial(),{task});
  }

  function a4Preset(state,key) {
    const task=key.slice(3);
    if (!key.startsWith("a4-") || !Object.hasOwn(a4Names,task)) return false;
    chooseLighting(state,task);
    return true;
  }

  function a4Controls(state,ui) {
    const options=ui.row(),tools=ui.row();
    ui.group(options,"a4-task","題組",[["a","(a) 交流 2P"],["b","(b) 改峯值與頻率"],["c","(c) 換較高電阻"]],
      ()=>state.task,task=>chooseLighting(state,task));
    const equal=ui.button(options,"a4-equal","等功對照",()=>{state.equal=!state.equal;stopFlow(state);});
    ui.range(tools,"a4-r","較高電阻",ticks(highResistance),()=>state.index,i=>{state.index=i;},i=>unit(highResistance[i],"Ω"));
    const resistor=tools.querySelector("input");
    ui.observe(()=>{
      equal.setAttribute("aria-pressed",String(state.equal));
      resistor.disabled=state.task!=="c" || state.equal;
      resistor.closest(".range-slot").hidden=state.task!=="c";
    });
    transport(ui,tools,"a4",state,()=>Object.assign(state,a4Initial()));
  }

  function lightingTrace(ctx,view,plot,dc) {
    chartGrid(ctx,plot,4,4);
    const trace=dc?()=>view.v1:p=>view.vp*Math.sin(TAU*.04*view.frequency*p);
    markedTrace(ctx,plot,trace,view.phase,dc?SAFE:NEG);
    label(ctx,"0",plot.x-7,plot.level(0)+5,MUTED,13,"right");
    label(ctx,"0",plot.x,plot.y+plot.h+18,MUTED,13,"center");
    label(ctx,"40 ms",plot.at(1),plot.y+plot.h+18,MUTED,13,"right");
  }

  function drawA4(ctx,_,view) {
    panel(ctx,12,12,308,326,"穩定直流｜參考值");
    panel(ctx,332,12,416,326,view.name,BLUE_WASH);
    filament(ctx,63,97,view.pDC,24,18);
    filament(ctx,381,97,view.pAC,24,18);
    readout(ctx,"V_1",unit(view.v1,"V"),100,303,85);
    readout(ctx,"R_dc",unit(view.rDC,"Ω"),100,303,110);
    readout(ctx,"P_dc",unit(view.pDC,"W"),100,303,135,SAFE);
    readout(ctx,view.equal?"V_rms":view.task==="b"?"V_3":"V_2",unit(view.vrms,"V"),423,577,83);
    readout(ctx,"V_p",unit(view.vp,"V",3),600,731,83,NEG);
    readout(ctx,"R_ac",unit(view.acR,"Ω"),423,577,109);
    readout(ctx,"P̄_ac",unit(view.pAC,"W",3),597,731,109,SAFE);
    label(ctx,"f = "+view.frequency+" Hz　T = "+unit(1000*view.period,"ms"),423,135,MUTED,15);
    label(ctx,"V / V",34,168,MUTED,13);
    label(ctx,"V / V",354,168,MUTED,13);
    lightingTrace(ctx,view,rect(54,177,243,124,-26,26),true);
    lightingTrace(ctx,view,rect(374,177,350,124,-26,26),false);
    box(ctx,12,350,736,44,GREEN_WASH,null,7);
    label(ctx,"功率比",26,378,SAFE,17);
    subLabel(ctx,"P̄_ac / P_dc",94,378,SAFE,21);
    label(ctx,"= "+String(Number(view.ratio.toPrecision(3))),220,378,SAFE,21);
    label(ctx,view.equal?"同電阻、同有效值、同平均功率":
      view.task==="c"?"交流輸出電壓固定，較高 R 產生較低功率":"兩燈同用 12 Ω",732,378,SAFE,16,"right");
  }

  const MODELS={
    a1:{init:a1Initial,view:a1View,controls:a1Controls,draw:drawA1,animated:true,advance:advanceFlow,preset:a1Preset},
    a2:{init:a2Initial,view:a2View,controls:a2Controls,draw:drawA2,animated:true,advance:advanceFlow,preset:a2Preset},
    a3:{init:a3Initial,view:a3View,controls:a3Controls,draw:drawA3,animated:true,advance:advanceFlow,preset:a3Preset},
    a4:{init:a4Initial,view:a4View,controls:a4Controls,draw:drawA4,animated:true,advance:advanceFlow,preset:a4Preset},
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
      const scale=window.devicePixelRatio || 1;
      const width=Math.round(WIDTH*scale), height=Math.round(HEIGHT*scale);
      if (ctx.canvas.width!==width || ctx.canvas.height!==height) {
        ctx.canvas.width=width;
        ctx.canvas.height=height;
      }
      ctx.setTransform(width/WIDTH,0,0,height/HEIGHT,0,0);
      ctx.clearRect(0,0,WIDTH,HEIGHT);
      ctx.fillStyle="#fdfdf8";
      ctx.fillRect(0,0,WIDTH,HEIGHT);
      model.spec.draw(ctx,model.state,view);
    }

    function frameTick(now) {
      request=0;
      if (!running()) return;
      const elapsed = last ? now - last : 0;
      const updateControls = Boolean(active.spec.advance?.(active.state,elapsed));
      if (!active.spec.advance) active.state.phase=(active.state.phase+Math.min(elapsed,70)/1800)%1;
      last=now;
      draw(active,updateControls);
      if (running()) request=requestAnimationFrame(frameTick);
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
      step(step) {
        if (!active?.spec.reveal || !active.spec.reveal(active.state,step)) return;
        sync();
      },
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
