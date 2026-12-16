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

  const fieldSign = { right: 1, left: -1, off: 0 };
  const currentSign = { out: 1, in: -1, off: 0 };
  const fieldText = { right: "向右", left: "向左", off: "無外場" };
  const currentText = { out: "⊙ 出頁", in: "⊗ 入頁", off: "斷電" };
  const fieldPhases = ["外加磁場", "電流產生的磁場", "兩場疊加"];
  const a1Initial = () => ({ field: "right", current: "out", phase: 2, film: false, paused: true, elapsed: 0 });

  function a1View(s) {
    const b = fieldSign[s.field], i = currentSign[s.current], force = b * i || 0;
    const top = Math.abs(b - .6 * i), bottom = Math.abs(b + .6 * i);
    const direction = force > 0 ? "向上" : force < 0 ? "向下" : "零磁力";
    const dense = force > 0 ? "下方" : force < 0 ? "上方" : "相同";
    const sparse = force > 0 ? "上方" : force < 0 ? "下方" : "相同";
    return { model: "a1", field: s.field, current: s.current, b, i, force, top, bottom, dense, sparse,
      direction, phase: s.phase, film: s.film,
      status: "上方 " + fixed(top, 2) + "、下方 " + fixed(bottom, 2) + "（相對場強）。"
        + (force ? dense + "較密，磁力" + direction + "。" : "上下同強，導線的磁力為零。") };
  }

  function a1Step(s) { s.phase = (s.phase + 1) % 3; }

  function a1Controls(s, ui) {
    const fields = ui.row();
    ui.group(fields, "a1-field", "外加磁場", [["right", "向右 N→S"], ["left", "向左 S←N"], ["off", "無外場"]],
      () => s.field, value => { stop(s); s.field = value; s.phase = 2; });
    ui.group(ui.row(), "a1-current", "電流", [["out", "⊙ 出頁"], ["in", "⊗ 入頁"], ["off", "斷電"]],
      () => s.current, value => { stop(s); s.current = value; s.phase = 2; });
    const reverse = ui.row();
    const flipField = () => { s.field = s.field === "right" ? "left" : "right"; };
    const flipCurrent = () => { s.current = s.current === "out" ? "in" : "out"; };
    const compare = (flip) => { stop(s); flip(); s.phase = 2; };
    const current = ui.button(reverse, "a1-reverse-i", "只反轉 I", () => compare(flipCurrent));
    const field = ui.button(reverse, "a1-reverse-b", "只反轉 B", () => compare(flipField));
    const both = ui.button(reverse, "a1-reverse-both", "同時反轉", () => compare(() => { flipField(); flipCurrent(); }));
    ui.observe(() => {
      current.disabled = s.current === "off";
      field.disabled = s.field === "off";
      both.disabled = current.disabled || field.disabled;
    });
    transport(ui, reverse, "a1", s, a1Step, a1Initial, "逐步疊加");
  }

  function a1Preset(s, key) {
    if (key !== "a1-film") return false;
    Object.assign(s, a1Initial(), { film: true, phase: 0 });
    return true;
  }

  function a1Advance(s, dt) {
    s.elapsed += dt;
    if (s.elapsed < 1600) return false;
    s.elapsed = 0;
    a1Step(s);
    if (s.phase === 2) stop(s);
    return true;
  }

  // Dimensionless cross-section with +x to the right, +y up and +z out of the screen.
  function crossField(x, y, b, i) {
    const r2 = x * x + y * y;
    return [b - .6 * i * y / r2, .6 * i * x / r2];
  }

  function traceField(seed, b, i, sense) {
    const points = [seed];
    let [x, y] = seed;
    const step = .035 * sense;
    for (let n = 0; n < 400; n++) {
      if (Math.abs(x) > 2.81 || Math.abs(y) > 2.21 || Math.hypot(x, y) < .17) break;
      const [ax, ay] = crossField(x, y, b, i);
      const a = Math.hypot(ax, ay);
      if (a < 1e-4) break;
      const mx = x + step * ax / (2 * a), my = y + step * ay / (2 * a);
      if (Math.hypot(mx, my) < .17) break;
      const [bx, by] = crossField(mx, my, b, i);
      const m = Math.hypot(bx, by);
      if (m < 1e-4) break;
      x += step * bx / m;
      y += step * by / m;
      points.push([x, y]);
      if (n > 20 && Math.hypot(x - seed[0], y - seed[1]) < .025) return { points, closed: true };
    }
    return { points, closed: false };
  }

  const fieldPaths = new Map();
  function bowField(b, i) {
    const key = b + ":" + i;
    if (!fieldPaths.has(key)) {
      const seeds = Array.from({ length: 11 }, (_, n) => [-2.78, -2.02 + n * .401]);
      const cancelSide = Math.sign(b * i);
      seeds.push([0, cancelSide * .34], [0, cancelSide * .44]);
      const curves = seeds.map(seed => {
        const forward = traceField(seed, b, i, 1);
        if (forward.closed) return forward.points;
        const reverse = traceField(seed, b, i, -1);
        return [...reverse.points.slice(1).reverse(), ...forward.points];
      });
      fieldPaths.set(key, curves);
    }
    return fieldPaths.get(key);
  }

  function drawCrossField(ctx, b, i, cx, cy) {
    const pixels = 64;
    const xy = ([x, y]) => [cx + x * pixels, cy - y * pixels];
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - 2.8 * pixels, cy - 2.2 * pixels, 5.6 * pixels, 4.4 * pixels);
    ctx.clip();
    if (b && i) {
      for (const fieldLine of bowField(b, i)) {
        if (fieldLine.length < 4) continue;
        line(ctx, fieldLine.map(xy), "#608a9d", 1.65);
        for (const fraction of [.27, .74]) {
          const n = Math.floor(fieldLine.length * fraction);
          if (n > 0 && n + 2 < fieldLine.length) {
            arrow(ctx, ...xy(fieldLine[n - 1]), ...xy(fieldLine[n + 2]), NEG, 1.65, 7);
          }
        }
      }
    } else if (b) {
      for (let y = -1.90; y <= 1.91; y += .475) {
        line(ctx, [xy([-2.78, y]), xy([2.78, y])], "#608a9d", 1.6);
        for (const x of [-1.3, 1.3]) arrow(ctx, ...xy([x - .16 * b, y]), ...xy([x + .16 * b, y]), NEG, 1.65, 8);
      }
    } else if (i) {
      for (const r of [.35, .55, .80, 1.12, 1.52, 1.97]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r * pixels, 0, Math.PI * 2);
        ctx.strokeStyle = "#608a9d";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        arrow(ctx, ...xy([.14 * i, r]), ...xy([-.1 * i, r]), NEG, 1.65, 7);
        arrow(ctx, ...xy([-.14 * i, -r]), ...xy([.1 * i, -r]), NEG, 1.65, 7);
      }
    }
    ctx.restore();
  }

  function drawA1(ctx, s, v) {
    box(ctx, 12, 12, 457, 382, CARD);
    box(ctx, 480, 12, 268, 382, "#f1f5f3");
    label(ctx, fieldPhases[s.phase], 27, 47, INK, 21);
    label(ctx, "截面視圖", 451, 47, MUTED, 16, "right");
    const cx = 240, cy = 213;
    const b = s.phase === 1 ? 0 : v.b;
    const i = s.phase === 0 ? 0 : v.i;
    drawCrossField(ctx, b, i, cx, cy);
    if (b) {
      box(ctx, 29, 75, 32, 276, b > 0 ? WARM_WASH : BLUE_WASH);
      box(ctx, 419, 75, 32, 276, b > 0 ? BLUE_WASH : WARM_WASH);
      label(ctx, b > 0 ? "N" : "S", 45, 219, b > 0 ? POS : NEG, 17, "center");
      label(ctx, b > 0 ? "S" : "N", 435, 219, b > 0 ? NEG : POS, 17, "center");
    }
    if (s.phase === 2 && v.force) {
      for (const y of [-1, 1]) {
        const strong = y * v.force < 0;
        const ypx = cy - 64 * y;
        ctx.save();
        ctx.setLineDash([3, 4]);
        line(ctx, [[cx + 5, ypx], [361, ypx]], strong ? SAFE : MUTED, 1.4);
        ctx.restore();
        box(ctx, 357, ypx - 15, 47, 30, strong ? GREEN_WASH : "#f4f3ed");
        label(ctx, strong ? "較密" : "較疏", 381, ypx + 5, strong ? SAFE : MUTED, 15, "center");
      }
      arrow(ctx, cx, cy, cx, cy - 88 * v.force, SAFE, 4.2, 13);
      box(ctx, cx - 63, cy - 91 * v.force - 12, 48, 26, GREEN_WASH, null, 5);
      label(ctx, "F", cx - 38, cy - 91 * v.force + 6, SAFE, 18, "center");
    }
    axisSymbol(ctx, cx, cy, i, POS, 14);
    label(ctx, s.film ? "實驗 6a 的小棒位於兩極之間" : "⊙ 出頁　⊗ 入頁", 240, 376, MUTED, 16, "center");

    label(ctx, "場向及相對場強", 496, 46, INK, 20);
    dataRows(ctx, 497, 730, 79, 29, [
      ["B_外", fieldText[s.field], NEG],
      ["I_線", currentText[s.current], POS],
      ["B_線", v.i > 0 ? "逆時針" : v.i < 0 ? "順時針" : "零", NEG],
      ["B_合", "上 " + fixed(v.top) + "　下 " + fixed(v.bottom), NEG],
      ["B_密", v.dense, SAFE], ["B_疏", v.sparse, MUTED],
      ["F_磁", v.direction, SAFE],
    ]);
    line(ctx, [[496, 275], [732, 275]], RULE, 1);
    label(ctx, "左手三指", 496, 302, INK, 17);
    dataRows(ctx, 497, 730, 325, 24, [
      ["食指　外場", fieldText[s.field], NEG],
      ["中指　電流", currentText[s.current], POS],
      ["拇指　磁力", v.direction, SAFE],
    ]);
  }

  const BALANCE_B = .01839375;
  const BALANCE_L = .04;
  const a2Initial = () => ({ current: 0, pairs: 1, layers: 1, mode: "i", tared: false, phase: 0,
    paused: true, elapsed: 0 });
  const balanceSteps = ["① 裝配與歸零", "② 只改電流", "③ 並排增場內長", "④ 疊放增磁場"];

  function a2Example(s) {
    Object.assign(s, a2Initial(), { tared: true, current: 3, phase: 1 });
  }

  function a2View(s) {
    const length = s.pairs * BALANCE_L, field = s.layers * BALANCE_B;
    const force = s.current * length * field, reaction = force * .16 / .24;
    const mass = reaction * 1000 / 9.81;
    const slopes = { i: length * field, l: s.current * field, b: s.current * length };
    return { model: "a2", ...s, length, field, force, reaction, mass, slope: slopes[s.mode],
      status: s.tared
        ? "秤讀 " + fixed(mass, 2) + " g → R " + fixed(reaction * 1000) + " mN → F " + fixed(force * 1000) + " mN。"
        : s.current === 0 ? "先在無電流時按「歸零」。" : "先把電流調至 0 A，再歸零並量度。" };
  }

  function a2Step(s) {
    const phase = (s.phase + 1) % 4;
    s.phase = phase;
    s.current = phase ? 3 : 0;
    s.pairs = phase === 2 ? 2 : 1;
    s.layers = phase === 3 ? 2 : 1;
    s.mode = ["i", "i", "l", "b"][phase];
    s.tared = phase !== 0;
  }

  function a2Advance(s, dt) {
    s.elapsed += dt;
    if (s.elapsed < 2300) return false;
    s.elapsed = 0;
    a2Step(s);
    if (s.phase === 3) stop(s);
    return true;
  }

  function a2Controls(s, ui) {
    const values = ui.row();
    function change(key, value) { stop(s); s[key] = value; }
    ui.range(values, "a2-current", "電流", () => [0, 4, .1], () => s.current, v => change("current", v), v => fixed(v, 1) + " A");
    ui.range(values, "a2-pairs", "並排對數", () => [1, 4, 1], () => s.pairs, v => change("pairs", v), v => v + " 對");
    ui.range(values, "a2-layers", "疊放層數", () => [1, 4, 1], () => s.layers, v => change("layers", v), v => v + " 層");
    const modes = ui.row();
    ui.group(modes, "a2-mode", "線圖", [["i", "F–I"], ["l", "F–l"], ["b", "F–B"]], () => s.mode,
      mode => { stop(s); s.mode = mode; s.phase = { i: 1, l: 2, b: 3 }[mode]; });
    const tare = ui.button(modes, "a2-tare", "歸零", () => { stop(s); s.tared = true; });
    ui.observe(() => { tare.disabled = s.current !== 0 || s.tared; });
    ui.button(modes, "a2-example", "例題 3", () => a2Example(s));
    transport(ui, ui.row(), "a2", s, a2Step, a2Initial);
  }

  function a2Preset(s, key) {
    if (key === "a2-film") Object.assign(s, a2Initial());
    else if (key === "a2-simulation") a2Example(s);
    else return false;
    return true;
  }

  function drawBalancePlot(ctx, v) {
    const x0 = 477, x1 = 724, y0 = 190, y1 = 74;
    const definitions = {
      i: ["I (A)", "4", 4, v.current, 1000, "固定 B、l"],
      l: ["l (cm)", "16", .16, v.length, 1000, "固定 B、I"],
      b: ["B (mT)", "73.58", BALANCE_B * 4, v.field, 1000, "固定 I、l"],
    };
    const [axis, limit, maxX, x, scale, caption] = definitions[v.mode];
    const maxForce = v.slope * maxX * scale;
    const top = Math.max(1, Math.ceil(maxForce * 1.13));
    const project = value => y0 - (y0 - y1) * value / top;
    label(ctx, "F (mN)", 453, 58, INK, 15);
    label(ctx, caption, 729, 45, MUTED, 15, "right");
    for (let n = 1; n <= 4; n++) {
      const y = y0 - (y0 - y1) * n / 4;
      line(ctx, [[x0, y], [x1, y]], "#e0e9e5", 1);
    }
    line(ctx, [[x0, y1 - 3], [x0, y0], [x1, y0]], INK, 1.5);
    label(ctx, top, x0 - 5, y1 + 5, MUTED, 13, "right");
    label(ctx, "0", x0 - 6, y0 + 5, MUTED, 13, "right");
    label(ctx, limit, x1, y0 + 18, MUTED, 13, "right");
    label(ctx, axis, (x0 + x1) / 2, y0 + 19, NEG, 14, "center");
    line(ctx, [[x0, y0], [x1, project(maxForce)]], SAFE, 2.8);
    circle(ctx, x0 + (x1 - x0) * x / maxX, project(v.force * scale), 5, POS, "white");
  }

  function drawA2(ctx, s, v) {
    box(ctx, 12, 12, 416, 382, CARD);
    box(ctx, 440, 12, 308, 382, "#f1f5f3");
    label(ctx, "從 XY 一側看", 28, 44, INK, 20);
    label(ctx, balanceSteps[s.phase], 410, 44, MUTED, 15, "right");
    const left = 68, pivot = 189, right = 372, beam = 168;
    line(ctx, [[left, beam], [right, beam]], INK, 4);
    polygon(ctx, [[pivot, beam + 2], [pivot - 21, beam + 42], [pivot + 21, beam + 42]], BLUE_WASH, NEG);
    label(ctx, "支點 P", pivot, beam + 62, NEG, 16, "center");
    label(ctx, "X", left, beam + 21, INK, 14, "center");
    label(ctx, "Y", right, beam + 21, INK, 14, "center");
    const lift = v.force ? 42 + Math.min(30, v.force * 3100) : 0;
    if (lift) {
      arrow(ctx, left, beam - 4, left, beam - 4 - lift, SAFE, 3.2, 10);
      arrow(ctx, right, beam - 4, right, beam - 4 - lift * .77, POS, 3.2, 10);
    }
    subLabel(ctx, "F_WX", left + 10, 86, SAFE, 19);
    subLabel(ctx, "R_YZ", right - 12, 86, POS, 19, "right");
    label(ctx, fixed(v.force * 1000) + " mN", left + 10, 111, SAFE, 14);
    label(ctx, fixed(v.reaction * 1000) + " mN", right - 12, 111, POS, 14, "right");
    const mark = 242;
    line(ctx, [[left, mark], [right, mark]], MUTED, 1.4);
    for (const pos of [left, pivot, right]) line(ctx, [[pos, mark - 5], [pos, mark + 5]], MUTED, 1.4);
    subLabel(ctx, "d_WX", (left + pivot) / 2, 265, INK, 17, "center");
    subLabel(ctx, "d_YZ", (pivot + right) / 2, 265, INK, 17, "center");
    label(ctx, "0.16 m", (left + pivot) / 2, 288, MUTED, 16, "center");
    label(ctx, "0.24 m", (pivot + right) / 2, 288, MUTED, 16, "center");
    line(ctx, [[right, 187], [right, 209]], "#789291", 2);
    box(ctx, 343, 209, 58, 12, GREEN_WASH, "#9fbfb5", 3);
    box(ctx, 257, 313, 152, 63, GREEN_WASH, "#9fbfb5");
    subLabel(ctx, "m_秤", 273, 338, SAFE, 17);
    label(ctx, v.tared ? fixed(v.mass) + " g" : "待歸零", 393, 361, SAFE, 21, "right");
    subLabel(ctx, "R_0", 32, 352, MUTED, 18);
    label(ctx, "＝ 0（輕觸秤盤）", 60, 352, MUTED, 15);
    label(ctx, "兩力在支點兩側向上", 32, 375, MUTED, 15);
    drawBalancePlot(ctx, v);
    dataRows(ctx, 457, 729, 236, 30, [
      ["I_框", fixed(v.current, 1) + " A", POS],
      ["l_有效", fixed(v.length * 100, 0) + " cm"],
      ["B_間", fixed(v.field * 1000, 2) + " mT", NEG],
      ["N_並", v.pairs + " 對"], ["N_疊", v.layers + " 層"],
    ]);
  }

  const anglePresets = {
    "example-a": { title: "例題 4(a)", theta: 90, field: 1, current: .2, length: .15, phi: 90, depth: true, side: 1 },
    "example-b": { title: "例題 4(b)", theta: 90, field: 1, current: .2, length: .15, phi: 60, depth: true, side: 1 },
    "example-c": { title: "例題 4(c)", theta: 30, field: 1, current: .2, length: .15, phi: 30, depth: false, side: -1 },
    "practice-a": { title: "練習 1(a)", theta: 180, field: 1.2, current: 4, length: .20, phi: 90, depth: false, side: -1 },
    "practice-b": { title: "練習 1(b)", theta: 30, field: 2, current: 5, length: .20, phi: 30, depth: false, side: -1 },
    "practice-d": { title: "練習 1(d)", theta: 40, field: 30, current: 2, length: .20, phi: 40, depth: false, side: -1 },
  };
  const rods = { A: [.5, .08], B: [.6, .08], C: [.4, .10], D: [.5, .10] };
  const a3Initial = () => ({ preset: "custom", theta: 30, field: 2, current: 5, length: .20,
    phi: 0, depth: false, side: 1, original: false, phase: 2, paused: true });

  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }

  function forceText(force) {
    if (force === 0) return "0 N";
    return force < .001 - 1e-12
      ? fixed(force * 1e6, force < .00001 ? 2 : 1) + " µN"
      : fixed(force * 1e3, 2) + " mN";
  }

  function a3Choose(s, key) {
    if (key === "custom") {
      Object.assign(s, a3Initial());
      return;
    }
    if (key in anglePresets) {
      const { title, ...preset } = anglePresets[key];
      Object.assign(s, a3Initial(), preset, { preset: key, original: preset.depth });
      return;
    }
    const [current] = rods[key];
    Object.assign(s, a3Initial(), { preset: key, theta: 90, field: 1, current, length: .08,
      depth: true, side: -1, original: true });
  }

  function vectorDirection([x, y, z]) {
    if (Math.abs(z) > .5) return z > 0 ? "出頁" : "入頁";
    const vertical = y > .045 ? "上" : y < -.045 ? "下" : "";
    const horizontal = x > .045 ? "右" : x < -.045 ? "左" : "";
    return "向" + horizontal + vertical;
  }

  function a3View(s) {
    const angle = radians(s.theta);
    const sine = s.theta === 0 || s.theta === 180 ? 0 : Math.sin(angle);
    const cosine = s.theta === 90 ? 0 : Math.cos(angle);
    const phi = radians(s.phi);
    const i = [Math.cos(phi), Math.sin(phi), 0];
    const perpendicular = s.depth ? [0, 0, s.side] : [-i[1] * s.side, i[0] * s.side, 0];
    const b = perpendicular.map((item, n) => i[n] * cosine + item * sine);
    const directionVector = cross(i, perpendicular);
    const maxForce = s.field / 1000 * s.current * s.length;
    const force = maxForce * sine;
    const direction = force ? vectorDirection(directionVector) : "零磁力";
    const quick = s.preset in rods;
    const rodLength = quick ? rods[s.preset][1] : s.length;
    const status = quick
      ? "選項 " + s.preset + "。總長 " + fixed(rodLength * 100, 0) + " cm，場內 8 cm。F/B = "
        + fixed(s.current * s.length * sine, 3) + " A m。"
      : "真夾角 " + s.theta + "°。垂直分量 " + fixed(s.field * sine, 2) + " mT，F "
        + (force ? forceText(force) + "、" + direction : "為零。");
    return { model: "a3", ...s, quick, rodLength, i, b, perpendicular, directionVector, sine, cosine,
      maxForce, force, direction, perpendicularField: s.field * sine, parallelField: s.field * cosine,
      perpendicularLength: s.length * sine, effective: s.current * s.length * sine, status };
  }

  function a3Controls(s, ui, canvas, change) {
    const presets = ui.row();
    selectOption(presets, "a3-preset", "預設", [
      ["custom", "斜向分量基準"], ...Object.entries(anglePresets).map(([id, { title }]) => [id, title]),
      ...Object.keys(rods).map(letter => [letter, "快測 3 Q1 · " + letter]),
    ], () => s.preset, value => { a3Choose(s, value); change(); }, ui);
    const orientation = ui.button(presets, "a3-side", "垂直分量換側", () => {
      s.preset = "custom";
      s.side *= -1;
    });
    const view = ui.button(presets, "a3-view", "原題視角", () => { s.original = !s.original; });
    ui.observe(() => {
      view.disabled = !s.depth;
      view.textContent = s.original ? "看分量視角" : "看原題視角";
      view.setAttribute("aria-pressed", String(s.original));
      orientation.setAttribute("aria-pressed", String(s.side < 0));
    });
    const first = ui.row(), second = ui.row();
    const set = (key, value) => { s.preset = "custom"; s[key] = value; };
    ui.range(first, "a3-angle", "真夾角", () => [0, 180, 1], () => s.theta, v => set("theta", v), v => v + "°");
    ui.range(first, "a3-field", "磁場", () => [0, 50, .1], () => s.field, v => set("field", v), v => fixed(v, 1) + " mT");
    ui.range(second, "a3-current", "電流", () => [0, 15, .1], () => s.current, v => set("current", v), v => fixed(v, 1) + " A");
    ui.range(second, "a3-length", "場內長度", () => [.01, .30, .01], () => s.length, v => set("length", v), v => fixed(v, 2) + " m");
    const steps = ui.row();
    ui.button(steps, "a3-step", "下一步", () => { s.phase = (s.phase + 1) % 3; });
    ui.button(steps, "a3-reset", "重設", () => Object.assign(s, a3Initial()));
  }

  function drawAngleVectors(ctx, v) {
    const cx = 216, cy = 194;
    const original = v.original && v.depth;
    const i = original ? v.i : [1, 0, 0];
    const b = original ? v.b : [v.cosine, v.side * v.sine, 0];
    const chartX = (dx, length) => cx + dx * length;
    const chartY = (dy, length) => cy - dy * length;
    const chart = (vector, length) => [chartX(vector[0], length), chartY(vector[1], length)];
    const rod = 128;
    line(ctx, [chart(i, -rod), chart(i, rod)], "#b9c6c9", 13);
    if (v.current) arrow(ctx, ...chart(i, -rod * .81), ...chart(i, rod), POS, 3.7, 12);
    if (v.field && !original && v.phase >= 1) {
      const parallel = chart([v.cosine, 0, 0], 107);
      const end = chart(b, 107);
      ctx.save();
      ctx.setLineDash([4, 5]);
      if (Math.abs(v.cosine) > .025) arrow(ctx, cx, cy + 14, parallel[0], cy + 14, MUTED, 2.1, 8);
      if (v.sine > .025) arrow(ctx, parallel[0], cy, ...end, NEG, 2.2, 9);
      ctx.restore();
    }
    if (v.field && Math.hypot(b[0], b[1]) > .025) arrow(ctx, cx, cy, ...chart(b, 107), NEG, 3.2, 11);
    if (original && v.field && Math.abs(b[2]) > .025) axisSymbol(ctx, cx - 113, cy - 45, Math.sign(b[2]), NEG, 14);
    if (!original && v.theta > 2 && v.theta < 179) {
      ctx.beginPath();
      ctx.arc(cx, cy, 41, 0, -v.side * radians(v.theta), v.side > 0);
      ctx.strokeStyle = MUTED;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    if (v.phase === 2 && v.force) {
      if (original) arrow(ctx, cx, cy, ...chart(v.directionVector, 99), SAFE, 4.1, 14);
      else axisSymbol(ctx, cx, cy, v.side, SAFE, 13);
    }
    const result = v.phase === 2 ? (v.force ? "磁力 " + (original ? v.direction : v.side > 0 ? "出頁 ⊙" : "入頁 ⊗") : "磁力為零") : "下一步讀磁力";
    label(ctx, result, cx, 331, SAFE, 19, "center");
    label(ctx, ["看 I、B 兩個箭嘴", "分解出垂直分量", "沿垂直分量用左手定則"][v.phase], cx, 365, MUTED, 16, "center");
  }

  function drawAnglePlot(ctx, v) {
    const x0 = 459, x1 = 724, y0 = 171, yTop = 66;
    label(ctx, "F–夾角", 437, 46, INK, 19);
    const chart = angle => [x0 + (x1 - x0) * angle / 180,
      y0 - (y0 - yTop) * (v.maxForce ? Math.max(0, Math.sin(radians(angle))) : 0)];
    line(ctx, [[x0, yTop], [x0, y0], [x1, y0]], INK, 1.5);
    line(ctx, [[(x0 + x1) / 2, yTop], [(x0 + x1) / 2, y0]], RULE, 1.4);
    for (const angle of [0, 90, 180]) {
      const [x] = chart(angle);
      label(ctx, angle + "°", x, 190, MUTED, 13, "center");
    }
    line(ctx, Array.from({ length: 61 }, (_, n) => chart(n * 3)), SAFE, 2.7);
    circle(ctx, ...chart(v.theta), 5.5, POS, "white");
  }

  function drawA3(ctx, s, v) {
    box(ctx, 12, 12, 405, 382, CARD);
    box(ctx, 426, 12, 322, 382, "#f1f5f3");
    const title = v.quick ? "快測 3 Q1 · " + v.preset : anglePresets[s.preset]?.title ?? "斜向分量";
    label(ctx, title, 28, 44, INK, 20);
    label(ctx, s.original ? "原題視角" : "分量視角", 400, 44, MUTED, 16, "right");
    subLabel(ctx, "I_棒", 30, 79, POS, 18);
    label(ctx, fixed(v.current, 2) + " A", 91, 79, POS, 16);
    subLabel(ctx, "θ_BI", 400, 77, NEG, 18, "right");
    label(ctx, v.theta + "°", 400, 108, NEG, 20, "right");
    drawAngleVectors(ctx, v);
    drawAnglePlot(ctx, v);
    dataRows(ctx, 443, 729, 218, 30, [
      ["B_垂直", fixed(v.perpendicularField) + " mT", NEG],
      ["B_平行", fixed(v.parallelField) + " mT", NEG],
      ["l_場內", fixed(v.length) + " m"],
      ["l_垂直", fixed(v.perpendicularLength, 3) + " m"],
      ["F_磁", forceText(v.force), SAFE],
      ["F_max", forceText(v.maxForce), SAFE],
    ]);
  }

  const rampForce = .20 * 2 * .15;
  const rampWeight = .05 * 9.81;
  const a4Initial = () => ({ slope: 30, polarity: 1, components: false, eye: "side", phase: 0, paused: true });

  function a4View(s) {
    const angle = radians(s.slope);
    const parallel = s.polarity * rampForce * Math.cos(angle);
    const weight = rampWeight * Math.sin(angle);
    return { model: "a4", ...s, parallel, weight, force: rampForce, angleBI: 90,
      direction: s.polarity > 0 ? "水平向右" : "水平向左",
      status: "導軌 " + s.slope + "°，I 和 B 恆夾 90°。磁力 0.0600 N，"
        + (s.polarity > 0 ? "水平向右。" : "水平向左。")
        + (s.components ? " 沿坡 F " + signed(parallel, 5) + " N，重力 " + signed(weight, 5) + " N。" : "") };
  }

  function a4Step(s) {
    s.phase = (s.phase + 1) % 3;
    s.eye = s.phase === 1 ? "vectors" : "side";
    s.components = s.phase === 2;
  }

  function a4Controls(s, ui) {
    ui.range(ui.row(), "a4-slope", "導軌傾角", () => [15, 60, 1], () => s.slope, v => { s.slope = v; }, v => v + "°");
    const row = ui.row();
    ui.group(row, "a4-eye", "右窗", [["side", "惠姍視角"], ["vectors", "只看 I、B、F"]],
      () => s.eye, value => { s.eye = value; });
    const flip = ui.button(row, "a4-reverse", "反轉電池", () => { s.polarity *= -1; });
    const along = ui.button(row, "a4-components", "顯示沿斜面分量", () => { s.components = !s.components; });
    ui.observe(() => {
      flip.setAttribute("aria-pressed", String(s.polarity < 0));
      along.setAttribute("aria-pressed", String(s.components));
      along.textContent = s.components ? "收起沿斜面分量" : "顯示沿斜面分量";
    });
    ui.button(row, "a4-step", "下一步", () => a4Step(s));
    ui.button(row, "a4-reset", "重設", () => Object.assign(s, a4Initial()));
  }

  function a4Preset(s, key) {
    if (key !== "a4-film") return false;
    Object.assign(s, a4Initial());
    return true;
  }

  function drawPerspective(ctx, v) {
    const theta = radians(v.slope);
    const screen = (along, across) => {
      const horizontal = along * Math.cos(theta);
      const height = -along * Math.sin(theta);
      return [111 + .99 * horizontal + .68 * across, 136 - .11 * horizontal - .88 * height + .39 * across];
    };
    polygon(ctx, [screen(11, -72), screen(230, -72), screen(230, 72), screen(11, 72)], "#eef0e6", RULE);
    for (const side of [-61, 61]) {
      line(ctx, [screen(0, side), screen(238, side)], "#acbac0", 11);
      line(ctx, [screen(0, side), screen(238, side)], INK, 2);
    }
    const p = screen(94, -61), q = screen(94, 61);
    line(ctx, [p, q], "#d0a358", 9);
    arrow(ctx, ...(v.polarity > 0 ? p : q), ...(v.polarity > 0 ? q : p), POS, 2.9, 11);
    label(ctx, "P", p[0] - 5, p[1] - 13, INK, 16);
    label(ctx, "Q", q[0] + 9, q[1] + 5, INK, 16);
    const upper = screen(0, -61), lower = screen(0, 61);
    line(ctx, [upper, [upper[0], 79], [99, 79]], INK, 1.6);
    line(ctx, [lower, [lower[0], 79], [122, 79]], INK, 1.6);
    const near = v.polarity > 0 ? 99 : 122, far = v.polarity > 0 ? 122 : 99;
    line(ctx, [[near, 64], [near, 94]], POS, 2.3);
    line(ctx, [[far, 71], [far, 87]], INK, 4);
    arrow(ctx, ...screen(127, 10), ...screen(177, 10), INK, 2, 8);
    arrow(ctx, 361, 97, 361, 168, NEG, 3.7, 11);
    subLabel(ctx, "B_外", 386, 92, NEG, 18, "right");
    const eye = [q[0] + 18, q[1] + 32];
    circle(ctx, ...eye, 6, NEG);
    line(ctx, [eye, [q[0] + 4, q[1] + 8]], NEG, 1.6);
    label(ctx, "惠姍", eye[0] + 11, eye[1] + 6, NEG, 16);
    subLabel(ctx, "I_PQ", 30, 350, POS, 19);
    label(ctx, v.polarity > 0 ? "P → Q" : "Q → P", 88, 350, POS, 17);
    subLabel(ctx, "θ_軌", 30, 375, NEG, 18);
    label(ctx, v.slope + "°", 88, 375, NEG, 17);
    label(ctx, "PQ 保持水平", 388, 374, MUTED, 16, "right");
  }

  function drawRampEye(ctx, v) {
    const theta = radians(v.slope), xy = [Math.cos(theta), Math.sin(theta)];
    const start = [456, 119];
    const along = u => [start[0] + u * xy[0], start[1] + u * xy[1]];
    const end = along(208);
    const onSlope = v.eye === "side";
    let rod = [578, 165];
    if (onSlope) {
      line(ctx, [start, end], "#a4b7b8", 12);
      line(ctx, [start, end], INK, 2);
      ctx.save();
      ctx.setLineDash([4, 5]);
      line(ctx, [start, [start[0] + 192, start[1]]], MUTED, 1.3);
      ctx.restore();
      arrow(ctx, ...along(133), ...along(174), INK, 2.2, 8);
      rod = along(84);
      rod[1] -= 8;
      ctx.beginPath();
      ctx.arc(start[0], start[1], 24, 0, theta);
      ctx.strokeStyle = MUTED;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    const [x,y] = rod;
    arrow(ctx, x, y, Math.max(454, Math.min(727, x + 91 * v.polarity)), y, SAFE, 4, 11);
    if (onSlope) arrow(ctx, 710, 84, 710, 154, NEG, 3.3, 10);
    else arrow(ctx, x, y, x, y + 80, NEG, 3.3, 10);
    axisSymbol(ctx, x, y, v.polarity, POS, 13);
    subLabel(ctx, "θ_BI", 445, 68, NEG, 18);
    label(ctx, "90°", 511, 68, NEG, 18);
    if (v.components) label(ctx, "沿坡向下為正", 732, 68, MUTED, 15, "right");
    label(ctx, "B", onSlope ? 725 : x + 17, onSlope ? 98 : y + 75, NEG, 17);
    subLabel(ctx, "F_磁", 455, 318, SAFE, 18);
    label(ctx, "0.0600 N　" + v.direction, 731, 318, SAFE, 16, "right");
    if (v.components) {
      dataRows(ctx, 455, 731, 346, 25, [
        ["F_沿坡", signed(v.parallel, 5) + " N", SAFE],
        ["W_沿坡", signed(v.weight, 5) + " N", MUTED],
      ]);
    } else {
      label(ctx, "⊙ 朝惠姍　⊗ 離開惠姍", 730, 356, MUTED, 15, "right");
    }
  }

  function drawA4(ctx, s, v) {
    box(ctx, 12, 12, 394, 382, CARD);
    box(ctx, 418, 12, 330, 382, "#f1f5f3");
    label(ctx, "導軌斜透視", 28, 43, INK, 20);
    label(ctx, s.eye === "side" ? "惠姍沿金屬棒看" : "惠姍所見的三方向", 434, 43, INK, 20);
    drawPerspective(ctx, v);
    drawRampEye(ctx, v);
  }

  const MODELS = {
    a1: { init: a1Initial, controls: a1Controls, view: a1View, draw: drawA1, animated: true, advance: a1Advance,
      preset: a1Preset },
    a2: { init: a2Initial, controls: a2Controls, view: a2View, draw: drawA2, animated: true, advance: a2Advance,
      preset: a2Preset },
    a3: { init: a3Initial, controls: a3Controls, view: a3View, draw: drawA3 },
    a4: { init: a4Initial, controls: a4Controls, view: a4View, draw: drawA4, preset: a4Preset },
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
