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

  const a1Choices = [
    ["7a-approach","7a · 磁棒移近"],["7a-still","7a · 兩者靜止"],["7a-away","7a · 磁棒移離"],
    ["7a-coil-in","7a · 線圈移近"],["7a-coil-out","7a · 線圈移離"],["lenz","楞次定律 · 北極移近"],
    ["same","快測 1 · 同向同速"],["same-diff","快測 1 · 同向不同速"],["inward","快測 1 · 兩者相向"],
    ["withdraw","快測 1 · 磁棒移離"],["double","快測 1 · 同速相離 2v"],
    ["ex1a","例題 1(a) · 移近"],["ex1b","例題 1(b) · 正中"],["ex1c","例題 1(c) · 移離"],
    ["q2a","快測 2 Q1(a)"],["q2b","快測 2 Q1(b)"],["q2c","快測 2 Q1(c)"],["open","斷路對照"],
  ];
  const a1Presets = {
    "7a-approach":{}, "7a-still":{vm:0}, "7a-away":{vm:.20},
    "7a-coil-in":{moving:"coil",vm:0,vc:.20}, "7a-coil-out":{moving:"coil",vm:0,vc:-.20},
    lenz:{convention:"ends",xm:-.04,vm:.20,pole:1},
    same:{moving:"both",vm:-1,vc:-1,pole:1,meter:"resistor"},
    "same-diff":{moving:"both",vm:-1,vc:-2,pole:1,meter:"resistor"},
    inward:{moving:"both",vm:-1,vc:1,pole:1,meter:"resistor"},
    withdraw:{vm:.20,meter:"resistor"}, double:{moving:"both",vm:.20,vc:-.20,meter:"resistor"},
    ex1a:{meter:"resistor"}, ex1b:{xm:0,meter:"resistor"}, ex1c:{xm:-.04,meter:"resistor"},
    q2a:{convention:"quiz",xm:-.04,meter:"resistor"}, q2b:{convention:"quiz",xm:-.04,vm:.20,meter:"resistor"},
    q2c:{convention:"quiz",moving:"coil",xm:-.04,vm:0,vc:.20,meter:"resistor"},
    open:{meter:"open"},
  };

  function a1State(preset="7a-approach") {
    return {paused:true,preset,moving:"magnet",convention:"example",pole:-1,meter:"galvanometer",
      xm:.04,xc:0,vm:-.20,vc:0,turns:10,strength:1,...a1Presets[preset]};
  }

  function a1Preset(state, key) {
    const preset=key.replace(/^a1-/,"");
    if (!Object.hasOwn(a1Presets,preset)) return false;
    restore(state,a1State(preset));
    return true;
  }

  function a1View(s) {
    const vm=s.moving==="coil"?0:s.vm, vc=s.moving==="magnet"?0:s.vc;
    const d=s.xm-s.xc, relative=clean(vm-vc);
    const slope=gradient(d,.04,s.pole*.006*s.turns/10*s.strength);
    const axial=clean(-slope*relative), handedness=s.convention==="quiz"?-1:1;
    const terminal=clean(handedness*axial);
    const current=s.meter==="open"?0:axial/2;
    const force=clean(current*slope), work=clean(-force*relative);
    const leftName=s.convention==="quiz"?"P":"X", rightName=s.convention==="quiz"?"Q":"Y";
    const [left,right]=voltage(terminal,"高","低");
    const circuitLabel=s.meter==="open"?"開路":s.meter==="galvanometer"?"閉路 · 光束檢流計":"閉路 · 電阻器";
    const status=relative===0?"相對位置不變，感生電動勢為零。":
      !terminal?"磁棒在對稱中心一刻，磁通量變化率為零。":
      circuitLabel+"。"+(terminal>0?leftName:rightName)+" 電勢較高。"+(s.meter==="open"?"電流與抗衡力歸零。":"");
    return {model:"a1",...s,vm,vc,d,relative,axial,terminal,current,currentExternal:clean(handedness*current),force,work,
      leftName,rightName,left,right,circuitLabel,status,
      inducedPoles:current>0?["S","N"]:current<0?["N","S"]:["",""]};
  }

  function a1Advance(s,ms) {
    const time=Math.min(50,ms)*.00045;
    const xm=s.xm+(s.moving==="coil"?0:s.vm)*time;
    const xc=s.xc+(s.moving==="magnet"?0:s.vc)*time;
    s.xm=clamp(xm,-.21,.21);
    s.xc=clamp(xc,-.21,.21);
    if (xm!==s.xm || xc!==s.xc) freeze(s);
    return true;
  }

  function a1Controls(s,ui,canvas,change) {
    choice(ui,ui.row(),"a1-preset","原題預設",a1Choices,()=>s.preset,key=>a1Preset(s,key),change);
    ui.group(ui.row(),"a1-moving","移動物",[["magnet","磁棒"],["coil","線圈"],["both","兩者"]],()=>s.moving,key=>{s.moving=key;});
    ui.group(ui.row(),"a1-circuit","電路",[["galvanometer","接檢流計"],["resistor","接電阻器"],["open","斷路"]],()=>s.meter,key=>{s.meter=key;});
    const mag=ui.row();
    ui.button(mag,"a1-poles","對調 N／S",()=>{s.pole*=-1;});
    ui.button(mag,"a1-center","磁棒置於正中",()=>{s.xm=s.xc;freeze(s);});
    choice(ui,mag,"a1-turns","匝數",[["10","10 匝"],["20","20 匝"]],()=>s.turns,n=>{s.turns=Number(n);},change);
    choice(ui,mag,"a1-strength","磁場",[["1","基準"],["1.5","較強"]],()=>s.strength,n=>{s.strength=Number(n);},change);
    const positions=sliderRow(ui);
    range(ui,positions,"a1-xm","磁棒位置",[-.21,.21,.01],s,"xm",x=>signed(x)+" m");
    range(ui,positions,"a1-xc","線圈位置",[-.21,.21,.01],s,"xc",x=>signed(x)+" m");
    const speeds=sliderRow(ui);
    range(ui,speeds,"a1-vm","磁棒速度",[-2,2,.05],s,"vm",v=>signed(v)+" m/s");
    range(ui,speeds,"a1-vc","線圈速度",[-2,2,.05],s,"vc",v=>signed(v)+" m/s");
    ui.observe(()=>{
      document.getElementById("a1-vm").disabled=s.moving==="coil";
      document.getElementById("a1-vc").disabled=s.moving==="magnet";
    });
    transport(ui,s,"a1",state=>a1Advance(state,50),()=>a1State());
    let drag=null;
    function point(event) {
      const rect=canvas.getBoundingClientRect();
      return [(event.clientX-rect.left)*WIDTH/rect.width,(event.clientY-rect.top)*HEIGHT/rect.height];
    }
    canvas.addEventListener("pointerdown",event=>{
      const [x,y]=point(event);
      if (x<32 || x>440 || y<88 || y>237) return;
      const type=y<151?"magnet":"coil";
      freeze(s);
      s.moving=type;
      s.vm=s.vc=0;
      drag={pointer:event.pointerId,type,x,t:event.timeStamp};
      canvas.setPointerCapture(event.pointerId);
      change();
    });
    canvas.addEventListener("pointermove",event=>{
      if (drag?.pointer!==event.pointerId) return;
      const [x]=point(event), previous=drag.type==="magnet"?s.xm:s.xc;
      const next=clamp(previous+(x-drag.x)/700,-.21,.21);
      const speed=clamp((next-previous)/Math.max(.016,(event.timeStamp-drag.t)/1000),-2,2);
      if (drag.type==="magnet") {s.xm=next;s.vm=speed;}
      else {s.xc=next;s.vc=speed;}
      drag.x=x;
      drag.t=event.timeStamp;
      change();
    });
    for (const eventName of ["pointerup","pointercancel","lostpointercapture"]) {
      canvas.addEventListener(eventName,event=>{
        if (drag?.pointer!==event.pointerId) return;
        drag=null;
        s.vm=s.vc=0;
        change();
      });
    }
  }

  function magnet(ctx,x,y,half,pole) {
    box(ctx,x-half,y-17,2*half,34,"#fbede1",INK,4);
    ctx.fillStyle=pole>0?NEG:POS;
    ctx.fillRect(x-half+2,y-15,half-2,30);
    ctx.fillStyle=pole>0?POS:NEG;
    ctx.fillRect(x,y-15,half-2,30);
    label(ctx,pole>0?"S":"N",x-half/2,y+6,"white",18,"center");
    label(ctx,pole>0?"N":"S",x+half/2,y+6,"white",18,"center");
  }

  function drawA1(ctx,s,v) {
    box(ctx,12,12,449,382,CARD);
    box(ctx,472,12,276,382,"#f1f5f3");
    const xm=235+s.xm*700, xc=235+s.xc*700;
    label(ctx,"相對運動與電路",28,42,INK,20);
    label(ctx,"同一軸線展成兩排，可拖動磁棒或線圈",28,69,MUTED,15);
    line(ctx,[[51,118],[419,118]],RULE,2);
    line(ctx,[[51,188],[419,188]],RULE,2);
    ctx.save();
    ctx.setLineDash([4,5]);
    line(ctx,[[xm,137],[xm,176]],"#a8b8ad",1.5);
    ctx.restore();
    magnet(ctx,xm,118,41,s.pole);
    if (v.vm) arrow(ctx,xm-14*Math.sign(v.vm),87,xm+26*Math.sign(v.vm),87,NEG,2.5,7);
    if (v.force) arrow(ctx,xm-10*Math.sign(v.force),144,xm+28*Math.sign(v.force),144,POS,2.5,7);
    box(ctx,xc-52,167,104,42,"#e2e6e5",INK,10);
    for (let i=0;i<7;i++) {
      ctx.beginPath();
      ctx.ellipse(xc-43+i*14,188,7,22,0,0,TAU);
      ctx.strokeStyle=INK;
      ctx.lineWidth=1.8;
      ctx.stroke();
    }
    if (v.vc) arrow(ctx,xc-14*Math.sign(v.vc),153,xc+26*Math.sign(v.vc),153,NEG,2.5,7);
    if (v.current) {
      label(ctx,v.inducedPoles[0],xc-60,201,SAFE,15,"right");
      label(ctx,v.inducedPoles[1],xc+60,201,SAFE,15);
    }
    const ends=s.convention==="ends"?["X","Y"]:["P","Q"];
    const [lx,rx]=[xc-44,xc+44];
    line(ctx,[[lx,209],[lx,254],[xc-22,254]],INK,2.3);
    line(ctx,[[rx,209],[rx,254],[xc+22,254]],INK,2.3);
    label(ctx,ends[0],lx-10,232,INK,15,"right");
    label(ctx,ends[1],rx+10,232,INK,15);
    if (s.meter==="open") {
      circle(ctx,xc-22,254,3,CARD,INK);
      circle(ctx,xc+22,254,3,CARD,INK);
    } else if (s.meter==="resistor") {
      box(ctx,xc-23,246,46,16,CARD,INK,2);
    } else {
      circle(ctx,xc,254,22,CARD,INK);
      const deviation=clamp(v.currentExternal*20,-.85,.85);
      line(ctx,[[xc,260],[xc-18*Math.sin(deviation),260-18*Math.cos(deviation)]],NEG,2.5);
      label(ctx,"G",xc,282,MUTED,14,"center");
    }
    if (v.currentExternal) {
      const sign=Math.sign(v.currentExternal);
      arrow(ctx,xc-23*sign,296,xc+23*sign,296,NEG,2.7,8);
    }
    label(ctx,v.circuitLabel,235,325,INK,17,"center");
    label(ctx,v.terminal?v.leftName+" "+v.left+"　／　"+v.rightName+" "+v.right:"兩端電勢相同",235,353,SAFE,17,"center");
    label(ctx,"藍色表示運動／電流，紅色表示抗衡力",28,380,MUTED,14);
    dataRows(ctx,486,731,37,25,[
      ["x_磁",signed(s.xm)+" m"],["x_圈",signed(s.xc)+" m"],
      ["v_磁",signed(v.vm)+" m/s",NEG],["v_圈",signed(v.vc)+" m/s",NEG],
      ["v_相對",signed(v.relative)+" m/s",SAFE],
      ["ε",emf(v.terminal),POS],["B_感",v.current?vectorSign(v.current):"—",SAFE],
      ["I_感",amp(Math.abs(v.current)),NEG],["F_抗",milliNewton(v.force)+" "+vectorSign(v.force),POS],
      ["V_P",s.convention==="ends"?"—":v.left],["V_Q",s.convention==="ends"?"—":v.right],
      ["V_X",s.convention==="quiz"?"—":v.left],["V_Y",s.convention==="quiz"?"—":v.right],
      ["P_外",fixed(v.work*1000,3)+" mW",SAFE],
    ]);
  }

  const a2Choices=[
    ["7b","實驗 7b"],["ex3","例題 3"],["open","例題 3 · 斷路"],
    ["q3a","快測 3(a)"],["q3b","快測 3(b)"],["q3c","快測 3(c)"],["rotate","DSE 訓練 1"],
  ];
  const a2Presets={
    "7b":{geometry:"7b"}, ex3:{}, open:{closed:false}, q3a:{}, q3b:{geometry:"diagonal",fieldSign:1},
    q3c:{motion:"field"}, rotate:{mode:"rotate",fieldSign:1,length:.20,closed:false},
  };
  const hyp=Math.SQRT1_2;
  const rodGeometries={
    upright:{u:[0,1,0], v:[1,0,0]},
    diagonal:{u:[hyp,hyp,0],v:[hyp,-hyp,0]},
    "7b":{u:[1,0,0],v:[0,1,0]},
  };

  function a2State(key="ex3") {
    return {paused:true,preset:key,mode:"linear",geometry:"upright",motion:"cross",fieldSign:-1,field:.20,
            direction:1,speed:.4,length:.15,wire:"length",turns:1,closed:true,omega:4,angle:0,phase:0,...a2Presets[key]};
  }

  function a2Preset(s,value) {
    const key=value.replace(/^a2-/,"");
    if (!Object.hasOwn(a2Presets,key)) return false;
    restore(s,a2State(key));
    return true;
  }

  function a2View(s) {
    const b=s.field, onAxis=s.mode==="rotate";
    if (onAxis) {
      const e=clean(.5*s.fieldSign*b*s.direction*s.omega*s.length*s.length);
      const high=e>0?"Y":e<0?"X":"等勢";
      return {model:"a2",...s,emf:e,current:0,force:[0,0,0],high,bz:s.fieldSign*b,
        status:"繞 X 端旋轉。"+(high==="等勢"?"X、Y 等勢。":high+" 的電勢較高。")+"開路 I＝0、抗衡力 F＝0。"};
    }
    const geometry=rodGeometries[s.geometry], normal=s.motion==="field"?[s.fieldSign,0,0]:[0,0,s.fieldSign];
    const direction=s.motion==="field"?[1,0,0]:
      s.motion==="rod"?geometry.u:scaleVector(geometry.v,s.motion==="reverse"?-1:1);
    const velocity=scaleVector(direction,s.speed), field=scaleVector(normal,b);
    const effective=s.length*(s.wire==="turns"?s.turns:1);
    const e=clean(dot(cross(velocity,field),scaleVector(geometry.u,effective)));
    const current=s.closed?e/2:0;
    const force=cross(scaleVector(geometry.u,current*effective),field).map(clean);
    const high=e>0?"P":e<0?"Q":"等勢";
    return {model:"a2",...s,emf:e,current,force,normal,direction,high,bz:field[2],geometry,effective,
      vperp:Math.hypot(...cross(velocity,normal)),
      status:e===0?"兩端等勢，沒有感生電流。"+(s.motion==="field"?"移動方向沿磁場。":s.motion==="rod"?"動生電動勢在棒方向上的分量為零。":""):
        high+" 電勢較高。"+(s.closed?(e>0?"棒內 Q→P。":"棒內 P→Q。")+"磁力抗衡運動。":"電路斷開，I＝0。")};
  }

  function a2Advance(s,ms) {
    if (s.mode==="rotate") s.angle=wrap(s.angle+s.direction*s.omega*ms*.00026,TAU);
    else s.phase=wrap(s.phase+ms*.0027*s.speed,TAU);
    return true;
  }

  function a2Controls(s,ui,canvas,change) {
    ui.group(ui.row(),"a2-mode","模式",[["linear","直導體"],["rotate","繞 X 旋轉"]],
      ()=>s.mode,mode=>a2Preset(s,mode==="rotate"?"rotate":"ex3"));
    choice(ui,ui.row(),"a2-preset","原題預設",a2Choices,()=>s.preset,k=>a2Preset(s,k),change);
    const circuit=ui.row();
    ui.group(circuit,"a2-circuit","電路",[["closed","閉合"],["open","斷路"]],()=>s.closed?"closed":"open",k=>{s.closed=k==="closed";});
    const motion=choice(ui,circuit,"a2-motion","運動",[["cross","跨場"],["reverse","跨場反向"],["field","沿磁場"],["rod","沿導體"]],
      ()=>s.motion,k=>{s.motion=k;},change);
    ui.observe(()=>{
      circuit.hidden=s.mode==="rotate";
      const labels=s.geometry==="7b"?["上下切割","上下反向","前後沿場","左右沿線"]:["跨場","跨場反向","沿磁場","沿導體"];
      Array.from(motion.querySelector("select").options).forEach((option,i)=>{option.text=labels[i];});
    });
    const directions=ui.row();
    const flip=ui.button(directions,"a2-field-flip","反轉磁場",()=>{s.fieldSign*=-1;});
    const turn=ui.button(directions,"a2-turn-flip","反轉轉向",()=>{s.direction*=-1;});
    ui.observe(()=>{
      flip.textContent="反轉磁場 · "+(s.mode==="linear"&&s.motion==="field"?(s.fieldSign>0?"向右":"向左"):(s.fieldSign>0?"出頁":"入頁"));
      turn.hidden=s.mode!=="rotate";
    });
    const mult=ui.row();
    choice(ui,mult,"a2-length-kind","有效長度",[["length","直接用總有效長度"],["turns","每匝有效長度 × 匝數"]],
      ()=>s.wire,k=>{s.wire=k;},change);
    const turns=choice(ui,mult,"a2-turns","匝數",[["1","1"],["3","3"],["5","5"]],()=>s.turns,n=>{s.turns=Number(n);},change);
    ui.observe(()=>{mult.hidden=s.mode==="rotate";turns.querySelector("select").disabled=s.wire==="length";});
    const vars=sliderRow(ui);
    range(ui,vars,"a2-field","磁場強度 B",[0,.60,.01],s,"field",v=>fixed(v)+" T");
    range(ui,vars,"a2-length","有效長度 L",[.10,.40,.01],s,"length",v=>fixed(v)+" m");
    const speed=sliderRow(ui);
    range(ui,speed,"a2-speed","速率 v",[0,.80,.01],s,"speed",v=>fixed(v)+" m/s");
    range(ui,speed,"a2-omega","角速度",[1,8,.5],s,"omega",v=>fixed(v,1)+" rad/s");
    ui.observe(()=>{
      document.getElementById("a2-speed").closest(".range-slot").hidden=s.mode==="rotate";
      document.getElementById("a2-omega").closest(".range-slot").hidden=s.mode!=="rotate";
    });
    transport(ui,s,"a2",state=>{
      if (state.mode==="rotate") state.angle=wrap(state.angle+state.direction*rad(15),TAU);
      else state.phase=wrap(state.phase+.25,TAU);
    },()=>a2State());
  }

  function arrowVector(ctx,x,y,vector,length,color) {
    const [u,v,z]=vector, norm=Math.hypot(u,v);
    if (norm>0) arrow(ctx,x,y,x+u/norm*length,y-v/norm*length,color,2.8,8);
    else if (Math.abs(z)>0) axisSymbol(ctx,x,y,Math.sign(z),color,10);
  }

  function drawA2(ctx,s,v) {
    box(ctx,12,12,449,382,CARD);
    box(ctx,472,12,276,382,"#f1f5f3");
    const rotation=v.mode==="rotate";
    label(ctx,rotation?"繞 X 端旋轉｜開路":"導體在勻強磁場中移動",28,41,INK,20);
    const orientation=rotation||s.motion!=="field"?s.fieldSign:2*s.fieldSign;
    if (s.field) fieldTexture(ctx,48,67,376,247,orientation);
    else box(ctx,48,67,376,247,"#f1f5f3",RULE,8);
    if (rotation) {
      const x=236,y=181,len=65+s.length*260;
      const u=[-Math.cos(s.angle),-Math.sin(s.angle),0];
      const tip=[x+len*u[0],y-len*u[1]];
      const tangent=[-s.direction*u[1],s.direction*u[0],0];
      line(ctx,[[x,y],tip],INK,9);
      circle(ctx,x,y,8,SAFE,CARD);
      circle(ctx,...tip,6,POS,CARD);
      label(ctx,"X",x+14,y+6,INK,19);
      label(ctx,"Y",tip[0],tip[1]+(tip[1]>y?22:-13),INK,18,"center");
      arrowVector(ctx,...tip,tangent,43,NEG);
      label(ctx,"藍箭嘴是 Y 端的切線速度",28,348,NEG,16);
      label(ctx,"固定 B 及角速度，ε 的量值 ∝ L²",28,377,MUTED,16);
    } else {
      const [ux,uy]=v.geometry.u;
      const length=49+v.length*128;
      const shift=Math.sin(s.phase)*9;
      const x=242+v.direction[0]*shift,y=180-v.direction[1]*shift;
      const top=[x+ux*length,y-uy*length],bottom=[x-ux*length,y+uy*length];
      const left=[-uy,-ux];
      const lead=side=>[side[0]+left[0]*91,side[1]+left[1]*91];
      const tLead=lead(top), bLead=lead(bottom), midpoint=[(tLead[0]+bLead[0])/2,(tLead[1]+bLead[1])/2];
      if (s.closed) {
        line(ctx,[top,tLead,bLead,bottom],INK,2.3);
        box(ctx,midpoint[0]-(Math.abs(ux)*19+7),midpoint[1]-(Math.abs(uy)*19+7),
            (Math.abs(ux)*19+7)*2,(Math.abs(uy)*19+7)*2,CARD,INK,2);
      } else {
        for (const [anchor,end] of [[top,tLead],[bottom,bLead]]) {
          const open=[(anchor[0]+end[0])/2,(anchor[1]+end[1])/2];
          line(ctx,[anchor,open],INK,2.3);
          circle(ctx,...open,4,CARD,INK);
        }
      }
      line(ctx,[top,bottom],INK,8);
      label(ctx,"P",top[0]+10,top[1]-8,INK,18);
      label(ctx,"Q",bottom[0]+9,bottom[1]+19,INK,18);
      if (s.speed) arrowVector(ctx,x+26,y+8,v.direction,52,NEG);
      if (v.current) arrowVector(ctx,x-6*left[0],y-6*left[1],scaleVector(v.geometry.u,v.current),37,SAFE);
      if (Math.hypot(...v.force)) arrowVector(ctx,x-left[0]*32,y-left[1]*32,v.force,50,POS);
      label(ctx,"藍 v　青綠 I　磚紅 F",28,347,MUTED,16);
      label(ctx,Math.abs(orientation)===2?(s.fieldSign>0?"磁場向右":"磁場向左"):(s.fieldSign>0?"磁場出頁・":"磁場入頁 ×"),28,377,POS,16);
    }
    const [p,q]=voltage(rotation?0:v.emf,"高","低");
    const [yy,xx]=voltage(rotation?v.emf:0,"高","低");
    dataRows(ctx,487,731,43,29,[
      ["B_z",signed(v.bz)+" T",POS],
      ["v_垂",rotation?fixed(s.omega*s.length)+" m/s":fixed(v.vperp)+" m/s",NEG],
      ["L_場",fixed(rotation?s.length:v.effective)+" m"],
      ["N_匝",!rotation && s.wire==="turns"?String(s.turns):"—"],
      ["I_感",amp(Math.abs(v.current)),SAFE],
      ["F_抗",milliNewton(Math.hypot(...v.force)),POS],
      ["V_P",rotation?"—":p],["V_Q",rotation?"—":q],
      ["V_X",rotation?xx:"—"],["V_Y",rotation?yy:"—"],
      ["ε_XY",rotation?emf(v.emf):"—",POS],
      ["ε（P−Q）",rotation?"—":emf(v.emf),POS],
    ]);
  }

  const a3Choices=[
    ["enter","例題 2 · 線圈進場"],["inside","例題 2 · 全圈入場"],["exit","線圈離場"],
    ["q3a","快測 2 Q3(a)"],["q3b","快測 2 Q3(b)"],["q3c","快測 2 Q3(c) · 兩磁板"],
    ["wire-steady","例題 4 (1) · 穩定"],["wire-down","例題 4 (2) · X→Y 減"],
    ["wire-up","例題 4 (3) · Y→X 增"],["ac","DSE Q81 · 交變電流"],
  ];
  const a3Presets={
    enter:{},inside:{x:.10},exit:{x:.34},q3a:{direction:-1},q3b:{x:.10},q3c:{planes:true},
    "wire-steady":{mode:"wire",wire:"steady",source:-.8},
    "wire-down":{mode:"wire",wire:"down",source:1.2},
    "wire-up":{mode:"wire",wire:"up",source:-.4},
    ac:{mode:"wire",wire:"ac",source:0},
  };
  const WIRE_MUTUAL=.002, WIRE_AMPLITUDE=.8;
  const RECT_LENGTH=.12, RECT_HEIGHT=.08, FIELD_END=.40, TURNS=10, COIL_FIELD=.20;

  function a3State(key="enter") {
    return {paused:true,preset:key,mode:"rect",planes:false,x:-.06,direction:1,speed:.40,wire:"down",
            source:1.2,phase:0,frequency:2,...a3Presets[key]};
  }

  function a3Preset(s,value) {
    const key=value.replace(/^a3-/,"");
    if (!Object.hasOwn(a3Presets,key)) return false;
    restore(s,a3State(key));
    return true;
  }

  function a3View(s) {
    if (s.mode==="wire") {
      const isAC=s.wire==="ac";
      const limit=s.wire==="down"?.20:-2.00;
      const slope=isAC?TAU*s.frequency*WIRE_AMPLITUDE*Math.cos(s.phase):
        s.wire==="steady"||s.source<=limit?0:-.80;
      const wireCurrent=isAC?WIRE_AMPLITUDE*Math.sin(s.phase):s.source;
      const lambda=-WIRE_MUTUAL*wireCurrent;
      const e=clean(WIRE_MUTUAL*slope);
      const peak=isAC?TAU*s.frequency*WIRE_MUTUAL*WIRE_AMPLITUDE:Math.abs(e);
      return {model:"a3",...s,emf:e,lambda,slope,wireCurrent,peak,directionText:e>0?"逆時針":e<0?"順時針":"無感生電流",
        status:isAC?"電流振幅固定 0.80 A。"+fixed(s.frequency,1)+" Hz，感生電動勢峰值 "+fixed(peak*1000,2)+" mV。":
          e===0?"磁通量不變，線圈沒有感生電流。":(wireCurrent>0?"入頁磁通量減少":"出頁磁通量增加")+"，感生電流順時針。"};
    }
    const left=s.x, right=left+RECT_LENGTH, area=RECT_HEIGHT*Math.max(0,Math.min(FIELD_END,right)-Math.max(0,left));
    const edge=position=>position>1e-10 && position<FIELD_END-1e-10;
    const edgeBoundary=[left,right].some(position=>Math.abs(position)<1e-10||Math.abs(position-FIELD_END)<1e-10);
    const sample=s.direction*1e-7;
    const change=!(s.speed>0)?0:(Number(edge(right+sample))-Number(edge(left+sample)))*RECT_HEIGHT*s.speed*s.direction;
    const phi=-COIL_FIELD*area, e=clean(TURNS*COIL_FIELD*change);
    const directionText=e>0?(s.planes?"P→S→R→Q→P":"逆時針"):e<0?(s.planes?"P→Q→R→S→P":"順時針"):"無感生電流";
    const delta=change>0?"有效面積增加":change<0?"有效面積減少":"有效面積不變";
    return {model:"a3",...s,area,change,phi,lambda:TURNS*phi,emf:e,directionText,
      status:(edgeBoundary?"場區邊界，讀運動方向一側。":"")+delta+"，"+directionText+"。"};
  }

  function a3Advance(s, ms) {
    const time=Math.min(ms,50)*.00034;
    if (s.mode==="rect") {
      const next=s.x+s.direction*s.speed*time;
      s.x=clamp(next,-.17,.46);
      if (s.x!==next) freeze(s);
    } else if (s.wire==="ac") {
      s.phase=wrap(s.phase+time*TAU*s.frequency,TAU);
    } else if (s.wire==="steady") {
      freeze(s);
    } else {
      const floor=s.wire==="down"?.20:-2;
      s.source=Math.max(floor,s.source-.80*time);
      if (s.source===floor) freeze(s);
    }
    return true;
  }

  function a3Controls(s,ui,canvas,change) {
    ui.group(ui.row(),"a3-mode","模式",[["rect","線圈進出場"],["wire","長直導線"]],
      ()=>s.mode,key=>a3Preset(s,key==="wire"?"wire-down":"enter"));
    choice(ui,ui.row(),"a3-preset","原題預設",a3Choices,()=>s.preset,key=>a3Preset(s,key),change);
    const rectangles=ui.row(), rectVars=sliderRow(ui);
    ui.group(rectangles,"a3-direction","運動",[["1","向前"],["-1","反向"]],
      ()=>String(s.direction),key=>{s.direction=Number(key);});
    range(ui,rectVars,"a3-position","位置",[-.17,.46,.01],s,"x",x=>signed(x)+" m");
    range(ui,rectVars,"a3-speed","速率",[0,.80,.05],s,"speed",n=>fixed(n)+" m/s");
    const wires=ui.row(), wireVars=sliderRow(ui);
    ui.group(wires,"a3-wire","導線電流",[["steady","恆定"],["down","X→Y 減"],["up","Y→X 增"],["ac","交流"]],
      ()=>s.wire,key=>a3Preset(s,key==="ac"?"ac":"wire-"+key));
    range(ui,wireVars,"a3-frequency","交流頻率",[1,4,.25],s,"frequency",f=>fixed(f,2)+" Hz");
    ui.button(wireVars,"a3-phase-zero","回到同相位",()=>{s.phase=0;freeze(s);});
    ui.observe(()=>{
      const rectangle=s.mode==="rect";
      rectangles.hidden=rectVars.hidden=!rectangle;
      wires.hidden=rectangle;
      wireVars.hidden=rectangle||s.wire!=="ac";
    });
    transport(ui,s,"a3",state=>a3Advance(state,50),()=>a3State(),()=>{
      if (s.mode==="wire"&&s.wire!=="ac"&&s.wire!=="steady"&&s.source<=(s.wire==="down"?.20:-2)) a3Preset(s,s.preset);
    });
  }

  function loopArrow(ctx, points, sign, color=SAFE) {
    if (!sign) return;
    const [a,b]=sign>0?[points[0],points[1]]:[points[1],points[0]];
    arrow(ctx,a[0]+.2*(b[0]-a[0]),a[1]+.2*(b[1]-a[1]),
          a[0]+.77*(b[0]-a[0]),a[1]+.77*(b[1]-a[1]),color,3,8);
  }

  function drawA3(ctx,s,v) {
    box(ctx,12,12,449,382,CARD);
    box(ctx,472,12,276,382,"#f1f5f3");
    if (s.mode==="wire") {
      label(ctx,"長直導線 XY 旁的線圈 PQRS",29,42,INK,20);
      fieldTexture(ctx,95,122,274,192,-Math.sign(v.wireCurrent));
      line(ctx,[[66,95],[395,95]],INK,5);
      label(ctx,"X",59,85,INK,17);label(ctx,"Y",392,85,INK,17);
      if (v.wireCurrent) {
        const sign=Math.sign(v.wireCurrent);
        arrow(ctx,231-39*sign,95,231+39*sign,95,NEG,3.6,10);
      }
      box(ctx,141,153,187,123,"#fffefd8a",INK,3);
      for (const [key,x,y] of [["P",125,150],["Q",333,150],["R",333,286],["S",125,286]]) label(ctx,key,x,y,INK,15);
      loopArrow(ctx,[[141,276],[141,153]],-Math.sign(v.emf));
      label(ctx,"導線在上方，線圈包圍的外場隨電流改變",27,367,MUTED,15);
    } else if (s.planes) {
      label(ctx,"兩平板磁鐵之間的線圈",29,42,INK,20);
      box(ctx,72,119,50,206,WARM_WASH,POS,3);
      box(ctx,349,119,50,206,BLUE_WASH,NEG,3);
      label(ctx,"N",96,107,POS,19,"center");label(ctx,"S",373,107,NEG,19,"center");
      for (let y=145;y<=290;y+=29) arrow(ctx,122,y,348,y,"#bb9180",1.3,6);
      const y=128+clamp((s.x+.06)*260,-27,135);
      const [p,q,r,t]=[[205,y-28],[267,y+1],[267,y+86],[205,y+58]];
      line(ctx,[p,q,r,t,p],INK,3);
      for (const [key,[x,cy]] of [["P",p],["Q",q],["R",r],["S",t]]) label(ctx,key,x+(key==="P"||key==="S"?-21:8),cy-4,INK,16);
      if (s.speed) arrow(ctx,292,y+34,292,y+34+s.direction*38,NEG,3,8);
      loopArrow(ctx,[p,t],Math.sign(v.emf));
      label(ctx,"磁場由左側 N 極指向右側 S 極",28,369,POS,16);
    } else {
      label(ctx,"矩形線圈在勻強磁場邊界運動",29,42,INK,20);
      fieldTexture(ctx,123,99,208,204,-1);
      const x=123+s.x*520,w=RECT_LENGTH*520;
      const from=Math.max(x,123),to=Math.min(x+w,331);
      if (to>from) {
        ctx.fillStyle="#cbe3dd9c";
        ctx.fillRect(from,154,to-from,106);
      }
      const p=[x,154],q=[x+w,154],r=[x+w,260],t=[x,260];
      line(ctx,[p,q,r,t,p],INK,3);
      label(ctx,"P",x-10,145,INK,16);label(ctx,"Q",x+w+3,145,INK,16);
      label(ctx,"R",x+w+3,282,INK,16);label(ctx,"S",x-10,282,INK,16);
      loopArrow(ctx,[p,t],Math.sign(v.emf));
      if (s.speed) arrow(ctx,x+w/2-s.direction*17,320,x+w/2+s.direction*19,320,NEG,3,8);
      label(ctx,"青綠色表示線圈在磁場內的面積",28,369,SAFE,16);
    }
    const inWire=s.mode==="wire";
    label(ctx,inWire?"導線與磁通量":"位置與感生方向",486,41,INK,20);
    dataRows(ctx,486,731,75,29,[
      ["A_場",inWire?"固定":fixed(v.area*10000,1)+" cm²",SAFE],
      ["B_外",inWire?(v.wireCurrent>0?"入頁 ×":v.wireCurrent<0?"出頁・":"零"):(s.planes?"由 N 指向 S":"入頁 ×"),POS],
      ["B_感",v.emf>0?(s.planes?"抗衡入場":"出頁・"):v.emf<0?(s.planes?"抗衡出場":"入頁 ×"):"—",SAFE],
      ["Φ_單匝",inWire?"—":signed(v.phi*1000,3)+" mWb"],
      ["Λ_總",signed(v.lambda*1000,3)+" mWb"],
      ["I_線",inWire?signed(v.wireCurrent)+" A":"—",NEG],
      ["I_感",v.directionText,SAFE],
      ["I_0",inWire&&s.wire==="ac"?"0.80 A":"—",NEG],
      ["ε_峰",inWire&&s.wire==="ac"?fixed(1000*v.peak,2)+" mV":"—",POS],
      ["ε",emf(v.emf),POS],
    ]);
    label(ctx,inWire&&s.wire==="ac"?"頻率越高，斜率峰值越大":"變化的方向決定感生電流",486,380,MUTED,15);
  }

  const FALL_DT=.0002, FALL_MASS=.020, FALL_A=.090, FALL_LINKAGE=.074;
  const FALL_TOP=-.24, FALL_BOTTOM=.24, COIL_R=.60, LOAD_R=1.00, GRAVITY=9.81;
  const a4Choices=[
    ["sensor","原題 · N 極向下"],["reverse","(c)(i) · S 極向下"],
    ["double","(c)(ii) · 匝數加倍"],["load","(d) · 接 1 Ω 電阻器"],
  ];

  function halfWidth(points,sign,peak) {
    const hit=[];
    const limit=peak/2;
    for (let i=1;i<points.length;i++) {
      const before=points[i-1], after=points[i];
      const a=sign*before.emf, b=sign*after.emf;
      if ((a<limit && b>=limit)||(b<limit&&a>=limit)) {
        hit.push(before.t+(after.t-before.t)*(limit-a)/(b-a));
      }
    }
    return hit[1]-hit[0];
  }

  function simulateFall(mode) {
    const sign=mode==="reverse"?1:-1;
    const amplitude=sign*FALL_LINKAGE*(mode==="double"?2:1);
    const conductance=mode==="load"?1/(COIL_R+LOAD_R):0;
    const slope=z=>gradient(z,FALL_A,amplitude);
    function point(t,z,v) {
      const e=clean(-slope(z)*v), current=e*conductance;
      return {t,z,v,lambda:linkage(z,FALL_A,amplitude),emf:e,current,force:current*slope(z)};
    }
    const rate=(z,v)=>[v,GRAVITY-slope(z)**2*v*conductance/FALL_MASS];
    function rk(z,v,h) {
      const k1=rate(z,v),k2=rate(z+h*k1[0]/2,v+h*k1[1]/2);
      const k3=rate(z+h*k2[0]/2,v+h*k2[1]/2),k4=rate(z+h*k3[0],v+h*k3[1]);
      const change=k1.map((_,axis)=>h*(k1[axis]+2*k2[axis]+2*k3[axis]+k4[axis])/6);
      return [z+change[0],v+change[1]];
    }
    let t=0,z=FALL_TOP,v=0,heat=0,areaPos=0,areaNeg=0;
    const points=[point(t,z,v)];
    let positive=points[0],negative=points[0];
    for (let i=0;i<Math.round(3/FALL_DT)&&z<FALL_BOTTOM;i++) {
      let step=FALL_DT;
      let [nextZ,nextV]=rk(z,v,step);
      if (nextZ>=FALL_BOTTOM) {
        step*= (FALL_BOTTOM-z)/(nextZ-z);
        [,nextV]=rk(z,v,step);
        nextZ=FALL_BOTTOM;
      }
      t+=step;
      z=nextZ;
      v=nextV;
      const before=points.at(-1),after=point(t,z,v);
      heat+=step*(before.emf*before.current+after.emf*after.current)/2;
      areaPos+=step*(Math.max(0,before.emf)+Math.max(0,after.emf))/2;
      areaNeg+=step*(Math.min(0,before.emf)+Math.min(0,after.emf))/2;
      if (after.emf>positive.emf) positive=after;
      if (after.emf<negative.emf) negative=after;
      points.push({...after,heat});
    }
    points[0].heat=0;
    return {points,positive,negative,areaPos,areaNeg,finish:t,
      halfPositive:halfWidth(points,1,positive.emf),halfNegative:halfWidth(points,-1,-negative.emf)};
  }

  const FALL=new Map(a4Choices.map(([mode])=>[mode,simulateFall(mode)]));

  function interpolateFall(profile, axis, at) {
    const points=profile.points;
    if (at<=points[0][axis]) return points[0];
    if (at>=points.at(-1)[axis]) return points.at(-1);
    let lo=0,hi=points.length-1;
    while (hi-lo>1) {
      const mid=(lo+hi)>>1;
      if (points[mid][axis]<=at) lo=mid;
      else hi=mid;
    }
    const a=points[lo],b=points[hi];
    const f=(at-a[axis])/(b[axis]-a[axis]);
    return Object.fromEntries(Object.keys(a).map(key=>[key,a[key]+f*(b[key]-a[key])]));
  }

  function a4State() {
    return {paused:true,mode:"sensor",time:0,speed:.5};
  }

  function a4Preset(s,value) {
    const mode=value.replace(/^a4-/,"");
    if (!FALL.has(mode)) return false;
    const position=interpolateFall(FALL.get(s.mode),"t",s.time).z;
    s.time=interpolateFall(FALL.get(mode),"z",position).t;
    s.mode=mode;
    freeze(s);
    return true;
  }

  function a4View(s) {
    const profile=FALL.get(s.mode), now=interpolateFall(profile,"t",s.time);
    const {positive,negative,areaPos,areaNeg,finish,halfPositive,halfNegative}=profile;
    const ref=interpolateFall(FALL.get("sensor"),"t",s.time);
    const loaded=s.mode==="load";
    const status=loaded?"1 Ω 負載到同高度需 "+fixed(finish,3)+" s，感應器 "+fixed(FALL.get("sensor").finish,3)+" s。":
      "正、負半高寬 "+fixed(1000*halfPositive,2)+"／"+fixed(1000*halfNegative,2)+" ms。"+(s.mode==="reverse"?"S 極向下。":s.mode==="double"?"匝數加倍。":"高輸入阻抗感應器。");
    return {model:"a4",...s,...now,loaded,refZ:ref.z,refFinish:FALL.get("sensor").finish,
      posPeak:positive.emf,negPeak:negative.emf,halfPositive,halfNegative,areaPos,areaNeg,finish,status};
  }

  function a4Advance(s,ms) {
    const end=FALL.get(s.mode).finish;
    s.time=Math.min(end,s.time+Math.min(ms,50)*s.speed*.00029);
    if (s.time===end) freeze(s);
    return true;
  }

  function a4Controls(s,ui,canvas,change) {
    choice(ui,ui.row(),"a4-preset","例題 5",a4Choices,()=>s.mode,key=>a4Preset(s,key),change);
    ui.group(ui.row(),"a4-speed","播放速度",[["1","1×"],["0.5","½×"],["0.25","¼×"]],
      ()=>String(s.speed),key=>{s.speed=Number(key);});
    const sliders=sliderRow(ui);
    ui.range(sliders,"a4-time","時間游標",()=>[0,100,1],()=>100*s.time/FALL.get(s.mode).finish,n=>{
      s.time=n/100*FALL.get(s.mode).finish;
      freeze(s);
    },()=>fixed(s.time,3)+" s");
    const moments=ui.row();
    for (const [key,caption] of [["positive","正峰"],["negative","負峰"],["finish","到達線"]]) {
      ui.button(moments,"a4-"+key,caption,()=>{
        const profile=FALL.get(s.mode);
        s.time=key==="finish"?profile.finish:profile[key].t;
        freeze(s);
      });
    }
    transport(ui,s,"a4",state=>{
      const end=FALL.get(state.mode).finish;
      state.time=Math.min(end,state.time+.012);
    },a4State,()=>{if (s.time>=FALL.get(s.mode).finish) s.time=0;});
  }

  function drawFallMagnet(ctx,x,y,reverse,outline) {
    if (outline) {
      ctx.save();
      ctx.setLineDash([4,3]);
      box(ctx,x-11,y-23,22,46,"#ffffff00",NEG,3);
      ctx.restore();
      return;
    }
    box(ctx,x-11,y-23,22,46,CARD,INK,3);
    ctx.fillStyle=reverse?POS:NEG;
    ctx.fillRect(x-9,y-21,18,21);
    ctx.fillStyle=reverse?NEG:POS;
    ctx.fillRect(x-9,y,18,21);
    label(ctx,reverse?"N":"S",x,y-5,"white",12,"center");
    label(ctx,reverse?"S":"N",x,y+16,"white",12,"center");
  }

  function drawA4(ctx,s,v) {
    box(ctx,12,12,244,268,CARD);
    box(ctx,267,12,481,268,CARD);
    box(ctx,12,289,736,105,"#f1f5f3");
    const yOf=z=>85+(z-FALL_TOP)/(FALL_BOTTOM-FALL_TOP)*143;
    label(ctx,"磁棒下墜",27,41,INK,20);
    box(ctx,64,61,80,192,"#e7eef03f","#9cb5be",4);
    const y=yOf(v.z);
    const coilY=yOf(0), last=yOf(FALL_BOTTOM);
    line(ctx,[[42,last],[239,last]],RULE,1.5);
    label(ctx,"同高度",185,last-6,MUTED,13);
    for (let i=0;i<4;i++) {
      ctx.beginPath();ctx.ellipse(103,coilY+i*5,49,8,0,0,TAU);
      ctx.strokeStyle=SAFE;ctx.lineWidth=1.7;ctx.stroke();
    }
    if (v.loaded) drawFallMagnet(ctx,133,yOf(v.refZ),false,true);
    drawFallMagnet(ctx,102,y,s.mode==="reverse",false);
    if (v.v>0) arrow(ctx,179,y-11,179,Math.min(254,y+24),NEG,2.5,7);
    if (v.loaded && v.force < -1e-7) arrow(ctx,54,y+9,54,y-23,POS,3,8);
    const tendency=v.emf>0?"上端 N":v.emf<0?"下端 N":"";
    if (tendency) label(ctx,(v.loaded?"感生磁極 ":"假設閉路，")+tendency,28,270,SAFE,14);

    const profile=FALL.get(s.mode);
    const maximum=FALL.get("load").finish;
    const gx=t=>314+410*t/maximum, gy=e=>136-e*22;
    label(ctx,"感生電動勢 ε（V）",284,36,INK,17);
    for (const value of [-3,-2,-1,0,1,2,3]) {
      line(ctx,[[314,gy(value)],[724,gy(value)]],value===0?"#a8bdbc":"#e1e8e3",value===0?1.6:1);
      if (value===-3||value===0||value===3) label(ctx,fixed(value,0),301,gy(value)+4,MUTED,13,"right");
    }
    line(ctx,[[314,53],[314,214],[724,214]],RULE,1.8);
    label(ctx,"0",314,233,MUTED,13,"center");
    label(ctx,"0.20",gx(.20),233,MUTED,13,"center");
    label(ctx,"0.40",gx(.40),233,MUTED,13,"center");
    label(ctx,"時間（s）",721,254,MUTED,14,"right");

    const trace=points=>points.filter((_,i)=>i%6===0||i===points.length-1).map(n=>[gx(n.t),gy(n.emf)]);
    if (v.loaded) {
      ctx.save();
      ctx.setLineDash([5,4]);
      line(ctx,trace(FALL.get("sensor").points),MUTED,1.6);
      ctx.restore();
      label(ctx,"虛線表示感應器接法",316,253,MUTED,13);
    }
    for (const [sign,paint] of [[1,"#edc3aa7b"],[-1,"#b9d7d575"]]) {
      const points=trace(profile.points);
      ctx.beginPath();
      ctx.moveTo(points[0][0],gy(0));
      for (const [x,y] of points) ctx.lineTo(x,sign>0?Math.min(gy(0),y):Math.max(gy(0),y));
      ctx.lineTo(points.at(-1)[0],gy(0));
      ctx.closePath();
      ctx.fillStyle=paint;
      ctx.fill();
    }
    line(ctx,trace(profile.points),POS,2.4);
    line(ctx,[[gx(v.t),54],[gx(v.t),213]],SAFE,1.6);
    circle(ctx,gx(v.t),gy(v.emf),4.5,SAFE,CARD);
    label(ctx,"有號面積 "+signed(v.areaPos,4)+"／"+signed(v.areaNeg,4)+" V·s",316,272,SAFE,13);
    const columns=[
      [["z_磁",signed(v.z,3)+" m"],["v_下",fixed(v.v,2)+" m/s"],["Λ_總",signed(v.lambda,4)+" Wb"]],
      [["ε_正",signed(v.posPeak,3)+" V",POS],["ε_負",signed(v.negPeak,3)+" V",POS],["I_感",amp(Math.abs(v.current)),NEG]],
      [["F_抗",milliNewton(v.force),POS],["R_圈","0.60 Ω"],["R_負載",v.loaded?"1.00 Ω":"高阻抗"]],
      [["R_總",v.loaded?"1.60 Ω":"極大"],["t_同高度",fixed(v.finish,3)+" s",SAFE],["W_焦耳",fixed(v.heat,4)+" J",SAFE]],
    ];
    columns.forEach((rows,i)=>dataRows(ctx,22+i*182,191+i*182,316,27,rows));
  }

  const MODELS = {
    a1: {animated:true,init:() => a1State(),controls:a1Controls,view:a1View,draw:drawA1,preset:a1Preset,advance:a1Advance},
    a2: {animated:true,init:() => a2State(),controls:a2Controls,view:a2View,draw:drawA2,preset:a2Preset,advance:a2Advance},
    a3: {animated:true,init:() => a3State(),controls:a3Controls,view:a3View,draw:drawA3,preset:a3Preset,advance:a3Advance},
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
