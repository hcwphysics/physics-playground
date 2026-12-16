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

  const ticks = count => () => [0, count - 1, 1];
  const number = (value, digits=4) => String(Number(value.toPrecision(digits)));
  const unit = (value, name, digits=4) => number(value,digits)+" "+name;
  const resistance = value => value===Infinity ? "∞ Ω" :
    (value>=1000 ? unit(value/1000,"kΩ") : unit(value,"Ω"));
  const currentText = (value, digits=4) =>
    value>0 && value<.01 ? unit(value*1000,"mA",digits) : unit(value,"A",digits);
  const parallel = (first, second) => second===Infinity ? first : first*second/(first+second);

  function sheetPanel(ctx, x, width, title, fill=CARD) {
    box(ctx,x,12,width,326,fill);
    label(ctx,title,x+15,42,INK,21);
    line(ctx,[[x+15,55],[x+width-15,55]],RULE,1.2);
  }

  function banner(ctx, first, second="", paint=SAFE, fill=GREEN_WASH) {
    box(ctx,12,350,736,44,fill,null,7);
    label(ctx,first,26,378,paint,17);
    if (second) label(ctx,second,733,378,paint,17,"right");
  }

  function readout(ctx, name, value, left, right, y, paint=INK, size=18) {
    subLabel(ctx,name,left,y,MUTED,size);
    label(ctx,value,right,y,paint,size,"right");
  }

  function stopFlow(state) {
    state.paused=true;
    state.phase=.35;
  }

  function advanceFlow(state, elapsed) {
    state.phase+=Math.min(elapsed,70)/1700;
    return false;
  }

  function transport(ui, row, key, state, reset, canFlow) {
    const group=document.createElement("div");
    group.className="choice-row transport";
    group.setAttribute("role","group");
    group.setAttribute("aria-label","動態控制");
    row.append(group);
    const play=ui.button(group,key+"-play","播放",()=>{state.paused=!state.paused;});
    const step=ui.button(group,key+"-step","步進",()=>{
      state.paused=true;
      state.phase+=.19;
    });
    ui.button(group,key+"-reset","重設",reset);
    ui.observe(()=>{
      play.textContent=state.paused ? "播放" : "暫停";
      play.setAttribute("aria-pressed",String(!state.paused));
      play.disabled=reducedMotion.matches || !canFlow();
      step.disabled=!canFlow();
    });
  }

  function resistor(ctx, x, y, width, name="", fill=CARD, height=19) {
    box(ctx,x-width/2,y-height/2,width,height,fill,INK,1);
    if (name) subLabel(ctx,name,x,y-height/2-7,INK,16,"center");
  }

  function cell(ctx, left, right, y, volts) {
    const center=(left+right)/2;
    line(ctx,[[left,y],[center-6,y]],INK,2.3);
    line(ctx,[[center+6,y],[right,y]],INK,2.3);
    line(ctx,[[center-6,y-15],[center-6,y+15]],INK,2.6);
    line(ctx,[[center+6,y-8],[center+6,y+8]],INK,2.6);
    label(ctx,unit(volts,"V"),center,y-21,INK,16,"center");
  }

  function meter(ctx, x, y, mark) {
    circle(ctx,x,y,15,CARD,INK);
    label(ctx,mark,x,y+5,INK,16,"center");
  }

  function bulb(ctx, x, y, current, name="") {
    const glow=current>0 && current>.06;
    circle(ctx,x,y,15,glow?"#ffe4a6":CARD,INK);
    line(ctx,[[x-7,y-7],[x+7,y+7]],INK,1.5);
    line(ctx,[[x-7,y+7],[x+7,y-7]],INK,1.5);
    if (name) subLabel(ctx,name,x,y-23,INK,16,"center");
  }

  function branchSwitch(ctx, x, y, closed) {
    box(ctx,x-2,y-13,33,16,CARD,null,0);
    line(ctx,[[x,y],[x+28,y-(closed?0:11)]],INK,2.2);
    circle(ctx,x,y,2.7,CARD,INK);
    circle(ctx,x+28,y,2.7,CARD,INK);
  }

  function flow(ctx, x1, y1, x2, y2, phase, current, scale=1, paint=NEG) {
    if (current<=0) return;
    const distance=Math.hypot(x2-x1,y2-y1);
    const dx=(x2-x1)/distance, dy=(y2-y1)/distance;
    const ratio=current/scale;
    const rate=.3+1.7*ratio/(1+ratio);
    const offset=8+(phase*rate%1)*Math.max(0,distance-16);
    const x=x1+offset*dx, y=y1+offset*dy;
    arrow(ctx,x-dx*6,y-dy*6,x+dx*6,y+dy*6,paint,2.5,7);
  }

  // A1 — compare the undisturbed circuit with the connected meter.
  const ammeterTicks=[0,.1,1,5];
  const voltmeterTicks=[Infinity,1000,30,1];
  const voltageTasks={
    example5:{voltage:1.5,series:5,load:10,name:"例題 5"},
    quick5:{voltage:9,series:3,load:6,name:"快測 5 Q3"},
  };
  const a1Initial=()=>({mode:"a",raIndex:1,example5Index:0,quick5Index:0,network:"parallel",
    task:"example5",phase:.35,paused:true});

  function a1View(state) {
    if (state.mode==="a") {
      const ra=ammeterTicks[state.raIndex];
      const actual=1.5/(5+ra);
      return {...state,ra,actual,ideal:.3,total:5+ra,status:"安培計讀 "+unit(actual,"A")};
    }
    const setup=voltageTasks[state.task];
    const series=state.network==="series";
    const rv=series ? Infinity : voltmeterTicks[state[state.task+"Index"]];
    const equivalent=parallel(setup.load,rv);
    const lineCurrent=series ? 0 : setup.voltage/(setup.series+equivalent);
    const actual=series ? setup.voltage : lineCurrent*equivalent;
    const meterCurrent=rv===Infinity ? 0 : actual/rv;
    const ideal=setup.voltage*setup.load/(setup.series+setup.load);
    return {...state,...setup,rv,equivalent,lineCurrent,meterCurrent,actual,ideal,seriesConnection:series,
      status:"伏特計讀 "+unit(actual,"V")};
  }

  function a1Controls(state, ui) {
    const modes=ui.row(), volts=ui.row(), ohms=ui.row();
    ui.group(modes,"a1-mode","電錶",[["a","實際安培計"],["v","實際伏特計"]],
      ()=>state.mode,mode=>{state.mode=mode;stopFlow(state);});
    ui.group(modes,"a1-task","題目",[["example5","例題 5"],["quick5","快測 5 Q3"]],
      ()=>state.task,task=>{state.task=task;stopFlow(state);});
    const taskGroup=modes.lastElementChild;
    ui.group(volts,"a1-network","接法",[["parallel","跨負載並聯"],["series","串聯理想伏特計"]],
      ()=>state.network,network=>{state.network=network;stopFlow(state);});
    ui.range(ohms,"a1-ra","安培計內阻",ticks(ammeterTicks.length),()=>state.raIndex,
      index=>{state.raIndex=index;},index=>resistance(ammeterTicks[index]));
    const ammeter=ohms.lastElementChild;
    ui.range(ohms,"a1-rv","伏特計內阻",ticks(voltmeterTicks.length),
      ()=>state.network==="series"?0:state[state.task+"Index"],
      index=>{state[state.task+"Index"]=index;},index=>resistance(voltmeterTicks[index]));
    const voltmeter=ohms.lastElementChild;
    const voltSlider=voltmeter.querySelector("input");
    ui.observe(()=>{
      const isVoltmeter=state.mode==="v";
      taskGroup.hidden=volts.hidden=voltmeter.hidden=!isVoltmeter;
      ammeter.hidden=isVoltmeter;
      voltSlider.disabled=state.network==="series";
    });
    transport(ui,ohms,"a1",state,()=>{
      if (state.mode==="a") state.raIndex=1;
      else {
        state[state.task+"Index"]=0;
        state.network="parallel";
      }
      stopFlow(state);
    },()=>state.mode==="a" || state.network!=="series");
  }

  function a1Preset(state, key) {
    switch (key) {
      case "a1-ammeter": Object.assign(state,a1Initial()); return true;
      case "a1-example5": Object.assign(state,a1Initial(),{mode:"v"}); return true;
      case "a1-series": Object.assign(state,a1Initial(),{mode:"v",network:"series"}); return true;
      case "a1-quick5": Object.assign(state,a1Initial(),{mode:"v",task:"quick5"}); return true;
      default: return false;
    }
  }

  function a1CurrentCircuit(ctx, x, actual, view) {
    const left=x+28, right=x+331, y=191;
    const current=actual ? view.actual : view.ideal;
    cell(ctx,left,right,103,1.5);
    line(ctx,[[left,103],[left,y],[right,y],[right,103]],INK,2.3);
    resistor(ctx,x+228,y,67,"5 Ω");
    if (actual) {
      meter(ctx,x+127,y,"A");
      subLabel(ctx,"R_A",x+127,y-27,MUTED,16,"center");
    }
    flow(ctx,left,117,left,177,view.phase,current,.2);
    flow(ctx,x+269,y,right-3,y,view.phase,current,.2);
    readout(ctx,actual?"I_量":"I_理",unit(current,"A"),x+19,x+341,262,NEG,23);
    readout(ctx,actual?"總電阻":"負載",resistance(actual?view.total:5),x+19,x+341,307);
  }

  function a1VoltageCircuit(ctx, x, actual, view) {
    const left=x+29, right=x+330, y=166, branchY=222, joint=x+173;
    const series=actual && view.seriesConnection;
    const volts=actual ? view.actual : view.ideal;
    const current=actual ? view.lineCurrent : view.voltage/(view.series+view.load);
    cell(ctx,left,right,99,view.voltage);
    line(ctx,[[left,99],[left,y],[right,y],[right,99]],INK,2.3);
    resistor(ctx,x+112,y,64,resistance(series?view.series+view.load:view.series));
    if (series) {
      meter(ctx,x+259,y,"V");
      subLabel(ctx,"R_V",x+259,y-27,MUTED,16,"center");
    } else {
      resistor(ctx,x+248,y,62,resistance(view.load));
      if (actual) {
        line(ctx,[[joint,y],[joint,branchY],[right,branchY],[right,y]],INK,2.2);
        meter(ctx,x+251,branchY,"V");
        subLabel(ctx,"R_V",x+251,branchY-24,MUTED,15,"center");
        for (const node of [joint,right]) circle(ctx,node,y,3.6,INK);
        flow(ctx,joint+10,branchY,x+224,branchY,view.phase,view.meterCurrent);
      }
    }
    flow(ctx,left,110,left,157,view.phase,current);
    readout(ctx,series?"V_表":actual?"V_量":"V_理",unit(volts,"V"),x+19,x+341,268,NEG,22);
    readout(ctx,series?"I_量":"R_等",series?"0 A":resistance(actual?view.equivalent:view.load),x+19,x+341,299);
    if (actual && !series) readout(ctx,"I_表",currentText(view.meterCurrent),x+19,x+341,323,MUTED,15);
  }

  function drawA1(ctx, _, view) {
    const ammeter=view.mode==="a";
    const flowText=ammeter ? "串聯電阻愈大，電流愈小" :
      view.seriesConnection ? "理想伏特計形成斷路，讀電動勢" : "另加一條並聯支路，改變負載分壓";
    sheetPanel(ctx,12,362,"未接電錶");
    sheetPanel(ctx,386,362,ammeter?"安培計串聯":view.seriesConnection?"理想伏特計串聯":"伏特計並聯",BLUE_WASH);
    const draw=ammeter?a1CurrentCircuit:a1VoltageCircuit;
    draw(ctx,12,false,view);
    draw(ctx,386,true,view);
    banner(ctx,flowText,ammeter?"快測 4":view.name);
  }

  // A2 — both error curves come from the same exact readings.
  const a2Ticks=[2,3,5,8,10,15,22,33,47,68,100,150,220,330,470,680,1000,1500,2000,2200,3300,4700,6800,10000];
  const a2Initial=()=>({mode:"outer",index:0,phase:.35,paused:true});
  const a2Voltage=6, a2RA=5, a2RV=10000;

  function a2View(state) {
    const actual=a2Ticks[state.index];
    const equivalent=parallel(actual,a2RV);
    const inner=state.mode==="inner";
    const ia=a2Voltage/(a2RA+(inner?actual:equivalent));
    const volts=inner?a2Voltage:ia*equivalent;
    const ir=volts/(actual+(inner?a2RA:0)), iv=volts/a2RV;
    const measured=inner ? actual+a2RA : equivalent;
    return {...state,actual,equivalent,ia,ir,iv,volts,measured,inner,
      errorOuter:-actual/(a2RV+actual),errorInner:a2RA/actual,
      status:"量度 "+unit(measured,"Ω",5)+"，真值 "+resistance(actual)};
  }

  function a2Controls(state, ui) {
    const options=ui.row(), measure=ui.row();
    ui.group(options,"a2-mode","接法",[["outer","電路 1 外接"],["inner","電路 2 內接"]],
      ()=>state.mode,mode=>{state.mode=mode;stopFlow(state);});
    ui.button(options,"a2-low","例題 7｜2 Ω",()=>{state.index=0;stopFlow(state);});
    ui.button(options,"a2-high","例題 7｜2 kΩ",()=>{state.index=a2Ticks.indexOf(2000);stopFlow(state);});
    ui.range(measure,"a2-r","被測電阻",ticks(a2Ticks.length),()=>state.index,
      index=>{state.index=index;},index=>resistance(a2Ticks[index]));
    transport(ui,measure,"a2",state,()=>Object.assign(state,a2Initial()),()=>true);
  }

  function a2Preset(state,key) {
    if (key!=="a2-low" && key!=="a2-high") return false;
    Object.assign(state,a2Initial());
    if (key==="a2-high") state.index=a2Ticks.indexOf(2000);
    return true;
  }

  const percent = fraction => (fraction<0?"−":"+")+Math.abs(100*fraction).toPrecision(3)+"%";

  function drawA2(ctx, _, view) {
    sheetPanel(ctx,12,362,view.inner?"電路 2｜內接":"電路 1｜外接");
    sheetPanel(ctx,386,362,"真值、量度值和百分誤差",BLUE_WASH);
    const left=48, right=337, y=167, branchY=224, joint=view.inner?left:149;
    cell(ctx,left,right,99,6);
    line(ctx,[[left,99],[left,y],[right,y],[right,99]],INK,2.3);
    line(ctx,[[joint,y],[joint,branchY],[right,branchY],[right,y]],INK,2.1);
    meter(ctx,101,y,"A");
    subLabel(ctx,"R_A",101,y-24,MUTED,15,"center");
    resistor(ctx,244,y,74,"r");
    meter(ctx,237,branchY,"V");
    subLabel(ctx,"R_V",237,branchY-24,MUTED,15,"center");
    for (const x of [joint,right]) circle(ctx,x,y,3.7,INK);
    flow(ctx,left,111,left,155,view.phase,view.inner?view.ia+view.iv:view.ia,.18);
    flow(ctx,153,y,199,y,view.phase,view.ir,.18);
    flow(ctx,joint+11,branchY,207,branchY,view.phase,view.iv,.0007);
    readout(ctx,"I_A",currentText(view.ia,5),30,176,273,NEG,16);
    readout(ctx,"I_r",currentText(view.ir,5),199,354,273,NEG,16);
    readout(ctx,"I_V",currentText(view.iv,5),30,176,309,NEG,16);
    readout(ctx,"V_V",view.volts.toPrecision(5)+" V",199,354,309,NEG,16);
    readout(ctx,"R_真",resistance(view.actual),402,731,86);
    readout(ctx,"R_量",unit(view.measured,"Ω",5),402,731,121);
    readout(ctx,"外接 R_等",unit(view.equivalent,"Ω",5),402,731,156);
    line(ctx,[[402,177],[731,177]],RULE,1.2);
    const max=Math.max(-view.errorOuter,view.errorInner);
    const center=565;
    label(ctx,"等長刻度",402,202,MUTED,15);
    label(ctx,"0",center,202,MUTED,15,"center");
    label(ctx,"±"+number(100*max,3)+"%",731,202,MUTED,15,"right");
    line(ctx,[[center,210],[center,321]],RULE,1.6);
    for (const [name,value,y,paint] of [
      ["δ_外",view.errorOuter,231,NEG],["δ_內",view.errorInner,294,POS],
    ]) {
      subLabel(ctx,name,404,y,paint,18);
      label(ctx,percent(value),732,y,paint,18,"right");
      box(ctx,414,y+10,302,13,CARD,RULE,5);
      const size=150*Math.abs(value)/max;
      if (size>=1) box(ctx,value<0?center-size:center,y+10,size,13,paint,null,4);
      line(ctx,[[center,y+8],[center,y+25]],MUTED,1);
    }
    banner(ctx,view.inner?"V 把安培計的壓降一併量入":"A 一併量度伏特計支路電流","電錶固定為 5 Ω、10 kΩ");
  }

  // A3 — the Quick 7 meter spans the lamp; the plot always shows terminal voltage.
  const loadTicks=[0,.25,.5,1,2,3,4,6,8,12,20];
  const internalTicks=[0,1,3];
  const cellTasks={
    example:{name:"例題 8",index:3,closed:false},
    exercise:{name:"簡易練習 2 Q2",index:6,closed:true},
    quick7:{name:"快測 7",index:0,closed:true},
  };
  const a3Initial=()=>({task:"example",index:3,closed:false,phase:.35,paused:true});

  function chooseCell(state,task) {
    Object.assign(state,{task,index:cellTasks[task].index,closed:cellTasks[task].closed});
    stopFlow(state);
  }

  function a3View(state) {
    const quick=state.task==="quick7";
    const emf=quick?9:3, r=quick?internalTicks[state.index]:.5, load=quick?9:loadTicks[state.index];
    const current=state.closed ? emf/(r+load) : 0;
    const drop=current*r, terminal=emf-drop;
    const lamp=quick ? 6*current : null;
    return {...state,quick,emf,r,load,current,drop,terminal,lamp,short:state.closed && load===0,
      name:cellTasks[state.task].name,status:"端電壓 "+unit(terminal,"V")+"，電流 "+unit(current,"A")};
  }

  function a3Controls(state,ui) {
    const options=ui.row(), tools=ui.row();
    ui.group(options,"a3-task","預設",[["example","例題 8"],["exercise","簡易練習 2 Q2"],["quick7","快測 7"]],
      ()=>state.task,task=>chooseCell(state,task));
    ui.button(options,"a3-switch","閉合開關",()=>{state.closed=!state.closed;stopFlow(state);});
    const toggle=options.lastElementChild;
    ui.observe(()=>{
      toggle.textContent=state.closed?"斷開開關":"閉合開關";
      toggle.setAttribute("aria-pressed",String(state.closed));
    });
    ui.range(tools,"a3-resistance","外電阻",()=>ticks(state.task==="quick7"?internalTicks.length:loadTicks.length)(),
      ()=>state.index,index=>{state.index=index;},
      index=>resistance((state.task==="quick7"?internalTicks:loadTicks)[index]));
    const caption=tools.querySelector("label");
    ui.observe(()=>{caption.textContent=state.task==="quick7"?"電池內電阻":"外電阻";});
    transport(ui,tools,"a3",state,()=>chooseCell(state,state.task),()=>state.closed);
  }

  function a3Preset(state,key) {
    const task=key.slice(3);
    if (!key.startsWith("a3-") || !Object.hasOwn(cellTasks,task)) return false;
    chooseCell(state,task);
    return true;
  }

  function source(ctx, left, right, y, voltage, r) {
    ctx.save();
    ctx.setLineDash([5,4]);
    line(ctx,[[left+18,y-34],[right-18,y-34],[right-18,y+21],[left+18,y+21],[left+18,y-34]],RULE,1.2);
    ctx.restore();
    const split=(left+right)/2;
    cell(ctx,left,split+30,y,voltage);
    line(ctx,[[split+30,y],[right,y]],INK,2.3);
    resistor(ctx,right-67,y,56,r===0?"0 Ω":"r");
  }

  function a3Circuit(ctx, view) {
    const left=43, right=335, top=106, mid=169, base=230;
    source(ctx,left,right,top,view.emf,view.r);
    line(ctx,[[left,top],[left,base],[right,base],[right,top]],INK,2.3);
    branchSwitch(ctx,63,base,view.closed);
    if (view.quick) {
      resistor(ctx,148,base,57,"R_固 3 Ω");
      bulb(ctx,269,base,view.current,"6 Ω");
      line(ctx,[[210,base],[210,mid],[right,mid],[right,base]],INK,2);
      meter(ctx,269,mid,"V");
      circle(ctx,210,base,3.7,INK);
    } else {
      meter(ctx,153,base,"A");
      resistor(ctx,264,base,68,view.load===0?"0 Ω":"R");
      line(ctx,[[left,mid],[right,mid]],INK,2);
      meter(ctx,185,mid,"V");
      circle(ctx,left,mid,3.7,INK);
    }
    circle(ctx,right,mid,3.7,INK);
    flow(ctx,left,119,left,218,view.phase,view.current,.7);
    flow(ctx,178,base,221,base,view.phase,view.current,.7);
    if (view.quick) {
      readout(ctx,"R_外",resistance(view.load),29,163,267);
      readout(ctx,"r",resistance(view.r),190,347,267);
      readout(ctx,"I",unit(view.current,"A"),29,163,295,NEG);
      readout(ctx,"V_內",unit(view.drop,"V"),190,347,295,NEG);
      readout(ctx,"V_燈",unit(view.lamp,"V"),29,163,323,NEG);
    } else {
      readout(ctx,"R_外",resistance(view.load),29,163,277);
      readout(ctx,"V_內",unit(view.drop,"V"),190,347,277,NEG);
      readout(ctx,"I",unit(view.current,"A"),29,163,313,NEG);
      readout(ctx,"r",resistance(view.r),190,347,313);
    }
  }

  function a3Plot(ctx, view) {
    const left=428, right=718, top=81, bottom=235;
    const maxI=view.quick?1.2:6, maxV=view.quick?10:3.5;
    const px=i=>left+(right-left)*i/maxI, py=v=>bottom-(bottom-top)*v/maxV;
    label(ctx,"V / V",396,74,MUTED,14);
    label(ctx,"I / A",573,272,MUTED,14,"center");
    for (const value of view.quick?[0,3,6,9]:[0,1,2,3]) {
      const y=py(value);
      line(ctx,[[left,y],[right,y]],RULE,1);
      label(ctx,String(value),417,y+5,MUTED,14,"right");
    }
    const iTicks=view.quick?[0,.5,1]:[0,1,2,3,4,5,6];
    for (const i of iTicks) {
      const x=px(i);
      line(ctx,[[x,top],[x,bottom+4]],RULE,1);
      label(ctx,String(i),x,255,MUTED,14,"center");
    }
    line(ctx,[[left,top],[left,bottom],[right,bottom]],INK,1.8);
    const middle=view.quick?maxI:2.5;
    const slope=view.r;
    line(ctx,[[left,py(view.emf)],[px(middle),py(view.emf-middle*slope)]],NEG,3);
    circle(ctx,left,py(view.emf),3.7,CARD,NEG);
    label(ctx,"ε",left+12,py(view.emf)-7,NEG,14);
    if (!view.quick) {
      ctx.save();
      ctx.setLineDash([6,5]);
      line(ctx,[[px(middle),py(view.emf-middle*slope)],[right,bottom]],NEG,2);
      ctx.restore();
      circle(ctx,px(2),py(2),4,CARD,NEG);
    }
    const workX=px(view.current), workY=py(view.terminal);
    line(ctx,[[workX,bottom],[workX,workY],[left,workY]],SAFE,1.5);
    circle(ctx,workX,workY,6,SAFE,CARD);
    readout(ctx,"V_端",unit(view.terminal,"V"),399,731,293,SAFE,20);
    if (view.quick) {
      readout(ctx,"斜率 −r",unit(-view.r,"V/A"),399,731,321,MUTED,16);
    } else {
      readout(ctx,"斜率 −r","−0.5 V/A",399,556,321,MUTED,16);
      readout(ctx,"I_截","6 A（外推）",577,731,321,MUTED,16);
    }
  }

  function drawA3(ctx,_,view) {
    sheetPanel(ctx,12,352,view.quick?"快測 7｜燈泡與電池組":"電動勢與內電阻");
    sheetPanel(ctx,378,370,"端電壓 V–I 線圖",BLUE_WASH);
    a3Circuit(ctx,view);
    a3Plot(ctx,view);
    if (view.short) {
      banner(ctx,"短路極限只作模型外推","切勿以 0 Ω 接駁真實電池",POS,WARM_WASH);
    } else {
      const message=view.quick?"V 跨 6 Ω 燈泡；線圖顯示電池組端電壓":view.closed?"有負載，端電壓等於電動勢減去內壓降":"開關斷開，伏特計讀電動勢";
      banner(ctx,message,view.name);
    }
  }

  // A4 — one physical source model, two example settings and four fault states.
  const parallelTasks={
    example:{name:"例題 9",emf:3,closed:true},
    dse3:{name:"DSE 訓練 3",emf:12,closed:false},
  };
  const faults={
    normal:{name:"正常",middle:1.2,total:.9,bank2:.6,bank34:.3},
    b1short:{name:"B₁ 短路",middle:3,total:2.25,bank2:1.5,bank34:.75},
    b1open:{name:"B₁ 燒毀斷路",middle:0,total:0,bank2:0,bank34:0},
    b2short:{name:"B₂ 短路",middle:0,total:1.5,bank2:1.5,bank34:0},
  };
  const a4Initial=()=>({mode:"parallel",task:"example",fault:"normal",real:true,closed:true,phase:.35,paused:true});

  function chooseParallel(state,task) {
    Object.assign(state,{mode:"parallel",task,real:true,closed:parallelTasks[task].closed});
    stopFlow(state);
  }

  function a4View(state) {
    if (state.mode==="faults") {
      const fault=faults[state.fault], voltage=3-fault.middle;
      return {...state,...fault,voltage,status:fault.name+"，V 讀 "+unit(voltage,"V")};
    }
    const task=parallelTasks[state.task];
    const r=state.real ? .8 : 0, first=2, second=3;
    const external=state.closed ? parallel(first,second) : first;
    const trunk=task.emf/(external+r), drop=trunk*r, voltage=task.emf-drop;
    const i1=voltage/first, i2=state.closed ? voltage/second : 0;
    return {...task,...state,r,first,second,external,trunk,drop,voltage,i1,i2,
      status:"幹線 "+unit(trunk,"A")+"，端電壓 "+unit(voltage,"V")+"，R₁ 支路 "+unit(i1,"A")};
  }

  function a4Controls(state,ui) {
    const modes=ui.row(), parallelOptions=ui.row(), variant=ui.row(), faultOptions=ui.row();
    ui.group(modes,"a4-mode","模型",[["parallel","並聯效應"],["faults","四燈故障"]],
      ()=>state.mode,mode=>{state.mode=mode;stopFlow(state);});
    transport(ui,modes,"a4",state,()=>{
      if (state.mode==="parallel") chooseParallel(state,state.task);
      else {state.fault="normal";stopFlow(state);}
    },()=>state.mode==="parallel" || state.fault!=="b1open");
    ui.group(parallelOptions,"a4-task","題目",[["example","例題 9"],["dse3","DSE 訓練 3"]],
      ()=>state.task,task=>chooseParallel(state,task));
    ui.group(parallelOptions,"a4-source","電池",[["real","有內阻"],["ideal","理想"]],
      ()=>state.real?"real":"ideal",kind=>{state.real=kind==="real";stopFlow(state);});
    ui.group(variant,"a4-branch","第二支路",[["open","斷開"],["closed","閉合"]],
      ()=>state.closed?"closed":"open",kind=>{state.closed=kind==="closed";stopFlow(state);});
    ui.group(faultOptions,"a4-fault","故障",Object.entries(faults).map(([key,item])=>[key,item.name]),
      ()=>state.fault,fault=>{state.fault=fault;stopFlow(state);});
    ui.observe(()=>{
      parallelOptions.hidden=variant.hidden=state.mode!=="parallel";
      faultOptions.hidden=state.mode!=="faults";
    });
  }

  function a4Preset(state,key) {
    switch (key) {
      case "a4-example": chooseParallel(state,"example"); return true;
      case "a4-dse3": chooseParallel(state,"dse3"); return true;
      case "a4-faults": Object.assign(state,a4Initial(),{mode:"faults"}); return true;
      default: return false;
    }
  }

  function drawParallel(ctx,view) {
    sheetPanel(ctx,12,362,"電池組與兩條並聯支路");
    sheetPanel(ctx,386,362,"端電壓及支路讀數",BLUE_WASH);
    const left=45, right=340, top=104, meterY=156, firstY=213, secondY=271;
    source(ctx,left,right,top,view.emf,view.r);
    line(ctx,[[left,top],[left,secondY],[right,secondY],[right,top]],INK,2.3);
    line(ctx,[[left,meterY],[right,meterY]],INK,2.2);
    line(ctx,[[left,firstY],[right,firstY]],INK,2.2);
    meter(ctx,185,meterY,"V");
    meter(ctx,131,firstY,"A");
    resistor(ctx,254,firstY,65,"R_1");
    resistor(ctx,254,secondY,65,"R_2");
    branchSwitch(ctx,95,secondY,view.closed);
    for (const x of [left,right]) for (const y of [meterY,firstY]) circle(ctx,x,y,3.6,INK);
    flow(ctx,left,117,left,146,view.phase,view.trunk,2);
    flow(ctx,154,firstY,212,firstY,view.phase,view.i1,1);
    flow(ctx,133,secondY,211,secondY,view.phase,view.i2,1);
    label(ctx,view.closed?"R₂ 支路閉合":"R₂ 支路斷開",31,313,MUTED,16);
    label(ctx,view.real?"內電阻 0.8 Ω":"理想電池",352,313,MUTED,16,"right");
    readout(ctx,"R_外",resistance(view.external),402,732,88);
    readout(ctx,"I_幹",unit(view.trunk,"A"),402,732,125);
    readout(ctx,"V_內",unit(view.drop,"V"),402,732,162);
    readout(ctx,"V_端",unit(view.voltage,"V"),402,732,199,SAFE,21);
    line(ctx,[[402,215],[732,215]],RULE,1.2);
    readout(ctx,"I_1",unit(view.i1,"A"),402,732,253,NEG,21);
    readout(ctx,"I_2",unit(view.i2,"A"),402,732,291,NEG);
    banner(ctx,view.task==="dse3"?"示範阻值：R₁ 為 2 Ω，R₂ 為 3 Ω":"安培計 A 只量第一支路",view.name);
  }

  function drawFaults(ctx,view) {
    sheetPanel(ctx,12,362,"DSE 訓練 2｜四燈電路");
    sheetPanel(ctx,386,362,view.name,BLUE_WASH);
    const left=56, joint=151, right=338, top=107, row=195, bottom=273;
    line(ctx,[[left,top],[joint,top]],INK,2.3);
    cell(ctx,joint,right,top,3);
    line(ctx,[[right,top],[right,bottom],[joint,bottom],[joint,row],[right,row]],INK,2.3);
    line(ctx,[[left,top],[left,row],[joint,row]],INK,2.3);
    line(ctx,[[joint,top],[joint,row]],view.fault==="b1short"?POS:INK,2.3);
    const lampY=152;
    meter(ctx,left,lampY,"V");
    if (view.fault==="b1open") {
      box(ctx,joint-14,135,28,34,CARD,null,0);
      line(ctx,[[joint,135],[joint+11,162]],POS,2);
      circle(ctx,joint,135,2.8,CARD,INK);
      circle(ctx,joint,169,2.8,CARD,INK);
    } else if (view.fault!=="b1short") {
      bulb(ctx,joint,lampY,view.total);
    }
    subLabel(ctx,"B_1",joint+30,lampY+5,INK,16);
    if (view.fault==="b2short") {
      line(ctx,[[joint,row],[right,row]],POS,2.8);
      subLabel(ctx,"B_2",244,row-24,POS,16,"center");
    } else {
      bulb(ctx,245,row,view.bank2,"B_2");
    }
    bulb(ctx,204,bottom,view.bank34,"B_3");
    bulb(ctx,277,bottom,view.bank34,"B_4");
    for (const [x,y] of [[joint,top],[joint,row],[right,row]]) circle(ctx,x,y,4,INK);
    flow(ctx,joint,116,joint,132,view.phase,view.total,1);
    flow(ctx,joint+12,row,219,row,view.phase,view.bank2,1);
    flow(ctx,297,bottom,right-4,bottom,view.phase,view.bank34,.5);
    label(ctx,view.fault==="normal"?"示範每盞燈泡 2 Ω":"紅線標示低阻旁路，斷口標示開路",30,313,MUTED,15);
    readout(ctx,"V 正端","3 V",401,732,103,POS,20);
    readout(ctx,"V 負端",unit(view.middle,"V"),401,732,146,NEG,20);
    line(ctx,[[401,167],[732,167]],RULE,1.3);
    readout(ctx,"V_表",unit(view.voltage,"V"),401,732,216,SAFE,27);
    const explanation={
      normal:"兩個 V 端點跨 B₁",
      b1short:"V 的兩端等勢",
      b1open:"斷口有電勢差，幹線電流為零",
      b2short:"B₃、B₄ 的支路兩端等勢",
    };
    label(ctx,explanation[view.fault],401,276,INK,18);
    banner(ctx,"把電池組負端取作 0 V",view.fault==="b1open"?"電路斷開":"沿藍箭嘴追蹤電流");
  }

  const MODELS={
    a1:{init:a1Initial,view:a1View,controls:a1Controls,draw:drawA1,animated:true,advance:advanceFlow,preset:a1Preset},
    a2:{init:a2Initial,view:a2View,controls:a2Controls,draw:drawA2,animated:true,advance:advanceFlow,preset:a2Preset},
    a3:{init:a3Initial,view:a3View,controls:a3Controls,draw:drawA3,animated:true,advance:advanceFlow,preset:a3Preset},
    a4:{init:a4Initial,view:a4View,controls:a4Controls,draw(ctx,state,view) {
      if (state.mode==="parallel") drawParallel(ctx,view);
      else drawFaults(ctx,view);
    },animated:true,advance:advanceFlow,preset:a4Preset},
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
