(() => {
  "use strict";

  const WIDTH = 760;
  const HEIGHT = 406;
  const INK = "#15283b";
  const MUTED = "#4d6170";
  const RULE = "#cbd4d0";
  const POS = "#973f2e";
  const NEG = "#175e7a";
  const EARTH = "#17685e";
  const CREAM = "#fdfdf8";
  const BLUE_WASH = "#e6eff2";
  const WARM_WASH = "#f4e8df";
  const GREEN_WASH = "#e6efeb";
  const FONT = '"Microsoft JhengHei","Noto Sans HK","PingFang HK",system-ui,sans-serif';

  const lerp = (a, b, t) => a + (b - a) * t;
  const unit = t => Math.max(0, Math.min(1, t));
  const symbol = charge => charge === 0 ? "0" : charge > 0 ? "+" : "−";
  const color = charge => charge === 0 ? INK : charge > 0 ? POS : NEG;
  const signed = value => value === 0 ? "0" : symbol(value) + Math.abs(value);
  const amount = value => signed(value) + " µC";
  const effectSign = sign => sign === 0 ? "中性" : sign > 0 ? "帶正電" : "帶負電";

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
    const spans = pieces.flatMap((piece, i) => {
      if (!piece) return [];
      const lowered = Boolean(i % 2);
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

  function line(ctx, points, paint = INK, width = 2, dashed = false) {
    ctx.beginPath();
    ctx.setLineDash(dashed ? [5, 6] : []);
    for (const [index, [x, y]] of points.entries()) {
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = paint;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function circle(ctx, x, y, radius, fill, stroke = null) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function token(ctx, x, y, sign, radius = 11) {
    circle(ctx, x, y, radius, sign > 0 ? WARM_WASH : BLUE_WASH, color(sign));
    label(ctx, symbol(sign), x, y + radius * .43, color(sign), Math.round(radius * 1.55), "center", 780);
  }

  function arrow(ctx, x1, y1, x2, y2, paint, width = 3.2, head = 10) {
    line(ctx, [[x1, y1], [x2, y2]], paint, width);
    const theta = Math.atan2(y2 - y1, x2 - x1);
    const dx = Math.cos(theta);
    const dy = Math.sin(theta);
    ctx.beginPath();
    ctx.moveTo(x2 + dx * 1.4, y2 + dy * 1.4);
    ctx.lineTo(x2 - dx * head - dy * head * .56, y2 - dy * head + dx * head * .56);
    ctx.lineTo(x2 - dx * head + dy * head * .56, y2 - dy * head - dx * head * .56);
    ctx.closePath();
    ctx.fillStyle = paint;
    ctx.fill();
  }

  function flow(ctx, points, t) {
    line(ctx, points, NEG, 2.4, true);
    const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
    const distance = lengths.reduce((sum, length) => sum + length, 0);
    let remains = distance * unit(t);
    for (const [i, length] of lengths.entries()) {
      if (remains > length && i < lengths.length - 1) {
        remains -= length;
        continue;
      }
      const [[x, y], [endX, endY]] = points.slice(i, i + 2);
      const f = length ? unit(remains / length) : 0;
      const cx = lerp(x, endX, f);
      const cy = lerp(y, endY, f);
      if (length > 20) arrow(ctx, lerp(x, endX, .35), lerp(y, endY, .35),
        lerp(x, endX, .79), lerp(y, endY, .79), NEG, 2.6, 8);
      token(ctx, cx, cy, -1, 9);
      return;
    }
  }

  function plate(ctx, x, y, w, sign) {
    box(ctx, x, y, w, 35, sign > 0 ? WARM_WASH : BLUE_WASH, color(sign), 7);
    for (let offset = 17; offset < w - 7; offset += 20) {
      label(ctx, symbol(sign), x + offset, y + 24, color(sign), 20, "center");
    }
  }

  function ground(ctx, x, y) {
    line(ctx, [[x, y - 14], [x, y]], EARTH, 2.5);
    for (const [i, width] of [32, 22, 11].entries()) {
      line(ctx, [[x - width / 2, y + i * 5], [x + width / 2, y + i * 5]], EARTH, 2.2);
    }
  }

  function sphere(ctx, x, y, radius, name = "") {
    const shading = ctx.createRadialGradient(x - radius * .24, y - radius * .32, radius * .1, x, y, radius);
    shading.addColorStop(0, "#fffdf7");
    shading.addColorStop(1, "#c9d5d7");
    circle(ctx, x, y, radius, shading, "#7f959c");
    line(ctx, [[x, y + radius], [x, y + radius + 29]], EARTH, 4);
    line(ctx, [[x - 25, y + radius + 29], [x + 25, y + radius + 29]], EARTH, 4);
    if (name) label(ctx, name, x, y + radius + 60, INK, 20, "center");
  }

  function rim(ctx, x, y, radius, sign, side = 0, count = 3) {
    if (!sign) return;
    for (let i = 0; i < count; i++) {
      const angle = side
        ? (side < 0 ? Math.PI : 0) + (i - (count - 1) / 2) * .55
        : -Math.PI / 2 + i * (2 * Math.PI / count);
      token(ctx, x + radius * Math.cos(angle), y + radius * Math.sin(angle), sign, 9);
    }
  }

  function frame(ctx, title, readout) {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = CREAM;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    box(ctx, 12, 12, 482, 326, "#fffdf7");
    box(ctx, 506, 12, 242, 326, "#eff5f3");
    label(ctx, title, 28, 47, INK, 22);
    label(ctx, readout, 525, 47, INK, 22);
    line(ctx, [[525, 61], [729, 61]], RULE);
  }

  function metric(ctx, name, value, y, paint = INK) {
    subLabel(ctx, name, 525, y, MUTED, 19);
    subLabel(ctx, value, 729, y, paint, 21, "right");
  }

  function caption(ctx, value, paint = INK) {
    box(ctx, 12, 350, 736, 44, "#edf2ed", null, 7);
    label(ctx, value, 27, 379, paint, 18);
  }

  const STRIPS = [
    { key: "plus-plus", label: "兩醋酸酯片（＋／＋）", signs: [1, 1] },
    { key: "minus-minus", label: "兩聚乙烯片（−／−）", signs: [-1, -1] },
    { key: "mixed", label: "醋酸酯＋聚乙烯（＋／−）", signs: [1, -1] },
  ];

  function pendulum(ctx, pivot, center, sign, title) {
    line(ctx, [[pivot - 18, 79], [pivot + 18, 79]], EARTH, 3);
    line(ctx, [[pivot, 80], [center, 150]], MUTED, 2.7);
    box(ctx, center - 24, 149, 48, 96, sign > 0 ? WARM_WASH : BLUE_WASH, color(sign), 8);
    for (const y of [173, 197, 221]) token(ctx, center, y, sign, 9);
    label(ctx, title, center, 303, color(sign), 19, "center");
  }

  function drawStrips(ctx, state, view) {
    frame(ctx, "塑膠片吸引與排斥", "比較讀數");
    const span = 197 + (state.distance - 5) * 4;
    const swing = (8 + 24 * view.strength) * (view.attract ? 1 : -1);
    const left = 251 - span / 2;
    const right = 251 + span / 2;
    const centers = [left + swing, right - swing];
    for (const [i, sign] of view.signs.entries()) {
      pendulum(ctx, [left, right][i], centers[i], sign, sign > 0 ? "醋酸酯片" : "聚乙烯片");
    }
    const length = Math.min(21 + view.strength * 38, Math.abs(centers[0] - centers[1]) / 2 - 5);
    const direction = view.attract ? 1 : -1;
    const paint = view.attract ? EARTH : POS;
    arrow(ctx, centers[0], 264, centers[0] + length * direction, 264, paint);
    arrow(ctx, centers[1], 264, centers[1] - length * direction, 264, paint);
    metric(ctx, "示意距離", state.distance + " cm", 96);
    metric(ctx, "左片／右片", view.signs.map(symbol).join(" / "), 148);
    metric(ctx, "相互作用", view.attract ? "相吸" : "相斥", 200, paint);
    label(ctx, "距離愈短，箭嘴愈長", 525, 251, MUTED, 19);
    caption(ctx, view.attract ? "異號相吸：兩片朝內偏。" : "同號相斥：兩片朝外偏。", paint);
  }

  const particleLayout = (x, y) => Array.from({length:6}, (_, i) => [
    x + (i % 3) * 51,
    y + Math.floor(i / 3) * 81,
  ]);

  function drawRubbing(ctx, state, view) {
    frame(ctx, "摩擦起電與電子轉移", "孤立系統");
    box(ctx, 27, 75, 218, 202, "#faf5ee");
    box(ctx, 261, 75, 218, 202, "#f0f7f9");
    const left = particleLayout(52, 155);
    const right = particleLayout(288, 155);
    const extras = [[450, 133], [450, 214]];
    for (const sites of [left,right]) {
      for (const [x,y] of sites) token(ctx, x, y, 1, 12);
    }
    right.forEach(([x,y]) => token(ctx, x+20, y-22, -1, 9));
    left.forEach(([x,y], i) => {
      if(i < left.length - view.left) token(ctx, x+20, y-22, -1, 9);
    });
    for (let i = 0; i < -view.right; i++) token(ctx, ...extras[i], -1, 9);
    if (view.transit) {
      const from = left[left.length-view.left];
      const to = extras[-view.right];
      flow(ctx, [[from[0]+20,from[1]-22], [from[0]+20,99], [to[0],99], to], view.travel);
    }
    label(ctx, "左物體", 136, 310, INK, 20, "center");
    label(ctx, "右物體", 371, 310, INK, 20, "center");
    metric(ctx, "左物體", signed(view.left), 96, color(view.left));
    metric(ctx, "右物體", signed(view.right), 143, color(view.right));
    metric(ctx, "在途電子", signed(view.transit), 190, color(view.transit));
    metric(ctx, "q_總", "0", 243, EARTH);
    label(ctx, "以一個電子電荷量值計", 525, 297, MUTED, 17);
    caption(ctx, view.phase === "before" ? "摩擦前：兩物體中性，原子核留在原處。"
      : view.phase === "after" ? "摩擦後：左端失電子、右端得電子，異號相吸。"
        : "摩擦中：電子從左往右，原子核留在原處。");
  }

  const ROD_TYPES = [[0,"無帶電棒"], [1,"正棒"], [-1,"負棒"]];

  function drawInduction(ctx, state, view) {
    frame(ctx, "導體與絕緣體的靜電感應", "近端與遠端");
    if (state.rod) plate(ctx, 104, 66, 227, state.rod);
    box(ctx, 46, 133, 318, 155, state.material === "metal" ? "#f0f4f4" : "#fbf3e8");
    if (state.material === "metal") {
      for (const [i,x] of [76,136,196,256,316].entries()) {
        for (const [row,y] of [169,211,253].entries()) {
          token(ctx,x,y,1,10);
          const concentrated = state.polarization >= 0 ? 146+row*19 : 233+row*19;
          token(ctx,x+22,lerp(y-5,concentrated,Math.abs(state.polarization))+(i%2),-1,8);
        }
      }
    } else {
      for (const x of [89,167,245,323]) {
        for (const y of [166,211,256]) {
          ctx.beginPath();
          ctx.ellipse(x,y,26,17,0,0,Math.PI*2);
          ctx.strokeStyle = RULE;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          token(ctx,x-9,y,1,8);
          token(ctx,x+9,y-state.polarization*10,-1,8);
        }
      }
    }
    label(ctx, state.material === "metal" ? "鋁箔：自由電子" : "紙屑：分子內電子", 204, 317, INK, 18, "center");
    const strength = Math.abs(state.polarization);
    if (strength > .08) {
      arrow(ctx, 401, 165, 401, 165 - 63 * strength, state.rod > 0 ? NEG : POS);
      arrow(ctx, 401, 238, 401, 238 + 29 * strength, state.rod > 0 ? POS : NEG);
      arrow(ctx, 450, 220, 450, 220 - 34 * strength, EARTH);
    }
    metric(ctx, "近端／遠端", state.rod ? symbol(-state.rod)+" / "+symbol(state.rod) : "—", 92);
    metric(ctx, "q_總", "0", 137);
    metric(ctx, "F_吸", state.rod ? "近端較強" : "0", 182, NEG);
    metric(ctx, "F_斥", state.rod ? "遠端較弱" : "0", 227, POS);
    metric(ctx, "F_淨", state.rod ? "向上 ↑" : "0", 272, EARTH);
    caption(ctx, state.rod ? "淨靜電力向棒。淨力大於重量時，物體才向上移動。" : "沒有鄰近帶電物體：物體保持中性，淨靜電力為零。", EARTH);
  }


  const CONTACT_CASES = [
    { key: "example1", label: "例題 1　X +5／Y +1 µC", names: ["X","Y"], charges: [5,1] },
    { key: "practice2", label: "練習 2 Q3　P −8／Q +4 µC", names: ["P","Q"], charges: [-8,4] },
    { key: "test3", label: "快測 3 Q4(a)　X −6／Y 0 µC", names: ["X","Y"], charges: [-6,0] },
  ];
  const roundCharge = value => Math.round(value * 100) / 100 || 0;
  const progress = state => state.run ? unit(state.run.elapsed / state.run.duration) : 1;

  function transferView(state) {
    const initial = CONTACT_CASES[state.pair];
    const before = initial.charges;
    const sum = before[0] + before[1];
    const direction = before[0] > before[1] ? [1,0] : [0,1];
    const mid = sum / 2;
    if (state.mode === "contact") {
      const f = state.closed ? progress(state) : Number(state.complete);
      const first = roundCharge(lerp(before[0],mid,f));
      const values = [first,roundCharge(sum-first)];
      return {
        model: "a4", mode: state.mode, names: initial.names, values, sum, direction, f,
        connected: state.closed, complete: !state.run && state.complete,
        status: state.closed ? (state.repeated ? "已同量，沒有淨電子轉移" : state.run ? "接觸中：電子正在轉移" : "接觸中：已達平衡")
          : state.complete ? "已分開：各球保留淨電荷" : "兩球分開，準備接觸",
      };
    }
    const initialCharge = 6 * state.polarity;
    const f = state.closed ? progress(state) : Number(state.complete);
    const value = roundCharge(initialCharge * (1-f));
    return {
      model: "a4", mode: state.mode, value, earthChange: initialCharge-value, f,
      connected: state.closed, complete: !state.run && state.complete,
      direction: state.polarity > 0 ? "earth-to-ball" : "ball-to-earth",
      status: state.closed ? (state.run ? "接地中：電子經地線流動" : "接地中：導體已回復中性")
        : state.complete ? "已斷地：導體仍中性" : "導體與地絕緣，附近無帶電物",
    };
  }

  function drawTransfer(ctx, state, view) {
    if (view.mode === "contact") {
      frame(ctx, "兩相同金屬球授受起電", "碰觸前後讀數");
      const xs = view.connected ? [186,310] : [125,373];
      for (const [i,x] of xs.entries()) {
        sphere(ctx,x,194,62,"球 "+view.names[i]);
        rim(ctx,x,194,46,Math.sign(view.values[i]),0,4);
        metric(ctx,"q_"+view.names[i],amount(view.values[i]),i ? 144 : 94,color(view.values[i]));
      }
      metric(ctx,"q_總",amount(view.sum),197,EARTH);
      if (view.connected && !state.repeated) {
        const [from,to] = view.direction.map(index => xs[index]);
        flow(ctx,[[from,100],[to,100]],view.f);
      }
      if ((view.connected || view.complete) && !state.repeated)
        label(ctx,"電子 "+view.names[view.direction[0]]+" → "+view.names[view.direction[1]],525,252,NEG,18);
      caption(ctx,view.status,EARTH);
      return;
    }
    frame(ctx, "導體接地放電", "接地讀數");
    sphere(ctx,184,192,70,"金屬球");
    rim(ctx,184,192,53,Math.sign(view.value),0,5);
    ground(ctx,409,272);
    if (view.connected) {
      const points = [[256,192],[409,192],[409,256]];
      line(ctx,points,EARTH,3.4);
      if (state.run) flow(ctx,state.polarity>0 ? [...points].reverse() : points,view.f);
    }
    metric(ctx,"q_球",amount(view.value),94,color(view.value));
    metric(ctx,"q_地",amount(view.earthChange),147,color(view.earthChange));
    label(ctx,"地球電荷相對起初的改變",525,191,MUTED,17);
    label(ctx,state.polarity>0 ? "電子：地球 → 球" : "電子：球 → 地球",525,246,NEG,19);
    caption(ctx,view.status,EARTH);
  }

  function inductionView(state) {
    const t = progress(state);
    const reverse = state.reverse;
    const double = state.method === "double";
    const rod = reverse ? false : state.step < 3 || t < .47;
    const grounded = !double && (reverse ? Boolean(state.run) : state.step === 2);
    const separated = double && (reverse ? !state.run : state.step >= 2);
    const neutral = reverse && t >= .82;
    const near = neutral ? 0 : -state.rod;
    const far = neutral ? 0 : state.rod;
    const ball = double || state.step === 1 || neutral ? 0 : near;
    const status = reverse
      ? (!state.run ? "反序結果：球回復中性"
        : double ? "反序：棒先移走，兩球仍接觸" : "反序：棒先移走，接地仍連通")
      : state.step === 1 ? (double ? "① 兩球接觸，帶電棒移近 A" : "① 帶電棒靠近中性球")
        : state.step === 2 ? (double ? "② 棒留原位，先分開兩球" : "② 棒留原位，接地於 "+state.point)
          : rod ? "③ 已解除接地，棒仍在旁" : (double ? "③ 移棒，兩球保留相反淨電荷"
            : "③ 已移棒，球保留與棒異號的淨電荷");
    return {model:"a5", method:state.method, point:state.point, step:state.step, rodSign:state.rod, rod,
      grounded,separated,reverse,near,far,ball,earthChange:ball ? -ball : 0,t,status};
  }

  function drawInductionCharge(ctx, state, view) {
    const double = state.method === "double";
    frame(ctx,double ? "感應起電｜雙球法" : "感應與接地｜單球法", "電荷分佈");
    if (view.rod) plate(ctx,28,157,111,state.rod);
    if (double) {
      const nearX = view.separated ? 208 : 229;
      const farX = view.separated ? 391 : 343;
      sphere(ctx,nearX,181,57,"球 A");
      sphere(ctx,farX,181,57,"球 B");
      rim(ctx,nearX,181,43,view.near,view.rod ? -1 : 0,view.rod ? 3 : 4);
      rim(ctx,farX,181,43,view.far,view.rod ? 1 : 0,view.rod ? 3 : 4);
      if (state.run && (state.step === 1 || view.reverse)) {
        const forward = (state.rod < 0) !== view.reverse;
        const points = [[nearX,94],[farX,94]];
        flow(ctx,forward ? points : [...points].reverse(),view.t);
      }
      metric(ctx,"q_A",symbol(view.near),95,color(view.near));
      metric(ctx,"q_B",symbol(view.far),145,color(view.far));
      metric(ctx,"q_總","0",197,EARTH);
      label(ctx,view.separated ? "兩球已分開" : "兩球仍接觸",525,255,EARTH,18);
    } else {
      sphere(ctx,270,184,67);
      label(ctx,"A",173,199,EARTH,20);
      label(ctx,"B",350,199,EARTH,20);
      if (view.rod || view.grounded) {
        rim(ctx,270,184,48,view.near,-1);
        if (!view.grounded && state.step===1) rim(ctx,270,184,48,view.far,1);
      } else {
        rim(ctx,270,184,48,view.ball,0,5);
      }
      const nearPoint = state.point === "A";
      const gx = nearPoint ? 174 : 400;
      ground(ctx,gx,307);
      if (view.grounded) {
        const points = [[nearPoint ? 218 : 322,221], [gx,246], [gx,288]];
        line(ctx,points,EARTH,3.3);
        if (state.run) {
          const fromEarth = (state.rod > 0) !== state.reverse;
          flow(ctx,fromEarth ? [...points].reverse() : points,view.t);
        }
      }
      metric(ctx,"q_球",effectSign(view.ball),96,color(view.ball));
      metric(ctx,"q_地",symbol(view.earthChange),143,color(view.earthChange));
      label(ctx,"地球的電荷改變",525,184,MUTED,17);
      label(ctx,"接地點 "+view.point+(view.grounded ? " · 有通路" : " · 隔離"),525,242,EARTH,18);
    }
    caption(ctx,view.status,EARTH);
  }

  const LAB_MODES = [["contact","① 授受起電"],["earth","② 接地放電"],["induce","③ 感應＋接地"]];
  const LAB_STEPS = {
    contact: [
      ["中性驗電器，箔垂下。",0,0,false,false],
      ["負銅棒接碟，電子由棒流至驗電器。",-1,-1,true,false,"rod-in"],
      ["已移棒，驗電器仍帶負電，箔張開。",-1,-1,false,false],
    ],
    earth: [
      ["承接授受後：已移棒，驗電器帶負電。",-1,-1,false,false],
      ["手指接觸金屬碟，電子流向地球，箔垂下。",0,0,false,true,"ground-out"],
      ["移手斷地後，驗電器仍中性。",0,0,false,false],
    ],
    induce: [
      ["中性驗電器，箔垂下。",0,0,false,false],
      ["負塑膠棒移近，電子向箔端移動，箔升起。",0,-1,true,false,"foil"],
      ["棒仍近，接地排出電子，箔近乎垂下。",1,0,true,true,"ground-out"],
      ["先離手，驗電器保留淨正電荷。",1,0,true,false],
      ["再移棒，正電重新分佈，箔張開。",1,1,false,false],
    ],
  };

  function labView(state) {
    const steps = LAB_STEPS[state.mode];
    const [status,total,foil,rod,grounded,path] = steps[state.step];
    const t=progress(state);
    const angle=lerp(state.priorAngle,foil ? 37 : 0,t);
    return {model:"a6", mode:state.mode, step:state.step, max:steps.length-1, status,
      total,foil,rod,grounded,path,angle,t};
  }

  function drawLab(ctx, state, view) {
    frame(ctx, "互動金箔驗電器", "狀態與讀數");
    const x = 250;
    const slack = view.angle * Math.PI / 180;
    box(ctx, 142, 165, 216, 155, "#f0f6f6", "#92a6a9", 8);
    box(ctx, 213, 121, 74, 14, "#c2cfd3", MUTED, 5);
    line(ctx, [[x,134],[x,276]], MUTED, 4);
    box(ctx, 234, 160, 32, 15, "#e5efeb", EARTH, 5);
    const foilX = x + 2 + 73*Math.sin(slack);
    const foilY = 231 + 73*Math.cos(slack);
    line(ctx, [[x+1,231],[foilX,foilY]], "#9b7523", 4.7);
    label(ctx,"金屬碟",219,105,MUTED,18);
    label(ctx,"金箔",365,268,MUTED,18);
    if (view.rod) {
      const near = state.mode === "contact" ? 214 : 196;
      plate(ctx,near-130,117,130,-1);
    }
    const diskSign = view.rod && state.mode==="induce" ? 1 : view.total;
    if (diskSign) {
      token(ctx,225,149,diskSign,8);
      token(ctx,278,149,diskSign,8);
    }
    if (view.foil) {
      token(ctx,234,222,view.foil,8);
      token(ctx,234,250,view.foil,8);
      token(ctx,foilX+15,foilY-12,view.foil,8);
    }
    if (view.grounded) {
      line(ctx,[[285,128],[420,128],[420,180]],EARTH,3.1);
      ground(ctx,420,194);
    }
    if (state.run) {
      if (view.path==="rod-in") flow(ctx,[[141,93],[204,93],[221,121]],view.t);
      if (view.path==="ground-out") flow(ctx,[[303,128],[420,128],[420,181]],view.t);
      if (view.path==="foil") flow(ctx,[[279,168],[279,209],[282,239]],view.t);
    }
    metric(ctx,"q_箔",effectSign(view.foil),95,color(view.foil));
    metric(ctx,"q_總",effectSign(view.total),145,color(view.total));
    metric(ctx,"金箔",view.angle ? "張開" : "垂下",194,EARTH);
    label(ctx,"步驟 "+(view.step+1)+"／"+(view.max+1),525,254,MUTED,19);
    caption(ctx,view.status,EARTH);
  }


  function finish(state, reduced = false) {
    const job = state.run;
    state.run = null;
    state.paused = false;
    if (job) (reduced && job.reduced ? job.reduced : job.done)?.();
  }

  function cancel(state) {
    state.run = null;
    state.paused = false;
  }

  function animate(state, duration, done, reduced) {
    state.run = { duration, elapsed: 0, done, reduced };
    state.paused = false;
  }

  function controls(container, change) {
    const updates = [];
    const status = document.createElement("span");
    status.className = "model-status";
    status.setAttribute("role","status");
    container.append(status);
    const row = () => {
      const line = document.createElement("div");
      line.className = "control-line";
      container.append(line);
      return line;
    };
    const button = (parent, key, title, action) => {
      const control = document.createElement("button");
      control.type = "button";
      control.dataset.motionAction = key;
      control.textContent = title;
      control.addEventListener("click",() => { action(); change(); });
      parent.append(control);
      return control;
    };
    const group = (parent, key, title, options, current, choose) => {
      const chunk = document.createElement("div");
      chunk.className = "choice-row";
      chunk.setAttribute("role","group");
      chunk.setAttribute("aria-label",title);
      parent.append(chunk);
      for (const [value,name] of options) {
        const control = button(chunk,key+"-"+value,name,() => choose(value));
        updates.push(() => control.setAttribute("aria-pressed",String(current()===value)));
      }
      return chunk;
    };
    const select = (parent, key, title, options, current, choose) => {
      const control = document.createElement("select");
      control.dataset.motionAction = key;
      control.id = key;
      const legend = document.createElement("label");
      legend.textContent = title;
      legend.htmlFor = key;
      for (const [value,name] of options) control.add(new Option(name,value));
      control.addEventListener("change",() => { choose(control.value); change(); });
      parent.append(legend,control);
      updates.push(() => { control.value = current(); });
      return control;
    };
    const pause = (parent,state) => {
      const toggle = button(parent,"pause","暫停",() => { state.paused = !state.paused; });
      updates.push(() => {
        toggle.hidden = !state.run;
        toggle.textContent = state.paused ? "繼續" : "暫停";
        toggle.setAttribute("aria-pressed",String(state.paused));
      });
    };
    return {row,button,group,select,pause,observe(update) { updates.push(update); },
      update(view) {
        for (const read of updates) read(view);
        if (status.textContent!==view.status) status.textContent = view.status;
      }};
  }

  function configureStrips(state, ui, change) {
    const choices = ui.row();
    ui.group(choices,"pair","塑膠片組合",STRIPS.map(({key,label}) => [key,label]),
      () => STRIPS[state.pair].key,key => { state.pair = STRIPS.findIndex(strip => strip.key===key); });
    ui.button(choices,"reset","重設",() => { state.pair=0; state.distance=12; });
    const line = ui.row();
    line.classList.add("range-row");
    const slider = document.createElement("input");
    slider.id = "strip-distance";
    slider.dataset.motionAction = "distance";
    slider.type = "range";
    slider.min = "5";
    slider.max = "25";
    slider.step = "1";
    const legend = document.createElement("label");
    legend.htmlFor = slider.id;
    legend.textContent = "示意距離";
    const readout = document.createElement("output");
    readout.htmlFor = slider.id;
    line.append(legend,slider,readout);
    slider.addEventListener("input",() => {
      state.distance = Number(slider.value);
      change();
    });
    for (const name of ["pointerup","pointercancel"]) slider.addEventListener(name,() => slider.blur());
    ui.observe(() => {
      slider.value = state.distance;
      slider.setAttribute("aria-valuetext",state.distance+" 厘米");
      readout.value = state.distance+" cm";
    });
  }

  function rubbingView(state) {
    if (state.phase!=="during") {
      const charge = state.phase==="before" ? 0 : 2;
      return {model:"a2", phase:state.phase, left:charge, right:charge ? -charge : 0, transit:0, sum:0,
        status:state.phase==="before" ? "兩物體皆中性" : "等量異號，整個系統的總電荷為零"};
    }
    const t = Math.min(.9999,state.run ? progress(state) : state.frozen);
    const transferred = Math.floor(2*t);
    return {model:"a2",phase:state.phase,left:transferred+1,right:-transferred,transit:-1,travel:2*t-transferred,
      sum:0,status:"電子由左往右，計入在途電子後總電荷為零"};
  }

  function configureRubbing(state,ui) {
    const line=ui.row();
    ui.group(line,"phase","摩擦起電階段",
      [["before","摩擦前（中性）"],["during","摩擦中（電子轉移）"],["after","摩擦後（異號相吸）"]],
      () => state.phase, phase => {
        cancel(state);
        state.phase=phase;
        if (phase==="during") animate(state,2400,() => { state.phase="after"; },() => { state.frozen=.35; });
      });
    ui.button(line,"reset","重設",() => { cancel(state); state.phase="before"; });
    ui.pause(line,state);
  }

  function configurePolarization(state,ui) {
    const row=ui.row();
    ui.group(row,"material","中性物體",[["metal","中性導體"],["paper","中性絕緣體"]],() => state.material,
      value => { state.material=value; });
    ui.group(row,"rod","帶電棒",ROD_TYPES,() => state.rod, value => {
      state.from=state.polarization;
      state.rod=value;
      animate(state,530,() => { state.polarization=state.rod; });
    });
    ui.button(row,"reset","重設",() => { cancel(state); state.rod=0; state.material="metal"; state.polarization=0; });
  }

  function configureTransfer(state,ui) {
    const reset=() => { cancel(state); state.closed=false; state.complete=false; state.repeated=false; };
    const first=ui.row();
    ui.group(first,"mode","實驗模式",[["contact","兩相同球授受"],["ground","導體接地放電"]],
      () => state.mode, value => { reset(); state.mode=value; });
    const contact=ui.row();
    ui.select(contact,"contact-preset","題設",
      CONTACT_CASES.map(({key,label}) => [key,label]),() => CONTACT_CASES[state.pair].key,
      key => { reset(); state.pair=CONTACT_CASES.findIndex(item => item.key===key); });
    const earth=ui.row();
    ui.group(earth,"sign","導體初始電荷",[[1,"帶正電導體"],[-1,"帶負電導體"]],() => state.polarity,
      value => { reset(); state.polarity=value; });
    const operate=ui.button(first,"connect","接觸",() => {
      if (state.closed) {
        finish(state);
        state.closed=false;
      } else {
        state.closed=true;
        state.repeated=state.complete;
        if (!state.complete) animate(state,1250,() => { state.complete=true; });
      }
    });
    ui.button(first,"reset","重設",reset);
    ui.pause(first,state);
    ui.observe(() => {
      contact.hidden=state.mode!=="contact";
      earth.hidden=state.mode!=="ground";
      operate.textContent=state.mode==="contact" ? (state.closed ? "分開" : "接觸") : (state.closed ? "解除接地" : "接地");
    });
  }

  function configureInduction(state,ui) {
    const chooseStep=step => {
      cancel(state);
      state.reverse=false;
      state.step=step;
      const timing=state.method==="double" ? [820,0,0] : [0,1100,1500];
      if (timing[step-1]) animate(state,timing[step-1]);
    };
    const first=ui.row();
    ui.group(first,"method","感應起電方法",[["double","雙球感應法"],["single","單球接地法"]],
      () => state.method,value => { state.method=value; chooseStep(1); });
    ui.group(first,"rod","棒的電荷",[[1,"正電棒"],[-1,"負電棒"]],
      () => state.rod,value => { state.rod=value; chooseStep(1); });
    const second=ui.row();
    ui.group(second,"step","實驗步驟",[[1,"步驟 ①"],[2,"步驟 ②"],[3,"步驟 ③"]],() => state.reverse ? 0 : state.step,chooseStep);
    ui.button(second,"reverse","反序：先移走棒",() => {
      state.reverse=true;
      state.step=state.method==="single" ? 2 : 1;
      animate(state,1500);
    });
    ui.button(second,"reset","重設",() => { cancel(state); state.step=1; state.reverse=false; });
    ui.pause(second,state);
    const third=ui.row();
    ui.group(third,"point","接地位置",[["A","接近端 A"],["B","接遠端 B"]],
      () => state.point,point => {
        state.point=point;
        if (state.step===2 && !state.reverse) chooseStep(2);
      });
    ui.observe(() => { third.hidden=state.method!=="single"; });
  }

  function configureLab(state,ui) {
    const reset=() => { cancel(state); state.step=0; state.priorAngle=0; };
    const line=ui.row();
    ui.group(line,"mode","實驗 1a 流程",LAB_MODES,() => state.mode,value => {state.mode=value;reset();});
    const next=ui.button(line,"next","下一步",() => {
      const before=labView(state);
      if (before.step===before.max) return;
      cancel(state);
      state.priorAngle=before.angle;
      state.step++;
      const after=labView(state);
      if (after.path || after.angle!==before.angle) animate(state,1050);
    });
    ui.button(line,"reset","重置",reset);
    ui.pause(line,state);
    ui.observe(view => { next.disabled=view.step>=view.max; });
  }

  const MODELS={
    a1:{
      init:() => ({pair:0,distance:12}), controls:configureStrips, draw:drawStrips,
      view(state) {
        const signs=STRIPS[state.pair].signs;
        const attract=signs[0]!==signs[1];
        return {model:"a1",signs,attract,distance:state.distance,strength:(25-state.distance)/20,
          status:attract ? "異號相吸，兩片向內偏" : "同號相斥，兩片向外偏"};
      },
    },
    a2:{init:() => ({phase:"before",frozen:0}),controls:configureRubbing,draw:drawRubbing,view:rubbingView},
    a3:{
      init:() => ({material:"metal",rod:0,polarization:0,from:0}),controls:configurePolarization,draw:drawInduction,
      view(state) {
        if (state.run) state.polarization=lerp(state.from,state.rod,progress(state));
        return {model:"a3", material:state.material, rod:state.rod, polarization:state.polarization,
          near:state.rod ? -state.rod : 0,far:state.rod,total:0,net:state.rod ? "up" : "zero",
          status:state.rod ? "近端吸力大於遠端斥力" : "沒有帶電棒，淨靜電力為零"};
      },
    },
    a4:{init:() => ({mode:"contact",pair:0,polarity:1,closed:false,complete:false,repeated:false}),
      controls:configureTransfer,draw:drawTransfer,view:transferView},
    a5:{init:() => ({method:"double",rod:1,step:1,point:"A",reverse:false}),
      controls:configureInduction,draw:drawInductionCharge,view:inductionView},
    a6:{init:() => ({mode:"contact",step:0,priorAngle:0}),controls:configureLab,draw:drawLab,view:labView},
  };

  function mount() {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const models = new Map();
    let active = null;
    let suspended = false;
    let focused = true;
    let frameId = 0;
    let lastFrame = 0;

    function canAnimate() {
      return Boolean(active?.state.run && !active.state.paused && !suspended && focused && !document.hidden && !preference.matches);
    }

    function draw(model) {
      const view = model.spec.view(model.state);
      model.figure.dataset.playing = String(model===active && canAnimate());
      model.ui.update(view);
      model.spec.draw(model.context,model.state,view);
    }

    function tick(time) {
      frameId=0;
      if (!canAnimate()) return;
      const state=active.state;
      state.run.elapsed += lastFrame ? Math.min(time-lastFrame,70) : 0;
      lastFrame=time;
      if (state.run.elapsed>=state.run.duration) finish(state);
      draw(active);
      if (canAnimate()) frameId=requestAnimationFrame(tick);
    }

    function sync() {
      if (frameId) cancelAnimationFrame(frameId);
      frameId=0;
      lastFrame=0;
      if (active) {
        if (preference.matches && active.state.run) finish(active.state,true);
        draw(active);
        if (canAnimate()) frameId=requestAnimationFrame(tick);
      }
    }

    for (const figure of document.querySelectorAll(".animation[data-model]")) {
      const spec=MODELS[figure.dataset.model];
      const canvas=figure.querySelector("canvas");
      const context=canvas.getContext("2d");
      const state=spec.init();
      let model;
      const change=() => {
        if (model===active) sync();
        else draw(model);
      };
      const ui=controls(figure.querySelector(".motion-controls"),change);
      model={figure,context,spec,state,ui};
      spec.controls(state,ui,change);
      models.set(figure.closest("[data-coordinate]"),model);
      draw(model);
    }

    window.addEventListener("focus",() => { focused=true; sync(); });
    window.addEventListener("blur",() => { focused=false; sync(); });
    document.addEventListener("visibilitychange",sync);
    preference.addEventListener("change",sync);
    document.fonts.ready.then(sync);

    return {
      activate(slide) {
        if (active) active.figure.dataset.playing="false";
        active=models.get(slide) ?? null;
        sync();
      },
      step() {},
      suspend(value) { suspended=value; sync(); },
      inspect() {
        if (!active) return null;
        return { ...active.spec.view(active.state), playing:canAnimate(), reduced:preference.matches,
          paused:Boolean(active.state.paused), elapsed:active.state.run?.elapsed ?? null };
      },
    };
  }

  window.OxfordMotion={mount};
})();
