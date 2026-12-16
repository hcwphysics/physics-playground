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

  const ticks = (min,max) => () => [min,max,1];
  const number = value => String(Number(value.toPrecision(4)));
  const unit = (value,name) => number(value)+" "+name;
  const parallel = (...resistances) => 1 / resistances.reduce((sum,r)=>sum+1/r,0);

  function sheetPanel(ctx,x,width,title,fill=CARD) {
    box(ctx,x,12,width,326,fill);
    label(ctx,title,x+15,42,INK,21);
    line(ctx,[[x+15,55],[x+width-15,55]],RULE,1.2);
  }

  function banner(ctx,first,second="",paint=SAFE,fill=GREEN_WASH) {
    box(ctx,12,350,736,44,fill,null,7);
    label(ctx,first,26,378,paint,17);
    if (second) label(ctx,second,733,378,paint,17,"right");
  }

  function readout(ctx,name,value,left,right,y,paint=INK,size=18) {
    subLabel(ctx,name,left,y,MUTED,size);
    label(ctx,value,right,y,paint,size,"right");
  }

  function playButton(ui,row,key,state,action,enabled=()=>true) {
    const button=ui.button(row,key+"-play","播放",action);
    ui.observe(()=>{
      button.textContent=state.paused?"播放":"暫停";
      button.disabled=reducedMotion.matches || !enabled();
      button.setAttribute("aria-pressed",String(!state.paused));
    });
  }

  function clockStep(state,elapsed,interval,change) {
    state.elapsed += elapsed;
    if (state.elapsed<interval) return false;
    state.elapsed%=interval;
    change();
    return true;
  }

  function cell(ctx,left,right,y,volts) {
    const center=(left+right)/2;
    line(ctx,[[left,y],[center-7,y]],INK,2.3);
    line(ctx,[[center+7,y],[right,y]],INK,2.3);
    line(ctx,[[center-7,y-16],[center-7,y+16]],INK,2.6);
    line(ctx,[[center+7,y-9],[center+7,y+9]],INK,2.6);
    label(ctx,unit(volts,"V"),center,y-23,INK,17,"center");
  }

  function bulbSymbol(ctx,x,y,r,power) {
    const intensity=power/(power+3);
    if (power>0) {
      const glow=ctx.createRadialGradient(x,y,r*.3,x,y,r*1.66);
      glow.addColorStop(0,"rgba(255,190,73,"+intensity+")");
      glow.addColorStop(1,"rgba(255,190,73,0)");
      circle(ctx,x,y,r*1.66,glow);
    }
    const fill="rgb("+Math.round(240+15*intensity)+","+Math.round(241-17*intensity)+","
      +Math.round(236-86*intensity)+")";
    circle(ctx,x,y,r,fill,INK);
    const d=r*.55;
    line(ctx,[[x-d,y-d],[x+d,y+d]],INK,1.6);
    line(ctx,[[x-d,y+d],[x+d,y-d]],INK,1.6);
  }

  function meter(ctx,x,y,mark,name=null) {
    circle(ctx,x,y,15,CARD,INK);
    label(ctx,mark,x,y+5,INK,16,"center");
    if (name) subLabel(ctx,name,x-23,y-25,MUTED,15,"center");
  }

  function flow(ctx,x1,y1,x2,y2,phase,current,paint=NEG) {
    if (current<=0) return;
    const distance=Math.hypot(x2-x1,y2-y1);
    const dx=(x2-x1)/distance, dy=(y2-y1)/distance;
    const offset=6+phase*Math.max(0,distance-12);
    const x=x1+offset*dx, y=y1+offset*dy;
    arrow(ctx,x-dx*7,y-dy*7,x+dx*6,y+dy*6,paint,2.5,7);
  }

  // A1 · one controller for the four confirmed meter connections.
  const shortPresets={
    lesson:{name:"課文｜R 與燈泡",voltage:6,paired:false,meter:"none",lamps:true},
    exercise:{name:"練習 1 Q1｜A₁ 與 A₂",voltage:12,paired:true,meter:"none",lamps:true},
    "quiz-a":{name:"快測 1(a)｜V 量右電阻",voltage:6,paired:false,meter:"branch",lamps:false},
    "quiz-b":{name:"快測 1(b)｜V 量整組",voltage:6,paired:false,meter:"supply",lamps:false},
  };
  const a1Initial=()=>({preset:"lesson",closed:false,phase:0,paused:true});

  function setShortPreset(state,preset) {
    Object.assign(state,a1Initial(),{preset});
  }

  function a1View(state) {
    const setup=shortPresets[state.preset];
    const r=state.closed?4:6;
    const total=setup.voltage/r;
    const branch=state.closed?0:total;
    const bypass=state.closed?total:0;
    const vb=branch*2;
    const voltmeter=setup.meter==="supply"?setup.voltage:vb;
    return {...setup,preset:state.preset,closed:state.closed,phase:state.phase,r,total,branch,bypass,vb,
      voltmeter,status:(state.closed?"開關閉合":"開關斷開")+"，幹線 "+unit(total,"A")+"，被旁路件 "
        +unit(branch,"A")+"、"+unit(vb,"V")+(setup.meter==="none"?"":"，伏特計 "+unit(voltmeter,"V"))};
  }

  function a1Controls(state,ui) {
    const presets=ui.row();
    ui.group(presets,"a1","電路",[["lesson","課文 R ＋ 燈泡"],["exercise","練習 1 Q1"],
      ["quiz-a","快測 1(a)"],["quiz-b","快測 1(b)"]],()=>state.preset,preset=>setShortPreset(state,preset));
    const switchRow=ui.row();
    ui.group(switchRow,"a1-switch","開關",[["open","斷開"],["closed","閉合旁路"]],
      ()=>state.closed?"closed":"open",position=>{state.closed=position==="closed";state.paused=true;});
    const actions=ui.row();
    playButton(ui,actions,"a1",state,()=>{state.paused=!state.paused;});
    ui.button(actions,"a1-step","步進",()=>{state.phase=(state.phase+1/12)%1;state.paused=true;});
    ui.button(actions,"a1-reset","重設",()=>Object.assign(state,a1Initial()));
  }

  function shortCircuit(ctx,view) {
    const left=49,right=405,top=105,base=236,x0=169,x1=351;
    cell(ctx,left,right,top,view.voltage);
    line(ctx,[[left,top],[left,base],[right,base],[right,top]],INK,2.3);
    line(ctx,[[x0,base],[x0,170],[247,170]],view.closed?SAFE:INK,2.2);
    line(ctx,[[278,170],[x1,170],[x1,base]],view.closed?SAFE:INK,2.2);
    line(ctx,[[247,170],view.closed?[278,170]:[273,157]],view.closed?SAFE:INK,2.5);
    circle(ctx,247,170,3.4,CARD,INK);
    circle(ctx,278,170,3.4,CARD,INK);
    circle(ctx,x0,base,3.9,INK);
    circle(ctx,x1,base,3.9,INK);

    if (view.lamps) {
      const mainX=107;
      if (view.paired) bulbSymbol(ctx,mainX,base,17,view.total**2*4);
      else box(ctx,mainX-23,base-10,46,20,CARD,INK,1);
      bulbSymbol(ctx,view.paired?228:255,base,17,view.vb*view.branch);
    } else {
      box(ctx,84,base-10,46,20,CARD,INK,1);
      box(ctx,232,base-10,46,20,CARD,INK,1);
    }
    label(ctx,view.preset==="lesson"?"R · 4 Ω":"4 Ω",107,205,MUTED,16,"center");
    if (view.preset==="lesson") subLabel(ctx,"R_B · 2 Ω",255,213,MUTED,16,"center");
    else label(ctx,"2 Ω",view.paired?228:255,213,MUTED,16,"center");
    label(ctx,view.closed?"旁路接通":"旁路斷開",329,141,view.closed?SAFE:MUTED,15,"center");

    if (view.paired) {
      meter(ctx,298,base,"A","A_1");
      meter(ctx,right,144,"A","A_2");
    } else if (view.meter!=="none") {
      meter(ctx,113,top,"A");
      const starts=view.meter==="branch"?[x0,x1]:[left,right];
      line(ctx,[[starts[0],base],[starts[0],295],[starts[1],295],[starts[1],base]],NEG,1.9);
      meter(ctx,(starts[0]+starts[1])/2,295,"V");
    }
    flow(ctx,left,top+18,left,base-17,view.phase,view.total);
    flow(ctx,right,base-17,right,view.paired?166:top+20,view.phase,view.total);
    flow(ctx,x0+18,170,233,170,view.phase,view.bypass,SAFE);
    flow(ctx,186,base,view.paired?208:224,base,view.phase,view.branch);
  }

  function drawA1(ctx,_,view) {
    sheetPanel(ctx,12,423,view.name);
    sheetPanel(ctx,448,300,"開關與電錶讀數","#eff5f3");
    shortCircuit(ctx,view);
    const right=(name,value,y,tone)=>readout(ctx,name,value,470,730,y,tone);
    right("R_等",unit(view.r,"Ω"),91);
    right("I_總",unit(view.total,"A"),125,NEG);
    right("I_B",unit(view.branch,"A"),161);
    right("V_B",unit(view.vb,"V"),196);
    right("I_旁",unit(view.bypass,"A"),230,SAFE);
    line(ctx,[[470,246],[730,246]],RULE);
    if (view.paired) {
      right("I_1",unit(view.branch,"A"),276);
      right("I_2",unit(view.total,"A"),310,NEG);
    } else if (view.meter!=="none") {
      right("V_表",unit(view.voltmeter,"V"),285,NEG);
      label(ctx,view.meter==="supply"?"跨整組電阻":"跨右側電阻",730,314,MUTED,15,"right");
    } else {
      label(ctx,view.closed?"燈泡熄滅":"燈泡發亮",470,284,view.closed?MUTED:POS,19);
    }
    banner(ctx,view.closed?"同一對端點由導線相通":"電流通過原串聯迴路","理想電源、電錶及導線");
  }

  // A2 · sense PS or SQ, then compare with the distinct DSE connection.
  const dividerPresets={
    example:{length:30,start:20,voltage:1.5,r:120,sample:"SQ"},
    "ps-a":{length:100,start:25,voltage:6,r:null,sample:"PS"},
    "ps-b":{length:20,start:10,voltage:6,r:null,sample:"PS"},
    dse:{length:100,start:50,voltage:6,r:60,sample:"PR"},
  };
  const lampLoad=40, dseLamp=12;
  const a2Initial=()=>({mode:"empty",preset:"example",position:20,paused:true,elapsed:0});
  const a2Setup=state=>dividerPresets[state.preset];

  function setDivider(state,mode,preset,position=dividerPresets[preset].start) {
    Object.assign(state,{mode,preset,position,paused:true,elapsed:0});
  }

  function dividerMode(state,mode) {
    if (state.mode===mode) return;
    if (mode==="dse") setDivider(state,mode,"dse");
    else if (state.preset==="example") setDivider(state,mode,"example",state.position);
    else setDivider(state,mode,"example");
  }

  function a2Preset(state,key) {
    switch(key) {
      case "a2-empty": setDivider(state,"empty","example"); return true;
      case "a2-load": setDivider(state,"load","example"); return true;
      case "a2-ps-a": setDivider(state,"empty","ps-a"); return true;
      case "a2-ps-b": setDivider(state,"empty","ps-b"); return true;
      case "a2-dse": setDivider(state,"dse","dse"); return true;
      default: return false;
    }
  }

  function a2View(state) {
    const setup=a2Setup(state);
    const {position,mode}=state;
    const fraction=position/setup.length;
    const first=setup.r===null?null:setup.r*fraction;
    const second=first===null?null:setup.r-first;
    const hazard=mode==="dse" && position===0;
    if (mode==="dse") {
      const prCurrent=hazard?null:setup.voltage/first;
      const lampCurrent=hazard?null:setup.voltage/dseLamp;
      const total=hazard?null:prCurrent+lampCurrent;
      return {...setup,...state,first,second,hazard,prCurrent,lampCurrent,total,
        vout:hazard?null:setup.voltage,lampPower:hazard?null:setup.voltage*lampCurrent,
        status:hazard?"電源短路，拖離 P 或重設":"DSE 模式，燈泡維持 6 V，PR 支路 "+unit(prCurrent,"A")};
    }
    const empty=setup.voltage*(setup.sample==="PS"?fraction:1-fraction);
    const equivalent=mode==="load"?parallel(second,lampLoad):null;
    const vout=mode==="load"?setup.voltage*equivalent/(first+equivalent):empty;
    return {...setup,...state,first,second,hazard,empty,equivalent,vout,
      status:setup.sample+" 取樣，"+(mode==="load"?"接載 ":"空載 ")+unit(vout,"V")};
  }

  const a2CanMove=state=>state.position<a2Setup(state).length && !(state.mode==="dse" && state.position===0);

  function a2Move(state) {
    if (a2CanMove(state)) state.position++;
    if (!a2CanMove(state)) state.paused=true;
  }

  function a2Controls(state,ui) {
    const modes=ui.row();
    ui.group(modes,"a2-mode","模式",[["empty","空載分壓"],["load","接燈泡負載"],["dse","DSE 訓練 1"]],
      ()=>state.mode,mode=>dividerMode(state,mode));
    const presets=ui.row();
    ui.group(presets,"a2-setup","題目",[["example","例題 2 · SQ"],["ps-a","快測 2 Q3(a) · PS"],
      ["ps-b","快測 2 Q3(b) · PS"]],()=>state.preset,preset=>setDivider(state,"empty",preset));
    ui.observe(()=>{presets.hidden=state.mode!=="empty";});

    const settings=ui.row();
    ui.range(settings,"a2-position","觸頭位置",()=>[0,a2Setup(state).length,1],()=>state.position,position=>{
      state.position=position;state.paused=true;state.elapsed=0;
    },position=>state.mode==="dse"?"PR "+position+"%":"PS "+position+" cm");
    playButton(ui,settings,"a2",state,()=>{state.paused=!state.paused;},()=>a2CanMove(state));
    const step=ui.button(settings,"a2-step","步進",()=>{
      a2Move(state);state.paused=true;state.elapsed=0;
    });
    ui.button(settings,"a2-reset","重設",()=>setDivider(state,state.mode,state.preset));
    ui.observe(()=>{step.disabled=!a2CanMove(state);});
  }

  function drawDivider(ctx,view) {
    const left=53,right=398,y=165,begin=83,end=368;
    const contact=begin+(end-begin)*view.position/view.length;
    const sense=view.sample==="PS"?left:right;
    const tapColor=view.mode==="load"?POS:SAFE;
    sheetPanel(ctx,12,424,"均勻電阻線與輸出端");
    cell(ctx,left,right,103,view.voltage);
    line(ctx,[[left,103],[left,y],[right,y],[right,103]],INK,2.2);
    box(ctx,begin,y-10,end-begin,20,CARD,INK,2);
    const senseStart=view.sample==="PS"?begin:contact;
    const senseEnd=view.sample==="PS"?contact:end;
    if (senseEnd>senseStart) box(ctx,senseStart,y-7,senseEnd-senseStart,14,view.mode==="load"?WARM_WASH:GREEN_WASH,null,1);
    label(ctx,"P",begin,y-22,INK,17,"center");
    label(ctx,"Q",end,y-22,INK,17,"center");
    arrow(ctx,contact,200,contact,y+11,tapColor,2.3,7);
    label(ctx,"S",contact+10,221,tapColor,17);
    subLabel(ctx,"l_1",100,199,MUTED,16);
    subLabel(ctx,"l_2",350,199,MUTED,16,"right");

    const outlet=contact+(view.sample==="PS"?27:-27);
    line(ctx,[[sense,y],[sense,276]],tapColor,2.1);
    line(ctx,[[contact,200],[contact,243],[outlet,243],[outlet,276]],tapColor,2);
    circle(ctx,sense,y,3.5,INK);
    circle(ctx,sense,276,4,CARD,tapColor);
    circle(ctx,outlet,276,4,CARD,tapColor);
    if (view.mode==="load") {
      line(ctx,[[sense,276],[sense,304],[outlet,304],[outlet,276]],tapColor,2);
      bulbSymbol(ctx,(sense+outlet)/2,304,12,view.vout**2/lampLoad);
    } else {
      subLabel(ctx,"V_out",(sense+outlet)/2,305,tapColor,17,"center");
    }
  }

  function drawDse(ctx,view) {
    const left=50,right=398,top=103,branch=155,y=226,begin=86,end=367;
    const r=begin+(end-begin)*view.position/100;
    const tone=view.hazard?POS:SAFE;
    sheetPanel(ctx,12,424,"燈泡與 PR 跨同一對端點");
    cell(ctx,left,right,top,view.voltage);
    line(ctx,[[left,top],[left,y],[right,y],[right,top]],INK,2.2);
    line(ctx,[[left,branch],[right,branch]],INK,2.2);
    bulbSymbol(ctx,222,branch,19,view.lampPower??0);
    circle(ctx,left,branch,4,INK);
    circle(ctx,right,branch,4,INK);
    box(ctx,begin,y-10,end-begin,20,CARD,INK,1);
    if (r>begin) box(ctx,begin,y-7,r-begin,14,GREEN_WASH,null,1);
    if (end>r) box(ctx,r,y-7,end-r,14,BLUE_WASH,null,1);
    label(ctx,"P",begin,y-20,INK,16,"center");
    label(ctx,"Q",end,y-20,INK,16,"center");
    arrow(ctx,r,y+33,r,y+11,tone,2.4,7);
    line(ctx,[[r,y+33],[r,289],[right,289],[right,y]],tone,2.3);
    label(ctx,"R",r+15,y+50,tone,17);
    circle(ctx,right,y,4,INK);
    if (view.hazard) line(ctx,[[left,y],[r,y]],POS,3.4);
    if (!view.hazard) {
      flow(ctx,left+28,branch,168,branch,.62,view.lampCurrent);
      flow(ctx,r+4,289,right-4,289,.3,view.prCurrent,SAFE);
    }
    label(ctx,view.hazard?"P 已直接接到電源另一端":"R、Q 由右側導線相通",227,321,view.hazard?POS:MUTED,16,"center");
  }

  function drawA2(ctx,_,view) {
    sheetPanel(ctx,449,299,view.mode==="dse"?"燈泡與 PR 支路":"分壓讀數","#eff5f3");
    const right=(name,value,y,paint)=>readout(ctx,name,value,470,730,y,paint);
    if (view.mode==="dse") {
      drawDse(ctx,view);
      if (view.hazard) {
        label(ctx,"電源短路",470,110,POS,24);
        label(ctx,"理想模型停止計算電流",470,153,POS,17);
        label(ctx,"拖離 P 或按重設返回示教",470,200,INK,16);
        banner(ctx,"短路電源可造成大電流與過熱","投影模擬",POS,WARM_WASH);
      } else {
        right("R_PR",unit(view.first,"Ω"),90);
        right("R_RQ",unit(view.second,"Ω")+" · 已旁路",127);
        right("V_燈",unit(view.vout,"V"),166,POS);
        right("I_燈",unit(view.lampCurrent,"A"),205);
        right("I_PR",unit(view.prCurrent,"A"),244,SAFE);
        right("I_總",unit(view.total,"A"),283,NEG);
        banner(ctx,"R 向 Q：PR 支路電流下降","燈泡亮度不變");
      }
      return;
    }
    drawDivider(ctx,view);
    if (view.first!==null) {
      right("R_PS",unit(view.first,"Ω"),92);
      right("R_SQ",unit(view.second,"Ω"),128);
    } else {
      right("PS",unit(view.position,"cm"),92);
      right("SQ",unit(view.length-view.position,"cm"),128);
    }
    line(ctx,[[470,151],[730,151]],RULE);
    if (view.mode==="load") {
      right("V_空",unit(view.empty,"V"),186);
      right("V_載",unit(view.vout,"V"),224,POS);
      label(ctx,"示教負載 40 Ω",470,269,MUTED,16);
      label(ctx,"SQ 與負荷的等效 "+unit(view.equivalent,"Ω"),470,305,SAFE,16);
    } else {
      right("V_out",unit(view.vout,"V"),205,SAFE);
      label(ctx,"輸出量度 "+view.sample+" 這一段",470,251,INK,18);
      label(ctx,"空載或高阻伏特計",470,294,MUTED,16);
    }
    banner(ctx,view.mode==="load"?"燈泡與 SQ 並聯":"空載：依取樣長度分壓",
      view.sample==="PS"?"S 向 Q：PS 增長":"S 向 Q：SQ 縮短");
  }

  // A3 · electrical endpoints are independent of the drawing coordinates.
  const straight=(one,two,r,offset)=>({one,two,r,joins:[],element:0,offset});
  const bent=(one,two,r,joins,offset,element=1)=>({one,two,r,joins,element,offset});
  const exampleEdges=[
    straight("A","B",8,[0,-16]),straight("B","C",3,[24,4]),straight("A","C",10,[21,-15]),
    straight("A","D",4,[-25,4]),straight("D","C",6,[0,24]),
  ];
  const qaNodes={X:[.11,.52],M:[.50,.52],Y:[.89,.52]};
  const qaEdges=[
    bent("X","M",3,[[.11,.26],[.50,.26]],[0,-15]),
    bent("X","M",3,[[.11,.79],[.50,.79]],[0,25]),
    bent("M","Y",3,[[.50,.26],[.89,.26]],[0,-15]),
    bent("M","Y",3,[[.50,.79],[.89,.79]],[0,25]),
  ];
  const qbNodes={X:[.11,.77],M:[.64,.77],Y:[.92,.77]};
  const qbEdges=[
    bent("X","M",3,[[.11,.24],[.64,.24]],[0,-16]),
    bent("X","M",3,[[.64,.24]],[0,21],0),
    straight("X","M",3,[0,24]),straight("M","Y",3,[0,24]),
  ];
  const networks={
    example:{
      title:"例題 3｜A 至 B",ports:["A","B"],
      original:{nodes:{A:[.12,.22],B:[.85,.22],C:[.85,.81],D:[.12,.81]},edges:exampleEdges},
      redrawn:{nodes:{A:[.12,.18],B:[.85,.18],C:[.85,.51],D:[.48,.82]},edges:[
        straight("A","B",8,[0,-14]),straight("B","C",3,[24,4]),
        bent("A","C",10,[[.12,.51]],[0,-14]),bent("A","D",4,[[.12,.82]],[0,24]),
        bent("D","C",6,[[.85,.82]],[0,24],0),
      ]},
      local:parallel(10,4+6),final:parallel(8,parallel(10,4+6)+3),
      calculations:["4 Ω 與 6 Ω 串聯成 10 Ω","兩個 10 Ω 並聯成 5 Ω","5 Ω 與 3 Ω 串聯再與 8 Ω 並聯"],
    },
    "quiz-a":{
      title:"快測 3(a)｜X 至 Y",ports:["X","Y"],
      original:{nodes:qaNodes,edges:qaEdges,junctions:[["M",.50,.26],["M",.50,.79]]},
      redrawn:{nodes:qaNodes,edges:[
        bent("X","M",3,[[.15,.52],[.15,.26],[.44,.26],[.44,.52]],[0,-15],2),
        bent("X","M",3,[[.15,.52],[.15,.79],[.44,.79],[.44,.52]],[0,25],2),
        bent("M","Y",3,[[.56,.52],[.56,.26],[.85,.26],[.85,.52]],[0,-15],2),
        bent("M","Y",3,[[.56,.52],[.56,.79],[.85,.79],[.85,.52]],[0,25],2),
      ]},
      local:parallel(3,3),final:parallel(3,3)+parallel(3,3),
      calculations:["X 至 M：兩件並聯成 1.5 Ω","M 至 Y：兩件並聯成 1.5 Ω","把左右兩組串聯"],
    },
    "quiz-b":{
      title:"快測 3(b)｜X 至 Y",ports:["X","Y"],
      original:{nodes:qbNodes,edges:qbEdges,junctions:[["M",.64,.24]]},
      redrawn:{nodes:{X:[.11,.53],M:[.64,.53],Y:[.91,.53]},edges:[
        bent("X","M",3,[[.11,.22],[.64,.22]],[0,-14]),
        straight("X","M",3,[0,-14]),
        bent("X","M",3,[[.11,.83],[.64,.83]],[0,22]),
        straight("M","Y",3,[0,-16]),
      ]},
      local:parallel(3,3,3),final:parallel(3,3,3)+3,
      calculations:["X 至 M：三個 3 Ω 並聯","三支路的等效電阻為 1 Ω","把這組與右邊 3 Ω 串聯"],
    },
  };
  const a3Steps=["原圖","著色","重畫","化簡"];
  const a3Initial=()=>({preset:"example",step:0,elapsed:0,paused:true});

  function a3Preset(state,key) {
    if (!key.startsWith("a3-")) return false;
    const preset=key.slice(3);
    if (!(preset in networks)) return false;
    Object.assign(state,a3Initial(),{preset});
    return true;
  }

  function a3View(state) {
    const network=networks[state.preset];
    return {...state,title:network.title,final:network.final,local:network.local,
      endpoints:network.original.edges.map(({one,two,r})=>[one,two,r]),
      status:network.title+"，步驟 "+state.step+" "+a3Steps[state.step]};
  }

  function a3Controls(state,ui) {
    const problems=ui.row();
    ui.group(problems,"a3","題組",[["example","例題 3"],["quiz-a","快測 3(a)"],["quiz-b","快測 3(b)"]],
      ()=>state.preset,preset=>Object.assign(state,a3Initial(),{preset}));
    const stages=ui.row();
    const chooseStep=number=>{state.step=number;state.paused=true;state.elapsed=0;};
    ui.group(stages,"a3-stage","步驟",a3Steps.map((name,index)=>[String(index),index+" "+name]),
      ()=>String(state.step),step=>chooseStep(Number(step)));
    const keys=ui.row();
    const previous=ui.button(keys,"a3-previous","上一步",()=>chooseStep(state.step-1));
    const next=ui.button(keys,"a3-next","下一步",()=>chooseStep(state.step+1));
    playButton(ui,keys,"a3",state,()=>{
      if (state.paused && state.step===3) chooseStep(0);
      state.paused=!state.paused;
    });
    ui.button(keys,"a3-reset","重設",()=>chooseStep(0));
    ui.observe(()=>{previous.disabled=state.step===0;next.disabled=state.step===3;});
  }

  const nodeColors=[SAFE,NEG,POS,INK];

  function resistorShape(ctx,from,to,width) {
    const [x1,y1]=from,[x2,y2]=to;
    const x=(x1+x2)/2,y=(y1+y2)/2;
    const angle=Math.atan2(y2-y1,x2-x1);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    box(ctx,-width/2,-8,width,16,CARD,INK,1);
    ctx.restore();
    return [x,y];
  }

  function networkDiagram(ctx,graph,ports,frame,mark,flags={}) {
    const {x,y,w,h}=frame;
    const pt=([px,py])=>[x+w*px,y+h*py];
    const names=Object.keys(graph.nodes);
    for (const edge of graph.edges) {
      const points=[graph.nodes[edge.one],...edge.joins,graph.nodes[edge.two]].map(pt);
      line(ctx,points,INK,2);
      const from=points[edge.element],to=points[edge.element+1];
      const width=Math.min(52,Math.hypot(to[0]-from[0],to[1]-from[1])*.62);
      const [rx,ry]=resistorShape(ctx,from,to,width);
      label(ctx,unit(edge.r,"Ω"),rx+edge.offset[0],ry+edge.offset[1],MUTED,15,"center");
    }
    for (const [tag,x,y] of graph.junctions ?? []) {
      const [jx,jy]=pt([x,y]);
      circle(ctx,jx,jy,mark?5:3,mark?nodeColors[names.indexOf(tag)]:INK);
    }
    for (const [index,tag] of names.entries()) {
      const [nx,ny]=pt(graph.nodes[tag]);
      if (ports.includes(tag)) {
        const left=tag===ports[0];
        const tip=nx+(left?-19:19);
        line(ctx,[[nx,ny],[tip,ny]],INK,2);
        circle(ctx,tip,3.6,CARD,INK);
        label(ctx,tag,tip+(left?-8:8),ny+5,INK,15,left?"right":"left");
      }
      circle(ctx,nx,ny,mark?5:3,mark?nodeColors[index]:INK);
      if (mark) {
        const direction=flags.bottom?.includes(tag)?1:-1;
        subLabel(ctx,"N_"+(index+1),nx,ny+(direction>0?23:-13),nodeColors[index],14,"center");
      }
    }
  }

  function a3Move(state) {
    state.step++;
    if (state.step===3) state.paused=true;
  }

  function drawA3(ctx,_,view) {
    const setup=networks[view.preset];
    sheetPanel(ctx,12,347,setup.title);
    sheetPanel(ctx,372,376,["原圖端點","保留原來的接點","重畫後的網絡","由局部化簡到整體"][view.step],"#eff5f3");
    const down=view.preset==="example"?["C","D"]:view.preset==="quiz-b"?["X","M","Y"]:[];
    networkDiagram(ctx,setup.original,setup.ports,{x:50,y:93,w:258,h:181},view.step>=1,{bottom:down});

    if (view.step<=1) {
      label(ctx,view.step===0?"沿導線找元件的兩個端點":"每件電阻的兩端保持相同",395,86,MUTED,17);
      setup.original.edges.forEach(({one,two,r},i)=>{
        const y=122+i*38;
        label(ctx,"第 "+(i+1)+" 件　"+unit(r,"Ω"),395,y,INK,16);
        label(ctx,one+" — "+two,727,y,SAFE,17,"right");
        line(ctx,[[395,y+10],[727,y+10]],RULE,1);
      });
      if (view.step===1) label(ctx,"同色、同號代表同一連結點",395,322,SAFE,16);
    } else if (view.step===2) {
      const below=view.preset==="example"?["D"]:view.preset==="quiz-b"?["Y"]:[];
      networkDiagram(ctx,setup.redrawn,setup.ports,{x:414,y:95,w:280,h:174},true,{bottom:below});
      label(ctx,"按元件兩端核對原圖與重畫圖",394,321,SAFE,17);
    } else {
      setup.calculations.forEach((lineText,i)=>label(ctx,lineText,395,96+i*46,INK,17));
      line(ctx,[[395,207],[728,207]],RULE);
      readout(ctx,"R_局",unit(view.local,"Ω"),396,727,251,SAFE);
      readout(ctx,"R_eq",unit(view.final,"Ω"),396,727,298,POS,22);
    }
    banner(ctx,["先追兩端","沿導線辨認同一連結點","保持元件與連結點的對應","核對相同端口的等效電阻"][view.step],
      "步驟 "+view.step+" · "+a3Steps[view.step]);
  }

  // A4 · the two equivalent representations retain the same X/Y port.
  const fixedEquivalent=40;
  const knownR=24;
  const goalR=10;
  const xy=r=>parallel(r,fixedEquivalent);
  const a4Initial=()=>({r:knownR,box:false,targetSeen:false,tracking:false,reveal:0,elapsed:0,paused:true});

  function setA4Resistance(state,r) {
    Object.assign(state,{r,tracking:false,paused:true,elapsed:0});
  }

  function towardTarget(state) {
    state.r+=Math.sign(goalR-state.r);
    if (state.r===goalR) {
      state.targetSeen=true;
      state.tracking=false;
      state.paused=true;
    }
  }

  function a4View(state) {
    return {...state,fixed:fixedEquivalent,total:xy(state.r),known:[knownR,xy(knownR)],goal:[goalR,xy(goalR)],
      status:unit(state.r,"Ω")+"，X 到 Y 等效電阻 "+unit(xy(state.r),"Ω")};
  }

  function a4Controls(state,ui) {
    const modes=ui.row();
    ui.group(modes,"a4-view","固定支路",[["original","四顆電阻 A–D"],["box","單一固定黑盒"]],
      ()=>state.box?"box":"original",view=>{state.box=view==="box";state.paused=true;});
    ui.group(modes,"a4-point","對照",[["known","已知態"],["target","目標態"]],
      ()=>state.r===knownR?"known":state.r===goalR?"target":"",point=>{
        setA4Resistance(state,point==="known"?knownR:goalR);
        if (point==="target") state.targetSeen=true;
      });

    const settings=ui.row();
    ui.range(settings,"a4-resistance","可變電阻 r",ticks(4,60),()=>state.r,
      r=>setA4Resistance(state,r),r=>unit(r,"Ω"));
    playButton(ui,settings,"a4",state,()=>{
      if (!state.paused) {
        state.paused=true;
      } else {
        if (!state.tracking) {
          state.r=knownR;
          state.elapsed=0;
          state.tracking=true;
        }
        state.paused=false;
      }
    });
    const step=ui.button(settings,"a4-step","步進",()=>{
      state.tracking=false;
      state.paused=true;
      towardTarget(state);
    });
    ui.button(settings,"a4-reset","重設",()=>{
      const reveal=state.reveal;
      Object.assign(state,a4Initial(),{reveal});
    });
    ui.observe(()=>{step.disabled=state.r===goalR;});
  }

  function fixedNetwork(ctx,view) {
    const left=63,middle=163,right=275,top=119,bottom=230;
    if (view.box) {
      line(ctx,[[left,bottom],[left,top],[right,top],[right,bottom]],INK,2.2);
      const [x,y]=resistorShape(ctx,[left,top],[right,top],63);
      subLabel(ctx,"R_eq",x,y-19,MUTED,17,"center");
      label(ctx,"40 Ω",x,y+29,SAFE,17,"center");
    } else {
      line(ctx,[[left,bottom],[left,top],[right,top],[right,bottom]],INK,2.2);
      line(ctx,[[left,bottom],[right,bottom]],INK,2.2);
      line(ctx,[[middle,top],[middle,bottom]],INK,2.2);
      for (const [tag,one,two,shift] of [
        ["D",[left,top],[middle,top],[0,-17]],["A",[middle,top],[right,top],[0,-17]],
        ["C",[left,bottom],[middle,bottom],[0,-18]],["B",[middle,top],[middle,bottom],[20,5]],
      ]) {
        const [x,y]=resistorShape(ctx,one,two,51);
        label(ctx,tag,x+shift[0],y+shift[1],MUTED,16,"center");
      }
      circle(ctx,middle,top,4,INK);
      circle(ctx,middle,bottom,4,INK);
    }
    const port=view.box?left:middle;
    line(ctx,[[port,bottom],[right,bottom]],INK,2.2);
    const [sx,sy]=resistorShape(ctx,[port,bottom],[right,bottom],view.box?64:54);
    arrow(ctx,sx-30,sy+15,sx+31,sy-15,POS,2,7);
    label(ctx,"r",sx,sy+25,POS,17,"center");
    line(ctx,[[port,bottom],[port,bottom+27]],INK,2);
    line(ctx,[[right,bottom],[right+19,bottom]],INK,2);
    circle(ctx,port,bottom+27,3.8,CARD,INK);
    circle(ctx,right+19,bottom,3.8,CARD,INK);
    label(ctx,"Y",port,bottom+46,INK,16,"center");
    label(ctx,"X",right+25,bottom-10,INK,16);
    readout(ctx,"R_XY",unit(view.total,"Ω"),31,293,317,SAFE,19);
  }

  function a4Plot(ctx,view) {
    const left=387,right=715,top=103,bottom=252;
    const x=r=>left+(r-4)*(right-left)/56;
    const y=value=>bottom-value*(bottom-top)/28;
    subLabel(ctx,"R_XY / Ω",359,84,MUTED,15);
    label(ctx,"r / Ω",565,299,MUTED,15,"center");
    for (const value of [0,8,15,24]) {
      line(ctx,[[left,y(value)],[right,y(value)]],RULE,1.15);
      label(ctx,value,left-8,y(value)+5,MUTED,14,"right");
    }
    for (const r of [4,10,20,30,40,50,60]) {
      line(ctx,[[x(r),bottom],[x(r),bottom+4]],INK,1.15);
      label(ctx,r,x(r),bottom+22,MUTED,14,"center");
    }
    line(ctx,[[left,top],[left,bottom],[right,bottom]],INK,1.4);
    line(ctx,Array.from({length:57},(_,i)=>[x(i+4),y(xy(i+4))]),NEG,2.8);
    const showGoal=view.targetSeen || view.reveal>=2;
    const knownActive=view.r===knownR;
    const goalActive=view.r===goalR;
    if (!knownActive) circle(ctx,x(knownR),y(xy(knownR)),4.6,SAFE);
    if (showGoal && !goalActive) circle(ctx,x(goalR),y(xy(goalR)),4.6,POS);
    ctx.save();
    ctx.setLineDash([4,4]);
    line(ctx,[[left,y(view.total)],[x(view.r),y(view.total)],[x(view.r),bottom]],NEG,1.4);
    ctx.restore();
    circle(ctx,x(view.r),y(view.total),6,goalActive?POS:SAFE,CARD);
    label(ctx,"已知 (24 Ω, 15 Ω)",360,325,SAFE,15);
    subLabel(ctx,showGoal?"目標 (10 Ω, 8 Ω)":"目標 R_XY = 8 Ω",727,325,POS,15,"right");
  }

  function drawA4(ctx,_,view) {
    sheetPanel(ctx,12,313,view.box?"固定支路等效黑盒":"可變電阻與四個固定電阻");
    sheetPanel(ctx,338,410,"端口等效電阻隨 r 改變","#eff5f3");
    fixedNetwork(ctx,view);
    a4Plot(ctx,view);
    banner(ctx,"目前 r = "+unit(view.r,"Ω"),
      view.reveal || view.box?"X、Y 間為 40 Ω 與 r 的並聯":"原電路的兩條路均跨 X、Y");
  }

  const MODELS={
    a1:{init:a1Initial,view:a1View,controls:a1Controls,draw:drawA1,animated:true,
      preset(state,key) {
        const preset=key.slice(3);
        if (!key.startsWith("a1-") || !(preset in shortPresets)) return false;
        setShortPreset(state,preset);
        return true;
      }},
    a2:{init:a2Initial,view:a2View,controls:a2Controls,draw:drawA2,animated:true,preset:a2Preset,
      advance:(state,elapsed)=>clockStep(state,elapsed,155,()=>a2Move(state))},
    a3:{init:a3Initial,view:a3View,controls:a3Controls,draw:drawA3,animated:true,preset:a3Preset,
      advance:(state,elapsed)=>clockStep(state,elapsed,1200,()=>a3Move(state))},
    a4:{init:a4Initial,view:a4View,controls:a4Controls,draw:drawA4,animated:true,
      advance:(state,elapsed)=>clockStep(state,elapsed,175,()=>towardTarget(state)),
      reveal(state,step) {
        if (state.reveal===step) return false;
        state.reveal=step;
        return true;
      }},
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
