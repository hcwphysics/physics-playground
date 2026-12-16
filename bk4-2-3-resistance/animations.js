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
  const bounds = (low, high) => () => [low, high, 1];

  function number(value, digits = 3) {
    if (value === 0) return "0";
    const [mantissa, power] = value.toPrecision(digits).split("e");
    if (power === undefined) return mantissa;
    const exponent = String(Number(power)).replace("-", "⁻").replace(/\d/g, digit => SUPERSCRIPT[Number(digit)]);
    return mantissa + "×10" + exponent;
  }

  function plot(ctx, {x, y, w, h, xmax, ymax, xTicks, yTicks, xName, yName}) {
    const point = (a, b) => [x + w * a / xmax, y + h * (1 - b / ymax)];
    for (const tick of xTicks) {
      const [px] = point(tick, 0);
      line(ctx, [[px,y],[px,y+h]], RULE, 1);
      label(ctx,tick,px,y+h+20,MUTED,14,"center",620);
    }
    for (const tick of yTicks) {
      const [,py] = point(0,tick);
      line(ctx, [[x,py],[x+w,py]], RULE, 1);
      if (tick) label(ctx,tick,x-9,py+5,MUTED,14,"right",620);
    }
    arrow(ctx,x,y+h,x+w+5,y+h,INK,1.6,7);
    arrow(ctx,x,y+h,x,y-5,INK,1.6,7);
    label(ctx,yName,x+3,y-12,INK,15);
    label(ctx,xName,x+w,y+h+36,INK,15,"right");
    return {
      point,
      clipped(draw) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x,y,w,h);
        ctx.clip();
        draw();
        ctx.restore();
      },
      xmax,
    };
  }

  function dashed(ctx, points, paint, width = 2) {
    ctx.save();
    ctx.setLineDash([7,5]);
    line(ctx, points, paint, width);
    ctx.restore();
  }

  function selectControl(parent, id, title, options, initial, change) {
    const slot = document.createElement("label");
    slot.className = "select-slot";
    const prompt = document.createElement("span");
    prompt.textContent = title;
    const field = document.createElement("select");
    field.dataset.motionAction = id;
    for (const [name, caption] of options) field.add(new Option(caption, name));
    field.value = initial;
    field.addEventListener("change", () => change(field.value));
    slot.append(prompt,field);
    parent.append(slot);
    return field;
  }

  function checkControl(parent, id, title, change) {
    const slot = document.createElement("label");
    slot.className = "toggle-slot";
    const field = document.createElement("input");
    field.type = "checkbox";
    field.dataset.motionAction = id;
    field.addEventListener("change", () => change(field.checked));
    slot.append(field,document.createTextNode(title));
    parent.append(slot);
    return field;
  }

  function measureCard(ctx, tag, reading, x, y, w, tint = GREEN_WASH) {
    box(ctx,x,y,w,48,tint,null,8);
    subLabel(ctx,tag,x+8,y+31,INK,16);
    label(ctx,reading,x+w-7,y+31,INK,16,"right");
  }

  function terminal(ctx,x,y,mark) {
    circle(ctx,x,y,4,INK);
    label(ctx,mark,x,y+21,INK,15,"center");
  }

  function meterSymbol(ctx,x,y,mark) {
    circle(ctx,x,y,17,CARD,INK);
    label(ctx,mark,x,y+6,INK,18,"center");
  }

  const WIRE_R = 4.2;
  const FULL_RHEOSTAT = 12;
  const SUPPLY = 6;
  const a1Initial = () => ({terminals:"pr", contact:0, closed:false, paused:true, time:0, records:[]});
  const effectiveTicks = state => ({pr:100-state.contact,qr:state.contact,pq:100})[state.terminals];

  function a1View(state) {
    const effective = effectiveTicks(state);
    const variable = effective * FULL_RHEOSTAT / 100;
    const total = variable + WIRE_R;
    const current = state.closed ? SUPPLY / total : 0;
    const voltage = current * WIRE_R;
    return {
      mode:state.terminals, contact:state.contact, effective, variable, total,
      current, voltage, resistance:state.closed ? WIRE_R : null,
      closed:state.closed, points:state.records.length,
      status:state.closed
        ? "電路閉合，電流 "+number(current)+" A，電阻線電壓 "+number(voltage)+" V。已存 "+state.records.length+" 個工作點。"
        : "電路斷開。閉合後可量度並記錄讀數。已存 "+state.records.length+" 個工作點。",
    };
  }

  function a1Controls(state,ui) {
    const first = ui.row();
    ui.group(first,"a1-term","接線端鈕",[["pr","P–R"],["qr","Q–R"],["pq","P–Q"]],
      () => state.terminals, mode => {
        state.terminals=mode;
        state.closed=false;
        state.paused=true;
        state.time=0;
      });
    const toggle = ui.button(first,"a1-switch","閉合開關",() => {
      state.closed=!state.closed;
      state.paused=!state.closed || reducedMotion.matches;
    });
    const record = ui.button(first,"a1-record","記錄讀數",() => {
      const key = effectiveTicks(state);
      if (!state.closed || state.records.some(point => point.key===key)) return;
      const {current,voltage} = a1View(state);
      state.records.push({key,current,voltage});
    });
    record.classList.add("primary-control");
    const second = ui.row();
    ui.range(second,"a1-contact","觸頭位置",bounds(0,100),() => state.contact,
      value => {state.contact=value;},value => value+"%");
    const play = ui.button(second,"a1-play","暫停流動",() => {state.paused=!state.paused;});
    ui.button(second,"a1-reset","重設",()=>Object.assign(state,a1Initial()));
    ui.observe(()=>{
      toggle.textContent=state.closed ? "斷開開關" : "閉合開關";
      toggle.setAttribute("aria-pressed",String(state.closed));
      record.disabled=!state.closed || state.records.some(point=>point.key===effectiveTicks(state));
      record.title=state.closed && record.disabled ? "這組讀數已記錄" : "";
      play.textContent=reducedMotion.matches ? "少動態・定格" : state.paused ? "播放流動" : "暫停流動";
      play.disabled=!state.closed || reducedMotion.matches;
    });
  }

  function drawRheostat(ctx,state,view) {
    const wire = view.closed ? SAFE : INK;
    box(ctx,12,12,408,327,CARD);
    box(ctx,432,12,316,327,"#eff5f3");
    label(ctx,"伏安法電路",26,44,INK,23);
    label(ctx,view.closed ? "已閉合" : "已斷開",403,44,view.closed ? SAFE : POS,17,"right");
    label(ctx,"記錄的 V–I 讀數",447,44,INK,21);

    line(ctx,[[117,92],[53,92],[53,202],[79,202]],wire,3);
    line(ctx,[[130,92],[192,92]],wire,3);
    line(ctx,[[228,92],[293,92],[293,159],[377,159],[377,202],[264,202]],wire,3);
    line(ctx,[[113,202],[167,202]],wire,3);
    line(ctx,[[117,74],[117,110]],INK,3);
    line(ctx,[[130,82],[130,102]],INK,5);
    label(ctx,"6.0 V",123,69,INK,14,"center");
    label(ctx,"+",105,85,POS,15,"right");
    circle(ctx,192,92,3,INK);
    circle(ctx,228,92,3,INK);
    line(ctx,[[192,92],[228,view.closed?92:77]],wire,2.4);
    box(ctx,283,114,20,31,WARM_WASH,INK,1);
    arrow(ctx,270,147,312,112,POS,1.7,7);
    label(ctx,"變阻器",319,138,POS,16);
    meterSymbol(ctx,96,202,"A");
    label(ctx,"+",75,183,POS,15);
    box(ctx,167,191,97,22,BLUE_WASH,INK,2);
    label(ctx,"被測電阻線",215,181,INK,16,"center");
    line(ctx,[[151,202],[151,243],[198,243]],NEG,2);
    line(ctx,[[232,243],[280,243],[280,202]],NEG,2);
    circle(ctx,151,202,3,INK);
    circle(ctx,280,202,3,INK);
    meterSymbol(ctx,215,243,"V");
    label(ctx,"+",195,224,POS,15);

    if (view.closed) {
      arrow(ctx,53,111,53,166,SAFE,2,7);
      label(ctx,"I",40,150,SAFE,16,"right");
      const t = (state.time * (1 + view.current) * .55) % 1;
      circle(ctx,53,107+80*t,4.6,SAFE,CARD);
      circle(ctx,128+30*t,202,4.6,SAFE,CARD);
      circle(ctx,377,197-25*t,4.6,SAFE,CARD);
    }
    const q=81,p=369,railY=294,rodY=274;
    const contact=q+(p-q)*view.contact/100;
    const start=view.mode==="pr" ? contact : q;
    const end=view.mode==="qr" ? contact : p;
    line(ctx,[[q,railY],[p,railY]],RULE,9);
    if (start < end) line(ctx,[[start,railY],[end,railY]],POS,8);
    line(ctx,[[q,rodY],[p,rodY]],MUTED,2);
    line(ctx,[[contact,rodY],[contact,railY-2]],INK,2);
    circle(ctx,contact,railY,5,CARD,INK);
    terminal(ctx,q,railY,"Q");
    terminal(ctx,p,railY,"P");
    circle(ctx,q,rodY,4,INK);
    label(ctx,"R",64,279,INK,15,"right");
    subLabel(ctx,"l_有效",155,322,INK,18);
    label(ctx,view.effective+"% 線圈",342,322,POS,16,"right");

    const graph = plot(ctx,{x:476,y:76,w:250,h:214,xmax:1.57,ymax:6.55,
      xTicks:[0,.3,.6,.9,1.2],yTicks:[0,2,4,6],xName:"I / A",yName:"V / V"});
    if (state.records.length) {
      const maxI = Math.max(...state.records.map(point=>point.current));
      const points = [graph.point(0,0),graph.point(maxI,maxI*WIRE_R)];
      graph.clipped(()=>{
        if (state.records.length===1) dashed(ctx,points,SAFE,2);
        else line(ctx,points,SAFE,3);
        for (const point of state.records) circle(ctx,...graph.point(point.current,point.voltage),5,POS,CARD);
      });
    }
    if (!state.records.length) label(ctx,"閉合後記錄工作點",607,187,MUTED,17,"center");
    label(ctx,"已記錄 "+view.points+" 點",445,326,MUTED,15);

    measureCard(ctx,"I_迴",number(view.current)+" A",12,348,140);
    measureCard(ctx,"V_線",number(view.voltage)+" V",161,348,140,BLUE_WASH);
    measureCard(ctx,"R_線",view.resistance===null ? "待測" : "4.20 Ω",310,348,140);
    measureCard(ctx,"R_變",number(view.variable)+" Ω",459,348,140,WARM_WASH);
    measureCard(ctx,"R_總",number(view.total)+" Ω",608,348,140);
  }


  const metalResistance = temperature => 2.5 * (1 + .0045*(temperature-20));
  const semiResistance = temperature => 6 / Math.sqrt(1 + .02*(temperature-20));
  const workingTemperature = current => 20 + 200*current*current;
  const CURVES = {
    p:{
      name:"例題 6 金屬線 P（2.5 Ω）", max:110, start:100, vMax:30, iMax:11,
      vTicks:[0,5,10,15,20,25], iTicks:[0,2,4,6,8,10], input:"電流",
      at:tick=>({v:2.5*tick/10,i:tick/10,dv:2.5,di:1}),
    },
    piece:{
      name:"例題 7 分段直線", max:40, start:20, vMax:4.3, iMax:1.65,
      vTicks:[0,1,2,3,4], iTicks:[0,.5,1,1.5], input:"電壓",
      at:tick=>({v:tick/10,i:Math.max(0,tick-10)/20,dv:1,di:tick===10 ? null : tick<10 ? 0 : .5}),
    },
    metal:{
      name:"鎢絲燈泡", max:100, start:50, vMax:5.2, iMax:1.08,
      vTicks:[0,1,2,3,4,5], iTicks:[0,.2,.4,.6,.8,1], input:"電流",
      at:tick=>{
        const i=tick/100;
        return {i,v:i*metalResistance(workingTemperature(i)),dv:2.5+6.75*i*i,di:1};
      },
    },
    semi:{
      name:"半導體", max:100, start:50, vMax:3.1, iMax:1.08,
      vTicks:[0,.5,1,1.5,2,2.5,3], iTicks:[0,.2,.4,.6,.8,1], input:"電流",
      at:tick=>{
        const i=tick/100;
        return {i,v:i*semiResistance(workingTemperature(i)),dv:6/(1+4*i*i)**1.5,di:1};
      },
    },
  };
  const a2Initial = () => ({curve:"p",axis:"vi",tick:100,tangent:false});

  function a2View(state) {
    const curve=CURVES[state.curve];
    const {v,i,dv,di}=curve.at(state.tick);
    const vi=state.axis==="vi";
    const [run,rise]=vi ? [di,dv] : [dv,di];
    const slopeUnit=vi ? "V/A" : "A/V";
    const origin=v===0 && i===0;
    const resistance=i>0 ? v/i : null;
    const secant=origin || (vi && !i) ? null : vi ? resistance : i/v;
    const tangent=di!==null && run!==0 ? rise/run : null;
    const ratioReading=origin ? "待非零工作點" : resistance===null ? "無有限值" : number(resistance)+" Ω";
    const slopeReading=di===null ? "無唯一切線" : tangent===null ? "無有限值" : number(tangent)+" "+slopeUnit;
    return {
      curve:state.curve, axis:state.axis, tick:state.tick, vi, v, i, dv, di, run, rise, resistance,
      origin, secant, tangent, slopeUnit, ratioReading, slopeReading, showTangent:state.tangent,
      status:curve.name+"，"+(vi ? "縱電壓橫電流" : "縱電流橫電壓")+"，電阻 "+ratioReading+"。",
    };
  }

  function a2Controls(state,ui,_,change) {
    const top=ui.row();
    const select=selectControl(top,"a2-curve","導體",Object.entries(CURVES).map(([key,value])=>[key,value.name]),state.curve,curve=>{
      state.curve=curve;
      state.tick=CURVES[curve].start;
      change();
    });
    ui.group(top,"a2-axis","坐標",[["vi","V–I"],["iv","I–V"]],()=>state.axis,axis=>{state.axis=axis;});
    const check=checkControl(top,"a2-tangent","切線對比",value=>{state.tangent=value;change();});
    const row=ui.row();
    ui.range(row,"a2-point","工作點",()=>[0,CURVES[state.curve].max,1],()=>state.tick,tick=>{state.tick=tick;},tick=>{
      const {v,i}=CURVES[state.curve].at(tick);
      return state.curve==="piece" ? number(v)+" V" : number(i)+" A";
    });
    const point2=ui.button(row,"a2-2v","2 V",()=>{state.tick=20;});
    const point3=ui.button(row,"a2-3v","3 V",()=>{state.tick=30;});
    ui.button(row,"a2-reset","重設",()=>Object.assign(state,a2Initial()));
    ui.observe(()=>{
      select.value=state.curve;
      check.checked=state.tangent;
      point2.hidden=point3.hidden=state.curve!=="piece";
    });
  }

  function drawCurves(ctx,state,view) {
    const curve=CURVES[state.curve];
    const {vi,v,i,run,rise}=view;
    frame(ctx,vi ? "縱 V ／ 橫 I" : "縱 I ／ 橫 V","工作點讀數");
    const g=plot(ctx,{x:64,y:83,w:401,h:209,
      xmax:vi ? curve.iMax : curve.vMax, ymax:vi ? curve.vMax : curve.iMax,
      xTicks:vi ? curve.iTicks : curve.vTicks,yTicks:vi ? curve.vTicks : curve.iTicks,
      xName:vi ? "I / A" : "V / V", yName:vi ? "V / V" : "I / A"});
    const position=point=>g.point(...(vi ? [point.i,point.v] : [point.v,point.i]));
    const [px,py]=position(view);
    const data=Array.from({length:curve.max+1},(_,tick)=>position(curve.at(tick)));
    g.clipped(()=>{
      line(ctx,data,NEG,4);
      if (!view.origin) {
        dashed(ctx,[[px,292],[px,py],[64,py]],RULE,2);
        line(ctx,[g.point(0,0),[px,py]],SAFE,3);
      }
      if (view.showTangent && view.di!==null) {
        const x=vi ? i : v;
        const y=vi ? v : i;
        const span=run === 0 ? 10 : g.xmax / Math.abs(run);
        dashed(ctx,[g.point(x-span*run,y-span*rise),g.point(x+span*run,y+span*rise)],POS,2.6);
      }
    });
    circle(ctx,px,py,5.5,POS,CARD);

    metric(ctx,"V",number(v)+" V",94,POS);
    metric(ctx,"I",number(i)+" A",126,NEG);
    metric(ctx,state.curve==="p" ? "R_P" : "R_點",view.ratioReading,162,SAFE);
    line(ctx,[[525,177],[729,177]],RULE);
    metric(ctx,"m_割",view.secant===null ? "—" : number(view.secant)+" "+view.slopeUnit,210,SAFE);
    metric(ctx,"m_切",view.showTangent ? view.slopeReading : "按選項顯示",252,POS);
    label(ctx,vi ? "原點割線讀 V/I" : "原點割線讀 I/V",525,300,MUTED,16);
    const guidance = state.curve==="piece" && view.i===0
      ? view.origin ? "原點是作圖參照。選一個有電流的工作點來量度 V/I。"
        : "電流為零。本點無有限 V/I；在 1 V 轉折點也沒有唯一切線。"
      : "海藍曲線　墨綠原點割線　磚紅虛線為局部切線";
    caption(ctx,guidance);
  }

  const MATERIALS = {
    cu:{name:"銅",rho:1.7e-8,basis:"原表參考值"},
    ni:{name:"鎳鉻合金",rho:1e-6,basis:"示教近似"},
    fe:{name:"鐵",rho:1e-7,basis:"示教近似"},
    steel:{name:"鋼線",rho:1.5e-7,basis:"示教近似"},
    example:{name:"銅線",rho:1.742e-8,basis:"例題 8 原題反算"},
  };
  const a3Initial=()=>({material:"cu",length:100,diameter:1000,mode:"plain",exactArea:null});
  const areaOf=d=>Math.PI*(d/2)**2;
  const geometry=(l,d,material,exactArea=null)=>{
    const area=exactArea ?? areaOf(d);
    return {l,d,area,resistance:material.rho*l/area};
  };

  function a3Preset(state,mode) {
    if (mode==="half") {
      Object.assign(state,{material:"example",length:500,diameter:407,mode,exactArea:1.3e-7});
    } else if (mode==="double") {
      Object.assign(state,{material:"steel",length:100,diameter:1600,mode,exactArea:null});
    } else {
      Object.assign(state,{material:"fe",length:100,diameter:800,mode,exactArea:null});
    }
  }

  function a3View(state) {
    const material=MATERIALS[state.material];
    const length=state.length/100;
    const diameter=state.exactArea ? 2*Math.sqrt(state.exactArea/Math.PI) : state.diameter/1e6;
    const here=geometry(length,diameter,material,state.exactArea);
    const reference=state.mode==="half" ? geometry(10,2*Math.sqrt(1.3e-7/Math.PI),material,1.3e-7)
      : state.mode==="double" ? geometry(1,.0008,material)
      : state.mode==="dse" ? geometry(length,diameter/Math.sqrt(2),material)
      : geometry(1,.001,material);
    const dse=state.mode==="dse";
    const displayA=dse ? here : reference;
    const displayB=dse ? reference : here;
    return {
      mode:state.mode, material:state.material, name:material.name, rho:material.rho, basis:material.basis,
      dse,length,diameter,here,reference,displayA,displayB,
      currentP:dse ? 1/here.resistance : null,currentQ:dse ? 1/reference.resistance : null,
      status:material.name+"，20 °C，長度 "+number(length)+" m，電阻 "+number(here.resistance)+" Ω。" +
        (dse ? "同壓下通過 P 的電流為通過 Q 的兩倍。" : "改變尺寸時電阻率保持。"),
    };
  }

  function a3Controls(state,ui) {
    const top=ui.row();
    ui.group(top,"a3-material","物料",[["cu","銅"],["ni","鎳鉻合金"],["fe","鐵"]],
      ()=>state.material,value=>{state.material=value;state.mode="plain";});
    const half=ui.button(top,"a3-half","長度減半",()=>a3Preset(state,"half"));
    const double=ui.button(top,"a3-double","鋼線直徑加倍",()=>a3Preset(state,"double"));
    const dse=ui.button(top,"a3-dse","DSE 訓練 1",()=>a3Preset(state,"dse"));
    const second=ui.row();
    ui.range(second,"a3-length","長度",bounds(10,2000),()=>state.length,value=>{state.length=value;},
      tick=>(tick/100).toFixed(2)+" m");
    ui.range(second,"a3-diameter","直徑",bounds(100,4000),()=>state.diameter,value=>{
      state.diameter=value;
      state.exactArea=null;
    },tick=>(state.exactArea ? "≈" : "")+(tick/1000).toFixed(3)+" mm");
    ui.button(second,"a3-reset","重設",()=>Object.assign(state,a3Initial()));
    ui.observe(()=>{
      half.setAttribute("aria-pressed",String(state.mode==="half"));
      double.setAttribute("aria-pressed",String(state.mode==="double"));
      dse.setAttribute("aria-pressed",String(state.mode==="dse"));
    });
  }

  function cylinder(ctx,x,y,length,halfHeight,paint,fill) {
    const end=x+length;
    box(ctx,x,y-halfHeight,length,2*halfHeight,fill,paint,0);
    ctx.beginPath();
    ctx.ellipse(end,y,Math.max(2,halfHeight*.42),halfHeight,0,0,Math.PI*2);
    ctx.fillStyle=fill;
    ctx.fill();
    ctx.strokeStyle=paint;
    ctx.lineWidth=1.7;
    ctx.stroke();
  }

  function drawGeometry(ctx,_,view) {
    frame(ctx,"導線長度與放大截面",view.dse ? "並聯鐵線" : "同一物料");
    const {displayA:a,displayB:b,dse}=view;
    const lengthMax=Math.max(a.l,b.l);
    const diameterMax=Math.max(a.d,b.d);
    label(ctx,"共同線長比例",29,85,MUTED,15);
    for (const [wire,y,name,color,fill] of [[a,123,dse?"P":"參考",NEG,BLUE_WASH],[b,181,dse?"Q":"現值",SAFE,GREEN_WASH]]) {
      label(ctx,name,32,y+5,color,17);
      cylinder(ctx,89,y,277*wire.l/lengthMax,8+7*wire.d/diameterMax,color,fill);
      label(ctx,number(wire.l)+" m",470,y+5,INK,17,"right");
    }
    line(ctx,[[30,207],[476,207]],RULE);
    label(ctx,"截面圖採共同放大倍率",29,232,MUTED,15);
    circle(ctx,145,273,31*a.d/diameterMax,BLUE_WASH,NEG);
    circle(ctx,352,273,31*b.d/diameterMax,GREEN_WASH,SAFE);
    if (dse) {
      subLabel(ctx,"A_P",145,278,NEG,17,"center");
      subLabel(ctx,"A_Q",352,278,SAFE,17,"center");
    }
    label(ctx,number(a.area*1e6)+" mm²",145,323,NEG,16,"center");
    label(ctx,number(b.area*1e6)+" mm²",352,323,SAFE,16,"center");
    label(ctx,view.name+" · 20 °C",525,88,INK,18);
    label(ctx,"ρ = "+number(view.rho)+" Ω m",525,115,SAFE,17);
    label(ctx,view.basis,525,140,MUTED,15);
    if (dse) {
      metric(ctx,"r_P",number(a.d*500)+" mm",172,NEG);
      metric(ctx,"r_Q",number(b.d*500)+" mm",205,SAFE);
      metric(ctx,"I_P",number(view.currentP)+" A",245,NEG);
      metric(ctx,"I_Q",number(view.currentQ)+" A",276,SAFE);
      label(ctx,"同一電壓 1.00 V（示教）",525,311,MUTED,15);
      caption(ctx,"等長同材的並聯鐵線　I(P) 為 I(Q) 的兩倍　Q 的半徑為 P 的 1/√2");
    } else {
      metric(ctx,"R_原",number(a.resistance)+" Ω",184,NEG);
      metric(ctx,"R_現",number(b.resistance)+" Ω",222,SAFE);
      label(ctx,"改尺寸時 ρ 不變",525,273,SAFE,18);
      label(ctx,"A = π(d/2)²",525,306,MUTED,17);
      const tip = view.mode==="double" ? "鋼線比較　同長同溫時，直徑加倍令截面積成四倍、電阻成四分一。"
        : view.mode==="half" ? "以原例題 8 的銅線量值為參考。同截面時，電阻與長度成正比。"
        : "固定物料和溫度。用滑桿單獨改變長度或直徑，觀察電阻。";
      caption(ctx,tip);
    }
  }


  const MAX_HEAT = 40;
  const TEMP_STEP = 5;
  const a4Initial=()=>({material:"metal",tick:0,time:0,carry:0,paused:true});
  const temperatureOf=tick=>20+TEMP_STEP*tick;

  function a4View(state) {
    const t=temperatureOf(state.tick);
    const isMetal=state.material==="metal";
    const model=isMetal ? metalResistance : semiResistance;
    const i=Math.sqrt(state.tick/MAX_HEAT);
    const resistance=model(t);
    const cold=model(20);
    const hot=model(220);
    return {
      material:state.material,t,i,v:i*resistance,resistance,cold,hot,isMetal,
      status:state.paused
        ? (isMetal?"金屬鎢絲":"半導體")+"，溫度 "+t+" °C，電阻 "+number(resistance)+" Ω。"
        : "正在加熱。可暫停以對讀歐姆計和線圖。",
    };
  }

  function a4Controls(state,ui) {
    const row=ui.row();
    ui.group(row,"a4-material","樣品",[["metal","金屬（鎢絲）"],["semi","半導體"]],
      ()=>state.material,m=>{state.material=m;state.paused=true;});
    const heat=ui.button(row,"a4-heat","加熱示範",()=>{state.paused=!state.paused;});
    heat.classList.add("primary-control");
    const step=ui.button(row,"a4-step","逐步升溫",()=>{
      state.paused=true;
      state.tick=Math.min(MAX_HEAT,state.tick+4);
      state.carry=0;
    });
    ui.button(row,"a4-reset","重設",()=>Object.assign(state,a4Initial()));
    ui.range(ui.row(),"a4-temperature","溫度",bounds(0,MAX_HEAT),()=>state.tick,tick=>{
      state.tick=tick;
      state.carry=0;
      state.paused=true;
    },tick=>temperatureOf(tick)+" °C");
    ui.observe(()=>{
      heat.textContent=reducedMotion.matches ? "少動態・用步進"
        : state.tick===MAX_HEAT ? "已達 220 °C" : state.paused ? "加熱示範" : "暫停";
      heat.disabled=state.tick===MAX_HEAT || reducedMotion.matches;
      step.disabled=state.tick===MAX_HEAT;
    });
  }

  function advanceHeat(state,delta) {
    state.carry+=delta;
    const steps=Math.floor(state.carry/.145);
    if (!steps) return false;
    state.carry-=steps*.145;
    state.tick=Math.min(MAX_HEAT,state.tick+steps);
    if (state.tick===MAX_HEAT) state.paused=true;
    return true;
  }

  function drawHeating(ctx,state,view) {
    box(ctx,12,12,341,327,CARD);
    box(ctx,365,12,383,327,"#eff5f3");
    label(ctx,view.isMetal ? "線圈與歐姆計" : "半導體與歐姆計",26,44,INK,22);
    label(ctx,"自熱示教 V–I",382,44,INK,21);
    const heat=state.tick/MAX_HEAT;
    box(ctx,30,68,137,82,INK,null,8);
    box(ctx,39,79,119,37,"#e9f3eb",null,5);
    label(ctx,number(view.resistance)+" Ω",151,106,INK,22,"right");
    label(ctx,"歐姆計",98,140,"#e9f3eb",16,"center");
    circle(ctx,74,152,4,POS);
    circle(ctx,126,152,4,NEG);
    line(ctx,[[74,155],[74,202],[181,202]],POS,2.5);
    line(ctx,[[126,155],[126,178],[321,178],[321,202],[302,202]],NEG,2.5);
    box(ctx,179,183,125,39,"rgba(209,110,57,"+(.10+heat*.42)+")",null,16);
    if (view.isMetal) {
      const coil=Array.from({length:109},(_,n)=>[187+n,202+Math.sin(n*Math.PI/7)*9]);
      line(ctx,coil,heat>.45 ? POS : INK,2.4);
    } else {
      box(ctx,193,190,100,24,heat>.45 ? WARM_WASH : BLUE_WASH,INK,4);
      label(ctx,"半導體",244,207,INK,14,"center");
    }
    label(ctx,"設定溫度 "+view.t+" °C",180,246,INK,17,"center");
    const ramp=ctx.createLinearGradient(39,0,320,0);
    ramp.addColorStop(0,NEG);
    ramp.addColorStop(1,POS);
    ctx.fillStyle=ramp;
    ctx.fillRect(39,255,282,8);
    const location=39+282*heat;
    line(ctx,[[location,251],[location,269]],INK,2);
    subLabel(ctx,"T_冷 = 20 °C",39,286,NEG,16);
    subLabel(ctx,"T_熱 = 220 °C",321,286,POS,16,"right");
    subLabel(ctx,"R_冷 = "+number(view.cold)+" Ω",28,320,INK,16);
    subLabel(ctx,"R_熱 = "+number(view.hot)+" Ω",336,320,INK,16,"right");

    const g=plot(ctx,{x:410,y:82,w:308,h:202,xmax:1.08,ymax:5.2,
      xTicks:[0,.2,.4,.6,.8,1],yTicks:[0,1,2,3,4,5],xName:"I / A",yName:"V / V"});
    const curve=CURVES[view.material];
    const data=Array.from({length:curve.max+1},(_,tick)=>{
      const p=curve.at(tick);
      return g.point(p.i,p.v);
    });
    const point=g.point(view.i,view.v);
    g.clipped(()=>{
      line(ctx,data,NEG,3.5);
      if (view.i) line(ctx,[g.point(0,0),point],SAFE,2.5);
    });
    circle(ctx,...point,5.5,POS,CARD);
    subLabel(ctx,"T_工作 = "+view.t+" °C",468,322,INK,16);
    caption(ctx,view.isMetal
      ? "金屬：溫度升高，電阻增大。自熱曲線向上彎，原點割線變陡。"
      : "半導體模型：溫度升高，電阻減小。自熱曲線向下彎，原點割線變平。");
  }

  const MODELS={
    a1:{init:a1Initial,controls:a1Controls,view:a1View,draw:drawRheostat,animated:true},
    a2:{init:a2Initial,controls:a2Controls,view:a2View,draw:drawCurves},
    a3:{init:a3Initial,controls:a3Controls,view:a3View,draw:drawGeometry},
    a4:{init:a4Initial,controls:a4Controls,view:a4View,draw:drawHeating,animated:true,advance:advanceHeat},
  };

  function mount() {
    const models=new Map();
    let active=null;
    let suspended=false;
    let focused=document.hasFocus();
    let frameId=0;
    let lastFrame=0;

    function canAnimate() {
      return Boolean(active?.spec.animated && !active.state.paused && !suspended && focused &&
        !document.hidden && !reducedMotion.matches);
    }

    function draw(model,updateControls=true) {
      const view=model.spec.view(model.state);
      const ctx=model.context;
      model.figure.dataset.playing=String(model===active && canAnimate());
      if (updateControls) model.ui.update(view);
      ctx.clearRect(0,0,WIDTH,HEIGHT);
      ctx.fillStyle="#fdfdf8";
      ctx.fillRect(0,0,WIDTH,HEIGHT);
      model.spec.draw(ctx,model.state,view);
    }

    function tick(now) {
      frameId=0;
      if (!canAnimate()) return;
      const delta=lastFrame ? Math.min(now-lastFrame,70)/1000 : 0;
      lastFrame=now;
      active.state.time+=delta;
      const updateControls=active.spec.advance?.(active.state,delta) ?? false;
      draw(active,updateControls);
      if (canAnimate()) frameId=requestAnimationFrame(tick);
    }

    function sync() {
      cancelAnimationFrame(frameId);
      frameId=0;
      lastFrame=0;
      if (!active) return;
      draw(active);
      if (canAnimate()) frameId=requestAnimationFrame(tick);
    }

    function stop() {
      if (active?.spec.animated) active.state.paused=true;
    }

    for (const figure of document.querySelectorAll(".animation[data-model]")) {
      const spec=MODELS[figure.dataset.model];
      const context=figure.querySelector("canvas").getContext("2d");
      const state=spec.init();
      const change=()=>model===active ? sync() : draw(model);
      const ui=controls(figure.querySelector(".motion-controls"),change);
      const model={figure,context,spec,state,ui};
      spec.controls(state,ui,context.canvas,change);
      models.set(figure.closest("[data-coordinate]"),model);
      draw(model);
    }
    window.addEventListener("focus",()=>{focused=true;sync();});
    window.addEventListener("blur",()=>{focused=false;stop();sync();});
    document.addEventListener("visibilitychange",()=>{if(document.hidden) stop();sync();});
    reducedMotion.addEventListener("change",()=>{if(reducedMotion.matches) stop();sync();});
    document.fonts.ready.then(sync);

    return {
      activate(slide) {
        const next=models.get(slide) ?? null;
        if (active && next!==active) {
          stop();
          active.figure.dataset.playing="false";
        }
        active=next;
        sync();
      },
      step() {},
      suspend(value) {
        suspended=value;
        if (value) stop();
        sync();
      },
      inspect() {
        if (!active) return null;
        return {...active.spec.view(active.state),
          playing:canAnimate(), elapsed:active.state.time ?? null,
          paused:Boolean(active.state.paused), reduced:reducedMotion.matches};
      },
    };
  }

  window.OxfordMotion={mount};
})();
