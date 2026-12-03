(() => {
  "use strict";

  const W = 760, H = 406, TAU = 2 * Math.PI;
  const ink = "#15283b", muted = "#4d6170", paper = "#fdfdf8", lineColor = "#cbd4d0";
  const warm = "#973f2e", blue = "#175e7a", teal = "#17685e";
  const font = '"Microsoft JhengHei","Noto Sans HK","PingFang HK",system-ui,sans-serif';
  const ironR = 26.9;
  const heaterR = {X: 220 ** 2 / 1500, Y: 110 ** 2 / 1500};
  const kettleStages = [
    {name: "heat-a", from: 0, to: 1, seconds: 2.5},
    {name: "hold-a", from: 1, to: 1, seconds: 1.2},
    {name: "heat-b", from: 1, to: 4, seconds: 7.5},
    {name: "hold-b", from: 4, to: 4, seconds: 1.5},
  ];
  const meterModes = [
    {key: "oven", name: "焗爐", title: "焗爐 1 kW · 1 h", kw: 1, hours: 1, perTurn: 1},
    {key: "heater", name: "電暖爐", title: "電暖爐 2 kW · 45 min", kw: 2, hours: .75, perTurn: 1},
    {key: "table", name: "快測 3", title: "快測 3：0.5 kW · 6 h", kw: .5, hours: 6, perTurn: 1},
    {key: "tv", name: "電視機", title: "電視機 100 W · 500 h", kw: .1, hours: 500, perTurn: 10},
  ];

  function typeface(ctx, size, weight) {
    ctx.font = weight + " " + size + "px " + font;
  }

  function label(ctx, value, x, y, color = ink, size = 22, align = "left", weight = 680) {
    typeface(ctx, size, weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, y);
  }

  function subLabel(ctx, text, x, y, color = ink, size = 20, align = "left", weight = 680) {
    ctx.save();
    const runs = text.split(/_([A-Za-z0-9])/).map((value, index) => {
      const sub = index % 2 === 1;
      const runSize = sub ? size * .70 : size;
      typeface(ctx, runSize, weight);
      return {value, runSize, shift: sub ? size * .24 : 0, gap: sub ? size * .09 : 0,
        width: ctx.measureText(value).width};
    });
    const width = runs.reduce((sum, run) => sum + run.width + run.gap, 0);
    let left = x - (align === "right" ? width : align === "center" ? width / 2 : 0);
    for (const run of runs) {
      left += run.gap;
      if (run.value) label(ctx, run.value, left, y + run.shift, color, run.runSize, "left", weight);
      left += run.width;
    }
    ctx.restore();
  }

  function rect(ctx, x, y, w, h, fill, border, radius = 8) {
    if (w <= 0 || h <= 0) return;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(w / 2, h / 2, radius));
    ctx.fillStyle = fill;
    ctx.fill();
    if (border) {
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = border;
      ctx.stroke();
    }
  }

  function path(ctx, points, color, width = 2, dash = []) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.setLineDash(dash);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function dot(ctx, x, y, radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function track(ctx, points, phase, strength, reduced) {
    let total = 0;
    const lengths = points.slice(1).map((point, index) => {
      const [x, y] = points[index];
      const length = Math.hypot(point[0] - x, point[1] - y);
      total += length;
      return length;
    });
    const drift = reduced ? 0 : Math.sin(phase * 2.8) * 44 * strength;
    const count = Math.ceil(total / 68);
    for (let k = 0; k < count; k++) {
      let remaining = ((k * total / count + drift) % total + total) % total;
      const edge = lengths.findIndex(length => {
        if (remaining <= length) return true;
        remaining -= length;
        return false;
      });
      const [x, y] = points[edge];
      const [u, v] = points[edge + 1];
      dot(ctx, x + (u - x) * remaining / lengths[edge],
        y + (v - y) * remaining / lengths[edge], 3.2, teal);
    }
  }

  function metric(ctx, name, value, x, y, color, fraction, note = "") {
    subLabel(ctx, name, x, y, color, 20);
    label(ctx, value, 726, y, color, 25, "right", 780);
    if (fraction !== null) {
      rect(ctx, x, y + 20, 726 - x, 7, "#e3eae7");
      rect(ctx, x, y + 20, (726 - x) * Math.min(1, fraction), 7, color);
    }
    if (note) label(ctx, note, x, y + 46, muted, 16);
  }

  function drawIron(ctx, s, m) {
    rect(ctx, 22, 21, 394, 362, "#f3f6f3", lineColor, 13);
    rect(ctx, 434, 21, 304, 362, "#fffdf7", lineColor, 13);
    label(ctx, "電熨斗", 41, 51, ink, 24);
    subLabel(ctx, "V_0 = 220 V", 41, 84, blue, 20);
    subLabel(ctx, "P_0 = 1800 W", 213, 84, warm, 20);
    ctx.fillStyle = "#dfe9e9";
    ctx.fill(new Path2D("M62 245 Q107 189 192 159 L291 159 Q345 159 374 245 L374 270 L62 270 Z"));
    ctx.fillStyle = "#d2e0e3";
    ctx.fill(new Path2D("M153 178 L176 134 Q191 111 225 111 L287 111 Q319 111 333 133 L345 175 L316 176 L299 140 Q291 136 269 136 L213 136 Q198 136 191 153 L180 177 Z"));
    path(ctx, [[63,270],[373,270]], ink, 3);
    const element = [[104,244],[127,244],[138,220],[150,244],[162,220],[174,244],
      [186,220],[198,244],[210,220],[222,244],[234,220],[246,244],[275,244]];
    ctx.globalAlpha = .25 + .75 * m.power / (240 ** 2 / ironR);
    path(ctx, element, warm, 5);
    ctx.globalAlpha = 1;
    const wire = [[102,244],[66,244],[66,299],[378,299],[378,244],[276,244]];
    path(ctx, wire, "#9bb6af", 2);
    track(ctx, wire, s.elapsed, m.volts / 240, s.reduced);
    label(ctx, "操作電壓 " + m.volts + " V", 219, 335, blue, 25, "center", 780);
    label(ctx, "流動快慢示意電流大小", 219, 363, muted, 16, "center");
    metric(ctx, "電阻 R", "26.9 Ω", 452, 70, teal, 1);
    subLabel(ctx,"R = R_0（固定）",452,116,teal,16);
    metric(ctx, "電流 I", m.amps.toPrecision(3) + " A", 452, 167, teal, m.volts / 240, "隨 V 成正比");
    metric(ctx, "功率 P", m.watts + " W", 452, 264, warm, (m.volts / 240) ** 2, "隨 V² 成正比");
    label(ctx, "電流與發熱絲同步更新", 586, 350, muted, 17, "center");
  }

  function kettle(ctx, x, name, volts, watts, temp, ready, elapsed) {
    rect(ctx, x, 19, 344, 310, ready ? "#e9f2eb" : "#f3f6f3", lineColor, 13);
    label(ctx, name, x + 20, 45, ink, 24);
    label(ctx, volts + " V", x + 25, 79, blue, 21);
    label(ctx, watts + " W", x + 125, 79, warm, 21);
    const jug = new Path2D("M53 198 L65 128 L99 128 L101 112 L153 112 L153 128 L178 128 Q201 151 204 211 L204 224 L60 224 Z");
    ctx.save();
    ctx.translate(x,0);
    ctx.fillStyle = "#e5eef1";
    ctx.fill(jug);
    ctx.clip(jug);
    rect(ctx, 53, 177, 151, 47, ready ? "#e7ba9e" : "#b4d5df", null, 0);
    if (ready) {
      for (let i = 0; i < 8; i++) {
        dot(ctx, 68 + i * 16, 220 - ((elapsed * 75 + i * 9) % 41), 2 + i % 3, "#fff4e8");
      }
    }
    ctx.restore();
    ctx.save();
    ctx.translate(x,0);
    ctx.strokeStyle = blue;
    ctx.lineWidth = 2.3;
    ctx.stroke(jug);
    path(ctx, [[178,137],[213,137],[229,154],[229,190],[204,194]], blue, 4);
    path(ctx, [[56,180],[37,145],[62,159]], blue, 2.3);
    ctx.restore();
    rect(ctx,x+255,117,15,106,"#dae3e3");
    const height = 106 * (temp - 25) / 75;
    rect(ctx,x+255,223-height,15,height,ready ? warm : blue);
    label(ctx,"100",x+282,122,muted,16);
    label(ctx,"25",x+282,220,muted,16);
    label(ctx,temp.toFixed(2) + " °C",x+171,260,ink,31,"center",780);
    label(ctx,ready ? "✓ 已煮沸" : "加熱中",x+171,300,ready ? teal : muted,20,"center");
  }

  function drawRace(ctx, s, m) {
    if (s.reduced) {
      rect(ctx, 23, 21, 714, 359, "#f3f6f3", lineColor, 13);
      label(ctx, "同一時間軸的溫度檢查點", 44, 55, ink, 24);
      label(ctx, "城市 A · 220 V", 382, 103, blue, 22, "center");
      label(ctx, "城市 B · 110 V", 626, 103, blue, 22, "center");
      for (const [i, row] of [["起步", "25 °C", "25 °C"], ["A 剛沸騰", "100 °C", "43.75 °C"],
        ["B 剛沸騰", "100 °C", "100 °C"]].entries()) {
        const y = 159 + i * 59;
        path(ctx, [[43,y+23],[716,y+23]], lineColor, 1);
        label(ctx,row[0],53,y,ink,23);
        label(ctx,row[1],382,y,ink,25,"center");
        label(ctx,row[2],626,y,ink,25,"center");
      }
      label(ctx,"城市 A 需要 1 份時間，城市 B 需要 4 份時間。",43,349,blue,20);
      return;
    }
    kettle(ctx,24,"城市 A",220,1500,m.tempA,m.u >= 1,s.elapsed);
    kettle(ctx,392,"城市 B",110,375,m.tempB,m.u >= 4,s.elapsed);
    label(ctx,"共用時間（A 煮沸時間的倍數）",26,351,blue,18);
    label(ctx,m.u.toFixed(2) + " 倍",730,351,blue,19,"right",740);
    rect(ctx,26,373,704,8,"#e2e9e7");
    rect(ctx,26,373,704 * m.u / 4,8,blue);
    path(ctx,[[202,369],[202,385]],ink,1.5);
  }

  function drawDual(ctx, s, m) {
    rect(ctx,22,21,395,362,"#f5f7f3",lineColor,13);
    rect(ctx,434,21,304,362,"#fffdf7",lineColor,13);
    label(ctx,"雙電壓發熱器",44,50,ink,24);
    const source = [[56,169],[101,169]], returnWire = [[367,106],[367,317],[56,317]];
    path(ctx,source,ink);
    path(ctx,returnWire,ink);
    for (const [branch, y, sub] of [["X",106,1],["Y",226,2]]) {
      const active = m.branch === branch;
      const paint = active ? teal : "#939ea2";
      path(ctx,[[164,y],[220,y]],paint,2.7);
      rect(ctx,220,y-12,97,24,active ? "#dceee7" : "#edefec",paint,3);
      path(ctx,[[317,y],[367,y]],paint,2.7);
      dot(ctx,164,y,5,paint);
      subLabel(ctx,"R_" + sub,270,y-28,paint,21,"center");
      label(ctx,branch,164,y-24,paint,19,"center");
      if(active) {
        path(ctx,[[101,169],[164,y]],teal,4);
        track(ctx,[[56,169],[101,169],[164,y],[220,y],[317,y],[367,y],[367,317],[56,317]],
          s.elapsed,Math.sqrt(m.amps / 27.3),s.reduced);
      }
    }
    dot(ctx,101,169,5,ink);
    label(ctx,"S",90,143,ink,18);
    label(ctx,m.volts + " V 市電",49,249,blue,21);
    label(ctx,"接通支路 " + m.branch,54,352,teal,20);
    const resistance = m.branch === "X" ? "32.3 Ω" : "8.07 Ω";
    metric(ctx,m.branch === "X" ? "電阻 R_1" : "電阻 R_2",resistance,451,64,teal,null);
    metric(ctx,"電流 I",m.amps.toPrecision(3)+" A",451,122,teal,null);
    metric(ctx,"功率 P",m.power+" W",451,180,warm,m.power/6000);
    const high = m.power > 1500, low = m.power < 1500;
    const status = high ? "⚠ 過熱危險" : low ? "⚠ 加熱時間較長" : "✓ 正常";
    rect(ctx,450,229,272,99,high || low ? "#f5e9e0" : "#e5f0e9",lineColor,9);
    label(ctx,status,465,257,high || low ? warm : teal,24);
    label(ctx,high ? "設計功率的 4 倍" : low ? "同一任務約需 4 倍時間" : "維持設計功率 1500 W",
      465,296,ink,19);
    label(ctx,"電流方向交替示意",586,353,muted,16,"center");
  }

  function drawMeter(ctx, s, m) {
    rect(ctx,22,21,394,362,"#f3f6f3",lineColor,13);
    rect(ctx,434,21,304,362,"#fffdf7",lineColor,13);
    label(ctx,m.mode.name + " · 家用電錶",40,49,ink,24);
    const cx=216, cy=190, radius=92;
    dot(ctx,cx,cy,radius+5,"#a9bab8");
    dot(ctx,cx,cy,radius,"#fffdf7");
    for (let i=0;i<12;i++) {
      const a=i*TAU/12, c=Math.cos(a), n=Math.sin(a);
      path(ctx,[[cx+82*c,cy+82*n],[cx+90*c,cy+90*n]],"#8f9fa0",1.6);
    }
    const a=(m.turns % 1)*TAU - Math.PI/2;
    path(ctx,[[cx,cy],[cx+72*Math.cos(a),cy+72*Math.sin(a)]],warm,4);
    dot(ctx,cx,cy,6,warm);
    label(ctx,m.turns.toFixed(2)+" 圈",cx,307,warm,21,"center");
    label(ctx,m.mode.perTurn===10 ? "高倍快轉 · 每圈 10 kW h" : "每圈 1 kW h（3.6 MJ）",
      cx,347,ink,20,"center");
    metric(ctx,"用電量",m.kwh.toFixed(2)+" kW h",453,65,warm,null);
    metric(ctx,"電能",m.mj.toFixed(2)+" MJ",453,127,warm,null);
    metric(ctx,"電費","$"+m.cost.toFixed(2),453,189,warm,null);
    label(ctx,"每 kW h $1.1",453,227,muted,16);
    const elapsed = m.mode.key === "heater" ?
      (m.hours * 60).toFixed(1) + " / 45 min" :
      m.hours.toFixed(2) + " / " + m.mode.hours + " h";
    label(ctx,"操作時間",453,270,blue,18);
    label(ctx,elapsed,726,301,blue,20,"right");
    rect(ctx,453,326,273,8,"#e3eae7");
    rect(ctx,453,326,273*m.progress,8,blue);
    label(ctx,m.progress===1 ? "計量完成" : "時間已加快",590,356,muted,17,"center");
  }

  function modelValues(s) {
    if (s.model === "a1") {
      const power = s.volts ** 2 / ironR;
      return {volts:s.volts, resistance:ironR, amps:s.volts/ironR, power, watts:Number(power.toPrecision(3))};
    }
    if (s.model === "a2") {
      const phase=kettleStages[s.stage];
      const u=phase.from+(phase.to-phase.from)*s.stageTime/phase.seconds;
      return {u,phase:phase.name,tempA:25+75*Math.min(u,1),tempB:25+75*u/4};
    }
    if (s.model.startsWith("a3")) {
      const resistance=heaterR[s.branch];
      return {volts:s.volts,branch:s.branch,resistance,amps:s.volts/resistance,
        power:Math.round(s.volts**2/resistance)};
    }
    const mode=meterModes.find(item=>item.key===s.mode);
    const progress=s.reduced?1:s.progress;
    const hours=mode.hours*progress;
    const kwh=hours*mode.kw;
    return {mode,progress,hours,kwh,mj:3.6*kwh,cost:1.1*kwh,turns:kwh/mode.perTurn};
  }

  function advanceRace(s, delta) {
    while (delta > 0) {
      const phase=kettleStages[s.stage];
      const speed=phase.from!==phase.to && s.slow ? .5 : 1;
      const remaining=(phase.seconds-s.stageTime)/speed;
      if (delta < remaining) {
        s.stageTime+=delta*speed;
        return;
      }
      delta-=remaining;
      s.stage=(s.stage+1)%kettleStages.length;
      s.stageTime=0;
    }
  }

  function mount() {
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const figures=new Map();
    let active=null, frame=0, last=null, suspended=false, focused=true;

    function available(s) {
      return Boolean(s && s.playing && !suspended && focused && !document.hidden &&
        !reduced.matches && (s.model!=="a4" || s.progress<1));
    }

    function draw(s) {
      const {ctx,figure}=s;
      ctx.clearRect(0,0,W,H);
      ctx.fillStyle=paper;
      ctx.fillRect(0,0,W,H);
      const values=modelValues(s);
      const render={a1:drawIron,a2:drawRace,a3:drawDual,"a3-wrong":drawDual,a4:drawMeter}[s.model];
      render(ctx,s,values);
      figure.dataset.playing=String(s===active && available(s));
      figure.dataset.step=String(s.step);
    }

    function sync() {
      cancelAnimationFrame(frame);
      frame=0;
      last=null;
      if (!active) return;
      draw(active);
      if (available(active)) frame=requestAnimationFrame(tick);
    }

    function tick(now) {
      frame=0;
      const s=active;
      if (!available(s)) return;
      const delta=last===null?0:Math.min(.15,(now-last)/1000);
      last=now;
      s.elapsed+=delta;
      if (s.model==="a2") advanceRace(s,delta);
      if (s.model==="a4") {
        s.progress=Math.min(1,s.progress+delta/(s.slow?24:12));
        if (s.progress===1) controlsState(s);
      }
      draw(s);
      if (available(s)) frame=requestAnimationFrame(tick);
    }

    function button(container, title, action, click) {
      const node=document.createElement("button");
      node.type="button";
      node.textContent=title;
      node.dataset.motionAction=action;
      node.addEventListener("click",event=>{
        click();
        if (event.detail) node.blur();
      });
      container.append(node);
      return node;
    }

    function change(s) {
      controlsState(s);
      if (s===active) sync();
      else draw(s);
    }

    function choices(s, parent, title, field, options) {
      const row=document.createElement("div");
      row.className="choice-row";
      row.setAttribute("role","group");
      row.setAttribute("aria-label",title);
      parent.append(row);
      for (const [value,label] of options) {
        const node=button(row,label,field+"-"+value,()=>{
          s[field]=value;
          if (field==="mode") s.progress=0;
          change(s);
        });
        s.choices.push({field,value,node});
      }
    }

    function addRange(s,parent) {
      const row=document.createElement("label");
      row.className="range-row";
      const name=document.createElement("span");
      const input=document.createElement("input");
      const output=document.createElement("output");
      name.textContent="電壓 V";
      input.type="range";
      input.min="60";
      input.max="240";
      input.step="1";
      input.defaultValue="220";
      input.dataset.quantity="volts";
      input.setAttribute("aria-label","電壓 V");
      input.setAttribute("data-prevent-swipe","");
      row.append(name,input,output);
      parent.append(row);
      s.range={input,output};
      input.addEventListener("input",()=>{
        s.volts=input.valueAsNumber;
        controlsState(s);
        draw(s);
      });
      for (const event of ["pointerup","pointercancel"]) input.addEventListener(event,()=>input.blur());
    }

    function restart(s) {
      s.elapsed=0;
      s.stage=0;
      s.stageTime=0;
      s.progress=0;
      s.playing=true;
      change(s);
    }

    function controlsState(s) {
      const timed=!s.reduced && (s.model!=="a4" || s.progress<1);
      s.play.hidden=!timed;
      s.play.textContent=s.playing?"暫停":"繼續";
      s.play.setAttribute("aria-pressed",String(s.playing && timed));
      if (s.restart) s.restart.hidden=s.reduced;
      if (s.speed) {
        s.speed.hidden=!timed;
        s.speed.textContent=s.slow?"1×":"0.5×";
        s.speed.setAttribute("aria-pressed",String(s.slow));
        s.speed.setAttribute("aria-label",s.slow?"恢復 1 倍速度":"改用 0.5 倍速度");
      }
      for (const {field,value,node} of s.choices) {
        const selected=s[field]===value;
        node.disabled=selected;
        node.setAttribute("aria-pressed",String(selected));
      }
      if (s.range) {
        const {input,output}=s.range;
        input.value=String(s.volts);
        output.value=s.volts+" V";
        input.setAttribute("aria-valuetext",output.value);
        s.reset.disabled=s.volts===220;
      }
    }

    for (const figure of document.querySelectorAll("figure[data-model]")) {
      const {model}=figure.dataset;
      const canvas=figure.querySelector("canvas");
      const ratio=Math.min(devicePixelRatio||1,2);
      canvas.width=Math.round(W*ratio);
      canvas.height=Math.round(H*ratio);
      const ctx=canvas.getContext("2d");
      ctx.setTransform(ratio,0,0,ratio,0,0);
      const s={figure,ctx,model,reduced:reduced.matches,choices:[],playing:true,slow:false,step:0,
        volts:model==="a3-wrong"?110:220,branch:"X",mode:"oven",stage:0,stageTime:0,elapsed:0,progress:0};
      figures.set(figure.closest("[data-coordinate]"),s);
      const parent=figure.querySelector(".motion-controls");
      if (model==="a1") {
        choices(s,parent,"市電電壓快選","volts",[[220,"香港 220 V"],[120,"美國 120 V"],[110,"110 V"],[100,"日本 100 V"]]);
        addRange(s,parent);
        s.reset=button(parent,"還原","reset",()=>{
          s.volts=220;
          s.elapsed=0;
          change(s);
        });
      }
      if (model.startsWith("a3")) {
        choices(s,parent,"市電電壓","volts",[[220,"220 V"],[110,"110 V"]]);
        choices(s,parent,"旋鈕位置","branch",[["X","X（R₁）"],["Y","Y（R₂）"]]);
      }
      if (model==="a4") choices(s,parent,"家用電器情境","mode",meterModes.map(m=>[m.key,m.title]));
      s.play=button(parent,"暫停","play",()=>{
        s.playing=!s.playing;
        change(s);
      });
      if (model==="a2" || model==="a4") {
        s.restart=button(parent,model==="a2"?"↻ 同時通電":"↻ 歸零重計","restart",()=>restart(s));
        s.speed=button(parent,"0.5×","slow",()=>{
          s.slow=!s.slow;
          change(s);
        });
      }
      controlsState(s);
      draw(s);
    }

    window.addEventListener("blur",()=>{focused=false;sync();});
    window.addEventListener("focus",()=>{focused=true;sync();});
    document.addEventListener("visibilitychange",sync);
    reduced.addEventListener("change",()=>{
      for (const s of figures.values()) {
        s.reduced=reduced.matches;
        controlsState(s);
        if (s!==active) draw(s);
      }
      sync();
    });

    return {
      activate(slide) {
        const next=figures.get(slide)||null;
        if (active && active!==next) active.figure.dataset.playing="false";
        active=next;
        sync();
      },
      step(value) {
        if (active) {
          active.step=value;
          active.figure.dataset.step=String(value);
        }
      },
      suspend(value) {
        if (value===suspended) return;
        suspended=value;
        sync();
      },
      inspect() {
        const s=active;
        if (!s) return {scheduled:Boolean(frame)};
        return {model:s.model,step:s.step,elapsed:s.elapsed,playing:available(s),scheduled:Boolean(frame),
          slow:s.slow,reduced:s.reduced,...modelValues(s)};
      },
    };
  }

  window.OxfordMotion={mount};
})();
