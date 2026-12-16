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
  let reduceAnimations = reducedMotion.matches;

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
    const status = container.closest(".demonstration").querySelector("[data-model-readout]");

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

  const TAU = 2 * Math.PI;
  const rad = degrees => degrees * Math.PI / 180;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const clean = value => Math.abs(value) < 1e-10 ? 0 : value;
  const vectorSign = value => value > 0 ? "→" : value < 0 ? "←" : "—";
  const fixed = (value, digits = 2) =>
    (Math.abs(value) < .5 * 10 ** -digits ? 0 : value).toFixed(digits).replace("-", "−");
  const signed = (value, digits = 2) =>
    (value >= .5 * 10 ** -digits ? "+" : "") + fixed(value, digits);
  const scaleVector = (u, value) => u.map(x => x * value);
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const cross = ([x,y,z], [a,b,c]) => [y*c-z*b, z*a-x*c, x*b-y*a];
  const wrap = (x, period) => (x % period + period) % period;
  const linkage = (z, a, amplitude) => amplitude / (1 + (z / a) ** 2) ** 1.5;
  const gradient = (z, a, amplitude) => -3 * amplitude * z / (a*a) / (1 + (z / a) ** 2) ** 2.5;

  function choice(ui, row, key, title, choices, read, apply, change) {
    const slot=document.createElement("div");
    slot.className="select-slot";
    const caption=document.createElement("label");
    caption.htmlFor=key;
    caption.textContent=title;
    const select=document.createElement("select");
    select.id=key;
    select.dataset.motionAction=key;
    for (const [value,name] of choices) select.add(new Option(name,value));
    select.addEventListener("change",()=>{apply(select.value);change();});
    slot.append(caption,select);
    row.append(slot);
    ui.observe(()=>{select.value=String(read());});
    return slot;
  }

  function sliderRow(ui) {
    const row=ui.row();
    row.classList.add("inline-ranges");
    return row;
  }

  function range(ui,row,id,title,bounds,state,key,format) {
    ui.range(row,id,title,()=>bounds,()=>state[key],value=>{state[key]=value;},format);
  }

  const freeze = state => { state.paused=true; };
  const restore = (state, next) => Object.assign(state,next);

  function transport(ui, state, key, step, reset, beforePlay = () => {}) {
    const row=ui.row();
    row.classList.add("model-transport");
    const play=ui.button(row,key+"-play","播放",()=>{
      if (state.paused) beforePlay();
      state.paused=!state.paused;
    });
    play.classList.add("primary-control");
    ui.button(row,key+"-step","單步",()=>{freeze(state);step(state);});
    ui.button(row,key+"-reset","重設",()=>restore(state,reset()));
    ui.observe(()=>{
      play.disabled=reduceAnimations;
      play.textContent=reduceAnimations?"以單步示範":state.paused?"播放":"暫停";
      play.setAttribute("aria-pressed",String(!state.paused));
    });
    return row;
  }

  function axisSymbol(ctx,x,y,dir,color,r=11) {
    circle(ctx,x,y,r,CARD,color);
    if (dir > 0) {
      circle(ctx,x,y,r*.23,color);
    } else if (dir < 0) {
      const d=r*.43;
      line(ctx,[[x-d,y-d],[x+d,y+d]],color,2);
      line(ctx,[[x-d,y+d],[x+d,y-d]],color,2);
    } else {
      line(ctx,[[x-4,y],[x+4,y]],color,2);
    }
  }

  function dataRows(ctx, left, right, top, spacing, rows) {
    rows.forEach(([name,value,color=INK],index)=>{
      const y=top+index*spacing;
      subLabel(ctx,name,left,y,color,17);
      label(ctx,value,right,y,color,15,"right",680);
    });
  }

  function amp(value) { return fixed(1000*value,2)+" mA"; }
  function emf(value) { return signed(1000*value,2)+" mV"; }
  const milliNewton = value => fixed(1000 * Math.abs(value),3)+" mN";

  function voltage(which,positive,negative) {
    return which > 0 ? [positive,negative] : which < 0 ? [negative,positive] : ["等勢","等勢"];
  }

  function fieldTexture(ctx,x,y,w,h,dir,color=POS) {
    box(ctx,x,y,w,h,"#fbf3e9","#dbc5b6",7);
    for (let row=y+16;row<y+h-7;row+=24) {
      for (let column=x+16;column<x+w-7;column+=28) {
        if (Math.abs(dir)===1) axisSymbol(ctx,column,row,dir,color,4.8);
        else if (dir) arrow(ctx,column-5*Math.sign(dir),row,column+5*Math.sign(dir),row,color,1.5,3.2);
      }
    }
  }

  const degree = angle => fixed(angle,0)+"°";
  const gravity = 9.81;

  function trace(ctx, here, color, fn, dashed = false) {
    const {left,top,width,height,range,time}=here;
    const transit=150;
    const points=Array.from({length:transit+1},(_,i)=>{
      const a=i/transit;
      return [left+a*width,top+height/2-fn(a*time)*height/(2*range)];
    });
    ctx.save();
    if (dashed) ctx.setLineDash([6,5]);
    line(ctx,points,color,dashed?1.8:2.4);
    ctx.restore();
  }

  function plotAxes(ctx,plot) {
    const {left,top,width,height,range,time}=plot;
    [-1,0,1].forEach(i=>{
      const y=top+(1-i)*height/2;
      line(ctx,[[left,y],[left+width,y]],i?RULE:MUTED,i?1:1.3);
      label(ctx,fixed(i*range,2),left-7,y+4,MUTED,10,"right",620);
    });
    line(ctx,[[left,top],[left,top+height]],MUTED,1.2);
    for (let i=0;i<=4;i++) {
      const x=left+i*width/4;
      line(ctx,[[x,top+height],[x,top+height+4]],MUTED,1);
      label(ctx,fixed(i*time*250,0),x,top+height+16,MUTED,11,"center",620);
    }
    label(ctx,"t / ms",left+width,top+height+32,MUTED,11,"right",650);
  }

  function loopArrow(ctx,x,y,rx,ry,orientation,color=NEG) {
    const start=-.7, end=start+orientation*5.42;
    ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,0,start,end,orientation<0);
    ctx.lineWidth=2.5;
    ctx.strokeStyle=color;
    ctx.stroke();
    const penult=end-orientation*.32;
    arrow(ctx,x+rx*Math.cos(penult),y+ry*Math.sin(penult),
          x+rx*Math.cos(end),y+ry*Math.sin(end),color,2.4,7);
  }

  function rk4(rate,t,state,dt) {
    const shifted=(s,k,h)=>s.map((v,i)=>v+h*k[i]);
    const k1=rate(t,state);
    const k2=rate(t+dt/2,shifted(state,k1,dt/2));
    const k3=rate(t+dt/2,shifted(state,k2,dt/2));
    const k4=rate(t+dt,shifted(state,k3,dt));
    return state.map((v,i)=>v+dt*(k1[i]+2*k2[i]+2*k3[i]+k4[i])/6);
  }

  const sum = values => values.reduce((a,b)=>a+b,0);
  const baseGenerator = {field:.10,turns:30,area:.020,frequency:25,coil:4,load:6,core:false};

  function generator(state) {
    const omega=TAU*state.frequency;
    const effectiveField=state.field*(state.core?1.25:1);
    const epsilonPeak=effectiveField*state.turns*state.area*omega;
    const resistance=state.coil+state.load;
    return {omega,effectiveField,epsilonPeak,resistance,currentPeak:epsilonPeak/resistance};
  }

  const a1State = () => ({...baseGenerator,paused:true,angle:0,mode:"dc",closed:true});

  function a1Preset(state,key) {
    const angles={"dc-zero":0,"dc-tilted":45,"dc-vertical":90,"ac-zero":0};
    if (!key.startsWith("a1-") || !(key.slice(3) in angles)) return false;
    const preset=key.slice(3);
    restore(state,{...a1State(),mode:preset.startsWith("ac")?"ac":"dc",angle:angles[preset]});
    return true;
  }

  function a1View(state) {
    const {omega,epsilonPeak,currentPeak,resistance}=generator(state);
    const cosine=clean(Math.cos(rad(state.angle)));
    const epsilon=epsilonPeak*cosine;
    const internal=state.closed?currentPeak*cosine:0;
    const external=state.mode==="dc"?Math.abs(internal):internal;
    const direction=external>0?"Q → P":external<0?"P → Q":"—";
    const power=internal**2*resistance;
    const outsideFrequency=state.frequency*(state.mode==="dc"?2:1);
    const speed=omega*Math.sqrt(state.area)/2*cosine;
    const connection=state.mode==="dc"?"換向器":"匯電環";
    return {angle:state.angle,mode:state.mode,closed:state.closed,epsilon,epsilonPeak,internal,external,
      direction,insideFrequency:state.closed?state.frequency:null,outsideFrequency:state.closed?outsideFrequency:null,
      power, mechanical:power, torque:-power/omega,loadPower:internal**2*state.load,
      coilPower:internal**2*state.coil,averagePower:state.closed?currentPeak**2*resistance/2:0,
      speed,connection,
      status:degree(state.angle)+"　"+connection+"　"+(state.closed
        ? (external?"外電路 "+direction+"　"+fixed(outsideFrequency,0)+" Hz"
          : "外電路過零　"+(state.mode==="dc"?"換向器換接":"線圈垂直於磁場"))
        : "斷路　有感生電動勢讀數，無電流")};
  }

  function a1Controls(state,ui) {
    ui.group(ui.row(),"a1-mode","接法",[["dc","直流"],["ac","交流"]],()=>state.mode,
      mode=>{state.mode=mode;freeze(state);});
    ui.group(ui.row(),"a1-load","負載",[["open","空載斷路"],["closed","接燈泡"]],()=>state.closed?"closed":"open",
      choice=>{state.closed=choice==="closed";freeze(state);});
    ui.range(ui.row(),"a1-angle","線圈角度",()=>[0,359,1],()=>Math.floor(state.angle),angle=>{state.angle=angle;freeze(state);},degree);
    const stops=ui.row();
    for (const angle of [0,45,90,135,180,270]) {
      ui.button(stops,"a1-angle-"+angle,degree(angle),()=>{state.angle=angle;freeze(state);});
    }
    transport(ui,state,"a1",s=>{s.angle=wrap(s.angle+15,360);},a1State);
  }

  function a1Advance(state,elapsed) {
    state.angle=wrap(state.angle+Math.min(elapsed,50)*.105,360);
    return true;
  }

  function drawGeneratorCoil(ctx,state,view) {
    const angle=rad(state.angle);
    const u=-Math.cos(angle), v=-Math.sin(angle);
    const project=(side,depth)=>[132+side*50*u+depth*22,128+side*50*v+depth*14];
    const W=project(1,-1), X=project(1,1), Y=project(-1,1), Z=project(-1,-1);
    const center=[353,118], a=[center[0]+52*u,center[1]+52*v], b=[center[0]-52*u,center[1]-52*v];
    box(ctx,23,57,21,128,POS,null,4);
    box(ctx,221,57,21,128,NEG,null,4);
    label(ctx,"N",33.5,127,CARD,15,"center");
    label(ctx,"S",231.5,127,CARD,15,"center");
    for (const y of [81,121,161]) arrow(ctx,50,y,211,y,"#cfb9a8",1.4,6);
    line(ctx,[W,X,Y,Z,W],INK,2.7);
    if (view.internal) {
      const [w0,w1,y0,y1]=view.internal>0?[W,X,Y,Z]:[X,W,Z,Y];
      const marker=(first,last)=>{
        const mid=[(first[0]+last[0])/2,(first[1]+last[1])/2];
        arrow(ctx,first[0]+.14*(last[0]-first[0]),first[1]+.14*(last[1]-first[1]),mid[0],mid[1],NEG,2.6,7);
      };
      marker(w0,w1); marker(y0,y1);
    }
    for (const [name,[x,y],z] of [["W",W,-1],["X",X,1],["Y",Y,1],["Z",Z,-1]]) {
      const fx=x+z*6, fy=y+z*7;
      circle(ctx,x,y,3.8,CARD,INK);
      label(ctx,name,fx,fy,INK,11,z<0?"right":"left",780);
    }

    box(ctx,261,58,181,127,"#f7f5ee",RULE,7);
    arrow(ctx,276,117,429,117,"#cfb9a8",1.3,6);
    line(ctx,[a,b],INK,3.2);
    circle(ctx,center[0],center[1],3,INK);
    circle(ctx,a[0],a[1],5,SAFE);
    circle(ctx,b[0],b[1],5,NEG);
    const sx=Math.sin(angle), sy=-Math.cos(angle);
    arrow(ctx,a[0],a[1],a[0]+21*sx,a[1]+21*sy,SAFE,1.8,5.4);
    arrow(ctx,b[0],b[1],b[0]-21*sx,b[1]-21*sy,NEG,1.8,5.4);
    label(ctx,"立體視圖",23,43,INK,16);
    label(ctx,"端視",275,43,INK,16);
    label(ctx,"WX",331,43,SAFE,13);
    label(ctx,"YZ",382,43,NEG,13);
    label(ctx,degree(state.angle),430,174,MUTED,13,"right");
  }

  function drawA1(ctx,state,view) {
    box(ctx,12,13,443,246,CARD);
    box(ctx,466,13,282,380,"#f1f5f3");
    drawGeneratorCoil(ctx,state,view);

    line(ctx,[[46,222],[190,222]],RULE,2);
    line(ctx,[[249,222],[421,222]],RULE,2);
    label(ctx,"Q",25,227,INK,16);
    label(ctx,"P",428,227,INK,16);
    const join=state.mode==="dc"?POS:SAFE;
    circle(ctx,196,222,7,state.closed?join:CARD,join);
    circle(ctx,243,222,7,state.closed?join:CARD,join);
    if (state.closed) {
      line(ctx,[[203,222],[236,222]],join,2);
      circle(ctx,220,222,12,view.loadPower>.01?"#f6cf78":CARD,join);
    }
    if (view.external) {
      const [from,to]=view.external>0?[87,143]:[143,87];
      arrow(ctx,from,222,to,222,NEG,2.7,8);
      arrow(ctx,from+206,222,to+206,222,NEG,2.7,8);
    }
    label(ctx,view.connection,220,247,MUTED,12,"center");

    subLabel(ctx,"I_圈",58,282,NEG,15);
    line(ctx,[[99,276],[124,276]],NEG,2);
    subLabel(ctx,"I_外",146,282,POS,15);
    line(ctx,[[186,276],[197,276]],POS,2);
    line(ctx,[[204,276],[215,276]],POS,2);
    label(ctx,"I / A",428,282,MUTED,12,"right");
    const plot={left:56,top:297,width:375,height:70,range:1,time:1/state.frequency};
    plotAxes(ctx,plot);
    const peak=state.closed?view.epsilonPeak/(state.coil+state.load):0;
    const inside=t=>peak*Math.cos(TAU*state.frequency*t);
    trace(ctx,plot,NEG,inside);
    trace(ctx,plot,POS,t=>state.mode==="dc"?Math.abs(inside(t)):inside(t),true);
    const x=plot.left+plot.width*(state.angle/360);
    line(ctx,[[x,plot.top],[x,plot.top+plot.height]],SAFE,1.5);
    circle(ctx,x,plot.top+plot.height/2-view.external*plot.height/(2*plot.range),4,CARD,POS);

    label(ctx,"瞬時讀數與頻率",484,41,INK,17);
    const electricFrequency=value=>value===null?"無電流":fixed(value,0)+" Hz";
    dataRows(ctx,485,729,66,23,[
      ["I_圈",signed(view.internal,4)+" A",NEG],["I_外",signed(view.external,4)+" A",POS],
      ["f_轉",fixed(state.frequency,0)+" Hz"],["f_圈",electricFrequency(view.insideFrequency)],
      ["f_外",electricFrequency(view.outsideFrequency)],["ε_圈",signed(view.epsilon,3)+" V"],
      ["τ_抗",signed(view.torque,5)+" N m",POS],["P_機",fixed(view.mechanical,3)+" W",SAFE],
      ["P_電",fixed(view.power,3)+" W",SAFE],["P_燈",fixed(view.loadPower,3)+" W"],
      ["P_圈",fixed(view.coilPower,3)+" W"],["v_WX",signed(view.speed,2)+" m/s"],
      ["v_YZ",signed(-view.speed,2)+" m/s"],
      ...(state.mode==="ac"?[["P\u0304_ac",fixed(view.averagePower,3)+" W"]]:[]),
    ]);
    label(ctx,"速度列為垂直磁場的帶號分量",729,385,MUTED,11,"right");
  }

  const a2Presets = {
    reference:{mode:"ac"},pulse:{mode:"dc"},double:{mode:"ac",frequency:50},
    turns:{mode:"dc",turns:45},half:{mode:"dc",frequency:12.5},
  };
  const a2State = () => ({...baseGenerator,mode:"ac",cursor:0,paused:true});

  function a2Preset(state,key) {
    const preset=a2Presets[key.startsWith("a2-")?key.slice(3):""];
    if (!preset) return false;
    restore(state,{...a2State(),...preset});
    return true;
  }

  function a2View(state) {
    const v=generator(state);
    const fExternal=state.frequency*(state.mode==="dc"?2:1);
    return {...v,mode:state.mode,core:state.core,field:state.field,turns:state.turns,area:state.area,
      frequency:state.frequency,fExternal,externalPeriod:1/fExternal,rotationPeriod:1/state.frequency,
      coil:state.coil,load:state.load,cursor:state.cursor,
      status:(state.mode==="ac"?"交流":"脈動直流")+"　峰值 "+fixed(v.currentPeak,4)+" A　外路週期 "+
        fixed(1000/fExternal,1)+" ms"};
  }

  function a2Controls(state,ui) {
    ui.group(ui.row(),"a2-mode","外路",[["ac","交流"],["dc","脈動直流"]],()=>state.mode,v=>{state.mode=v;freeze(state);});
    const first=sliderRow(ui), second=sliderRow(ui), third=sliderRow(ui);
    const units=(digits,unit)=>v=>fixed(v,digits)+(unit?" "+unit:"");
    for (const [row,key,title,bounds,format] of [
      [first,"field","磁場 B",[.05,.20,.01],units(2,"T")],
      [first,"turns","匝數 N",[15,60,1],units(0,"")],
      [second,"area","面積 A",[.010,.030,.001],units(3,"m²")],
      [second,"frequency","線圈轉頻",[12.5,50,2.5],units(1,"Hz")],
      [third,"coil","線圈電阻",[1,8,.5],units(1,"Ω")],
    ]) {
      ui.range(row,"a2-"+key,title,()=>bounds,()=>state[key],v=>{state[key]=v;freeze(state);},format);
    }
    ui.group(ui.row(),"a2-core","軟鐵心",[["off","關"],["on","開"]],()=>state.core?"on":"off",
      choice=>{state.core=choice==="on";freeze(state);});
    const presets=ui.row();
    for (const [key,name] of [["reference","交流基準"],["pulse","直流基準"],["double","例 6(c) 倍速"],
      ["turns","練習 1 加匝"],["half","練習 1 半速"]]) {
      ui.button(presets,"a2-preset-"+key,name,()=>a2Preset(state,"a2-"+key));
    }
    transport(ui,state,"a2",s=>{s.cursor=wrap(s.cursor+.005,.081);},a2State);
  }

  function a2Advance(state,elapsed) {
    state.cursor=wrap(state.cursor+Math.min(elapsed,50)*.000018,.08);
    return true;
  }

  function drawA2(ctx,state,view) {
    box(ctx,12,13,486,380,CARD);
    box(ctx,509,13,239,380,"#f1f5f3");
    const reference=generator(baseGenerator);
    const plot={left:58,top:89,width:419,height:238,
      range:Math.ceil(Math.max(reference.currentPeak,view.currentPeak)*2)/2,time:.08};
    const wave=(g,t)=>{
      const value=g.currentPeak*Math.sin(g.omega*t);
      return state.mode==="dc"?Math.abs(value):value;
    };
    label(ctx,"I / A",58,75,MUTED,13);
    label(ctx,"實線　目前",32,45,NEG,16);
    label(ctx,"虛線　原設定",177,45,POS,16);
    label(ctx,state.mode==="dc"?"脈動直流":"交流",470,45,INK,16,"right");
    plotAxes(ctx,plot);
    trace(ctx,plot,POS,t=>wave(reference,t),true);
    trace(ctx,plot,NEG,t=>wave(view,t));
    const x=plot.left+plot.width*state.cursor/plot.time;
    line(ctx,[[x,plot.top],[x,plot.top+plot.height]],SAFE,1.7);
    circle(ctx,x,plot.top+plot.height/2-wave(view,state.cursor)*plot.height/(2*plot.range),4,CARD,SAFE);
    label(ctx,"游標 "+fixed(1000*state.cursor,1)+" ms",31,381,SAFE,14);
    label(ctx,"回路負載為固定電阻",477,381,MUTED,14,"right");
    label(ctx,"峰值與週期",526,45,INK,17);
    dataRows(ctx,526,728,75,30,[
      ["ε_峰",fixed(view.epsilonPeak,3)+" V",NEG],["I_峰",fixed(view.currentPeak,4)+" A",NEG],
      ["R_圈",fixed(view.coil,1)+" Ω"],["R_負",fixed(view.load,1)+" Ω"],["R_總",fixed(view.resistance,1)+" Ω"],
      ["B_有效",fixed(view.effectiveField,3)+" T"],["T_轉",fixed(1000*view.rotationPeriod,1)+" ms"],
      ["T_外",fixed(1000*view.externalPeriod,1)+" ms",SAFE],
      ["I_基",fixed(reference.currentPeak,4)+" A",POS],["ε_基",fixed(reference.epsilonPeak,3)+" V",POS],
    ]);
  }

  // The foil is represented by nine independent rings. The long coil connects
  // the same flux samples in series, so the signed emfs add before current flows.
  const foilCentres=Array.from({length:9},(_,i)=>i*.02);
  const foilR=.006, foilMass=.050, foilStart=-.10, foilEnd=.23;
  const foilRange=.036, foilFlux=-.0015;
  const freeFallTime=Math.sqrt(2*(foilEnd-foilStart)/gravity);

  function foilRead(z,v,series) {
    const slopes=foilCentres.map(centre=>gradient(z-centre,foilRange,foilFlux));
    const emfs=slopes.map(grad=>-grad*v);
    const totalEmf=clean(sum(emfs));
    const currents=series?slopes.map(()=>totalEmf/(slopes.length*foilR)):emfs.map(e=>e/foilR);
    const force=sum(currents.map((i,n)=>i*slopes[n]));
    const power=sum(currents.map(i=>i*i*foilR));
    const centre=clamp(Math.round(z/.02),1,foilCentres.length-2);
    return {totalEmf,force,power,
      upper:currents[centre-1],lower:currents[centre+1],
      fluxUpper:linkage(z-foilCentres[centre-1],foilRange,foilFlux),
      fluxLower:linkage(z-foilCentres[centre+1],foilRange,foilFlux)};
  }

  function foilTrajectory(series) {
    const dt=.0002, samples=[[foilStart,0]];
    function rate(_t,[z,v]) {
      return [v,gravity+foilRead(z,v,series).force/foilMass];
    }
    for (let n=0;n<10000;n++) {
      const previous=samples[samples.length-1];
      const next=rk4(rate,n*dt,previous,dt);
      if (next[0]>=foilEnd) {
        const endStep=dt*(foilEnd-previous[0])/(next[0]-previous[0]);
        samples.push(rk4(rate,n*dt,previous,endStep));
        return {samples,dt,duration:n*dt+endStep};
      }
      samples.push(next);
    }
    throw new Error("鋁箔卷模型未能落至比較高度");
  }

  const ringL=1.5e-6, ringR=.001, ringMass=.006, coilAmplitude=5, ringOmega=TAU*50;
  const mutual0=.000100, mutualLength=.041, dcRise=.003;
  const ringDenominator=ringR**2+(ringOmega*ringL)**2;
  const liftAtBase=coilAmplitude**2*ringOmega**2*ringL*mutual0**2/(2*mutualLength*ringDenominator);
  const ringEquilibrium=.5*mutualLength*Math.log(liftAtBase/(ringMass*gravity));
  const ringMutual=z=>mutual0*Math.exp(-Math.max(0,z)/mutualLength);
  const driveDC=t=>coilAmplitude*(-Math.expm1(-t/dcRise));
  const forceDC=(t,z,i)=>-driveDC(t)*i*ringMutual(z)/mutualLength;

  function jumpTrajectory() {
    const dt=.0001, samples=[[0,0,0]];
    function rate(t,[z,v,i]) {
      const M=ringMutual(z), drive=driveDC(t);
      const rise=coilAmplitude*Math.exp(-t/dcRise)/dcRise;
      return [v,forceDC(t,z,i)/ringMass-gravity,(-ringR*i-M*rise+drive*M*v/mutualLength)/ringL];
    }
    let apex=0, landed=0;
    for (let n=0;n<3500;n++) {
      const t=n*dt, previous=samples[samples.length-1];
      if (previous[0]===0 && previous[1]===0) {
        const [i]=rk4((time,[current])=>[rate(time,[0,0,current])[2]],t,[previous[2]],dt);
        if (forceDC(t+dt,0,i)<=ringMass*gravity) {
          samples.push([0,0,i]);
          continue;
        }
      }
      const next=rk4(rate,t,previous,dt);
      if (next[0]<0 && next[1]<0) {
        if (apex>0 && !landed) landed=t+dt;
        next[0]=next[1]=0;
      }
      apex=Math.max(apex,next[0]);
      samples.push(next);
    }
    return {dt,samples,duration:(samples.length-1)*dt,apex,landed};
  }

  const foilPaths={foil:foilTrajectory(false),series:foilTrajectory(true)};
  const jumpPath=jumpTrajectory();

  function samplePath(path,t) {
    const position=t/path.dt, end=path.samples.length-1;
    const i=clamp(Math.floor(position),0,end);
    if (i>=end || t>=path.duration) return path.samples[end];
    return path.samples[i].map((q,k)=>q+(path.samples[i+1][k]-q)*(position-i));
  }

  const a3State = () => ({mode:"fall",fall:"foil",ring:"dc",heat:"pan",power:true,
    temperatures:[22,22],time:0,paused:true,mid:false,engaged:false});

  function startA3(state,playing) {
    state.time=0;
    state.mid=false;
    state.engaged=true;
    state.temperatures=[22,22];
    state.paused=!playing;
  }

  function a3Preset(state,key) {
    const recipes={foil:{}, "ring-dc":{mode:"ring",ring:"dc"}, "ring-ac":{mode:"ring",ring:"ac"},
      pan:{mode:"heat",heat:"pan"},seal:{mode:"heat",heat:"seal"}};
    const choice=recipes[key.startsWith("a3-")?key.slice(3):"-"];
    if (!choice) return false;
    restore(state,{...a3State(),...choice});
    return true;
  }

  function a3Limit(state) {
    if (state.mode==="fall") return state.fall==="free"?freeFallTime:foilPaths[state.fall].duration;
    if (state.mode==="ring") return state.ring==="dc"?jumpPath.duration:Infinity;
    return 40;
  }

  function a3Step(state,amount) {
    const max=a3Limit(state);
    const old=state.time;
    state.mid=false;
    state.engaged=true;
    state.time=Math.min(state.time+amount,max);
    if (state.mode==="heat") {
      const outside=22, loss=.28, power=state.power?4:0;
      const target=outside+power/loss;
      state.temperatures=state.temperatures.map((T,i)=>target+(T-target)*
        Math.exp(-loss*(state.time-old)/(i===0?8:2)));
    }
    if (state.time>=max) freeze(state);
  }

  function a3Controls(state,ui) {
    const mode=ui.row();
    ui.group(mode,"a3-mode","場景",[["fall","鋁箔卷"],["ring","跳環"],["heat","感應加熱"]],()=>state.mode,next=>{
      state.mode=next;startA3(state,false);
    });
    const fall=ui.row(), ring=ui.row(), heat=ui.row(), source=ui.row(), mid=ui.row();
    ui.group(fall,"a3-fall","下墜",[["foil","鋁箔卷"],["free","自由下墜"],["series","長線圈"]],()=>state.fall,v=>{
      state.fall=v;startA3(state,false);
    });
    ui.group(ring,"a3-ring","電源與環",[["dc","DC 跳環"],["ac","AC 懸浮"],["open","開口環"]],()=>state.ring,v=>{
      state.ring=v;startA3(state,false);
    });
    ui.group(heat,"a3-heat","物件",[["pan","鍋底"],["seal","密封蓋"]],()=>state.heat,v=>{
      state.heat=v;freeze(state);
    });
    ui.group(source,"a3-power","交流電源",[["on","接通"],["off","切斷"]],()=>state.power?"on":"off",v=>{
      state.power=v==="on";
    });
    const center=ui.button(mid,"a3-mid","正中定格",()=>{state.mid=true;state.engaged=true;freeze(state);});
    const trigger=ui.row();
    const start=ui.button(trigger,"a3-start","放開磁鐵",()=>startA3(state,!reduceAnimations));
    transport(ui,state,"a3",s=>a3Step(s,s.mode==="ring"?(s.ring==="dc"?.014:.087):s.mode==="fall"?.035:.5),
      a3State,()=>{if (state.mid || state.time>=a3Limit(state)) startA3(state,false);});
    ui.observe(()=>{
      for (const [row,kind] of [[fall,"fall"],[ring,"ring"],[heat,"heat"],[source,"heat"],[mid,"fall"]]) {
        row.toggleAttribute("data-model-hidden",state.mode!==kind);
      }
      center.disabled=state.fall==="free";
      center.setAttribute("aria-pressed",String(state.mid));
      start.textContent=state.mode==="fall"?"放開磁鐵／重播":state.mode==="ring"?"接通／重播":"由室溫開始";
    });
  }

  function a3Advance(state,dt) {
    const factor=state.mode==="fall"?.12:state.mode==="ring"?(state.ring==="dc"?.040:.34):1;
    a3Step(state,Math.min(dt,50)/1000*factor);
    return true;
  }

  function a3View(state) {
    if (state.mode==="fall") {
      const elapsed=Math.min(state.time,freeFallTime);
      const freeZ=Math.min(foilEnd,foilStart+.5*gravity*elapsed**2);
      const side=state.fall==="free"?[freeZ,gravity*elapsed]:samplePath(foilPaths[state.fall],state.time);
      const [z,v]=state.mid?[.08,.50]:side;
      const readings=state.fall==="free"?{force:0,totalEmf:0,upper:0,lower:0,power:0,fluxUpper:0,fluxLower:0}
        :foilRead(z,v,state.fall==="series");
      return {...readings,mode:state.mode,fall:state.fall,mid:state.mid,time:state.time,z,v,freeZ,
        tubeTime:foilPaths.foil.duration,freeTime:freeFallTime,
        status:state.mid
          ? (state.fall==="series"?"長線圈正中：兩側感生電動勢相消":"鋁箔卷正中：上環吸引，下環排斥，合力向上")
          : "同高度比較　鋁箔卷 "+fixed(foilPaths.foil.duration,3)+" s　自由下墜 "+fixed(freeFallTime,3)+" s"};
    }
    if (state.mode==="ring") {
      const time=state.time;
      if (state.ring==="dc") {
        const [z, ,i]=samplePath(jumpPath,time);
        return {mode:state.mode,ring:state.ring,time,z,i,force:forceDC(time,z,i),heat:i*i*ringR,
          apex:jumpPath.apex,landed:jumpPath.landed,
          status:time===0?"直流未接通　請選「接通／重播」":time<jumpPath.landed
            ?"剛接通：磁通量增加，鋁環上彈":"直流電流趨於穩定，鋁環落回支架"};
      }
      const settling=clamp(1-Math.exp(-3*time)*Math.cos(9*time),0,1.22);
      const z=state.ring==="open"?0:ringEquilibrium*settling;
      const M=ringMutual(z), phase=ringOmega*time;
      const real=-(ringOmega**2)*ringL*M*coilAmplitude/ringDenominator;
      const imaginary=-ringOmega*ringR*M*coilAmplitude/ringDenominator;
      const i=state.ring==="open"||time===0?0:real*Math.cos(phase)-imaginary*Math.sin(phase);
      const average=state.ring==="open"||time===0?0:liftAtBase*Math.exp(-2*z/mutualLength);
      return {mode:state.mode,ring:state.ring,time,z,i,force:average,
        heat:time===0||state.ring==="open"?0:(real**2+imaginary**2)*ringR/2,
        forceInstant:time===0?0:-coilAmplitude*Math.cos(phase)*i*M/mutualLength,
        equilibrium:ringEquilibrium,
        status:state.ring==="open"?"大迴路在開口中斷，只有弱小的局部渦流":
          time===0?"交流未接通　請選「接通／重播」":"交流磁場不斷變化　用週期平均斥力解釋懸浮"};
    }
    return {mode:state.mode,heat:state.heat,time:state.time,power:state.power&&state.engaged?4:0,
      temperatures:[...state.temperatures],
      status:state.heat==="pan"?"鍋底渦電流以焦耳熱加熱鍋及食物":"鋁箔受熱使薄膜部分熔化，冷卻後緊貼瓶口"};
  }

  function tubeScene(ctx,x,y,v,title,type) {
    label(ctx,title,x,43,INK,16,"center");
    if (type!=="free") {
      box(ctx,x-52,125,104,155,BLUE_WASH,"#b3c4c8",6);
      for (let j=0;j<9;j++) {
        const yy=127+j*18;
        line(ctx,[[x-47,yy],[x+47,yy]],type==="series"?NEG:RULE,type==="series"?1.7:1.1);
      }
    }
    box(ctx,x-23,y-24,46,24,NEG,null,4);
    box(ctx,x-23,y,46,24,POS,null,4);
    label(ctx,"S",x,y-7,CARD,15,"center");
    label(ctx,"N",x,y+17,CARD,15,"center");
    if (v>.01) arrow(ctx,x+64,y-15,x+64,y+15,INK,2.3,7);
  }

  function drawA3(ctx,state,view) {
    box(ctx,12,13,466,380,CARD);
    box(ctx,489,13,259,380,"#f1f5f3");
    if (view.mode==="fall") {
      const atZ=z=>88+(z-foilStart)*245/(foilEnd-foilStart);
      const timeLeft=state.mid?.192:state.time;
      const freePosition=Math.min(foilEnd,foilStart+.5*gravity*timeLeft**2);
      const isFree=state.fall==="free";
      tubeScene(ctx,108,atZ(freePosition),timeLeft,"自由下墜","free");
      const name=state.fall==="series"?"串聯長線圈":isFree?"鋁箔卷對照":"鋁箔卷";
      const z=isFree?samplePath(foilPaths.foil,state.time)[0]:view.z;
      const y=atZ(z);
      tubeScene(ctx,327,y,isFree?state.time:view.v,name,isFree?"foil":state.fall);
      if (state.fall==="foil") {
        const rows=[view.upper,view.lower];
        rows.forEach((i,n)=>{
          if (Math.abs(i)>.001) loopArrow(ctx,327,clamp(y+[ -37,37 ][n],67,358),39,11,i<0?1:-1,NEG);
        });
      }
      if (view.force<-.001) arrow(ctx,260,y+17,260,y-28,POS,2.7,8);
      line(ctx,[[29,365],[456,365]],RULE,1.4);
      label(ctx,"比較高度",243,384,MUTED,13,"center");
      label(ctx,"磁鐵 N 極向下",506,45,INK,16);
      dataRows(ctx,506,729,76,32,[
        ["Φ_上",signed(view.fluxUpper*1000,3)+" mWb"],["Φ_下",signed(view.fluxLower*1000,3)+" mWb"],
        ["I_上",signed(view.upper,3)+" A",NEG],["I_下",signed(view.lower,3)+" A",NEG],
        ["F_合",fixed(Math.abs(view.force),4)+" N"+(view.force<-.0001?" ↑":""),POS],
      ]);
      label(ctx,"俯視　正號為逆時針",508,253,MUTED,15);
      if (view.fall==="series") {
        label(ctx,"串聯感生電動勢",507,291,INK,15);
        label(ctx,emf(view.totalEmf),726,318,SAFE,17,"right");
      } else {
        label(ctx,"同高度到達時間",507,291,INK,15);
        label(ctx,fixed(view.tubeTime,3)+" s ／ "+fixed(view.freeTime,3)+" s",727,318,SAFE,15,"right");
      }
      return;
    }
    if (view.mode==="ring") {
      const y=172-clamp(view.z,0,.07)*1250;
      label(ctx,"鋁環與線圈",30,44,INK,17);
      box(ctx,208,115,64,202,"#b9c5c8","#748b94",4);
      box(ctx,163,244,155,83,"#ecd9b0","#977b49",7);
      for (let row=248;row<=316;row+=9) line(ctx,[[171,row],[311,row]],"#a86b40",2.5);
      box(ctx,124,326,234,19,"#dbe3e1","#9baeb1",4);
      ctx.beginPath();
      ctx.ellipse(240,y,79,21,0,view.ring==="open"?.32:0,view.ring==="open"?TAU-.32:TAU);
      ctx.lineWidth=9;
      ctx.strokeStyle="#8499a3";
      ctx.stroke();
      if (Math.abs(view.i)>.003) loopArrow(ctx,240,y,76,19,view.i<0?-1:1,NEG);
      if (view.ring==="open"&&view.time>0) loopArrow(ctx,310,y+8,9,4,1,NEG);
      if (view.force>.0001) arrow(ctx,346,y+22,346,y-24,POS,2.9,8);
      label(ctx,"鐵支架",29,260,MUTED,14);
      label(ctx,"1100 匝線圈",29,303,MUTED,14);
      label(ctx,view.ring==="dc"?"DC 源":view.ring==="ac"?"50 Hz AC 源":"開口環／交流",438,356,NEG,15,"right");
      label(ctx,view.ring==="ac"?"交流力取週期平均":"鋁環讀數",506,45,INK,16);
      dataRows(ctx,506,730,79,35,[
        ["I_環",signed(view.i,3)+" A",NEG],["F_環",fixed(view.force,5)+" N",POS],
        ["P_熱",fixed(view.heat,3)+" W",POS],
      ]);
      label(ctx,"環高度",507,204,INK,15);
      label(ctx,fixed(view.z*1000,1)+" mm",728,204,INK,15,"right");
      label(ctx,"經過時間",507,242,INK,15);
      label(ctx,fixed(view.time,3)+" s",728,242,INK,15,"right");
      label(ctx,view.ring==="dc"?"彈起後落回":view.ring==="ac"?"平均斥力平衡重量":"大迴路中斷",507,289,SAFE,16);
      return;
    }
    const hot=state.temperatures[state.heat==="pan"?0:1];
    const warming=view.power>0;
    label(ctx,state.heat==="pan"?"電磁爐與鍋底":"鋁箔密封蓋",30,49,INK,17);
    box(ctx,85,234,321,12,"#b1c3c5",null,5);
    box(ctx,122,271,250,27,"#ecd9b0","#977b49",6);
    for (let x=136;x<367;x+=13) line(ctx,[[x,273],[x,296]],"#a86b40",2);
    if (state.heat==="pan") {
      line(ctx,[[111,140],[135,213],[364,213],[388,140]],INK,4);
      box(ctx,135,199,229,20,hot>24?"#e6a372":"#9daeb6",INK,5);
    } else {
      box(ctx,177,193,141,25,hot>24?"#e6a372":"#9daeb6",INK,5);
      box(ctx,192,219,111,24,"#ead8a7",null,4);
    }
    if (warming) {
      const direction=Math.floor(view.time*5)%2?1:-1;
      loopArrow(ctx,247,195,58,13,direction,NEG);
      for (const x of [172,248,324]) arrow(ctx,x,267,x,225,POS,1.8,7);
    }
    label(ctx,"交變場及感生渦流（慢示意）",245,336,MUTED,15,"center");
    label(ctx,"同功率溫升對照",506,45,INK,16);
    dataRows(ctx,506,731,82,36,[
      ["T_鍋",fixed(view.temperatures[0],2)+" °C",NEG],["T_蓋",fixed(view.temperatures[1],2)+" °C",POS],
      ["P_熱",fixed(view.power,1)+" W",POS],
    ]);
    label(ctx,"加熱時間",506,212,INK,15);
    label(ctx,fixed(view.time,1)+" s",729,212,INK,15,"right");
    label(ctx,state.power?"交流電源接通設定":"交流電源切斷",506,263,SAFE,15);
    label(ctx,"示意熱容量",506,299,MUTED,15);
  }

  const solidGamma=1.35, slotGamma=.24, plateLength=.16, plateResistance=.012, fieldStrength=.20;
  const magnetMass=.12, cartMass=.18, cartStartSpeed=.80, cartDamping=.12, cartBorder=.12;
  const cartAlpha=cartDamping*(1/magnetMass+1/cartMass);
  const cartDuration=-Math.log1p(-cartAlpha*cartBorder/cartStartSpeed)/cartAlpha;
  const plateStops={enter:.17,inside:.50,exit:.76};
  const a4State=()=>({mode:"pendulum",detail:"rails",cd:"fixed",time:0,angle:28,
    speed:.30,railSpeed:.40,path:plateStops.enter,direction:1,polarity:-1,cartActive:false,paused:true});

  function a4Preset(state,key) {
    const name=key.startsWith("a4-")?key.slice(3):"";
    const options={
      pendulum:{}, "plate-enter":{mode:"plate",path:plateStops.enter},
      "plate-inside":{mode:"plate",path:plateStops.inside}, "plate-exit":{mode:"plate",path:plateStops.exit},
      "rails-fixed":{mode:"detail",detail:"rails",cd:"fixed"},
      "rails-equal":{mode:"detail",detail:"rails",cd:"equal"},cart:{mode:"detail",detail:"cart"},
    };
    if (!options[name]) return false;
    restore(state,{...a4State(),...options[name]});
    return true;
  }

  function a4Step(state,dt) {
    if (state.mode==="plate") {
      state.path=Math.min(1,state.path+dt*state.speed/.60);
      if (state.path>=1) freeze(state);
      return;
    }
    if (state.mode==="detail"&&state.detail==="cart") {
      state.cartActive=true;
      state.time=Math.min(cartDuration,state.time+dt);
      if (state.time>=cartDuration) freeze(state);
      return;
    }
    state.time+=dt;
    if (state.mode==="pendulum"&&state.time>=20) freeze(state);
    if (state.mode==="detail"&&state.time>=1) freeze(state);
  }

  function a4Controls(state,ui) {
    ui.group(ui.row(),"a4-mode","場景",[["pendulum","擺片"],["plate","金屬板／制動"],["detail","雙棒與小車"]],
      ()=>state.mode,mode=>{state.mode=mode;state.time=0;freeze(state);});
    const pendulum=ui.row(),plate=ui.row(),direction=ui.row(),positions=ui.row();
    const detail=ui.row(),rail=ui.row(),railSpeed=ui.row(),cart=ui.row();
    ui.range(pendulum,"a4-angle","兩擺片初始角",()=>[15,45,1],()=>state.angle,v=>{
      state.angle=v;state.time=0;freeze(state);
    },degree);
    ui.range(plate,"a4-speed","金屬板速度",()=>[.10,.80,.05],()=>state.speed,v=>{
      state.speed=v;freeze(state);
    },v=>fixed(v,2)+" m/s");
    ui.group(direction,"a4-direction","板移向",[["right","右"],["left","左"]],()=>state.direction===1?"right":"left",v=>{
      state.direction=v==="right"?1:-1;freeze(state);
    });
    ui.group(direction,"a4-field","磁場",[["into","入頁"],["out","出頁"]],()=>state.polarity===-1?"into":"out",v=>{
      state.polarity=v==="into"?-1:1;freeze(state);
    });
    const positionButtons=[];
    for (const [key,label] of [["enter","進場"],["inside","全在內"],["exit","離場"]]) {
      const control=ui.button(positions,"a4-plate-"+key,label,()=>{state.path=plateStops[key];freeze(state);});
      positionButtons.push([key,control]);
    }
    ui.group(detail,"a4-detail","對照",[["rails","滑軌雙棒"],["cart","DSE 銅板小車"]],()=>state.detail,v=>{
      state.detail=v;state.time=0;state.cartActive=false;freeze(state);
    });
    ui.group(rail,"a4-cd","CD",[["fixed","固定"],["equal","與 AB 同速"]],()=>state.cd,v=>{
      state.cd=v;state.time=0;freeze(state);
    });
    ui.range(railSpeed,"a4-rail-speed","AB 速度",()=>[.10,.80,.05],()=>state.railSpeed,v=>{
      state.railSpeed=v;freeze(state);
    },v=>fixed(v,2)+" m/s");
    ui.button(cart,"a4-cart-start","磁鐵突向左／重播",()=>{
      state.cartActive=true;state.time=0;state.paused=reduceAnimations;
    });
    transport(ui,state,"a4",s=>a4Step(s,s.mode==="pendulum"?.25:s.mode==="plate"?.13:s.detail==="cart"?.025:.16),
      a4State,()=>{
        if (state.mode==="plate"&&state.path>=1) state.path=0;
        if (state.mode==="pendulum"&&state.time>=20) state.time=0;
        if (state.mode==="detail"&&(state.time>= (state.detail==="cart"?cartDuration:1))) state.time=0;
        if (state.mode==="detail"&&state.detail==="cart") state.cartActive=true;
      });
    ui.observe(()=>{
      const showRail=state.mode==="detail"&&state.detail==="rails", showCart=state.mode==="detail"&&state.detail==="cart";
      for (const [row,visible] of [[pendulum,state.mode==="pendulum"],[plate,state.mode==="plate"],
        [direction,state.mode==="plate"],[positions,state.mode==="plate"],[detail,state.mode==="detail"],
        [rail,showRail],[railSpeed,showRail],[cart,showCart]]) row.toggleAttribute("data-model-hidden",!visible);
      for (const [key,button] of positionButtons) {
        button.setAttribute("aria-pressed",String(state.path===plateStops[key]));
      }
    });
  }

  function a4Advance(state,elapsed) {
    const factor=state.mode==="detail"&&state.detail==="cart"?.07:state.mode==="detail"?.4:1;
    a4Step(state,Math.min(elapsed,50)/1000*factor);
    return true;
  }

  function a4View(state) {
    if (state.mode==="pendulum") {
      const solid=Math.exp(-solidGamma*state.time),slotted=Math.exp(-slotGamma*state.time);
      return {mode:state.mode,time:state.time,angle:state.angle,solid,slotted,
        solidTime:Math.log(20)/solidGamma,slotTime:Math.log(20)/slotGamma,
        status:"同初始角 "+degree(state.angle)+"　實心鋁片 2.22 s、有縫鋁片 12.48 s 到 5% 振幅"};
    }
    if (state.mode==="plate") {
      const x=48+(state.direction===1?state.path:1-state.path)*343;
      const left=142,right=333,width=75;
      const atLeft=x<left&&x+width>left, atRight=x<right&&x+width>right;
      const inside=x>=left&&x+width<=right;
      const entering=state.direction===1?atLeft:atRight;
      const leaving=state.direction===1?atRight:atLeft;
      const phase=entering?1:leaving?-1:0;
      const B=fieldStrength*state.polarity;
      const e=-B*plateLength*state.speed*phase;
      const current=e/plateResistance;
      const force=clean(-state.direction*B**2*plateLength**2*state.speed*Math.abs(phase)/plateResistance);
      const name=entering?"進場":leaving?"離場":inside?"全板在勻強場內":"場外";
      return {mode:state.mode,x,left,right,width,phase,name,current,epsilon:e,force,inside,
        polarity:state.polarity,direction:state.direction,speed:state.speed,power:current**2*plateResistance,
        status:name+"　"+(phase?"渦流 "+(current>0?"逆時針":"順時針")+"　磁力向"+(force<0?"左":"右"):"通量不變　沒有渦電流")};
    }
    if (state.detail==="rails") {
      const ab=state.railSpeed,cd=state.cd==="fixed"?0:ab;
      const eAB=fieldStrength*.15*ab,eCD=fieldStrength*.15*cd;
      const combined=clean(eAB-eCD),current=combined/2;
      return {mode:state.mode,detail:state.detail,ab,cd,eAB,eCD,combined,current,force:-fieldStrength*.15*current,
        time:state.time,status:cd?"兩棒各有感生電動勢，繞迴路等大反向相消":"CD 固定　AB 的感生電流使磁力向左"};
    }
    const t=state.time,initialEnergy=.5*magnetMass*cartStartSpeed**2;
    const relative=cartStartSpeed*Math.exp(-cartAlpha*t);
    const centre=-magnetMass*cartStartSpeed/(magnetMass+cartMass);
    const vMagnet=centre-cartMass*relative/(magnetMass+cartMass);
    const vCart=centre+magnetMass*relative/(magnetMass+cartMass);
    const heat=cartDamping*cartStartSpeed**2*(-Math.expm1(-2*cartAlpha*t))/(2*cartAlpha);
    const carEnergy=.5*cartMass*vCart**2,magnetEnergy=.5*magnetMass*vMagnet**2;
    const crossing=state.cartActive&&t<cartDuration;
    return {mode:state.mode,detail:state.detail,time:t,crossing,
      vMagnet:state.cartActive?vMagnet:0,vCart,heat,carEnergy,magnetEnergy,initialEnergy,
      direction:crossing?"逆時針":"—",duration:cartDuration,
      status:!state.cartActive?"B 出頁。先畫渦流方向，再讓磁鐵突然向左":
        t===cartDuration?"磁鐵已拖動小車向左，損失的動能轉為銅板內能及小車動能":
          "磁鐵突向左，出頁磁通量減少，渦流逆時針，小車受磁力向左"};
  }

  function drawPendulum(ctx,x,angle,solid,time) {
    const pin=109,l=117,rotation=rad(angle);
    const dx=Math.sin(rotation)*l,dy=Math.cos(rotation)*l;
    fieldTexture(ctx,x-80,174,160,143,1);
    line(ctx,[[x-98,pin],[x+98,pin]],INK,3);
    circle(ctx,x,pin,5,INK);
    line(ctx,[[x,pin],[x+dx,pin+dy]],MUTED,3);
    ctx.save();
    ctx.translate(x+dx,pin+dy);
    ctx.rotate(-rotation);
    box(ctx,-31,-13,62,85,"#b4c6cd",INK,4);
    if (!solid) {
      for (const gap of [-15,0,15]) box(ctx,gap-2.5,30,5,44,CARD,null,0);
    }
    if (time>0 && Math.abs(angle)>.1) {
      if (solid) loopArrow(ctx,0,25,22,20,angle>0?1:-1);
      else for (const pocket of [-19,10]) loopArrow(ctx,pocket,20,6,10,angle>0?1:-1);
    }
    ctx.restore();
  }

  function drawA4(ctx,state,view) {
    box(ctx,12,13,468,380,CARD);
    box(ctx,491,13,257,380,"#f1f5f3");
    if (view.mode==="pendulum") {
      const sine=Math.cos(TAU*view.time/1.9);
      label(ctx,"實心鋁片",122,48,INK,16,"center");
      label(ctx,"有縫鋁片",368,48,INK,16,"center");
      drawPendulum(ctx,122,view.angle*view.solid*sine,true,view.time);
      drawPendulum(ctx,368,view.angle*view.slotted*sine,false,view.time);
      label(ctx,"出頁磁場　同角度釋放",246,361,MUTED,15,"center");
      label(ctx,"振幅包絡",509,45,INK,17);
      for (const [i,name,fraction,reference] of [
        [0,"實心",view.solid,view.solidTime],[1,"有縫",view.slotted,view.slotTime]
      ]) {
        const y=93+i*105;
        label(ctx,name,508,y,INK,15);
        label(ctx,fixed(fraction*100,1)+"%",730,y,NEG,15,"right");
        box(ctx,508,y+13,222,13,"#dce5e4",null,5);
        if (fraction>.001) box(ctx,508,y+13,222*fraction,13,NEG,null,5);
        label(ctx,"到 5%　"+fixed(reference,2)+" s",508,y+51,SAFE,15);
      }
      label(ctx,"時間 "+fixed(view.time,2)+" s",508,328,INK,17);
      return;
    }
    if (view.mode==="plate") {
      label(ctx,"金屬板穿過磁場",30,46,INK,17);
      fieldTexture(ctx,view.left,83,view.right-view.left,215,view.polarity);
      box(ctx,view.x,125,view.width,120,"#a2b7c5bb",INK,5);
      if (view.phase) {
        const leftOverlap=Math.max(view.x,view.left), rightOverlap=Math.min(view.x+view.width,view.right);
        loopArrow(ctx,(leftOverlap+rightOverlap)/2,176,Math.max(6,(rightOverlap-leftOverlap)*.42),32,
          view.current>0?-1:1,NEG);
        arrow(ctx,view.x+37,272,view.x+37+Math.sign(view.force)*30,272,POS,2.6,8);
      }
      arrow(ctx,205,320,205+68*view.direction,320,SAFE,3,9);
      label(ctx,"板移動方向",246,351,SAFE,15,"center");
      label(ctx,"磁場"+(view.polarity<0?"入頁":"出頁"),507,45,INK,16);
      dataRows(ctx,507,729,82,36,[
        ["I_渦",signed(view.current,3)+" A",NEG],["F_阻",fixed(Math.abs(view.force),4)+" N",POS],
        ["P_熱",fixed(view.power,4)+" W",SAFE],
      ]);
      label(ctx,"重疊通量",507,230,INK,15);
      label(ctx,view.phase===1?"量值增加":view.phase===-1?"量值減少":"維持",728,230,SAFE,15,"right");
      label(ctx,view.name,507,286,INK,18);
      label(ctx,view.speed.toFixed(2)+" m/s",728,286,INK,15,"right");
      return;
    }
    if (view.detail==="rails") {
      label(ctx,"平滑導軌　磁場入頁",30,46,INK,17);
      fieldTexture(ctx,42,76,408,235,-1);
      line(ctx,[[50,132],[435,132]],MUTED,4);
      line(ctx,[[50,244],[435,244]],MUTED,4);
      const a=134+view.time*39*view.ab/.8,d=313+view.time*39*view.cd/.8;
      for (const [x,top,bottom,speed] of [[a,"B","A",view.ab],[d,"D","C",view.cd]]) {
        box(ctx,x-8,116,16,145,"#b79355",INK,3);
        label(ctx,top,x,105,INK,16,"center");
        label(ctx,bottom,x,282,INK,16,"center");
        if (speed) arrow(ctx,x+8,185,x+54,185,SAFE,2.2,7);
      }
      if (view.current) {
        arrow(ctx,a-13,212,a-58,212,POS,2.5,8);
        arrow(ctx,a,221,a,154,NEG,2.4,7);
        arrow(ctx,d,154,d,221,NEG,2.4,7);
      }
      label(ctx,view.cd?"AB 與 CD 同向同速":"AB 右移，CD 固定",246,350,INK,15,"center");
      label(ctx,"兩棒及迴路",508,45,INK,16);
      dataRows(ctx,508,728,79,34,[
        ["v_AB",fixed(view.ab,2)+" m/s"],["v_CD",fixed(view.cd,2)+" m/s"],
        ["ε_AB",emf(view.eAB),NEG],["ε_CD",emf(view.eCD),NEG],
        ["ε_合",emf(view.combined),SAFE],["I",amp(view.current),NEG],
        ["F_阻",milliNewton(view.force),POS],
      ]);
      label(ctx,"迴路電流",508,339,MUTED,15);
      label(ctx,view.current?"順時針":"零",729,339,SAFE,15,"right");
      return;
    }
    label(ctx,"磁鐵突向左　磁場出頁",30,46,INK,17);
    const progress=view.time/view.duration;
    const fieldX=157-85*progress, vehicleX=253-15*progress;
    fieldTexture(ctx,fieldX,88,166,177,1);
    box(ctx,vehicleX,143,116,96,"#ceae72",INK,5);
    box(ctx,vehicleX-7,239,141,32,"#9bb4c2",INK,5);
    for (const x of [vehicleX+22,vehicleX+104]) circle(ctx,x,274,13,INK);
    if (view.crossing) {
      const rightOverlap=Math.min(fieldX+166,vehicleX+116);
      loopArrow(ctx,(vehicleX+rightOverlap)/2,189,Math.max(7,(rightOverlap-vehicleX)*.45),22,-1,NEG);
      arrow(ctx,fieldX+56,102,fieldX+9,102,POS,2.7,8);
    }
    if (view.vCart<0) arrow(ctx,vehicleX+90,298,vehicleX+28,298,SAFE,2.5,8);
    label(ctx,"銅板小車",vehicleX+51,323,INK,15,"center");
    label(ctx,"能量分配（mJ）",508,45,INK,17);
    label(ctx,"磁鐵動能",508,86,INK,15);
    label(ctx,fixed(1000*view.magnetEnergy,3),728,86,INK,15,"right");
    dataRows(ctx,508,729,121,38,[
      ["E_熱",fixed(1000*view.heat,3),POS],["E_車",fixed(1000*view.carEnergy,3),SAFE],
    ]);
    const relative=[view.magnetEnergy,view.heat,view.carEnergy].map(E=>E/view.initialEnergy);
    let x=508;
    for (const [i,color] of [NEG,POS,SAFE].entries()) {
      const width=222*relative[i];
      if (width>0) box(ctx,x,194,width,16,color,null,0);
      x+=width;
    }
    label(ctx,"合計 "+fixed(1000*view.initialEnergy,3)+" mJ",508,247,MUTED,14);
    label(ctx,"車速 "+signed(view.vCart,4)+" m/s",508,285,SAFE,15);
    label(ctx,"渦流 "+view.direction,508,323,NEG,15);
  }

  const MODELS = {
    a1: {animated:true,init:a1State,controls:a1Controls,view:a1View,draw:drawA1,preset:a1Preset,advance:a1Advance},
    a2: {animated:true,init:a2State,controls:a2Controls,view:a2View,draw:drawA2,preset:a2Preset,advance:a2Advance},
    a3: {animated:true,init:a3State,controls:a3Controls,view:a3View,draw:drawA3,preset:a3Preset,advance:a3Advance},
    a4: {animated:true,init:a4State,controls:a4Controls,view:a4View,draw:drawA4,preset:a4Preset,advance:a4Advance},
  };

  function mount() {
    const models=new Map();
    let active=null,suspended=false,focused=document.hasFocus(),request=0,last=0;

    function running() {
      return Boolean(active?.spec.animated && !active.state.paused && !suspended && focused
        && !document.hidden && !reduceAnimations);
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
      last=now;
      if (updateControls) draw(active);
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
    reducedMotion.addEventListener("change",event=>{reduceAnimations=event.matches;if (reduceAnimations) stop();sync();});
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
          reduced:reduceAnimations} : null;
      },
    };
  }

  window.OxfordMotion={mount};
})();
