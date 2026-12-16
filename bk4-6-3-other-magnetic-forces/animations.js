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

  function polygon(ctx, points, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fillStyle=fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle=stroke;
      ctx.lineWidth=1.5;
      ctx.stroke();
    }
  }

  function selectOption(parent,key,title,options,current,choose,ui) {
    const slot=document.createElement("div");
    slot.className="select-slot";
    const caption=document.createElement("label");
    caption.htmlFor=key;
    caption.textContent=title;
    const select=document.createElement("select");
    select.id=key;
    select.dataset.motionAction=key;
    for (const [value,name] of options) select.add(new Option(name,value));
    select.addEventListener("change",()=>choose(select.value));
    slot.append(caption,select);
    parent.append(slot);
    ui.observe(()=>{select.value=current();});
  }

  function stop(state) {
    state.paused=true;
    state.elapsed=0;
  }

  function transport(ui,row,key,state,step,reset,nextLabel="下一步") {
    row.classList.add("model-transport");
    const play=ui.button(row,key+"-play","播放示範",()=>{ state.paused=!state.paused; state.elapsed=0; });
    play.classList.add("primary-control");
    ui.button(row,key+"-step",nextLabel,()=>{stop(state);step(state);});
    ui.button(row,key+"-reset","重設",()=>Object.assign(state,reset()));
    ui.observe(()=>{
      play.disabled=reducedMotion.matches;
      play.textContent=reducedMotion.matches?"以步進示範":state.paused?"播放示範":"暫停";
      play.setAttribute("aria-pressed",String(!state.paused));
    });
  }

  const radians = degrees => degrees * Math.PI / 180;
  const fixed = (value, digits = 2) =>
    (Math.abs(value) < .5 * 10 ** -digits ? 0 : value).toFixed(digits).replace("-", "−");
  const signed = (value, digits = 3) =>
    (value > 0 ? "+" : "") + fixed(value, digits);

  function axisSymbol(ctx, x, y, direction, color, radius = 13) {
    circle(ctx, x, y, radius, "white", color);
    if (direction > 0) {
      circle(ctx, x, y, radius * .23, color);
    } else if (direction < 0) {
      const d = radius * .41;
      line(ctx, [[x - d, y - d], [x + d, y + d]], color, 2);
      line(ctx, [[x + d, y - d], [x - d, y + d]], color, 2);
    } else {
      line(ctx, [[x - 4, y], [x + 4, y]], color, 2);
    }
  }

  function dataRows(ctx, left, right, top, spacing, rows) {
    rows.forEach(([name, value, color = INK], index) => {
      const y = top + index * spacing;
      if (name.includes("_")) subLabel(ctx, name, left, y, color, 18);
      else label(ctx, name, left, y, color, 16);
      label(ctx, value, right, y, color, 16, "right", 660);
    });
  }

  const TAU = 2 * Math.PI;
  const QE = 1.60e-19;
  const ME = 9.11e-31;
  const vacuumFactor = 2e-7;
  const mod = (x, w) => (x % w + w) % w;
  const hypot = v => Math.hypot(...v);
  const mul = (c, v) => v.map(x => c * x);
  const add = (a, b) => a.map((x, i) => x + b[i]);
  const cross = ([x,y,z], [a,b,c]) => [y*c-z*b, z*a-x*c, x*b-y*a];
  const directionMark = value => value < 0 ? "←" : value > 0 ? "→" : "";
  const signWord = n => n < 0 ? "向下" : n > 0 ? "向上" : "零";
  const degreesToRadians = x => x * Math.PI / 180;

  function quantity(value, unit = "") {
    if (!value) return "0" + (unit ? " " + unit : "");
    const [mantissa, exponent] = Math.abs(value).toExponential(2).split("e");
    const power = Number(exponent);
    const superscript = String(power).replace(/[-0-9]/g, x => x === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(x)]);
    const digits = power >= -1 && power <= 2 ? Number(Math.abs(value).toPrecision(3)).toString() : mantissa + " × 10" + superscript;
    return (value < 0 ? "−" : "") + digits + (unit ? " " + unit : "");
  }

  function pick(ui, parent, key, title, options, get, set, change) {
    selectOption(parent,key,title,options,get,value => { set(value); change(); },ui);
  }

  const wiresPresets = {
    same:    {names:["P","Q"], current:[2,2], sign:[1,1], gaps:[.10], target:1},
    opposite:{names:["P","Q"], current:[2,2], sign:[-1,1], gaps:[.10], target:1},
    ex8:     {names:["X","Y"], current:[3,2], sign:[1,1], gaps:[.10], target:1},
    ex9:     {names:["X","Y","Z"], current:[1,2,1], sign:[1,-1,-1], gaps:[.10,.20], target:1, vertical:true},
    exercise:{names:["P","Q","R"], current:[4,3,2], sign:[-1,-1,1], gaps:[.30,.10], target:0},
    ac:      {names:["X","Y"], current:[2,2], sign:[1,-1], gaps:[.10], target:0, vertical:true},
  };

  function wireConfig(key) {
    const p = wiresPresets[key];
    return { ...p, current:[...p.current], sign:[...p.sign], gaps:[...p.gaps], preset:key, vertical:Boolean(p.vertical),
      mode:key==="ac" ? "ac" : p.names.length===3 ? "triple" : "double",
      paused:true, elapsed:0, phase:90, topology:"series" };
  }
  const a1Initial = () => wireConfig("same");

  function a1Preset(s, key) {
    const next = key.replace(/^a1-/,"");
    if (!Object.hasOwn(wiresPresets,next)) return false;
    Object.assign(s, wireConfig(next));
    return true;
  }

  function a1View(s) {
    let current = s.current.map((v,i) => v * s.sign[i]);
    if (s.mode==="ac") {
      const p = Math.sin(degreesToRadians(s.phase));
      const i = Math.abs(p)<1e-10 ? 0 : p*s.current[0];
      current = [i, (s.topology==="series" ? -1 : 1)*i];
    }
    const loc = [0];
    for (const gap of s.gaps) loc.push(loc.at(-1)+gap);
    const forces = loc.map((x,index) => loc.map((other,j) => j===index ? 0 :
      vacuumFactor*current[index]*current[j]/(other-x)));
    const net = forces.map(row => row.reduce((sum,value)=>sum+value,0));
    const fieldP = vacuumFactor*current[0]/s.gaps[0];
    const fieldQ = -vacuumFactor*current[1]/s.gaps[0];
    const first = forces[0][1], second = forces[1][0];
    const effect = first > 0 ? "相吸" : first < 0 ? "排斥" : "磁力為零";
    const d = s.vertical ? signWord(-net[s.target]) : net[s.target] > 0 ? "向右" : net[s.target] < 0 ? "向左" : "零";
    const status = s.mode==="triple"
      ? s.names[s.target]+" 的每米合力 "+quantity(Math.abs(net[s.target]),"N/m")+"，"+d+"。"
      : s.mode==="ac" ? (s.topology==="series"?"原接線：反相。":"對照接線：同相。")
        + (current[0] ? "兩線"+effect+"。" : "交流過零，兩線的磁力均為零。")
      : "兩線"+effect+"。每米磁力各為 "+quantity(Math.abs(first),"N/m")+"。";
    return { model:"a1", ...s, current, loc, forces, net, fieldP, fieldQ, first, second,effect,status };
  }

  function a1Controls(s, ui, canvas, change) {
    const modes = ui.row();
    ui.group(modes,"a1-mode","模式",[["double","雙線"],["triple","三線疊加"],["ac","交流"]],
      () => s.mode, mode => a1Preset(s,{double:"a1-same",triple:"a1-ex9",ac:"a1-ac"}[mode]));
    pick(ui,modes,"a1-preset","預設",[["same","鋁箔同向"],["opposite","鋁箔反向"],["ex8","例題 8"],
      ["ex9","例題 9"],["exercise","練習 3 Q3"],["ac","練習 3 Q2"]],()=>s.preset,value=>a1Preset(s,"a1-"+value),change);
    const currentRow = ui.row();
    const distanceRow = ui.row();
    for (const [i,key] of ["p","q","r"].entries()) {
      ui.range(currentRow,"a1-i"+key,"I"+String.fromCharCode(0x2081+i),()=>[0,6,.1],
        ()=>s.current[i]??0,v=>{s.current[i]=v;},v=>fixed(v,1)+" A");
    }
    for (const [i,key] of ["r","r2"].entries()) {
      ui.range(distanceRow,"a1-"+key,i===0?"首段距離":"次段距離",()=>[.02,.40,.01],
        ()=>s.gaps[i]??.10,v=>{s.gaps[i]=v;},v=>fixed(v,2)+" m");
    }
    const flip = ui.row();
    const flips = ["p","q","r"].map((key,i)=>ui.button(flip,"a1-flip-"+key,"反轉",()=>{s.sign[i]*=-1;}));
    ui.button(flip,"a1-reset","重設",()=>Object.assign(s,a1Initial()));
    const acRow=ui.row(), transportRow=ui.row();
    ui.group(acRow,"a1-ac","接線",[["series","原回路（反相）"],["parallel","並接對照（同相）"]],
      ()=>s.topology,key=>{stop(s);s.topology=key;});
    transport(ui,transportRow,"a1-ac",s,state=>{
      state.phase=mod((Math.floor((state.phase+.000001)/90)+1)*90,360);
    },()=>wireConfig("ac"),"下一相位");
    ui.observe(()=>{
      const isAC=s.mode==="ac", triple=s.mode==="triple";
      currentRow.hidden=isAC;
      distanceRow.hidden=isAC;
      flip.hidden=isAC;
      acRow.hidden=!isAC;
      transportRow.hidden=!isAC;
      currentRow.children[2].hidden=!triple;
      distanceRow.children[1].hidden=!triple;
      flips[2].hidden=!triple;
      for (const [i,name] of s.names.entries()) {
        currentRow.children[i].querySelector("label").textContent="電流 "+name;
        flips[i].textContent="反轉 "+name;
      }
    });
  }

  function a1Advance(s, dt) {
    if (!dt) return false;
    s.phase=mod(s.phase+Math.min(80,dt)*.18,360);
    return true;
  }

  function drawAC(ctx, v) {
    const series=v.topology==="series";
    label(ctx,series?"同一交流回路":"同端並接的對照",25,39,INK,21);
    const left=79,right=359,upper=130,lower=253;
    if (series) {
      line(ctx,[[33,upper],[right,upper],[right,lower],[33,lower]],INK,2.8);
      circle(ctx,33,upper,4,CARD,INK);
      circle(ctx,33,lower,4,CARD,INK);
      label(ctx,"∼",32,194,INK,23,"center");
    } else {
      line(ctx,[[39,upper],[right,upper],[right,lower],[39,lower],[39,upper]],INK,2.8);
      line(ctx,[[39,195],[15,195]],INK,2.6);
      line(ctx,[[right,195],[382,195]],INK,2.6);
      circle(ctx,15,195,3,CARD,INK);
      circle(ctx,382,195,3,CARD,INK);
      label(ctx,"兩線接同一對端子",199,315,MUTED,17,"center");
    }
    for (const [i,y] of [upper,lower].entries()) {
      line(ctx,[[left,y],[right-30,y]],INK,8);
      subLabel(ctx,"I_"+v.names[i],112,y-15,POS,19);
      const by=v.current[i];
      if (by) arrow(ctx,221-36*Math.sign(by),y-20,221+36*Math.sign(by),y-20,POS,3.4,10);
      else label(ctx,"零",241,y-14,MUTED,17);
      const f=v.net[i];
      if (f) arrow(ctx,217,y+Math.sign(f)*12,217,y+Math.sign(f)*39,SAFE,3.5,10);
    }
    label(ctx,"相位 "+fixed(v.phase,0)+"°",216,369,INK,18,"center");
  }

  function drawWireCrossSection(ctx,v) {
    label(ctx,v.mode==="triple"?"三條導線的端視圖":"由端面看兩條導線",27,41,INK,21);
    const total=v.loc.at(-1);
    const spacing=v.loc.length===3?82:0;
    const xs=v.loc.map((x,i)=>65+i*spacing+x/total*(282-(v.loc.length-1)*spacing));
    const cy=204;
    for (const [i,x] of xs.entries()) {
      const dir=Math.sign(v.current[i]);
      const paint=dir<0?NEG:POS;
      if (dir) {
        circle(ctx,x,cy,37,CARD,"#b0c7ce");
        circle(ctx,x,cy,53,"rgba(255,255,255,0)","#cfdddf");
        arrow(ctx,x+36,cy+6*dir,x+34,cy-11*dir,NEG,1.8,6);
      }
      axisSymbol(ctx,x,cy,dir,paint,16);
      subLabel(ctx,"I_"+v.names[i],x,119,paint,20,"center");
      label(ctx,fixed(Math.abs(v.current[i]),1)+" A",x,145,paint,16,"center");
      const force=v.net[i], s=Math.sign(force);
      if (force) arrow(ctx,x,cy+63,x+s*38,cy+63,SAFE,3.4,10);
    }
    const y=324;
    for (const [i,x] of xs.slice(0,-1).entries()) {
      const end=xs[i+1];
      line(ctx,[[x,y],[end,y]],MUTED,1.4);
      line(ctx,[[x,y-5],[x,y+5]],MUTED,1.4);
      line(ctx,[[end,y-5],[end,y+5]],MUTED,1.4);
      label(ctx,fixed(v.gaps[i],2)+" m",(x+end)/2,y+26,MUTED,17,"center");
    }
  }

  function drawWireStack(ctx,v) {
    label(ctx,"比較作用於 Y 的兩項力",27,41,INK,21);
    const total=v.loc.at(-1), ys=v.loc.map((x,i)=>95+i*65+x/total*105);
    for (const [i,y] of ys.entries()) {
      line(ctx,[[78,y],[356,y]],INK,3);
      subLabel(ctx,"I_"+v.names[i],63,y+5,POS,20,"right");
      const by=v.current[i], signed=Math.sign(by);
      if (signed) arrow(ctx,211-signed*28,y-15,211+signed*28,y-15,POS,3.2,8);
      else label(ctx,"零",216,y-9,MUTED,15,"center");
      if (i!==v.target) continue;
      for (const [which,end] of [[0,164],[2,290]]) {
        const force=v.forces[i][which];
        if (force) arrow(ctx,end,y+Math.sign(force)*5,end,y+Math.sign(force)*32,SAFE,3,9);
      }
    }
    label(ctx,"XY "+fixed(v.gaps[0],2)+" m　YZ "+fixed(v.gaps[1],2)+" m",215,376,MUTED,18,"center");
  }

  function drawA1(ctx,s,v) {
    box(ctx,12,12,396,382,CARD);
    box(ctx,419,12,329,382,"#f1f5f3");
    if (v.mode==="ac") drawAC(ctx,v);
    else if (v.vertical) drawWireStack(ctx,v);
    else drawWireCrossSection(ctx,v);
    label(ctx,v.mode==="triple" ? "同一條線上的力疊加" : "場與每單位長度磁力",437,41,INK,21);
    const fmtForce=x=>quantity(Math.abs(x),"N/m");
    if (v.mode==="triple") {
      const i=v.target;
      const rows=v.names.flatMap((name,j)=>j===i?[]:[[name+" 施於 "+v.names[i],
        fmtForce(v.forces[i][j]),SAFE]]);
      dataRows(ctx,437,731,109,38,[...rows,["F_合",fmtForce(v.net[i]),POS]]);
      label(ctx,v.vertical ? signWord(-v.net[i]) : v.net[i]<0 ? "向左" : v.net[i]>0 ? "向右" : "零",
        728,244,POS,19,"right");
      label(ctx,"每項先定方向，再求合力",437,326,MUTED,18);
      return;
    }
    const pq=v.names[0]==="P";
    const fields=pq?["B_P","B_Q"]:[v.names[0]+" 的場",v.names[1]+" 的場"];
    const pair=pq?["F_QP","F_PQ"]:[v.names[0]+" 施於 "+v.names[1],v.names[1]+" 施於 "+v.names[0]];
    const fieldUnit=x=>quantity(Math.abs(x),"T");
    const fieldDir=(x,sign)=>v.vertical?(x*sign>0?" 入頁":x?" 出頁":""):(x>0?" ↑":x<0?" ↓":"");
    dataRows(ctx,437,731,90,36,[
      [fields[0],fieldUnit(v.fieldP)+fieldDir(v.fieldP,1),NEG],
      [fields[1],fieldUnit(v.fieldQ)+fieldDir(v.fieldQ,1),NEG],
    ]);
    line(ctx,[[435,144],[732,144]],RULE);
    dataRows(ctx,437,731,183,41,[
      [pair[0],fmtForce(v.second)+" "+(v.vertical?signWord(-v.second):directionMark(v.second)),SAFE],
      [pair[1],fmtForce(v.first)+" "+(v.vertical?signWord(-v.first):directionMark(v.first)),SAFE],
    ]);
    const secondary=v.mode==="ac"?"看兩個半週的箭嘴":"作用與反作用等大、反向";
    label(ctx,v.effect,438,302,POS,26);
    label(ctx,secondary,438,350,MUTED,18);
  }

  const X = [1,0,0], Y = [0,1,0], Z_IN = [0,0,-1];
  const chargePresets = {
    ex10a: { charge: -10e-6, B:.050, nominal:200, speed:200, theta:90, field:Z_IN, perpendicular:Y },
    ex10b: { charge: 10e-6, B:.050, nominal:200, speed:200, theta:30, field:X, perpendicular:Y },
    "practice-a": { charge:-QE, B:.002, nominal:2e5, speed:0, theta:90, field:X, perpendicular:Y },
    "practice-b": { charge:2*QE, B:.004, nominal:2e5, speed:2e5, theta:0, field:X, perpendicular:Y },
    "practice-c": { charge:2*QE, B:.002, nominal:4e5, speed:4e5, theta:90, field:Z_IN, perpendicular:X },
    "practice-d": { charge:-QE, B:.004, nominal:2e5, speed:2e5, theta:40, field:X, perpendicular:Y },
  };
  const chargeOptions = [["ex10a","例題 10(a)"],["ex10b","例題 10(b)"],["practice-a","練習 4(a)"],
    ["practice-b","練習 4(b)"],["practice-c","練習 4(c)"],["practice-d","練習 4(d)"]];

  function a2Preset(s, key) {
    const next=key.replace(/^a2-/,"");
    if (!Object.hasOwn(chargePresets,next)) return false;
    Object.assign(s, chargePresets[next],{preset:next,viewpoint:"orthographic",paused:true});
    return true;
  }
  function a2Initial() {
    const s={};
    a2Preset(s,"a2-ex10b");
    return s;
  }

  function vectorDir([x,y,z]) {
    if (Math.abs(z) > Math.max(Math.abs(x),Math.abs(y))) return z<0 ? "指入頁面" : "指出頁面";
    if (Math.abs(y)>Math.abs(x)) return y<0 ? "向下" : "向上";
    if (x) return x<0 ? "向左" : "向右";
    return "零";
  }

  function a2View(s) {
    const theta=degreesToRadians(s.theta);
    const perpendicular=(s.theta===0 || s.theta===180) ? 0 : s.speed*Math.sin(theta);
    const parallel=s.theta===90 ? 0 : s.speed*Math.cos(theta);
    const velocity=add(mul(parallel,s.field),mul(perpendicular,s.perpendicular));
    const field=mul(s.B,s.field);
    const force=mul(s.charge,cross(velocity,field));
    const magnitude=hypot(force);
    const current=mul(Math.sign(s.charge),velocity);
    const direction=vectorDir(force);
    const status=magnitude ? "磁力 "+quantity(magnitude,"N")+"，"+direction+"。"
      +(s.charge<0?"負電荷的等效慣常電流與速度反向。":"正電荷的等效慣常電流與速度同向。")
      : s.speed ? "速度與磁場平行或反平行，磁力為零。" : "電荷靜止，磁力為零。";
    return { model:"a2",...s,fieldVector:field,velocity,force,magnitude,current,parallel,perpendicular,direction,status };
  }

  function a2Controls(s, ui, canvas, change) {
    const settings=ui.row();
    pick(ui,settings,"a2-preset","原題",chargeOptions,()=>s.preset,key=>a2Preset(s,"a2-"+key),change);
    ui.group(settings,"a2-charge","電荷",[["plus","正 +Q"],["minus","負 −Q"]],
      ()=>s.charge>0?"plus":"minus",which=>{s.charge=Math.abs(s.charge)*(which==="plus"?1:-1);});
    const controls=ui.row();
    ui.range(controls,"a2-theta","夾角",()=>[0,180,1],()=>s.theta,n=>{s.theta=n;},n=>n+"°");
    ui.range(controls,"a2-speed","速率",()=>[0,2*s.nominal,s.nominal/100],()=>s.speed,n=>{s.speed=n;},
      n=>quantity(n,"m/s"));
    const views=ui.row();
    ui.group(views,"a2-view","視角",[["orthographic","正交投影"],["perspective","立體示意"]],
      ()=>s.viewpoint,mode=>{s.viewpoint=mode;});
    ui.button(views,"a2-reset","重設",()=>Object.assign(s,a2Initial()));
  }

  function projectedVector(v, magnitude, perspective) {
    if (!hypot(v)) return [0,0];
    const [x,y,z]=mul(magnitude/hypot(v),v);
    return [x+(perspective ? .43*z : 0),-y+(perspective ? .49*z : 0)];
  }

  function projectedArrow(ctx, v, origin, length, color, perspective, offset=0) {
    if (!hypot(v)) return;
    const [dx,dy]=projectedVector(v,length,perspective);
    if (!perspective && Math.abs(v[2])>1e-35 && Math.hypot(dx,dy)<.001) {
      axisSymbol(ctx,origin[0]+offset,origin[1],Math.sign(v[2]),color,offset ? 14 : 12);
    } else {
      arrow(ctx,origin[0],origin[1],origin[0]+dx,origin[1]+dy,color,3.1,9);
    }
  }

  function drawA2(ctx,s,v) {
    const perspective=v.viewpoint==="perspective";
    box(ctx,12,12,396,382,CARD);
    box(ctx,419,12,329,382,"#f1f5f3");
    label(ctx,perspective?"立體示意":"正交投影",27,41,INK,21);
    const c=[205,168];
    for (const [dx,dy] of [[136,0],[0,-97]]) line(ctx,[c,[c[0]+dx,c[1]+dy]],RULE,1.1);
    if (perspective) line(ctx,[c,[c[0]+63,c[1]+73]],RULE,1.1);
    if (v.perpendicular && v.parallel) {
      const b=projectedVector(mul(v.parallel,v.field),91*Math.abs(v.parallel)/v.speed,perspective);
      const transform=projectedVector(v.velocity,91,perspective);
      ctx.setLineDash([4,4]);
      line(ctx,[c,[c[0]+b[0],c[1]+b[1]],[c[0]+transform[0],c[1]+transform[1]]],"#869fa5",1.4);
      ctx.setLineDash([]);
    }
    projectedArrow(ctx,v.fieldVector,c,110,NEG,perspective,-32);
    projectedArrow(ctx,v.velocity,c,89,INK,perspective,0);
    projectedArrow(ctx,v.force,c,76,SAFE,perspective,32);
    circle(ctx,c[0],c[1],7,v.charge<0?NEG:POS,CARD);
    label(ctx,v.charge<0?"負電荷":"正電荷",29,226,v.charge<0?NEG:POS,18);
    line(ctx,[[29,253],[389,253]],RULE);
    label(ctx,"等效慣常電流",29,281,POS,16);
    projectedArrow(ctx,v.current,[302,280],28,POS,perspective,0);
    const legend=[["B 磁場",NEG],["v 速度",INK],["F 磁力",SAFE]];
    for (const [i,[name,paint]] of legend.entries()) {
      label(ctx,name,31+i*114,346,paint,17);
    }
    label(ctx,"分量與磁力",437,41,INK,21);
    dataRows(ctx,437,731,81,39,[
      ["q_電荷",quantity(v.charge,"C"),POS],
      ["θ_vB",v.theta+"°"+(v.speed?"":"（設定）"),INK],
      ["v_平行",quantity(v.parallel,"m/s"),INK],
      ["v_垂直",quantity(v.perpendicular,"m/s"),INK],
      ["B_垂直",v.speed?quantity(v.B*v.perpendicular/v.speed,"T"):"—",NEG],
      ["I_慣常",v.speed?(v.charge<0?"與速度反向":"與速度同向"):"零",POS],
      ["F_B",quantity(v.magnitude,"N"),SAFE],
    ]);
    label(ctx,v.magnitude?v.direction:"無磁力箭嘴",731,373,SAFE,18,"right");
  }

  const orbitPresets = [["alpha","例題 11　α 粒子"],["electron","練習 5　電子"],
    ["xy","例題 12　X 與 Y"],["xz","想一想　X 與 Z"]];

  function orbitConfig(key) {
    return { preset:key, mode:key.length===2?"dual":"single", speedScale:1, fieldScale:1, massScale:1,
      polarity:key==="electron"?-1:1, progress:0, paused:true, elapsed:0 };
  }
  const a3Initial = () => orbitConfig("alpha");

  function a3Preset(s,key) {
    const name=key.replace(/^a3-/,"");
    if (!orbitPresets.some(entry=>entry[0]===name)) return false;
    Object.assign(s,orbitConfig(name));
    return true;
  }

  function electronAngle(radius, sense) {
    const side=.10;
    if (sense<0) return 0;
    const top=radius>=side ? Math.asin(side/radius) : Infinity;
    const right=2*radius>=side ? Math.acos(1-side/radius) : Infinity;
    return Math.min(top,right,Math.PI);
  }

  function orbitParticle(name, mass, charge, B, speed, shape) {
    const omega=-charge*B/mass;
    const w=Math.abs(omega), sense=Math.sign(omega);
    const radius=speed/w, period=TAU/w;
    const endAngle=shape==="box"?electronAngle(radius,sense):shape==="half"?Math.PI:TAU;
    return {name,mass,charge,speed,B,w,sense,radius,period,energy:.5*mass*speed**2,
      endAngle,stopTime:endAngle/w,shape};
  }

  function orbitValues(s) {
    const isElectron=s.preset==="electron";
    const B=(isElectron ? .0002 : .004)*s.fieldScale;
    const q=(isElectron?QE:2*QE)*s.polarity;
    const m=(isElectron?ME:6.64e-27)*s.massScale;
    const speed=(isElectron?1.75e6:3e5)*s.speedScale;
    if (s.mode==="single") return [orbitParticle("X",m,q,B,speed,isElectron?"box":"full")];
    const second=s.preset==="xz"?orbitParticle("Z",2*m,q,B,speed,"half"):
      orbitParticle("Y",m,q,B,2*speed,"half");
    return [orbitParticle("X",m,q,B,speed,"half"),second];
  }

  function orbitAt(track,time) {
    const a=Math.min(track.w*time,track.endAngle);
    const r=track.radius, s=track.sense;
    const [c,d]=[Math.cos(a),Math.sin(a)];
    return track.shape==="box" ? {p:[s*r*(1-c),r*d],v:[s*track.speed*d,track.speed*c],
      f:[s*c,-d]} : {p:[r*d,-s*r*(1-c)],v:[track.speed*c,-s*track.speed*d],f:[-d,-s*c]};
  }

  function a3View(s) {
    const particles=orbitValues(s);
    const duration=Math.max(...particles.map(v=>v.stopTime));
    const time=s.progress*duration;
    const tracks=particles.map(p=>{
      const done=p.shape!=="full" && time+1e-9*p.period>=p.stopTime;
      return {...p,...orbitAt(p,time),done};
    });
    const status = s.mode==="dual" ? "共同時鐘 "+quantity(time,"s")+"。"+tracks.map(t=>t.name+" "+(t.done?"已出界":"在場內")).join("，")+"。"
      : tracks[0].shape==="box"
        ? (tracks[0].done?"電子已離開方形場區。":"電子在方形場內。磁力沿半徑指向圓心。")
        : "磁力垂直速度，速率維持 "+quantity(tracks[0].speed,"m/s")+"。";
    return { model:"a3",...s,time,duration,tracks,status };
  }

  function a3Controls(s,ui,canvas,change) {
    const options=ui.row();
    pick(ui,options,"a3-preset","原題",orbitPresets,()=>s.preset,key=>a3Preset(s,"a3-"+key),change);
    ui.group(options,"a3-mode","粒子",[["single","單粒子"],["dual","雙粒子"]],()=>s.mode,
      mode=>a3Preset(s,mode==="dual"?"a3-xy":"a3-alpha"));
    const ranges=ui.row();
    for (const [key,title] of [["speed","速率"],["field","磁場"],["mass","質量"]]) {
      ui.range(ranges,"a3-"+key,title,()=>[.5,2,.05],()=>s[key+"Scale"],
        value=>{stop(s);s.progress=0;s[key+"Scale"]=value;},n=>fixed(n,2)+" 倍");
    }
    const run=ui.row();
    ui.button(run,"a3-flip","反轉電荷",()=>{stop(s);s.progress=0;s.polarity*=-1;});
    ui.button(run,"a3-launch","同步發射",()=>{stop(s);s.progress=0;if (!reducedMotion.matches) s.paused=false;});
    transport(ui,run,"a3",s,a3Next,a3Initial,"下一停格");
    ui.observe(()=>{
      const duration=orbitValues(s).some(v=>v.stopTime>0);
      for (const key of ["launch","play","step"]) {
        const control=run.querySelector('[data-motion-action="a3-'+key+'"]');
        control.disabled=!duration || (key==="play" && reducedMotion.matches);
      }
    });
  }

  function a3Next(s) {
    const p=orbitValues(s), duration=Math.max(...p.map(v=>v.stopTime));
    if (!duration) return;
    s.progress=Math.min(1,(s.progress>=1?0:s.progress)+p[0].period/(4*duration));
  }

  function a3Advance(s,dt) {
    if (!dt) return false;
    if (!orbitValues(s).some(v=>v.stopTime>0)) {stop(s);return true;}
    s.progress=Math.min(1,(s.progress>=1?0:s.progress)+Math.min(dt,90)/4700);
    if (s.progress===1) stop(s);
    return true;
  }

  function orbitScale(tracks) {
    if (tracks[0].shape==="box") return {x0:67,y0:344,scale:2320};
    const radius=Math.max(...tracks.map(p=>p.radius)), full=tracks[0].shape==="full";
    const top=tracks[0].sense<0;
    const scale=full ? 117/radius : Math.min(296/radius,118/radius);
    return {x0:full?207:96,y0: top?328:90,scale};
  }

  function drawOrbitScene(ctx,v) {
    const {x0,y0,scale}=orbitScale(v.tracks);
    const point=([x,y])=>[x0+scale*x,y0-scale*y];
    const isBox=v.tracks[0].shape==="box", isHalf=v.tracks[0].shape==="half";
    label(ctx,isBox?"10 cm × 10 cm 方形磁場":isHalf?"同一比例及共同時鐘":"勻強磁場中的圓周",28,42,INK,20);
    if (isBox) {
      box(ctx,x0,y0-.10*scale,.10*scale,.10*scale,BLUE_WASH,"#8aa7b7",3);
      label(ctx,"10 cm",x0+.05*scale,y0-.10*scale-8,NEG,16,"center");
    } else if (isHalf) {
      line(ctx,[[x0,72],[x0,347]],NEG,1.5);
      label(ctx,"入／出界",x0,375,MUTED,16,"center");
    }
    for (let y=118;y<=315;y+=35) for (let x=isBox?86:123;x<=(isBox?285:367);x+=36) {
      line(ctx,[[x-3,y-3],[x+3,y+3]],"#bdcbd2",1);
      line(ctx,[[x+3,y-3],[x-3,y+3]],"#bdcbd2",1);
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(20,60,379,300);
    ctx.clip();
    for (const [i,p] of v.tracks.entries()) {
      const color=i?NEG:POS;
      const elapsed=Math.min(v.time,p.stopTime);
      const makePath=end=>Array.from({length:97},(_,step)=>point(orbitAt(p,end*step/96).p));
      ctx.setLineDash([4,5]);
      if (p.stopTime) line(ctx,makePath(p.stopTime),i?"#9ab6c5":"#c5a8a1",1.7);
      ctx.setLineDash([]);
      if (elapsed) line(ctx,makePath(elapsed),color,3);
      const [x,y]=point(p.p);
      circle(ctx,x,y,i?9:6,i?CARD:color,color);
      if (!p.done) {
        arrow(ctx,x,y,x+p.v[0]/p.speed*31,y-p.v[1]/p.speed*31,INK,2.3,8);
        arrow(ctx,x,y,x+p.f[0]*27,y-p.f[1]*27,SAFE,2.8,8);
      }
    }
    ctx.restore();
    label(ctx,isHalf?"X／Y／Z 按同一長度比例":"×　磁場指入頁面",382,376,NEG,16,"right");
  }

  function drawA3(ctx,s,v) {
    box(ctx,12,12,396,382,CARD);
    box(ctx,419,12,329,382,"#f1f5f3");
    drawOrbitScene(ctx,v);
    label(ctx,v.mode==="dual"?"同步讀數｜以 X 為參照":"粒子讀數",437,39,INK,19);
    const [p,other]=v.tracks;
    const orbitRows=v.tracks.flatMap(t=>[["r_"+t.name,quantity(t.radius,"m")],["T_"+t.name,quantity(t.period,"s")]]);
    const values=[...orbitRows,["v_切向",quantity(p.speed,"m/s")],["F_B",quantity(p.done?0:Math.abs(p.charge)*p.B*p.speed,"N"),SAFE],
      ["f_頻率",quantity(1/p.period,"Hz")],["E_k",quantity(p.energy,"J")],["t_實際",quantity(v.time,"s")]];
    dataRows(ctx,437,730,68,32,values);
    if (other) label(ctx,p.name+(p.done?" 已出界":" 在場內")+"　"+other.name+(other.done?" 已出界":" 在場內"),
      437,373,SAFE,18);
    else label(ctx,p.done?"已離開場區":"磁力沿半徑，速度沿切線",437,373,SAFE,18);
  }

  const SELECTOR_LENGTH = .025;
  const SLIT_HALF = .00050;
  const selectorOptions = [["example","例題 13　平衡"],["faster","例題 13　較快"],
    ["practice","練習 6　直行"],["practice-fast","練習 6(i)　增速"],["practice-mass","練習 6(ii)　增質量"],
    ["practice-charge","練習 6(iii)　換 −2Q"],["practice-gap","練習 6(iv)　固定 V 減板距"]];

  function selectorConfig(key) {
    const practice=key.startsWith("practice");
    const faster=key==="faster" || key==="practice-fast";
    return {preset:key, speed:faster?2.5e7:2e7, field:5, volts:1000, gap:key==="practice-gap"?5:10,
      electricSign:practice?1:-1, fieldSign:practice?1:-1, massScale:key==="practice-mass"?4:practice?2:1,
      chargeUnits:key==="practice-charge"?-2:practice?1:-1,
      progress:0, paused:true, elapsed:0, cached:null};
  }
  const a4Initial = () => selectorConfig("example");
  function a4Preset(s,key) {
    const name=key.replace(/^a4-/,"");
    if (!selectorOptions.some(entry=>entry[0]===name)) return false;
    Object.assign(s,selectorConfig(name));
    return true;
  }

  function selectorParameters(s) {
    const gap=s.gap/1000;
    const electric=s.electricSign*s.volts/gap;
    const field=s.fieldSign*s.field/1000;
    const charge=s.chargeUnits*QE;
    const mass=s.massScale*ME;
    const tune=electric/field;
    const omega=charge*field/mass;
    const delta=Math.abs(s.speed-tune)<=1e-12*Math.max(s.speed,Math.abs(tune)) ? 0 : s.speed-tune;
    return {gap,electric,field,charge,mass,tune,omega,delta};
  }

  function selectorAt(p,t) {
    const a=p.omega*t;
    const k=p.delta/p.omega;
    return { t,x:p.tune*t+k*Math.sin(a), y:-2*k*Math.sin(a/2)**2,
      vx:p.tune+p.delta*Math.cos(a), vy:-p.delta*Math.sin(a) };
  }

  function selectorForces(p,shot) {
    const fe=p.charge*p.electric;
    const fb=[p.charge*p.field*shot.vy,-p.charge*p.field*shot.vx];
    const y=fe+fb[1];
    return {fe,fb,net:[fb[0],Math.abs(y)<=1e-12*Math.max(Math.abs(fe),Math.abs(fb[1]))?0:y]};
  }

  function firstCrossing(at, before, after, event) {
    let low=before.t,high=after.t;
    for (let i=0;i<27;i++) {
      const mid=(low+high)/2;
      if (event.hit(at(mid))) high=mid;
      else low=mid;
    }
    return { name:event.name, point:at(high) };
  }

  function selectorTrack(p,speed) {
    const at=t=>selectorAt(p,t);
    const events=[
      {name:"upper-plate",hit:o=>o.y>=p.gap/2},
      {name:"lower-plate",hit:o=>o.y<=-p.gap/2},
      {name:"right",hit:o=>o.x>=SELECTOR_LENGTH},
      {name:"back",hit:o=>o.x<0},
    ];
    const base=SELECTOR_LENGTH/speed;
    const dt=Math.min(base/125,Math.PI/(64*Math.abs(p.omega)));
    const endT=Math.min(dt*3400,Math.max(base*8,TAU*2/Math.abs(p.omega)));
    const points=[at(0)];
    for (let i=1;i<=3400;i++) {
      const after=at(Math.min(endT,i*dt)), before=points.at(-1);
      const found=events.filter(event=>event.hit(after));
      if (found.length) {
        const end=found.map(event=>firstCrossing(at,before,after,event)).sort((a,b)=>a.point.t-b.point.t)[0];
        if (end.name==="right") end.name=Math.abs(end.point.y)<=SLIT_HALF?"pass":end.point.y>0?"above":"below";
        return { outcome:end.name, end:end.point, points:[...points,end.point] };
      }
      points.push(after);
      if (after.t===endT) break;
    }
    return {outcome:"inside",end:points.at(-1),points};
  }

  const selectorOutcomes = {
    pass:"通過狹縫", above:"由狹縫上方偏離", below:"由狹縫下方偏離",
    "upper-plate":"碰上板", "lower-plate":"碰下板", back:"從入口返回", inside:"示範時窗內仍在場區",
  };

  function a4View(s) {
    const p=selectorParameters(s);
    const signature=[p.gap,p.electric,p.field,p.charge,p.mass,s.speed].join("|");
    if (s.cached?.signature!==signature) s.cached={signature,track:selectorTrack(p,s.speed)};
    const {outcome,end}=s.cached.track;
    const instant=selectorAt(p,s.progress*end.t);
    const force=selectorForces(p,instant);
    const initial=selectorForces(p,selectorAt(p,0));
    const status=p.tune<=0 ? "右行沒有非零直行速率。"+(s.progress===1?selectorOutcomes[outcome]+"。":"")
      : s.progress===1 ? selectorOutcomes[outcome]+"。"
      : initial.net[1]===0 ? "入射時兩力等大、方向相反。"
      : "初始合力"+signWord(initial.net[1])+"。播放查看出口。";
    const {cached,...settings}=s;
    return {model:"a4",...settings,...p,instant,force,initial,outcome,end,status};
  }

  function resetSelectorShot(s) {
    stop(s);
    s.progress=0;
  }

  function a4Controls(s,ui,canvas,change) {
    const start=ui.row();
    pick(ui,start,"a4-preset","原題",selectorOptions,()=>s.preset,key=>a4Preset(s,"a4-"+key),change);
    ui.button(start,"a4-flip-e","反轉電場",()=>{resetSelectorShot(s);s.electricSign*=-1;});
    ui.button(start,"a4-flip-b","反轉磁場",()=>{resetSelectorShot(s);s.fieldSign*=-1;});
    const parameters=ui.row(), plates=ui.row(), particle=ui.row();
    const slider=(row,key,title,bounds,format)=>ui.range(row,"a4-"+key,title,()=>bounds,()=>s[key],
      n=>{resetSelectorShot(s);s[key]=n;},format);
    slider(parameters,"speed","入速",[2.5e6,5e7,2.5e5],n=>fixed(n/1e7,2)+" ×10⁷ m/s");
    slider(parameters,"field","磁場",[1,10,.1],n=>fixed(n,1)+" mT");
    slider(plates,"volts","板間電壓",[0,2000,10],n=>n+" V");
    slider(plates,"gap","板距",[5,25,.1],n=>fixed(n,1)+" mm");
    pick(ui,particle,"a4-charge","電荷",[["1","+e"],["2","+2e"],["-1","−e"],["-2","−2e"]],
      ()=>String(s.chargeUnits),n=>{resetSelectorShot(s);s.chargeUnits=Number(n);},change);
    slider(particle,"massScale","質量",[1,4,.25],n=>fixed(n,2)+" 倍");
    transport(ui,ui.row(),"a4",s,state=>{state.progress=state.progress>=1?0:Math.min(1,state.progress+.25);},
      a4Initial,"下一停格");
  }

  function a4Advance(s,dt) {
    if (!dt) return false;
    s.progress=Math.min(1,(s.progress>=1?0:s.progress)+Math.min(dt,90)/3800);
    if (s.progress===1) stop(s);
    return true;
  }

  function selectorArrow(ctx,origin,vector,max,paint) {
    const length=hypot(vector);
    if (length<1e-23) return;
    const pixels=Math.max(10,Math.min(46,43*length/max));
    arrow(ctx,origin[0],origin[1],origin[0]+pixels*vector[0]/length,origin[1]-pixels*vector[1]/length,paint,2.5,8);
  }

  function drawSelectorScene(ctx,s,v) {
    const cx=58, cy=196, scale=11760, right=cx+SELECTOR_LENGTH*scale;
    const dy=v.gap/2*scale, top=cy-dy,bottom=cy+dy;
    const map=p=>[cx+p.x*scale,cy-p.y*scale];
    label(ctx,"極板間的正交場",27,38,INK,20);
    ctx.fillStyle=BLUE_WASH;
    ctx.fillRect(cx,top,right-cx,2*dy);
    for (let i=1;i<=7;i++) for (let j=1;j<=5;j++) {
      const x=cx+(right-cx)*i/8,y=top+2*dy*j/6;
      if (v.field>0) circle(ctx,x,y,2.1,NEG);
      else {
        line(ctx,[[x-3,y-3],[x+3,y+3]],NEG,1.15);
        line(ctx,[[x+3,y-3],[x-3,y+3]],NEG,1.15);
      }
    }
    line(ctx,[[cx,top],[right,top]],INK,5);
    line(ctx,[[cx,bottom],[right,bottom]],INK,5);
    const topSign=v.electric<0?"+":v.electric>0?"−":"0";
    const lowerSign=v.electric<0?"−":v.electric>0?"+":"0";
    label(ctx,topSign,cx-17,top+6,POS,17,"center");
    label(ctx,lowerSign,cx-17,bottom+6,POS,17,"center");
    const slit=SLIT_HALF*scale;
    line(ctx,[[right,top],[right,cy-slit]],MUTED,3);
    line(ctx,[[right,cy+slit],[right,bottom]],MUTED,3);
    if (v.electric) {
      const eDir=Math.sign(v.electric);
      arrow(ctx,right+21,cy+eDir*23,right+21,cy-eDir*23,SAFE,2.4,8);
    }
    line(ctx,[[cx,cy],[right,cy]],"#abc0c4",1.1);
    const {points}=s.cached.track;
    if (v.instant.t>0) {
      const trace=points.filter(p=>p.t<v.instant.t).map(map);
      line(ctx,[...trace,map(v.instant)],POS,2.8);
    }
    const mark=map(v.instant);
    const up=[0,v.force.fe], net=v.force.net;
    const den=Math.max(hypot(v.force.fb),Math.abs(v.force.fe),hypot(net),1e-22);
    ctx.save();
    ctx.beginPath();
    ctx.rect(22,47,374,312);
    ctx.clip();
    selectorArrow(ctx,[mark[0]-5,mark[1]],up,den,SAFE);
    selectorArrow(ctx,[mark[0]+7,mark[1]],v.force.fb,den,NEG);
    selectorArrow(ctx,[mark[0]+18,mark[1]],net,den,POS);
    circle(ctx,...mark,6,v.charge<0?NEG:POS,CARD);
    ctx.restore();
    label(ctx,"電力",28,379,SAFE,16);
    label(ctx,"磁力",141,379,NEG,16);
    label(ctx,"合力",252,379,POS,16);
  }

  function drawA4(ctx,s,v) {
    box(ctx,12,12,396,382,CARD);
    box(ctx,419,12,329,382,"#f1f5f3");
    drawSelectorScene(ctx,s,v);
    label(ctx,"入射與通過狹縫",437,39,INK,20);
    const fmtY=n=>quantity(Math.abs(n),"N")+(n?" "+(n>0?"↑":"↓"):"");
    dataRows(ctx,437,731,70,32,[
      ["E_y",quantity(v.electric,"V/m"),SAFE],
      ["B_z",quantity(v.field,"T"),NEG],
      ["V_板",quantity(v.volts,"V")],
      ["v_0",v.tune>0?quantity(v.tune,"m/s"):"無右行平衡速率"],
      ["v_入",quantity(v.speed,"m/s")],
      ["F_E",fmtY(v.force.fe),SAFE],
      ["F_B",quantity(hypot(v.force.fb),"N"),NEG],
      ["F_合",quantity(hypot(v.force.net),"N"),POS],
      ["t_實際",quantity(v.instant.t,"s")],
    ]);
    const outcome=v.progress===1 ? selectorOutcomes[v.outcome] : "區長 25 mm，示意狹縫寬 1 mm";
    label(ctx,outcome,437,372,MUTED,17);
  }

  const MODELS = {
    a1: { animated:true, init:a1Initial, controls:a1Controls, view:a1View, draw:drawA1,
      preset:a1Preset, advance:a1Advance },
    a2: { init:a2Initial, controls:a2Controls, view:a2View, draw:drawA2, preset:a2Preset },
    a3: { animated:true, init:a3Initial, controls:a3Controls, view:a3View, draw:drawA3,
      preset:a3Preset, advance:a3Advance },
    a4: { animated:true, init:a4Initial, controls:a4Controls, view:a4View, draw:drawA4,
      preset:a4Preset, advance:a4Advance },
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
