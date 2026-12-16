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

  const ticks = (min, max) => () => [min, max, 1];
  const number = value => String(Number(value.toPrecision(4)));
  const unit = (value, symbol) => number(value) + " " + symbol;
  const series = "series";
  const parallel = "parallel";

  function panel(ctx, x, width, title, fill = CARD) {
    box(ctx, x, 12, width, 326, fill);
    label(ctx, title, x + 15, 43, INK, 22);
    line(ctx, [[x + 15, 55], [x + width - 15, 55]], RULE, 1.3);
  }

  function banner(ctx, left, right, tone = SAFE, fill = GREEN_WASH) {
    box(ctx, 12, 350, 736, 44, fill, null, 7);
    label(ctx, left, 27, 378, tone, 18);
    if (right) label(ctx, right, 733, 378, tone, 18, "right");
  }

  function reading(ctx, name, value, x, right, y, paint = INK, size = 16) {
    subLabel(ctx, name, x, y, MUTED, size);
    label(ctx, value, right, y, paint, size, "right");
  }

  function playback(ui, row, key, state, {canPlay = () => true, play, step, reset, resetLabel = "重設"}) {
    const playButton = ui.button(row, key + "-play", "播放", play ?? (() => { state.paused = !state.paused; }));
    const stepButton = ui.button(row, key + "-step", "步進", step ?? (() => {
      state.paused = true;
      state.phase = (state.phase + 1 / 12) % 1;
    }));
    ui.button(row, key + "-reset", resetLabel, reset);
    ui.observe(() => {
      playButton.textContent = state.paused ? "播放" : "暫停";
      playButton.disabled = reducedMotion.matches || !canPlay();
      playButton.setAttribute("aria-pressed", String(!state.paused));
      stepButton.disabled = !canPlay();
    });
  }

  function powerSource(ctx, left, right, y, center, voltage, current = null) {
    const gap = current === null ? 18 : 20;
    line(ctx, [[left, y], [center - gap, y]], INK, 2.4);
    line(ctx, [[center + gap, y], [right, y]], INK, 2.4);
    if (current === null) {
      line(ctx, [[center - gap, y], [center - 6, y]], INK, 2.4);
      line(ctx, [[center + 6, y], [center + gap, y]], INK, 2.4);
      line(ctx, [[center - 6, y - 16], [center - 6, y + 16]], INK, 2.8);
      line(ctx, [[center + 6, y - 9], [center + 6, y + 9]], INK, 2.8);
      label(ctx, unit(voltage, "V"), center, y - 25, INK, 17, "center");
    } else {
      circle(ctx, center, y, gap, CARD, INK);
      arrow(ctx, center + 10, y, center - 10, y, NEG, 2.2, 6);
      label(ctx, unit(current, "A"), center, y - 27, INK, 17, "center");
    }
  }

  function currentMark(ctx, x1, y1, x2, y2, phase, current) {
    if (current <= 0) return;
    const length = Math.hypot(x2 - x1, y2 - y1);
    const ux = (x2 - x1) / length;
    const uy = (y2 - y1) / length;
    const offset = 7 + (length - 14) * phase;
    const x = x1 + offset * ux;
    const y = y1 + offset * uy;
    arrow(ctx, x - ux * 7, y - uy * 7, x + ux * 6, y + uy * 6, NEG, 2.5, 7);
  }

  function glow(ctx, x, y, radius, intensity) {
    if (intensity <= 0) return;
    const gradient = ctx.createRadialGradient(x, y, radius * .25, x, y, radius * 1.6);
    gradient.addColorStop(0, "rgba(255,197,81," + (.85 * intensity) + ")");
    gradient.addColorStop(.55, "rgba(255,210,112," + (.52 * intensity) + ")");
    gradient.addColorStop(1, "rgba(255,210,112,0)");
    circle(ctx, x, y, radius * 1.6, gradient);
  }

  function bulb(ctx, x, y, radius, intensity) {
    glow(ctx, x, y, radius, intensity);
    const fill = "rgb("+Math.round(240+15*intensity)+","+Math.round(241-17*intensity)+","
      +Math.round(236-86*intensity)+")";
    circle(ctx, x, y, radius, fill, INK);
    const edge = radius * .58;
    line(ctx, [[x-edge,y+edge],[x+edge,y-edge]], INK, radius > 30 ? 2.7 : 1.6);
    line(ctx, [[x-edge,y-edge],[x+edge,y+edge]], INK, radius > 30 ? 2.7 : 1.6);
  }

  // A1 · compare the same loads under series and parallel connections.
  const a1Examples = {
    "12": {ra:2, rb:4, voltage:6},
    quiz: {ra:4, rb:8, voltage:24},
  };
  const a1Initial = () => ({example:"12", connection:parallel, ...a1Examples["12"],
    third:false, paused:true, phase:0});

  function loadA1Example(state, example) {
    Object.assign(state, a1Examples[example], {example, third:false, paused:true, phase:0});
  }

  function a1Preset(state, key) {
    const match = /^(example|quiz)-(series|parallel)$/.exec(key);
    if (!match) return false;
    loadA1Example(state, match[1] === "quiz" ? "quiz" : "12");
    state.connection = match[2];
    return true;
  }

  function a1View(state) {
    const lampMode = state.example === "12";
    const voltage = state.voltage / 2;
    const resistances = [state.ra / 2, state.rb / 2];
    if (state.third) resistances.push(2);
    const names = lampMode ? ["A","B","C"] : ["X","Y"];
    const inSeries = state.connection === series;
    const eq = inSeries ? resistances.reduce((sum,r) => sum+r,0)
      : 1 / resistances.reduce((sum,r) => sum+1/r,0);
    const totalCurrent = voltage / eq;
    const parts = resistances.map((r,index) => {
      const current = inSeries ? totalCurrent : voltage/r;
      const drop = inSeries ? current*r : voltage;
      return {name:names[index], r, current, voltage:drop, power:drop*current};
    });
    const totalPower = voltage * totalCurrent;
    return {example:state.example, connection:state.connection, lampMode, third:state.third, phase:state.phase,
      voltage, eq, totalCurrent, totalPower, parts,
      status:(inSeries ? "串聯" : "並聯") + "，" + parts.map(part => part.name + " " + unit(part.power,"W")).join("，")
        + "，總功率 " + unit(totalPower,"W")};
  }

  function a1Controls(state, ui) {
    const modes = ui.row();
    ui.group(modes,"a1-mode","接法",[[parallel,"並聯（同 V）"],[series,"串聯（同 I）"]],
      () => state.connection, connection => { state.connection = connection; state.paused = true; });
    ui.group(modes,"a1-example","預設",[["12","例題 12"],["quiz","快測 11 Q3"]],
      () => state.example, example => loadA1Example(state,example));

    const settings = ui.row();
    ui.range(settings,"a1-ra","電阻 A / X",ticks(1,24),() => state.ra, value => {
      state.ra = value; state.paused = true;
    }, value => unit(value/2,"Ω"));
    ui.range(settings,"a1-rb","電阻 B / Y",ticks(1,24),() => state.rb, value => {
      state.rb = value; state.paused = true;
    }, value => unit(value/2,"Ω"));
    ui.range(settings,"a1-voltage","電源",ticks(0,24),() => state.voltage,value => {
      state.voltage = value; state.paused = true;
    }, value => unit(value/2,"V"));

    const actions = ui.row();
    playback(ui,actions,"a1",state,{
      canPlay:() => state.voltage > 0,
      reset:() => Object.assign(state,a1Initial()),
    });
    const third = ui.button(actions,"a1-third","再接第三燈（p.12）",() => {
      state.third = !state.third;
      state.paused = true;
    });
    const hint = document.createElement("span");
    hint.className = "model-hint";
    hint.textContent = "第三燈屬例題 12";
    actions.append(hint);
    ui.observe(() => {
      third.disabled = state.example === "quiz";
      third.textContent = state.third ? "移走第三燈 C（2 Ω）" : "再接第三燈（p.12）";
      third.setAttribute("aria-pressed",String(state.third));
      hint.hidden = !third.disabled;
    });
  }

  function circuitLoad(ctx, part, x, y, lamps) {
    if (lamps) bulb(ctx,x,y,19,part.power/(part.power+4));
    else box(ctx,x-24,y-10,48,20,CARD,INK,1);
    label(ctx,part.name,x,y-28,INK,18,"center");
  }

  function drawA1Circuit(ctx, view) {
    const left = 47, right = 408, top = 110, center = 226;
    powerSource(ctx,left,right,top,center,view.voltage);
    const parallelMode = view.connection === parallel;
    const branches = view.parts.length === 3 ? [171,234,296] : [201,281];
    const bottom = parallelMode ? branches.at(-1) : 255;
    line(ctx,[[left,top],[left,bottom]],INK,2.4);
    line(ctx,[[right,top],[right,bottom]],INK,2.4);

    const markEnd = (parallelMode ? branches[0] : bottom) - 11;
    currentMark(ctx,left,top+10,left,markEnd,view.phase,view.totalCurrent);
    currentMark(ctx,right,markEnd,right,top+10,view.phase,view.totalCurrent);
    if (parallelMode) {
      for (const [index,part] of view.parts.entries()) {
        const y = branches[index];
        line(ctx,[[left,y],[right,y]],INK,2.4);
        circle(ctx,left,y,4,INK);
        circle(ctx,right,y,4,INK);
        circuitLoad(ctx,part,center,y,view.lampMode);
        currentMark(ctx,left+23,y,center-36,y,view.phase,part.current);
      }
    } else {
      const positions = view.parts.length === 3 ? [117,226,335] : [149,301];
      line(ctx,[[left,bottom],[right,bottom]],INK,2.4);
      for (const [index,part] of view.parts.entries()) circuitLoad(ctx,part,positions[index],bottom,view.lampMode);
    }
  }

  function drawA1(ctx, _, view) {
    const inSeries = view.connection === series;
    panel(ctx,12,428, inSeries ? "串聯電路　同一電流" : "並聯電路　同一電壓");
    panel(ctx,452,296,"分量與電池組功率","#eff5f3");
    drawA1Circuit(ctx,view);
    for (const [index,part] of view.parts.entries()) {
      const y = 66 + index*67;
      box(ctx,465,y,270,61,CARD,null,7);
      reading(ctx,"R_"+part.name,unit(part.r,"Ω"),475,594,y+24);
      reading(ctx,"V_"+part.name,unit(part.voltage,"V"),611,725,y+24);
      reading(ctx,"I_"+part.name,unit(part.current,"A"),475,594,y+47,NEG);
      reading(ctx,"P_"+part.name,unit(part.power,"W"),611,725,y+47,POS);
    }
    line(ctx,[[465,273],[735,273]],RULE);
    reading(ctx,"R_等",unit(view.eq,"Ω"),471,594,296);
    reading(ctx,"I_總",unit(view.totalCurrent,"A"),610,729,296,NEG);
    reading(ctx,"P_總",unit(view.totalPower,"W"),471,729,322,SAFE,19);
    banner(ctx, inSeries ? "同電流　P = I²R" : "同電壓　P = V²/R",
      view.voltage === 0 ? "電源 0 V" : "電池組輸出 = 各分量功率之和");
  }

  // A2 · hold the nominal filament resistance while changing the applied voltage.
  const ratings = {
    "220": {voltage:220, power:60},
    "6": {voltage:6, power:3},
    "12": {voltage:12, power:24},
  };
  const comparison = [80,100,120];
  const a2Initial = () => ({rating:"220", tick:100, paused:true, position:null, held:0});

  function setA2Voltage(state, tick) {
    Object.assign(state,{tick,paused:true,position:null,held:0});
  }

  function moveA2Comparison(state, index) {
    Object.assign(state,{position:index,tick:comparison[index],held:0});
  }

  function playA2(state) {
    if (!state.paused) {
      state.paused = true;
      return;
    }
    if (state.position === null || state.position === comparison.length-1) moveA2Comparison(state,0);
    state.paused = false;
  }

  function stepA2(state) {
    const next = comparison.findIndex(tick => tick > state.tick);
    moveA2Comparison(state,next === -1 ? 0 : next);
    state.paused = true;
  }

  function advanceA2(state, elapsed) {
    state.held += elapsed;
    if (state.held < 1200) return false;
    moveA2Comparison(state,state.position+1);
    if (state.position === comparison.length-1) state.paused = true;
    return true;
  }

  function a2View(state) {
    const ratedVoltage = ratings[state.rating].voltage;
    const ratedPower = ratings[state.rating].power;
    const r = ratedVoltage**2/ratedPower;
    const voltageFraction = state.tick/100;
    const actualVoltage = voltageFraction*ratedVoltage;
    const actualPower = actualVoltage**2/r;
    const powerFraction = actualPower/ratedPower;
    const condition = state.tick === 0 ? "熄燈" : state.tick < 100 ? "欠壓" : state.tick === 100 ? "額定" : "過壓";
    return {rating:state.rating,tick:state.tick,r,ratedVoltage,ratedPower,actualVoltage,actualPower,
      voltageFraction,powerFraction,condition,position:state.position,
      status:condition+"，實際電壓 "+unit(actualVoltage,"V")+"，實際功率 "+unit(actualPower,"W")
        +"，額定功率的 "+number(100*powerFraction)+"%"};
  }

  function a2Controls(state, ui) {
    const rated = ui.row();
    ui.group(rated,"a2-rating","額定燈泡",
      [["220","220 V / 60 W"],["6","6 V / 3 W"],["12","12 V / 24 W"]],
      () => state.rating, rating => { state.rating = rating; setA2Voltage(state,100); });
    const actual = ui.row();
    ui.range(actual,"a2-voltage","實際電壓",ticks(0,120),() => state.tick,
      tick => setA2Voltage(state,tick),
      tick => unit(ratings[state.rating].voltage*tick/100,"V")+" · "+tick+"%");
    ui.button(actual,"a2-nominal","回額定",() => setA2Voltage(state,100));
    const actions = ui.row();
    playback(ui,actions,"a2",state,{
      play:() => playA2(state),
      step:() => stepA2(state),
      reset:() => Object.assign(state,a2Initial()),
    });
  }

  function comparisonBar(ctx, text, percent, y, tone) {
    const x = 347, width = 375;
    subLabel(ctx,text,x,y,MUTED,17);
    label(ctx,number(percent)+"%",x+width,y,tone,18,"right");
    box(ctx,x,y+11,width,9,"#e4ebe7",null,4);
    const filled = width*percent/150;
    if (filled > 0) box(ctx,x,y+11,filled,9,tone,null,4);
    const nominal = x+width*100/150;
    line(ctx,[[nominal,y+8],[nominal,y+23]],INK,1.3);
  }

  function drawA2(ctx, _, view) {
    const over = view.tick > 100;
    const tone = over ? POS : view.tick < 100 ? NEG : SAFE;
    panel(ctx,12,302,"燈絲工作狀態");
    panel(ctx,326,422,"額定值與實際讀數","#eff5f3");
    bulb(ctx,163,161,56,Math.min(view.powerFraction/1.44,1));
    label(ctx,view.condition,163,265,tone,27,"center");
    if (over) label(ctx,"持續過壓有過熱及燒壞風險",163,302,POS,16,"center");
    else if (view.tick === 0) label(ctx,"實際功率 0 W",163,302,MUTED,16,"center");

    box(ctx,343,68,182,114,CARD,RULE,8);
    box(ctx,542,68,189,114,CARD,over ? POS : RULE,8);
    label(ctx,"額定",356,95,MUTED,17);
    label(ctx,"實際",556,95,tone,17);
    reading(ctx,"V_額",unit(view.ratedVoltage,"V"),356,511,128);
    reading(ctx,"P_額",unit(view.ratedPower,"W"),356,511,158);
    reading(ctx,"V_實",unit(view.actualVoltage,"V"),556,716,128,tone);
    reading(ctx,"P_實",unit(view.actualPower,"W"),556,716,158,tone);
    comparisonBar(ctx,"V_實 / V_額",100*view.voltageFraction,216,NEG);
    comparisonBar(ctx,"P_實 / P_額",100*view.powerFraction,268,tone);
    label(ctx,"刻線　100% 額定值",722,320,MUTED,15,"right");
    banner(ctx,"固定燈絲電阻近似","R = "+unit(view.r,"Ω"));
  }

  // A3 · compare the two power curves for the same resistance.
  const fixedVoltage = 12;
  const fixedCurrent = 1.2;
  const a3Initial = () => ({mode:"voltage",r:10,paused:true,phase:0});

  function a3View(state) {
    const isFixedV = state.mode === "voltage";
    const voltage = isFixedV ? fixedVoltage : fixedCurrent*state.r;
    const current = isFixedV ? fixedVoltage/state.r : fixedCurrent;
    const power = voltage*current;
    return {mode:state.mode,r:state.r,voltage,current,power,phase:state.phase,
      status:(isFixedV ? "固定電壓" : "固定電流")+"，電阻 "+unit(state.r,"Ω")+"，功率 "+unit(power,"W")};
  }

  function a3Controls(state, ui) {
    const source = ui.row();
    ui.group(source,"a3-mode","電源",
      [["voltage","固定電源電壓 12 V"],["current","對照：固定電流 1.2 A"]],
      () => state.mode, mode => { state.mode = mode; state.paused = true; });
    const resistor = ui.row();
    ui.range(resistor,"a3-r","電阻 R",ticks(2,24),() => state.r, value => {
      state.r = value; state.paused = true;
    }, value => unit(value,"Ω"));
    const actions = ui.row();
    playback(ui,actions,"a3",state,{
      reset:() => Object.assign(state,a3Initial()),
      resetLabel:"重設為例題 13",
    });
  }

  function heater(ctx, view) {
    const left = 42, right = 280, top = 117, bottom = 218;
    const fixedV = view.mode === "voltage";
    powerSource(ctx,left,right,top,(left+right)/2,view.voltage,fixedV ? null : view.current);
    const coilLeft = 88, coilRight = 233;
    line(ctx,[[left,top],[left,bottom],[coilLeft,bottom]],INK,2.4);
    line(ctx,[[coilRight,bottom],[right,bottom],[right,top]],INK,2.4);
    const intensity = view.power/72;
    box(ctx,coilLeft-2,bottom-24,coilRight-coilLeft+4,48,"rgba(255,184,106,"+(.10+.34*intensity)+")",null,18);
    const coil = Array.from({length:73},(_,i) => [
      coilLeft+(coilRight-coilLeft)*i/72, bottom+11*Math.sin(i*Math.PI/6),
    ]);
    const heat = "rgb("+Math.round(123+114*intensity)+","+Math.round(55+13*intensity)+",37)";
    line(ctx,coil,heat,3.8);
    currentMark(ctx,left,top+13,left,bottom-13,view.phase,view.current);
    currentMark(ctx,right,bottom-13,right,top+13,view.phase,view.current);

    reading(ctx,"R",unit(view.r,"Ω"),29,144,279);
    reading(ctx,"I",unit(view.current,"A"),175,292,279,NEG);
    reading(ctx,"V",unit(view.voltage,"V"),29,144,312);
    reading(ctx,"P",unit(view.power,"W"),175,292,312,POS);
  }

  function powerPlot(ctx, view) {
    const x0 = 384, x1 = 713, y0 = 264, y1 = 104;
    const x = resistance => x0+(resistance-2)*(x1-x0)/22;
    const y = power => y0-power*(y0-y1)/80;
    label(ctx,"P / W",365,89,MUTED,15,"center");
    label(ctx,"R / Ω",548,306,MUTED,15,"center");
    for (const power of [0,20,40,60,80]) {
      line(ctx,[[x0,y(power)],[x1,y(power)]],RULE,1);
      label(ctx,power,x0-8,y(power)+5,MUTED,14,"right");
    }
    for (const resistance of [2,6,10,14,18,22,24]) {
      line(ctx,[[x(resistance),y0],[x(resistance),y0+4]],INK,1.3);
      label(ctx,resistance,x(resistance),y0+22,MUTED,14,"center");
    }
    line(ctx,[[x0,y1],[x0,y0],[x1,y0]],INK,1.4);
    const voltageMode = view.mode === "voltage";
    const curves = [
      {active:voltageMode, paint:POS, power:r => fixedVoltage**2/r},
      {active:!voltageMode, paint:NEG, power:r => fixedCurrent**2*r},
    ];
    for (const {active,paint,power} of curves.sort((a,b) => Number(a.active)-Number(b.active))) {
      ctx.save();
      ctx.setLineDash(active ? [] : [5,5]);
      const points = Array.from({length:89},(_,i) => {
        const r = 2+i/4;
        return [x(r),y(power(r))];
      });
      line(ctx,points,paint,active ? 3.2 : 2);
      ctx.restore();
    }
    const mark = voltageMode ? POS : NEG;
    line(ctx,[[x(view.r),y(view.power)],[x(view.r),y0]],RULE,1.5);
    circle(ctx,x(view.r),y(view.power),5.5,mark,"white");
    for (const [name,marker,paint,active] of [
      ["P_定壓",504,POS,voltageMode],["P_定流",622,NEG,!voltageMode],
    ]) {
      ctx.save();
      ctx.setLineDash(active ? [] : [4,3]);
      line(ctx,[[marker-25,74],[marker-5,74]],paint,active ? 3.2 : 2);
      ctx.restore();
      subLabel(ctx,name,marker,80,paint,17);
    }
    label(ctx,"工作點　("+unit(view.r,"Ω")+", "+unit(view.power,"W")+")",724,326,mark,18,"right");
  }

  function drawA3(ctx, _, view) {
    const fixedV = view.mode === "voltage";
    panel(ctx,12,299,fixedV ? "定電壓電熱器" : "定電流電熱器");
    panel(ctx,323,425,"功率隨電阻改變","#eff5f3");
    heater(ctx,view);
    powerPlot(ctx,view);
    banner(ctx,fixedV ? "電壓固定　P = V²/R" : "電流固定　P = I²R","實線標示目前電源條件",
      fixedV ? POS : NEG,fixedV ? WARM_WASH : BLUE_WASH);
  }

  const MODELS = {
    a1:{init:a1Initial,controls:a1Controls,view:a1View,draw:drawA1,preset:a1Preset,animated:true},
    a2:{init:a2Initial,controls:a2Controls,view:a2View,draw:drawA2,advance:advanceA2,animated:true},
    a3:{init:a3Initial,controls:a3Controls,view:a3View,draw:drawA3,animated:true},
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
