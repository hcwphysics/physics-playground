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
  const ELEMENTARY_CHARGE = 1.60e-19;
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

    function range(parent, id, title, get, set) {
      const slot = document.createElement("div");
      slot.className = "range-slot";
      const caption = document.createElement("label");
      caption.htmlFor = id;
      caption.textContent = title;
      const slider = document.createElement("input");
      slider.id = id;
      slider.type = "range";
      slider.min = "0";
      slider.max = "3";
      slider.step = "0.1";
      slider.dataset.motionAction = id;
      const readout = document.createElement("output");
      readout.setAttribute("for", id);
      readout.setAttribute("aria-live", "off");
      slider.addEventListener("input", () => {
        set(Math.round(Number(slider.value) * 10));
        change();
      });
      for (const event of ["pointerup", "pointercancel"]) {
        slider.addEventListener(event, () => slider.blur());
      }
      slot.append(caption, slider, readout);
      parent.append(slot);
      updates.push(() => {
        const display = (get() / 10).toFixed(1);
        slider.value = display;
        readout.value = display + " A";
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

  function runControls(ui, row, state, key, reset, stepInReducedMotion = false) {
    const play = ui.button(row, key+"-play", "播放", () => {
      if (reducedMotion.matches && stepInReducedMotion) {
        state.time += 1;
      } else {
        state.paused = !state.paused;
      }
    });
    play.classList.add("primary-control");
    ui.button(row, key+"-reset", "重設", reset);
    ui.observe(() => {
      if (reducedMotion.matches) {
        play.textContent = stepInReducedMotion ? "前進 1 s（定格）" : "少動態：定格";
        play.disabled = !stepInReducedMotion;
      } else {
        play.textContent = state.paused ? (state.time === 0 ? "播放" : "繼續") : "暫停";
        play.disabled = false;
      }
    });
  }

  const SUPERSCRIPT = {"-":"⁻","0":"⁰","1":"¹","2":"²","3":"³","4":"⁴","5":"⁵","6":"⁶","7":"⁷","8":"⁸","9":"⁹"};

  function scientific(value) {
    const [coefficient, exponent] = value.toExponential(2).split("e");
    const power = [...String(Number(exponent))].map(char => SUPERSCRIPT[char]).join("");
    return coefficient+"×10"+power;
  }

  function measured(value, digits) {
    return value >= 100_000 ? scientific(value) : value.toFixed(digits);
  }

  const chargeCounterInitial = () => ({ amps: 1, time: 0, paused: true });

  function chargeCounterView(state) {
    const electronsPerSecond = state.amps / ELEMENTARY_CHARGE;
    return {
      current: state.amps,
      time: state.time,
      charge: state.amps * state.time,
      electronsPerSecond,
      status: state.amps + " A，每秒約 " + scientific(electronsPerSecond) + " 個電子。",
    };
  }

  function chargeCounterControls(state, ui) {
    ui.group(ui.row(), "a1-current", "電流", [[.5,"0.5 A"], [1,"1.0 A"], [4,"4.0 A"], [80,"80 A"]],
             () => state.amps, amps => { state.amps = amps; state.time = 0; });
    runControls(ui, ui.row(), state, "a1", () => Object.assign(state, chargeCounterInitial()), true);
  }

  function flowElectron(ctx, x, y) {
    circle(ctx, x, y, 8, NEG);
    line(ctx, [[x-3, y], [x+3, y]], "#fffdf7", 1.5);
  }

  function drawChargeCounter(ctx, state, view) {
    frame(ctx, "電荷穿過導線截面", "計時讀數");
    box(ctx, 42, 119, 418, 130, "#f1f7f7", "#8cadb2", 20);
    ctx.beginPath();
    ctx.ellipse(250, 184, 13, 65, 0, 0, 2 * Math.PI);
    ctx.fillStyle = WARM_WASH;
    ctx.fill();
    ctx.strokeStyle = POS;
    ctx.lineWidth = 2;
    ctx.stroke();
    label(ctx, "導線截面", 250, 105, POS, 20, "center");

    // Spacing and drift speed are illustrative. The meter computes the actual charge rate.
    const visualSpeed = 30 + 29 * Math.log2(1 + state.amps / .5);
    const offset = reducedMotion.matches ? 0 : visualSpeed * state.time;
    for (let lane = 0; lane < 3; lane++) {
      for (let index = 0; index < 5; index++) {
        const x = 55 + (offset + index * 78 + lane * 21) % 388;
        flowElectron(ctx, x, 148 + lane * 36);
      }
    }
    arrow(ctx, 112, 276, 402, 276, NEG);
    label(ctx, "電子穿越截面", 256, 310, NEG, 19, "center");
    metric(ctx, "I", (view.current===80 ? "80" : view.current.toFixed(1)) + " A", 99, POS);
    const shownTime = Math.round(view.time * 100) / 100;
    metric(ctx, "t", measured(shownTime, 2) + " s", 145);
    metric(ctx, "Q_總", measured(view.current * shownTime, 2) + " C", 193, SAFE);
    metric(ctx, "N_e / t", scientific(view.electronsPerSecond) + " s⁻¹", 241, NEG);
    label(ctx, "1 A = 每秒 1 C", 525, 299, SAFE, 20);
    caption(ctx, "同一電流下，通過截面的電量隨時間增加。粒子速度為示意。");
  }

  function path(points) {
    let length = 0;
    const segments = [];
    for (let index = 1; index < points.length; index++) {
      const [x, y] = points[index-1];
      const dx = points[index][0] - x, dy = points[index][1] - y;
      const span = Math.hypot(dx, dy);
      segments.push({x, y, dx, dy, start: length, end: length+span, span});
      length += span;
    }
    return {
      length,
      at(distance) {
        const segment = segments.find(part => distance <= part.end) ?? segments.at(-1);
        const t = Math.max(0, Math.min(1, (distance-segment.start)/segment.span));
        return [segment.x+segment.dx*t, segment.y+segment.dy*t];
      },
    };
  }

  function battery(ctx, x, y) {
    line(ctx, [[x-9,y-19],[x-9,y+19]], INK, 3);
    line(ctx, [[x+9,y-11],[x+9,y+11]], INK, 5);
    label(ctx, "+", x-21, y-17, POS, 19, "center");
    label(ctx, "−", x+22, y-17, NEG, 19, "center");
  }

  function bulb(ctx, x, y, lit, radius = 24) {
    if (lit) circle(ctx, x, y, radius + 7, "#f6ebbd");
    circle(ctx, x, y, radius, lit ? "#fff2bd" : CARD, INK);
    ctx.beginPath();
    ctx.arc(x, y+5, radius*.56, Math.PI, Math.PI*2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  function switchContact(ctx, x1, x2, y, closed) {
    box(ctx, x1, y-4, x2-x1, 8, CARD, null, 0);
    line(ctx, [[x1,y],[x2, y-(closed ? 0 : 24)]], closed ? SAFE : INK, 3);
    circle(ctx, x1, y, 5, CARD, INK);
    circle(ctx, x2, y, 5, CARD, INK);
  }

  const circuitInitial = () => ({ switch: "closed", mode: "both", time: 0, paused: false });
  const loopWire = [[243,280],[62,280],[62,133],[449,133],[449,280],[261,280]];
  const conventionalRoute = path([[240,268],[74,268],[74,145],[437,145],[437,268],[263,268]]);
  const electronRoute = path([[265,292],[461,292],[461,121],[50,121],[50,292],[240,292]]);
  const stationaryElectrons = [[83,280],[134,280],[186,280],[62,251],[62,190],[62,155],
                               [104,133],[231,133],[281,133],[428,133],[449,182],
                               [449,231],[418,280],[348,280],[293,280]];

  function circuitView(state) {
    const closed = state.switch === "closed";
    return {
      closed, direction: state.mode, phase: state.time, netCharge: 0,
      status: (closed ? "閉合，燈泡亮着。" : "斷開，燈泡熄滅。") + "整個電路淨電荷為零。",
    };
  }

  function circuitControls(state, ui) {
    const switches = ui.row();
    ui.group(switches, "a2-switch", "開關", [["closed","閉合"],["open","斷開"]],
             () => state.switch, value => { state.switch = value; });
    ui.group(ui.row(),"a2-direction","顯示",[["conventional","傳統電流"],["electron","電子流"],["both","雙向對照"]],
             () => state.mode, value => { state.mode = value; });
    runControls(ui, switches, state, "a2", () => Object.assign(state, circuitInitial()));
  }

  function drawRouteParticles(ctx, route, time, speed, gap, paint, electrons = false) {
    for (let pos = (time*speed) % gap; pos < route.length; pos += gap) {
      if (pos < 12 || pos > route.length-12) continue;
      const [x,y] = route.at(pos);
      if (electrons) flowElectron(ctx,x,y);
      else circle(ctx,x,y,4,paint);
    }
  }

  function drawCircuit(ctx, state, view) {
    frame(ctx, "開關、燈泡與電池", "整體電路");
    line(ctx, loopWire, view.closed ? SAFE : "#637985", 3);
    switchContact(ctx, 137, 201, 133, view.closed);
    bulb(ctx, 347, 133, view.closed);
    battery(ctx, 252, 280);

    const time = reducedMotion.matches ? 0 : state.time;
    if (view.closed) {
      if (view.direction !== "electron") {
        arrow(ctx, 298, 166, 396, 166, POS);
        drawRouteParticles(ctx, conventionalRoute, time, 83, 83, POS);
        label(ctx, "傳統電流", 347, 194, POS, 18, "center");
      }
      if (view.direction !== "conventional") {
        arrow(ctx, 396, 100, 298, 100, NEG);
        drawRouteParticles(ctx, electronRoute, time, 83, 100, NEG, true);
        label(ctx, "電子流", 347, 85, NEG, 18, "center");
      }
    } else {
      for (const [index,[x,y]] of stationaryElectrons.entries()) {
        const jitter = Math.sin(index*7.2 + time*(3+index%3)) * 3;
        if (x===62 || x===449) flowElectron(ctx,x,y+jitter);
        else flowElectron(ctx,x+jitter,y);
      }
      label(ctx, "沒有定向漂移", 251, 224, MUTED, 20, "center");
    }
    label(ctx, view.closed ? "閉合 · 燈泡亮着" : "斷開 · 燈泡熄滅", 525, 102, view.closed ? SAFE : MUTED, 20);
    label(ctx, "電路淨電荷 = 0", 525, 165, SAFE, 24);
    label(ctx, "導線已有自由電子", 525, 227, NEG, 20);
    label(ctx, "電池提供能量", 525, 271, INK, 20);
    caption(ctx, view.closed ? "在外電路，傳統電流由正極到負極。金屬中的電子漂移方向相反。"
                            : "通路斷開，持續電流停止。自由電子仍在導線內。");
  }

  const REVERSE_STOP = -.2;
  const METER_ORIGIN = [254, 250];
  const meterAngle = fraction => Math.PI * (-.82 + .64 * fraction);
  const meterInitial = () => ({ range: 5, trial: .8, polarity: "normal" });
  const OVER_LIMIT = "超出量程！應先用 5 A";

  function meterView(state) {
    const reversed = state.polarity === "reverse";
    const magnitude = state.trial / state.range;
    const requested = (reversed ? -1 : 1) * magnitude;
    const fraction = Math.min(1, Math.max(REVERSE_STOP, requested));
    const overRange = magnitude > 1;
    const reading = overRange || reversed ? null : state.trial;
    const readingText = reading===null ? "—" :
      state.range===1 ? Math.round(reading*10) + " → " + reading.toFixed(2) + " A" : reading.toFixed(2) + " A";
    const notice = [
      overRange ? OVER_LIMIT : "",
      reversed ? "極性反接！電流黑入紅出。" : "",
    ].filter(Boolean).join(" ");
    return {
      range: state.range, trial: state.trial, polarity: state.polarity,
      reversed, overRange, fraction, requested, reading, readingText,
      scaleRow: state.range===1 ? "上排" : "下排",
      notice,
      status: state.range+" A 檔，試流 "+state.trial.toFixed(2)+" A。"+
        (notice || "有效讀數 "+readingText+"。"),
    };
  }

  function meterControls(state, ui) {
    const first = ui.row();
    ui.group(first, "a3-range", "量程端鈕", [[5,"5 A"],[1,"1 A"]], () => state.range,
             value => { state.range = value; });
    ui.group(first, "a3-trial", "測試電流", [[.4,"0.40 A"],[.8,"0.80 A"],[2.4,"2.40 A"]],
             () => state.trial, value => { state.trial = value; });
    const second = ui.row();
    ui.group(second, "a3-polarity", "接線極性", [["normal","正接（紅入黑出）"],["reverse","反接（黑入紅出）"]],
             () => state.polarity, value => { state.polarity = value; });
    ui.button(second, "a3-reset", "重設", () => Object.assign(state, meterInitial()));
  }

  function meterPoint(radius, fraction) {
    const angle = meterAngle(fraction);
    return [METER_ORIGIN[0] + radius*Math.cos(angle), METER_ORIGIN[1] + radius*Math.sin(angle)];
  }

  function dialArc(ctx, radius, start, end, paint, width) {
    ctx.beginPath();
    ctx.arc(...METER_ORIGIN, radius, meterAngle(start), meterAngle(end));
    ctx.strokeStyle = paint;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function drawMeter(ctx, _, view) {
    frame(ctx, "雙標度安培計", "量度結果");
    dialArc(ctx, 147, REVERSE_STOP, 0, WARM_WASH, 18);
    dialArc(ctx, 147, 0, 1, GREEN_WASH, 17);
    dialArc(ctx, 147, REVERSE_STOP, 1, "#789291", 1.4);
    for (let tick = -10; tick <= 50; tick++) {
      const fraction = tick / 50;
      const major = tick % 10 === 0;
      const tickColor = tick < 0 ? POS : major ? INK : "#789291";
      line(ctx, [meterPoint(major ? 130 : 140, fraction), meterPoint(153, fraction)], tickColor, major ? 2 : 1);
    }

    const warning = view.reversed || view.overRange;
    // The physical stop is independent of the attempted current and the displayed range.
    line(ctx, [METER_ORIGIN,meterPoint(154,view.fraction)], warning ? POS : INK, 3.6);
    circle(ctx,...METER_ORIGIN,8,INK);
    for (let major = -1; major <= 5; major++) {
      const ratio = major / 5;
      for (const range of [1, 5]) {
        const upper = range === 1;
        const [x,y] = meterPoint(upper ? 176 : 112, ratio);
        const active = view.range === range;
        const picked = active && view.reading !== null && Math.abs(view.fraction-ratio) < .0001;
        const display = String(upper ? major * 2 : major).replace("-", "−");
        if (picked) box(ctx,x-13,y-12,26,24,GREEN_WASH,SAFE,5);
        else if (!upper) box(ctx,x-10,y-8,20,17,CARD,null,5);
        label(ctx, display, x,y+6, major < 0 ? POS : active ? SAFE : MUTED,
              active ? 19 : 16,"center",active ? 790 : 630);
      }
    }
    label(ctx, "反偏止擋", 46, 271, POS, 15);
    for (const terminal of [
      {x: 47, color: POS, caption: "紅端 +"},
      {x: 185, color: INK, caption: "黑端 5 A", range: 5},
      {x: 329, color: INK, caption: "黑端 1 A", range: 1},
    ]) {
      const active = !terminal.range || terminal.range === view.range;
      box(ctx,terminal.x-14,287,119,36,active ? GREEN_WASH : CARD,active ? SAFE : RULE,7);
      circle(ctx,terminal.x,305,6,terminal.color);
      label(ctx,terminal.caption,terminal.x+12,311,terminal.color,16);
    }

    label(ctx, view.range===1 ? "1 A 檔 · 上排 0–10" : "5 A 檔 · 下排 0–5",525,95,SAFE,19);
    metric(ctx, "測試電流", view.trial.toFixed(2)+" A",139);
    box(ctx, 521,156,212,70, warning ? WARM_WASH : GREEN_WASH,null,8);
    label(ctx, warning ? "讀數無效" : view.scaleRow+"讀數", 533,181,warning ? POS : SAFE,17);
    label(ctx, view.readingText, 533,213,warning ? POS : SAFE,27);
    label(ctx, view.reversed ? "反接 · 黑入紅出" : "正接 · 紅入黑出", 525,265,view.reversed ? POS : INK,19);
    if (view.reversed) {
      label(ctx, view.fraction===REVERSE_STOP ? "指針觸及反偏止擋" : "指針向零位左側偏轉", 525,303,POS,17);
    } else if (view.overRange) {
      label(ctx, "指針頂錶", 525,303,POS,19);
    } else {
      label(ctx, "讀所選黑端鈕的標度", 525,303,MUTED,17);
    }
    caption(ctx, view.overRange ? OVER_LIMIT : view.reversed ? "極性反接！請改為紅入黑出。" :
            "先用 5 A 檔。確認電流在 1 A 量程內，再選 1 A 黑端。", warning ? POS : INK,
            warning ? WARM_WASH : GREEN_WASH);
  }

  const seriesWire = [[244,102],[48,102],[48,229],[460,229],[460,102],[262,102]];
  const seriesRoute = path(seriesWire);
  const inWire = [[245,102],[64,102],[64,219],[125,219]];
  const topWire = [[125,219],[125,156],[394,156],[394,219]];
  const bottomWire = [[125,219],[125,278],[394,278],[394,219]];
  const outWire = [[394,219],[461,219],[461,102],[263,102]];
  const parallelRoutes = [
    path([...inWire,...topWire.slice(1),...outWire.slice(1)]),
    path([...inWire,...bottomWire.slice(1),...outWire.slice(1)]),
  ];
  const networkInitial = () => ({ mode:"series", series:15, upper:15, lower:10, time:0, paused:false });

  function networkView(state) {
    const series = state.mode === "series";
    const lanes = series ? [state.series,state.series,state.series] :
      [state.upper+state.lower,state.upper,state.lower,state.upper+state.lower];
    const currents = lanes.map(value => value/10);
    return {
      mode:state.mode, currents, phase:state.time,
      series:state.series/10, upper:state.upper/10, lower:state.lower/10,
      status: (series ? "串聯，各點電流 " + currents[0].toFixed(1) + " A。" :
        "並聯，兩支路 "+currents[1].toFixed(1)+" A 與 "+currents[2].toFixed(1)+" A。總電流 "+
        currents[0].toFixed(1)+" A。"),
    };
  }

  function networkControls(state, ui) {
    const mode = ui.row();
    ui.group(mode,"a4-mode","電路",[["series","串聯"],["parallel","並聯"]],
             () => state.mode, value => { state.mode = value; });
    runControls(ui, mode, state, "a4", () => Object.assign(state, networkInitial()));
    const series = ui.row();
    ui.range(series,"a4-series","串聯電流",() => state.series, value => { state.series = value; });
    ui.button(series,"a4-example-series","例題 2(a) 1.5 A",() => { state.series = 15; });
    const branches = ui.row();
    ui.range(branches,"a4-upper","上支路",() => state.upper, value => { state.upper = value; });
    ui.range(branches,"a4-lower","下支路",() => state.lower, value => { state.lower = value; });
    ui.button(branches,"a4-example-parallel","例題 2(b)",() => { state.upper = 15; state.lower = 10; });
    ui.observe(() => {
      series.hidden = state.mode !== "series";
      branches.hidden = state.mode !== "parallel";
    });
  }

  function drawSeries(ctx, state, view, time) {
    line(ctx,seriesWire,state.series ? SAFE : "#839394",3);
    if (state.series) {
      drawRouteParticles(ctx,seriesRoute,time,108,80/(1+state.series*.038),POS);
      arrow(ctx,120,102,76,102,POS);
    } else {
      switchContact(ctx,343,389,102,false);
    }
    battery(ctx,253,102);
    bulb(ctx,158,229,state.series>0,24);
    bulb(ctx,340,229,state.series>0,24);
    const reading = view.currents[0].toFixed(1)+" A";
    for (const [index,x] of [86,247,414].entries()) {
      circle(ctx,x,229,23,CARD,INK);
      subLabel(ctx,"A_"+(index+1),x,233,INK,20,"center");
      label(ctx,reading,x,285,SAFE,16,"center");
    }
  }

  function drawParallel(ctx, state, time) {
    const total = state.upper + state.lower;
    line(ctx,inWire,total ? SAFE : "#839394",3);
    line(ctx,topWire,state.upper ? SAFE : "#839394",3);
    line(ctx,bottomWire,state.lower ? SAFE : "#839394",3);
    line(ctx,outWire,total ? SAFE : "#839394",3);
    const wires = [
      { y:156, amps:state.upper, id:"I_2" },
      { y:278, amps:state.lower, id:"I_3" },
    ];
    if (total) {
      const gap = 84 / (1+total*.027);
      const distance = time * 124;
      const newest = Math.floor(distance / gap);
      const count = Math.ceil(Math.max(...parallelRoutes.map(route => route.length)) / gap);
      for (let packet = newest; packet >= newest-count; packet--) {
        // Allocate every incoming particle to exactly one branch in the current ratio.
        const first = Math.floor((packet+1)*state.upper/total) > Math.floor(packet*state.upper/total);
        const route = parallelRoutes[first ? 0 : 1];
        const at = distance-packet*gap;
        if (at > 12 && at < route.length-12) circle(ctx,...route.at(at),4.3,POS);
      }
      arrow(ctx,72,219,107,219,POS);
      arrow(ctx,441,102,383,102,POS);
    }
    for (const {y,amps,id} of wires) {
      if (amps) arrow(ctx,152,y,194,y,POS);
      else switchContact(ctx,314,360,y,false);
      bulb(ctx,257,y,amps>0,20);
      subLabel(ctx,id,161,y-13,INK,19);
    }
    battery(ctx,254,102);
    circle(ctx,125,219,5,SAFE);
    circle(ctx,394,219,5,SAFE);
    subLabel(ctx,"I_1",84,200,INK,18);
    subLabel(ctx,"I_4",405,84,INK,18);
  }

  function drawNetwork(ctx,state,view) {
    frame(ctx,view.mode==="series" ? "同一閉合通路" : "分流與合流","安培計讀數");
    const time = reducedMotion.matches ? 0 : state.time;
    if (view.mode === "series") drawSeries(ctx,state,view,time);
    else drawParallel(ctx,state,time);
    for (const [index,current] of view.currents.entries()) {
      metric(ctx,"I_"+(index+1),current.toFixed(1)+" A",103+index*44,SAFE);
    }
    const parallel = view.mode === "parallel";
    subLabel(ctx,parallel ? "I_1 = I_2 + I_3 = I_4" : "I_1 = I_2 = I_3",525,304,SAFE,20);
    caption(ctx,parallel ? "結點不積聚電荷。支路電流設為 0 A，表示該支路斷開。"
                         : "燈泡轉換電能。同一路徑各點的電流相等。");
  }

  const MODELS = {
    a1: { init:chargeCounterInitial, controls:chargeCounterControls, view:chargeCounterView, draw:drawChargeCounter, animated:true },
    a2: { init:circuitInitial, controls:circuitControls, view:circuitView, draw:drawCircuit, animated:true },
    a3: { init:meterInitial, controls:meterControls, view:meterView, draw:drawMeter, animated:false },
    a4: { init:networkInitial, controls:networkControls, view:networkView, draw:drawNetwork, animated:true },
  };

  function mount() {
    const models = new Map();
    let active = null;
    let suspended = false;
    let focused = document.hasFocus();
    let frameId = 0;
    let lastFrame = 0;

    function canAnimate() {
      return Boolean(active?.spec.animated && !active.state.paused && !suspended && focused &&
                     !document.hidden && !reducedMotion.matches);
    }

    function draw(model, syncControls = true) {
      const view = model.spec.view(model.state);
      model.figure.dataset.playing = String(model === active && canAnimate());
      if (syncControls) model.ui.update(view);
      model.spec.draw(model.context,model.state,view);
    }

    function tick(now) {
      frameId = 0;
      if (!canAnimate()) return;
      if (lastFrame) active.state.time += Math.min(now-lastFrame,70)/1000;
      lastFrame = now;
      draw(active, false);
      frameId = requestAnimationFrame(tick);
    }

    function sync() {
      cancelAnimationFrame(frameId);
      frameId = 0;
      lastFrame = 0;
      if (!active) return;
      draw(active);
      if (canAnimate()) frameId = requestAnimationFrame(tick);
    }

    for (const figure of document.querySelectorAll(".animation[data-model]")) {
      const spec = MODELS[figure.dataset.model];
      const context = figure.querySelector("canvas").getContext("2d");
      const state = spec.init();
      const change = () => model === active ? sync() : draw(model);
      const ui = controls(figure.querySelector(".motion-controls"), change);
      const model = {figure, context, spec, state, ui};
      spec.controls(state, ui);
      models.set(figure.closest("[data-coordinate]"), model);
      draw(model);
    }

    window.addEventListener("focus", () => { focused = true; sync(); });
    window.addEventListener("blur", () => { focused = false; sync(); });
    document.addEventListener("visibilitychange", sync);
    reducedMotion.addEventListener("change", sync);
    document.fonts.ready.then(sync);

    return {
      activate(slide) {
        if (active) active.figure.dataset.playing = "false";
        active = models.get(slide) ?? null;
        sync();
      },
      step() {},
      suspend(value) { suspended = value; sync(); },
      inspect() {
        if (!active) return null;
        return { ...active.spec.view(active.state), playing:canAnimate(),
                 paused:Boolean(active.state.paused), reduced:reducedMotion.matches };
      },
    };
  }

  window.OxfordMotion = {mount};
})();
