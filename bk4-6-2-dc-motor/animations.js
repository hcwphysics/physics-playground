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

  const PI = Math.PI;
  const mod = (value, period) => (value % period + period) % period;
  const cleanZero = value => Math.abs(value) < 1e-12 ? 0 : value;
  const milliNewton = value => fixed(value * 1000, 2) + " mN";
  const milliMoment = value => fixed(value * 1000, 4) + " mN m";

  const PRACTICE = { phi: 90, field: 1, current: 3, area: .0192, turns: 15 };
  const a1Initial = () => ({ ...PRACTICE, paused: true, preset: "practice" });

  function a1View(s) {
    const length = .16;
    const width = s.area / length;
    const force = s.field / 1000 * s.current * length * s.turns;
    const maximum = s.field / 1000 * s.current * s.area * s.turns;
    const arm = width * cleanZero(Math.sin(radians(s.phi))) / 2;
    const moment = 2 * force * arm;
    return { model: "a1", ...s, length, width, force, maximum, arm, moment, thetaBI: 90,
      status: "每邊 " + milliNewton(force) + "，垂直力臂 " + fixed(arm * 100, 2)
        + " cm，合力矩 " + milliMoment(moment) + "。" };
  }

  function a1Controls(s, ui) {
    const parameters = ui.row(), geometry = ui.row();
    const change = (key, value) => { s[key] = value; s.preset = "custom"; };
    ui.range(parameters, "a1-angle", "法線角", () => [0, 180, 1], () => s.phi, v => change("phi", v), v => v + "°");
    ui.range(parameters, "a1-field", "磁場", () => [0, 5, .1], () => s.field,
      v => change("field", v), v => fixed(v, 1) + " mT");
    ui.range(parameters, "a1-current", "電流", () => [0, 6, .1], () => s.current,
      v => change("current", v), v => fixed(v, 1) + " A");
    ui.range(geometry, "a1-area", "面積", () => [.004, .040, .0001], () => s.area,
      v => change("area", v), v => fixed(v, 4) + " m²");
    ui.range(geometry, "a1-turns", "匝數", () => [1, 40, 1], () => s.turns, v => change("turns", v), v => v + " 匝");
    const presets = ui.row();
    ui.group(presets, "a1-position", "位置", [[90, "水平 90°"], [60, "斜向 60°"], [0, "垂直 0°"]],
      () => s.phi, angle => change("phi", angle));
    ui.button(presets, "a1-practice", "簡易練習 2", () => Object.assign(s, a1Initial()));
    ui.button(presets, "a1-reset", "重設", () => Object.assign(s, a1Initial()));
  }

  function a1Preset(s, key) {
    if (key !== "a1-source") return false;
    Object.assign(s, a1Initial(), { preset: "source" });
    return true;
  }

  function fieldLines(ctx, left, right, heights) {
    for (const y of heights) {
      line(ctx, [[left, y], [right, y]], "#afc7d0", 1.25);
      arrow(ctx, right - 22, y, right, y, NEG, 1.6, 7);
    }
  }

  function drawA1(ctx, s, v) {
    box(ctx, 12, 12, 401, 382, CARD);
    box(ctx, 424, 12, 324, 382, "#f1f5f3");
    label(ctx, "沿轉軸看線圈", 28, 42, INK, 20);
    subLabel(ctx, "I_WX", 31, 78, POS, 17);
    label(ctx, v.current ? "⊙ 出頁" : "零", 101, 78, POS, 15);
    subLabel(ctx, "I_YZ", 221, 78, POS, 17);
    label(ctx, v.current ? "⊗ 入頁" : "零", 290, 78, POS, 15);
    const [cx, cy] = [207, 214];
    const a = radians(v.phi), radius = 25 + 71 * (v.area - .004) / .036;
    const dx = radius * cleanZero(Math.sin(a)), dy = radius * cleanZero(Math.cos(a));
    const w = [cx - dx, cy - dy], z = [cx + dx, cy + dy];
    if (v.field) fieldLines(ctx, 31, 388, [133, 175, 214, 253, 295]);
    if (dx > 1) {
      ctx.save();
      ctx.setLineDash([4, 5]);
      for (const [x, y] of [w, z]) line(ctx, [[x, y], [x, 340]], "#86a2a4", 1.25);
      ctx.restore();
      line(ctx, [[w[0], 340], [z[0], 340]], SAFE, 1.8);
      for (const x of [w[0], cx, z[0]]) line(ctx, [[x, 334], [x, 346]], SAFE, 1.8);
    }
    line(ctx, [w, z], "#879ca5", 10);
    const normal = [cx + 72 * Math.cos(a), cy - 72 * Math.sin(a)];
    ctx.save();
    ctx.setLineDash([5, 4]);
    line(ctx, [[cx, cy], normal], MUTED, 2);
    ctx.restore();
    if (v.phi) {
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, -a, true);
      ctx.strokeStyle = NEG;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    circle(ctx, cx, cy, 3.7, INK);
    if (v.force) {
      const lift = 34 + Math.min(24, v.force * 900);
      arrow(ctx, w[0], w[1] - 9, w[0], Math.max(96, w[1] - lift), SAFE, 3.6, 10);
      arrow(ctx, z[0], z[1] + 9, z[0], Math.min(329, z[1] + lift), SAFE, 3.6, 10);
    }
    axisSymbol(ctx, ...w, v.current ? 1 : 0, POS, 12);
    axisSymbol(ctx, ...z, v.current ? -1 : 0, POS, 12);
    label(ctx, "W", w[0] - 18, w[1] + 6, INK, 15, "right");
    label(ctx, "Z", z[0] + 18, z[1] + 6, INK, 15);
    label(ctx, dx > 1 ? "作用線到轉軸的垂直距離" : "作用線經過轉軸，力臂為零", 208, 365, SAFE, 16, "center");
    subLabel(ctx, "B_外", 32, 386, NEG, 16);
    label(ctx, v.field ? "向右" : "無外場", 92, 386, NEG, 14);

    label(ctx, "力矩–法線角", 442, 41, INK, 19);
    const x0 = 466, x1 = 725, y0 = 164, height = 91;
    const at = angle => [x0 + (x1 - x0) * angle / 180,
      y0 - (v.maximum ? cleanZero(Math.sin(radians(angle))) * height : 0)];
    line(ctx, [[x0, y0 - height], [x0, y0], [x1, y0]], INK, 1.5);
    line(ctx, [[(x0 + x1) / 2, y0 - height], [(x0 + x1) / 2, y0]], RULE, 1.4);
    line(ctx, Array.from({ length: 61 }, (_, index) => at(index * 3)), SAFE, 2.7);
    circle(ctx, ...at(v.phi), 5.5, POS, "white");
    for (const angle of [0, 90, 180]) label(ctx, angle + "°", at(angle)[0], 185, MUTED, 13, "center");
    subLabel(ctx, "φ_法線", 595, 208, NEG, 16, "center");
    dataRows(ctx, 442, 731, 231, 24, [
      ["F_WX", milliNewton(v.force), SAFE], ["F_YZ", milliNewton(v.force), SAFE],
      ["θ_BI", "90°", NEG], ["D_全", fixed(v.width * 100, 2) + " cm"],
      ["d_垂直", fixed(v.arm * 100, 2) + " cm", SAFE],
      ["τ_合", milliMoment(v.moment), SAFE], ["τ_最大", milliMoment(v.maximum), SAFE],
    ]);
  }

  const MOTOR_KEYS = [0, 45, 90, 135, 180, 225, 270, 315];
  const GAP = radians(3);
  const FORCE = .0072;
  const TORQUE = .000864;
  const deg = x => x * 180 / PI;
  const a2Initial = () => ({ mode: "split", angle: 0, speed: 0, carry: 0, paused: true, elapsed: 0, preset: "manual" });

  function motorValues(angle, mode) {
    const cosine = cleanZero(Math.cos(angle));
    const gap = mode === "split" && Math.abs(cosine) <= Math.sin(GAP) + 1e-12;
    const currentSense = mode === "fixed" ? 1 : gap ? 0 : Math.sign(cosine);
    return { gap, currentSense, yz: cleanZero(-currentSense), torque: cleanZero(currentSense * cosine) };
  }

  function a2View(s) {
    const angle = mod(deg(s.angle), 360);
    const phi = Math.asin(Math.min(1, Math.abs(Math.cos(s.angle)))) * 180 / PI;
    const run = motorValues(s.angle, s.mode);
    const stoppedAtZero = Math.abs(s.speed) < 1e-8 && run.torque === 0;
    const moment = run.torque * TORQUE;
    const direction = moment > 0 ? "順時針" : moment < 0 ? "逆時針" : "零";
    const forceDirection = run.yz > 0 ? "向上" : run.yz < 0 ? "向下" : "零";
    const status = run.gap ? "分環間隙短暫斷路，I = F = τ = 0。已在轉動的線圈靠慣性越過。"
      : "YZ 受力" + forceDirection + "，合力矩" + direction + "。外電源極性固定。";
    return { model: "a2", ...s, angle, phi, ...run, moment, force: run.yz * FORCE, direction, forceDirection,
      stoppedAtZero, status };
  }

  function a2Locate(s, value) {
    stop(s);
    s.angle = radians(value);
    s.speed = s.carry = 0;
  }

  function a2Next(s) {
    const angle = mod(deg(s.angle), 360);
    a2Locate(s, MOTOR_KEYS.find(key => key > angle + 1e-6) ?? 0);
  }

  function a2Preset(s, key) {
    if (key !== "a2-parts" && key !== "a2-gap") return false;
    Object.assign(s, a2Initial(), { preset: key === "a2-parts" ? "parts" : "compare" });
    return true;
  }

  function a2Controls(s, ui, canvas, change) {
    const modes = ui.row();
    ui.group(modes, "a2-mode", "接線", [["split", "有換向器（分環）"], ["fixed", "無換向器（固定接線）"]],
      () => s.mode, mode => {
        a2Locate(s, mod(deg(s.angle), 360));
        s.mode = mode;
      });
    const position = ui.row();
    ui.range(position, "a2-angle", "轉子角", () => [0, 359, 1], () => Math.round(mod(deg(s.angle), 360)) % 360,
      value => a2Locate(s, value), value => value + "°");
    selectOption(position, "a2-key", "停格", [["", "目前角度"], ...MOTOR_KEYS.map(n => [String(n), n + "°"])],
      () => String(MOTOR_KEYS.find(n => Math.abs(n - mod(deg(s.angle), 360)) < .00001) ?? ""),
      v => { if (v !== "") { a2Locate(s, Number(v)); change(); } }, ui);
    position.querySelector("option").disabled = true;
    const playRow = ui.row();
    const play = ui.button(playRow, "a2-play", "播放轉動", () => {
      if (s.paused) { s.paused = false; s.carry = 0; }
      else stop(s);
    });
    play.classList.add("primary-control");
    ui.button(playRow, "a2-step", "下一關鍵位", () => a2Next(s));
    ui.button(playRow, "a2-reset", "重設", () => Object.assign(s, a2Initial()));
    ui.observe(() => {
      const staticZero = Math.abs(s.speed) < 1e-8 && motorValues(s.angle, s.mode).torque === 0;
      play.disabled = reducedMotion.matches || (s.paused && staticZero);
      play.textContent = reducedMotion.matches ? "使用步進" : !s.paused ? "暫停"
        : staticZero ? "先離開零力矩位置" : "播放轉動";
      play.setAttribute("aria-pressed", String(!s.paused));
    });
  }

  function a2Advance(s, dt) {
    const tick = 1 / 240;
    s.carry += Math.min(48, dt) / 1000;
    let changed = false;
    while (s.carry >= tick) {
      const torque = motorValues(s.angle, s.mode).torque;
      s.speed += (2 * torque - .4 * s.speed) * tick;
      s.angle += s.speed * tick;
      s.carry -= tick;
      changed = true;
    }
    return changed;
  }

  function arc(ctx, x, y, radius, from, to, color, stroke) {
    ctx.beginPath();
    ctx.arc(x, y, radius, from, to);
    ctx.strokeStyle = color;
    ctx.lineWidth = stroke;
    ctx.lineCap = "butt";
    ctx.stroke();
  }

  function drawSplitRing(ctx, cx, cy, angle, colored, gap) {
    box(ctx, cx - 79, cy - 9, 41, 18, "#c9d2d2", MUTED, 3);
    box(ctx, cx + 38, cy - 9, 41, 18, "#c9d2d2", MUTED, 3);
    const a = angle + PI / 2 + GAP, b = angle + 3 * PI / 2 - GAP;
    arc(ctx, cx, cy, 33, a, b, colored ? POS : "#b98b7a", 13);
    arc(ctx, cx, cy, 33, a + PI, b + PI, colored ? NEG : "#809eac", 13);
    if (gap) {
      circle(ctx, cx - 34, cy, 3.6, POS, "white");
      circle(ctx, cx + 34, cy, 3.6, POS, "white");
    }
    circle(ctx, cx, cy, 4, INK);
  }

  function drawRotor(ctx, v) {
    const [cx, cy] = [208, 207], a = radians(v.angle), r = 83;
    const dx = r * Math.cos(a), dy = r * Math.sin(a);
    const w = [cx - dx, cy - dy], z = [cx + dx, cy + dy];
    fieldLines(ctx, 31, 383, [143, 179, 235, 269]);
    line(ctx, [w, z], "#91a6a6", 12);
    if (v.mode === "split") drawSplitRing(ctx, cx, cy, a, true, v.gap);
    else circle(ctx, cx, cy, 5, MUTED);
    for (const [point, q, name] of [[w,v.currentSense,"W"], [z,-v.currentSense,"Z"]]) {
      if (q) {
        const tip = Math.max(95, Math.min(311, point[1] - q * 48));
        arrow(ctx, point[0], point[1] - 9 * q, point[0], tip, SAFE, 3.2, 9);
      }
      axisSymbol(ctx, ...point, q, POS, 12);
      label(ctx, name, point[0] + (name === "W" ? -18 : 18), point[1] + 6,
        INK, 15, name === "W" ? "right" : "left");
    }
    if (v.mode === "split") {
      label(ctx, "固定碳電刷", 32, 310, MUTED, 15);
      label(ctx, "分環隨線圈轉", 381, 310, MUTED, 15, "right");
    } else {
      label(ctx, "固定接線，線圈內的電流方向保持", 207, 310, MUTED, 15, "center");
    }
  }

  function plotMotor(ctx, minY, maxY, color, getValue, view, mark) {
    const left = 449, right = 727, center = (minY + maxY) / 2, amplitude = (maxY - minY) * .46;
    const at = (angle, value) => [left + angle / 360 * (right - left), center - value * amplitude];
    line(ctx, [[left, minY], [left, maxY]], MUTED, 1.2);
    line(ctx, [[left, center], [right, center]], MUTED, 1.2);
    for (const angle of [90, 180, 270]) {
      const x = at(angle, 0)[0];
      if (view.mode === "split" && angle !== 180) {
        ctx.fillStyle = WARM_WASH;
        ctx.fillRect(x - 2.4, minY, 4.8, maxY - minY);
      }
      line(ctx, [[x, minY], [x, maxY]], RULE, 1);
    }
    const sequence = Array.from({ length: 361 }, (_, n) => at(n, getValue(motorValues(radians(n), view.mode))));
    line(ctx, sequence, color, 2.4);
    const dot = at(view.angle, mark);
    line(ctx, [[dot[0], minY], [dot[0], maxY]], INK, 1, 7);
    circle(ctx, ...dot, 4.8, color, "white");
    label(ctx, "+1", left - 4, minY + 4, MUTED, 12, "right");
    label(ctx, "−1", left - 4, maxY, MUTED, 12, "right");
    return at;
  }

  function drawA2(ctx, s, v) {
    box(ctx, 12, 12, 395, 382, CARD);
    box(ctx, 419, 12, 329, 382, "#f1f5f3");
    label(ctx, v.preset === "parts" ? "分環與固定電刷" : "查同一邊的受力", 28, 44, INK, 20);
    subLabel(ctx, "I_WX", 31, 77, POS, 17);
    label(ctx, v.currentSense > 0 ? "⊙ 出頁" : v.currentSense < 0 ? "⊗ 入頁" : "零", 95, 77, POS, 15);
    subLabel(ctx, "I_YZ", 224, 77, POS, 17);
    label(ctx, v.currentSense > 0 ? "⊗ 入頁" : v.currentSense < 0 ? "⊙ 出頁" : "零", 287, 77, POS, 15);
    subLabel(ctx, "B_外", 381, 112, NEG, 17, "right");
    drawRotor(ctx, v);
    dataRows(ctx, 30, 178, 349, 26, [
      ["θ_轉子", fixed(v.angle, 1) + "°"], ["φ_法線", fixed(v.phi, 1) + "°"],
    ]);
    dataRows(ctx, 209, 388, 349, 26, [
      ["I_外", v.gap ? "斷路" : "固定方向", POS], ["F_基準", milliNewton(FORCE), SAFE],
    ]);

    subLabel(ctx, "F_YZ", 438, 42, NEG, 19);
    label(ctx, "相對於通電時的力幅", 729, 42, MUTED, 14, "right");
    plotMotor(ctx, 60, 130, NEG, p => p.yz, v, v.yz);
    subLabel(ctx, "τ_合", 438, 156, SAFE, 19);
    label(ctx, "順時針為正", 729, 156, MUTED, 14, "right");
    const at = plotMotor(ctx, 171, 241, SAFE, p => p.torque, v, v.torque);
    for (const n of [0,90,180,270,360]) label(ctx, n + "°", at(n, 0)[0], 259, MUTED, 12, "center");
    const banner = v.gap ? "分環間隙短暫斷路" : v.stoppedAtZero ? "靜止時合力矩為零" : "外電源正負極固定";
    box(ctx, 436, 269, 294, 29, v.gap ? WARM_WASH : GREEN_WASH, null, 5);
    label(ctx, banner, 583, 289, v.gap ? POS : SAFE, 16, "center");
    dataRows(ctx, 438, 730, 324, 25, [
      ["F_WX", !v.currentSense ? "0 N" : milliNewton(FORCE) + (v.currentSense > 0 ? " ↑" : " ↓"), SAFE],
      ["F_YZ", !v.currentSense ? "0 N" : milliNewton(FORCE) + (v.currentSense > 0 ? " ↓" : " ↑"), NEG],
      ["τ_最大", milliMoment(TORQUE), SAFE],
    ]);
  }

  const SINE_PERIOD_MS = 20;
  const SINE_PLAYBACK_SCALE = 100;
  const PLATFORM_HOLD_MS = 2000;
  const a3Initial = () => ({ mode: "positive", time: 0, paused: true, elapsed: 0 });

  function a3View(s) {
    const voltage = s.mode === "sine" ? cleanZero(Math.sin(2 * PI * s.time / SINE_PERIOD_MS))
      : s.mode === "positive" ? 1 : -1;
    const sign = Math.sign(voltage);
    const iPQ = -sign;
    const field = -sign;
    const forcePQ = cleanZero(iPQ * field) * voltage ** 2;
    const forceRS = cleanZero(-forcePQ);
    const armature = sign > 0 ? "P → Q → R → S" : sign < 0 ? "S → R → Q → P" : "0（過零）";
    const fieldPath = sign > 0 ? "E → A → B → C → D → F" : sign < 0 ? "F → D → C → B → A → E" : "場支路過零";
    const bPole = sign > 0 ? "S" : sign < 0 ? "N" : "—";
    const cPole = sign > 0 ? "N" : sign < 0 ? "S" : "—";
    const status = sign ? (sign > 0 ? "E 較高" : "F 較高") + "，" + fieldPath
      + "。PQ 受力向上、RS 受力向下，仍順時針。"
      : "交流過零，兩支路電流和瞬時力矩均為 0。線圈藉慣性越過。";
    return { model: "a3", ...s, voltage, sign, field, fieldPath, armature, iPQ,
      iAB: sign, iCD: sign, bPole, cPole, forcePQ, forceRS, drive: voltage ** 2, status };
  }

  function a3SetMode(s, mode) {
    stop(s);
    s.mode = mode;
    s.time = mode === "negative" ? 1 : 0;
  }

  function a3Step(s) {
    if (s.mode === "sine") {
      s.time = s.time >= SINE_PERIOD_MS - 1e-8 ? 0 : Math.min(SINE_PERIOD_MS, (Math.floor(s.time / 5 + 1e-9) + 1) * 5);
      return;
    }
    a3SetMode(s, s.mode === "positive" ? "negative" : "positive");
  }

  function a3Controls(s, ui) {
    ui.group(ui.row(), "a3-mode", "電源", [
      ["positive", "0–1 分鐘（E 較高）"], ["negative", "1–2 分鐘（F 較高）"], ["sine", "50 Hz 正弦"],
    ], () => s.mode, mode => a3SetMode(s, mode));
    transport(ui, ui.row(), "a3", s, a3Step, a3Initial, "下一關鍵相位");
  }

  function a3Advance(s, dt) {
    const elapsed = Math.min(dt, 80);
    if (!elapsed) return false;
    if (s.mode === "sine") {
      s.time = mod(s.time + elapsed / SINE_PLAYBACK_SCALE, SINE_PERIOD_MS);
      return true;
    }
    s.elapsed += elapsed;
    if (s.elapsed >= PLATFORM_HOLD_MS) {
      s.elapsed -= PLATFORM_HOLD_MS;
      s.mode = s.mode === "positive" ? "negative" : "positive";
    }
    s.time = (s.mode === "positive" ? 0 : 1) + s.elapsed / PLATFORM_HOLD_MS;
    return true;
  }

  function winding(ctx, left, y) {
    ctx.beginPath();
    ctx.moveTo(left, y);
    for (let i = 0; i < 5; i++) {
      const x = left + i * 14;
      ctx.bezierCurveTo(x - 3, y - 24, x + 20, y - 24, x + 14, y);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  function circuitArrow(ctx, x1, y1, x2, y2, sign, color) {
    if (sign > 0) arrow(ctx, x1, y1, x2, y2, color, 2.8, 8);
    if (sign < 0) arrow(ctx, x2, y2, x1, y1, color, 2.8, 8);
  }

  function drawA3Circuit(ctx, v) {
    box(ctx, 12, 12, 401, 382, CARD);
    label(ctx, "磁場支路", 212, 40, INK, 20, "center");
    const paint = v.sign > 0 ? POS : v.sign < 0 ? NEG : MUTED;

    line(ctx, [[46, 348], [46, 105], [74, 105]], INK, 2.5);
    line(ctx, [[144, 105], [144, 69], [278, 69], [278, 105]], INK, 2.5);
    line(ctx, [[348, 105], [382, 105], [382, 348]], INK, 2.5);
    winding(ctx, 74, 105);
    winding(ctx, 278, 105);
    [[68, "A"], [149, "B"], [272, "C"], [355, "D"]].forEach(([x, name]) => {
      label(ctx, name, x, 120, INK, 15, "center");
    });
    circuitArrow(ctx, 178, 69, 244, 69, v.sign, paint);
    circuitArrow(ctx, 46, 191, 46, 149, v.sign, paint);
    circuitArrow(ctx, 382, 149, 382, 191, v.sign, paint);
    subLabel(ctx, "I_AB", 73, 147, paint, 18);
    subLabel(ctx, "I_CD", 349, 147, paint, 18, "right");

    for (const [x, pole] of [[132, v.bPole], [266, v.cPole]]) {
      const color = pole === "N" ? POS : pole === "S" ? NEG : MUTED;
      box(ctx, x, 134, 24, 27, pole === "N" ? WARM_WASH : pole === "S" ? BLUE_WASH : "#eef0eb", color, 4);
      label(ctx, pole, x + 12, 153, color, 16, "center");
    }
    subLabel(ctx, "B_外", 211, 135, NEG, 17, "center");
    line(ctx, [[167, 155], [255, 155]], "#afc7d0", 1.2);
    circuitArrow(ctx, 167, 155, 255, 155, v.field, NEG);

    const p = [149, 259], q = [181, 205], r = [296, 205], s = [264, 259];
    line(ctx, [p, q, r, s], INK, 3);
    line(ctx, [p, [164, 282], [202, 287]], INK, 2.4);
    line(ctx, [s, [255, 282], [226, 287]], INK, 2.4);
    circuitArrow(ctx, 201, 205, 254, 205, v.sign, paint);
    label(ctx, "P", 134, 268, INK, 15, "right");
    label(ctx, "Q", 174, 199, INK, 15, "right");
    label(ctx, "R", 304, 201, INK, 15);
    label(ctx, "S", 262, 278, INK, 15);
    axisSymbol(ctx, 117, 231, v.iPQ, paint, 12);
    axisSymbol(ctx, 319, 231, -v.iPQ, paint, 12);
    subLabel(ctx, "F_PQ", 111, 183, v.sign ? SAFE : MUTED, 18);
    subLabel(ctx, "F_RS", 301, 276, v.sign ? SAFE : MUTED, 18);
    if (v.sign) {
      arrow(ctx, 157, 224, 157, 177, SAFE, 3.2, 10);
      arrow(ctx, 289, 232, 289, 278, SAFE, 3.2, 10);
    }

    line(ctx, [[46, 310], [165, 310]], INK, 2.5);
    line(ctx, [[259, 310], [382, 310]], INK, 2.5);
    circuitArrow(ctx, 81, 310, 133, 310, v.sign, paint);
    circuitArrow(ctx, 290, 310, 344, 310, v.sign, paint);
    box(ctx, 164, 301, 30, 18, INK, null, 3);
    box(ctx, 230, 301, 30, 18, INK, null, 3);
    for (const [start, end] of [[PI / 2 + .10, 3 * PI / 2 - .10], [-PI / 2 + .10, PI / 2 - .10]]) {
      ctx.beginPath();
      ctx.arc(212, 310, 22, start, end);
      ctx.strokeStyle = "#9a653e";
      ctx.lineWidth = 7;
      ctx.stroke();
    }
    circle(ctx, 46, 310, 4.8, INK);
    circle(ctx, 382, 310, 4.8, INK);
    circle(ctx, 46, 348, 5.5, CARD, INK);
    circle(ctx, 382, 348, 5.5, CARD, INK);
    label(ctx, v.sign > 0 ? "E +" : v.sign < 0 ? "E −" : "E", 46, 373, paint, 17, "center");
    label(ctx, v.sign < 0 ? "F +" : v.sign > 0 ? "F −" : "F", 382, 373, paint, 17, "center");
    label(ctx, "經分環的電樞支路", 212, 373, INK, 19, "center");
  }

  function drawA3Wave(ctx, v) {
    const sine = v.mode === "sine";
    const x = 473, y = 113, width = 246, amplitude = 39;
    box(ctx, 424, 12, 324, 382, "#f1f5f3");
    label(ctx, "電源電壓", 443, 40, INK, 20);
    label(ctx, sine ? "50 Hz" : "原題方波", 728, 40, MUTED, 15, "right");
    arrow(ctx, x, 156, x, 64, MUTED, 1.5, 6);
    arrow(ctx, x, y, 729, y, MUTED, 1.5, 6);
    subLabel(ctx, "V_EF", 436, 79, MUTED, 16);
    if (sine) {
      const points = Array.from({ length: 81 }, (_, i) => {
        const t = i / 80;
        return [x + width * t, y - amplitude * Math.sin(2 * PI * t)];
      });
      line(ctx, points.slice(0, 41), POS, 3);
      line(ctx, points.slice(40), NEG, 3);
    } else {
      const unit = width / 3.45;
      const high = y - amplitude, low = y + amplitude;
      for (let i = 0; i < 4; i++) {
        const yi = i % 2 === 0 ? high : low, x0 = x + unit * i;
        if (i) line(ctx, [[x0, high], [x0, low]], MUTED, 1.5);
        line(ctx, [[x0, yi], [i === 3 ? x + width : x0 + unit, yi]], i % 2 === 0 ? POS : NEG, 3);
      }
    }
    const ticks = sine ? [0, 5, 10, 15, 20] : [0, 1, 2, 3];
    const period = sine ? SINE_PERIOD_MS : 3.45;
    for (const tick of ticks) {
      const xx = x + width * tick / period;
      line(ctx, [[xx, y - 4], [xx, y + 4]], "#95a4a5", 1.2);
      label(ctx, tick, xx, 176, MUTED, 15, "center");
    }
    const cursor = x + width * v.time / period;
    ctx.setLineDash([4, 4]);
    line(ctx, [[cursor, 65], [cursor, 157]], SAFE, 1.3);
    ctx.setLineDash([]);
    circle(ctx, cursor, y - amplitude * v.voltage, 4.5, SAFE, CARD);

    const interval = v.mode === "positive" ? "0–1 分鐘　E 較高" : v.mode === "negative" ? "1–2 分鐘　F 較高"
      : v.sign === 0 ? "交流過零" : v.sign > 0 ? "正半週　E 較高" : "負半週　F 較高";
    label(ctx, sine ? "ms" : "分鐘", 723, 200, MUTED, 15, "right");
    label(ctx, interval, 443, 217, v.sign > 0 ? POS : v.sign < 0 ? NEG : MUTED, 19);
    line(ctx, [[441, 229], [731, 229]], RULE);
    dataRows(ctx, 443, 727, 255, 31, [
      ["t_示範", sine ? fixed(v.time, 1) + " ms" : fixed(v.time, 2) + " min"],
      ["I_PQRS", v.armature, v.sign > 0 ? POS : v.sign < 0 ? NEG : MUTED],
      ["τ_合", fixed(v.drive, 2) + "（相對值）", SAFE],
    ]);
    label(ctx, v.sign ? "PQ 向上、RS 向下，順時針" : "零驅動，藉慣性越過", 443, 372, SAFE, 18);
  }

  function drawA3(ctx, s, v) {
    drawA3Circuit(ctx, v);
    drawA3Wave(ctx, v);
  }

  const MODELS = {
    a1: { init: a1Initial, controls: a1Controls, view: a1View, draw: drawA1, preset: a1Preset },
    a2: { animated: true, init: a2Initial, controls: a2Controls, view: a2View, draw: drawA2, preset: a2Preset, advance: a2Advance },
    a3: { animated: true, init: a3Initial, controls: a3Controls, view: a3View, draw: drawA3, advance: a3Advance },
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
