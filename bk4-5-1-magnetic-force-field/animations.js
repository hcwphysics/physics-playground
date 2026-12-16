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

  const magnitudeExamples=[["stove","在電磁爐上 10 cm 處","10^{-6}\\,\\mathrm T","10⁻⁶ T",1e-06,1e-06],["phone","距離手機 5 cm","10^{-5}\\,\\mathrm T","10⁻⁵ T",1e-05,1e-05],["earth","地球的磁場","10^{-5}\\,\\mathrm T","10⁻⁵ T",1e-05,1e-05],["line","在輸電線下 30 m 處","10^{-4}\\,\\mathrm T","10⁻⁴ T",0.0001,0.0001],["pin","磁石貼","10^{-3}\\,\\mathrm T","10⁻³ T",0.001,0.001],["train","電動列車內","10^{-3}\\,\\mathrm T","10⁻³ T",0.001,0.001],["bar","小磁棒","10^{-2}\\,\\mathrm T","10⁻² T",0.01,0.01],["mri","磁力共振掃描器","0.2\\text{–}3\\,\\mathrm T","0.2–3 T",0.2,3],["lab","實驗室使用的超導磁鐵","20\\,\\mathrm T","20 T",20,20]];
  const degrees=Math.PI/180;
  const directionColors=[SAFE,NEG,POS];
  const fmt=(value,digits=2) => (Math.abs(value)<.5*10**-digits ? 0 : value).toFixed(digits).replace("-", "−");
  const signed=(value,digits=2) => Math.abs(value)<.5*10**-digits ? "0" :
    (value<0?"−":"+")+Math.abs(value).toFixed(digits);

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

  function timedStep(state,elapsed,step) {
    state.elapsed+=elapsed;
    if (state.elapsed<2500) return false;
    state.elapsed=0;
    step(state);
    return true;
  }

  function markVector(ctx, x, y, bx, by, length, paint) {
    const norm=Math.hypot(bx,by);
    if (norm<1e-10) return;
    arrow(ctx,x,y,x+length*bx/norm,y+length*by/norm,paint,2.4,8);
  }

  const layoutNames={
    single:"單支磁棒",
    unlike:"兩支異極相對 N–S",
    like:"兩支同極相對 N–N",
    plate:"兩塊異極平板磁鐵",
  };
  const layoutKeys=Object.keys(layoutNames);
  const viewNames={lines:"磁力線",filings:"鐵屑",overlay:"兩者疊加"};
  const poles={
    single:[[-1.6,1],[1.6,-1]],
    unlike:[[-3.6,-1],[-1.2,1],[1.2,-1],[3.6,1]],
    like:[[-3.6,-1],[-1.2,1],[1.2,1],[3.6,-1]],
  };
  const halfX=4.5, halfY=2.4;
  const plotScale=54, originX=270, originY=202;
  const px=x=>originX+plotScale*x;
  const py=y=>originY-plotScale*y;
  const onPlot=(x,y)=>Math.abs(x)<=halfX+1e-8 && Math.abs(y)<=halfY+1e-8;
  const above=[0,.9];
  const fieldCache=new Map();

  function barField(config,x,y) {
    let bx=0, by=0;
    for (const [pole,sign] of poles[config]) {
      const dx=x-pole;
      const r2=dx*dx+y*y;
      const lineStrength=sign/(r2*Math.sqrt(r2));
      bx+=lineStrength*dx;
      by+=lineStrength*y;
    }
    return [bx,by];
  }
  const reference=barField("unlike",0,0)[0];

  function nearBar(config,x,y) {
    const sources=poles[config];
    if (sources.some(([pole])=>Math.hypot(x-pole,y)<.18)) return true;
    if (Math.abs(y)>.26) return false;
    for (let i=0;i<sources.length;i+=2) {
      if (x>=sources[i][0]-.06 && x<=sources[i+1][0]+.06) return true;
    }
    return false;
  }

  function fieldAt(config,x,y) {
    if (config==="plate") {
      if (Math.abs(x)>1.68 || Math.abs(y)>1.62) return null;
      return [1.3,0];
    }
    if (config==="like" && x===0 && y===0) return [0,0];
    if (nearBar(config,x,y)) return null;
    return barField(config,x,y).map(component=>component/reference);
  }

  function normalized(config,x,y) {
    if (!onPlot(x,y)) return null;
    const field=fieldAt(config,x,y);
    if (!field) return null;
    const magnitude=Math.hypot(...field);
    return magnitude<.002?null:field.map(value=>value/magnitude);
  }

  function trace(config,seed,sense) {
    const points=[seed];
    const length=.032;
    let [x,y]=seed;
    for (let step=0;step<1500;step++) {
      const start=normalized(config,x,y);
      if (!start) break;
      const midpoint=normalized(config,x+sense*length*start[0]/2,y+sense*length*start[1]/2);
      if (!midpoint) break;
      const next=[x+sense*length*midpoint[0],y+sense*length*midpoint[1]];
      if (!onPlot(...next) || !normalized(config,...next)) break;
      points.push(next);
      [x,y]=next;
    }
    return points;
  }

  function fieldDrawing(config) {
    if (fieldCache.has(config)) return fieldCache.get(config);
    let curves;
    if (config==="plate") curves=Array.from({length:7},(_,i)=>[[-1.68,(i-3)*.46],[1.68,(i-3)*.46]]);
    else {
      curves=poles[config].flatMap(([poleX,sign])=>
        Array.from({length:20},(_,index)=>{
          const angle=(index+.5)*Math.PI/10;
          const curve=trace(config,[poleX+.35*Math.cos(angle),.35*Math.sin(angle)],sign);
          if (curve.length<=11) return null;
          if (sign>0) return [[poleX,0],...curve];
          // Recover paths entering from outside the plot without duplicating N-to-S paths.
          const [x,y]=curve.at(-1);
          if (halfX-Math.abs(x)>.06 && halfY-Math.abs(y)>.06) return null;
          return [...curve.reverse(),[poleX,0]];
        })).filter(Boolean);
    }
    const filings=[];
    for (let row=0;row<24;row++) {
      for (let col=0;col<45;col++) {
        const seed=col+45*row;
        const x=-4.32+col*.195+.058*Math.sin(seed*31.61);
        const y=-2.25+row*.195+.058*Math.cos(seed*13.97);
        const field=fieldAt(config,x,y);
        if (!field) continue;
        const strength=Math.hypot(...field);
        if (strength<.005) continue;
        const chance=.33+.66*Math.min(1,strength);
        const random=Math.sin(21.47*seed+1)*48127.31;
        if (random-Math.floor(random)>chance) continue;
        const halfLength=2+2.8*Math.min(1,Math.sqrt(strength));
        const u=halfLength*field[0]/strength, v=halfLength*field[1]/strength;
        filings.push([[px(x)-u,py(y)+v],[px(x)+u,py(y)-v]]);
      }
    }
    const drawing={curves,filings};
    fieldCache.set(config,drawing);
    return drawing;
  }

  const a1Initial=()=>({config:"single",mode:"lines",x:above[0],y:above[1],paused:true,elapsed:0});
  function setConfig(state,config) {
    Object.assign(state,{config,x:above[0],y:above[1]});
    if (config==="plate") state.y=0;
  }

  function a1Step(state) {
    const index=(layoutKeys.indexOf(state.config)+1)%layoutKeys.length;
    setConfig(state,layoutKeys[index]);
    if (state.config==="like") { state.x=0; state.y=0; }
  }

  function a1Preset(state,key) {
    const modes={"a1-lines":"lines","a1-filings":"filings","a1-overlay":"overlay"};
    if (!modes[key]) return false;
    Object.assign(state,a1Initial(),{mode:modes[key]});
    return true;
  }

  function a1View(state) {
    const field=fieldAt(state.config,state.x,state.y);
    const strength=field && Math.hypot(...field);
    const neutral=Boolean(field && strength<1e-10);
    const direction=field && !neutral ? Math.atan2(field[1],field[0])/degrees : null;
    const reason=!field?(state.config==="plate"?"勻強區以外":"探點太近"):neutral?"合場為零":"有可讀場向";
    const detail=field?"相對場強 "+displayField(strength):reason;
    const status=layoutNames[state.config]+"，探點（"+fmt(state.x)+"，"+fmt(state.y)+"）。"+detail+"。";
    return {config:state.config,mode:state.mode,x:state.x,y:state.y,field,strength,neutral,direction,reason,status};
  }

  function a1Controls(state,ui,canvas,change) {
    const setup=ui.row();
    selectOption(setup,"a1-config","磁鐵配置",Object.entries(layoutNames),()=>state.config,value=>{
      stop(state);
      setConfig(state,value);
      change();
    },ui);
    ui.group(setup,"a1-view","視圖",Object.entries(viewNames),()=>state.mode,value=>{stop(state);state.mode=value;});
    const probe=ui.row();
    ui.range(probe,"a1-x","探針橫向",()=>[-halfX,halfX,.15],()=>state.x,value=>{stop(state);state.x=value;},fmt);
    ui.range(probe,"a1-y","探針縱向",()=>[-halfY,halfY,.15],()=>state.y,value=>{stop(state);state.y=value;},fmt);
    const actions=ui.row();
    ui.button(actions,"a1-above","上方參考點",()=>{stop(state);[state.x,state.y]=above;});
    const zero=ui.button(actions,"a1-null","中和點 X",()=>{stop(state);state.x=state.y=0;});
    ui.observe(()=>{zero.disabled=state.config!=="like";});
    transport(ui,actions,"a1",state,a1Step,a1Initial);
  }

  function drawBars(ctx,config) {
    const interval=(a,b,sign) => {
      const color=sign>0?POS:NEG;
      box(ctx,px(a),py(.23),px(b)-px(a),.46*plotScale,color,null,3);
      label(ctx,sign>0?"N":"S",(px(a)+px(b))/2,originY+6,"#fff",17,"center");
    };
    if (config==="plate") {
      box(ctx,px(-2.58),py(1.76),.9*plotScale,3.52*plotScale,NEG,null,4);
      box(ctx,px(1.68),py(1.76),.9*plotScale,3.52*plotScale,POS,null,4);
      box(ctx,px(-2.13),py(1.76),.45*plotScale,3.52*plotScale,POS,null,2);
      box(ctx,px(1.68),py(1.76),.45*plotScale,3.52*plotScale,NEG,null,2);
      label(ctx,"N",px(-1.91),originY+6,"#fff",17,"center");
      label(ctx,"S",px(1.91),originY+6,"#fff",17,"center");
      return;
    }
    for (let i=0;i<poles[config].length;i+=2) {
      const [[left,first],[right,second]]=poles[config].slice(i,i+2);
      const center=(left+right)/2;
      interval(left-.055,center,first);
      interval(center,right+.055,second);
    }
  }

  function displayField(value) {
    if (Math.abs(value)<1e-10) return "0";
    return value<.01?value.toExponential(2):Number(value.toPrecision(3)).toString();
  }

  function drawA1(ctx,_state,view) {
    box(ctx,12,12,514,382,CARD);
    box(ctx,538,12,210,382,CARD);
    label(ctx,layoutNames[view.config],30,38,INK,22);
    const {curves,filings}=fieldDrawing(view.config);
    ctx.save();
    ctx.beginPath();
    ctx.rect(px(-halfX)-9,py(halfY)-13,2*halfX*plotScale+18,2*halfY*plotScale+26);
    ctx.clip();
    line(ctx,[[px(-halfX),py(0)],[px(halfX),py(0)]],"#d8e1dd",1);
    line(ctx,[[px(0),py(halfY)],[px(0),py(-halfY)]],"#d8e1dd",1);
    if (view.config==="plate") {
      ctx.setLineDash([4,4]);
      line(ctx,[[px(-1.68),py(1.62)],[px(1.68),py(1.62)],[px(1.68),py(-1.62)],
                [px(-1.68),py(-1.62)],[px(-1.68),py(1.62)]],"#9ab2a8",1.3);
      ctx.setLineDash([]);
    }
    if (view.mode!=="lines") {
      for (const segment of filings) line(ctx,segment,"#7d8a8c",1.25);
    }
    if (view.mode!=="filings") {
      for (const curve of curves) {
        const points=curve.map(([x,y])=>[px(x),py(y)]);
        line(ctx,points,SAFE,1.5);
        const index=Math.floor(points.length*.52);
        const start=points[Math.max(0,index-1)], tip=points[index];
        markVector(ctx,start[0],start[1],tip[0]-start[0],tip[1]-start[1],7,SAFE);
      }
    }
    drawBars(ctx,view.config);
    if (view.config==="like") {
      const rootX=px(0),rootY=py(0);
      line(ctx,[[rootX-5,rootY-5],[rootX+5,rootY+5]],INK,2);
      line(ctx,[[rootX-5,rootY+5],[rootX+5,rootY-5]],INK,2);
      label(ctx,"X",rootX+10,rootY-9,INK,15);
    }
    const x=px(view.x),y=py(view.y);
    circle(ctx,x,y,12,"#fffdf4",view.field?SAFE:POS);
    if (view.direction!==null) {
      const [bx,by]=view.field;
      markVector(ctx,x,y,-bx,by,9,NEG);
      markVector(ctx,x,y,bx,-by,12,POS);
    } else if (view.neutral) {
      line(ctx,[[x-4,y-4],[x+4,y+4]],INK,1.6);
      line(ctx,[[x-4,y+4],[x+4,y-4]],INK,1.6);
    } else {
      circle(ctx,x,y,2.7,POS);
    }
    ctx.restore();
    label(ctx,view.mode==="filings"?"鐵屑無箭嘴，指南針北端指場向":"場線箭嘴表示方向，指南針可移到任一探點",29,371,MUTED,16);

    label(ctx,"繪圖指南針",555,38,INK,20);
    subLabel(ctx,"x_探",555,78,INK,21);
    label(ctx,fmt(view.x),732,78,INK,21,"right");
    subLabel(ctx,"y_探",555,113,INK,21);
    label(ctx,fmt(view.y),732,113,INK,21,"right");
    line(ctx,[[553,134],[733,134]],RULE,1);
    subLabel(ctx,"B_淨",555,171,SAFE,23);
    label(ctx,view.strength===null?"—":displayField(view.strength),733,172,SAFE,26,"right");
    label(ctx,"相對單位",555,198,MUTED,14);
    if (view.direction!==null) {
      const [bx,by]=view.field;
      circle(ctx,643,270,40,"#f5f8f2",RULE);
      markVector(ctx,643,270,-bx,by,29,NEG);
      markVector(ctx,643,270,bx,-by,34,POS);
      label(ctx,fmt(view.direction,1)+"°",643,337,INK,20,"center");
      label(ctx,"以正 x 軸逆時針為正",643,363,MUTED,15,"center");
    } else {
      label(ctx,view.reason,643,267,view.neutral?SAFE:POS,21,"center");
      label(ctx,view.neutral?"沒有固定磁針方向":view.config==="plate"?"移到中央虛框內":"移開磁棒及磁極",643,304,MUTED,16,"center");
    }
  }

  const earthTilt=22*degrees-Math.atan(Math.tan(32*degrees)/2);
  const latitudeList=[
    ["north","北極 90°N",90],["hk","香港 22°N",22],["equator","磁赤道 0°",earthTilt/degrees],
    ["south","南半球 34°S",-34],["southPole","南極 90°S",-90],
  ];
  const a2Initial=()=>({position:"hk",latitude:22,example:"earth",paused:true,elapsed:0});

  function setLatitude(state,key) {
    state.position=key;
    state.latitude=latitudeList.find(([name])=>key===name)[2];
  }

  function a2Step(state) {
    const index=(latitudeList.findIndex(([name])=>name===state.position)+1)%latitudeList.length;
    setLatitude(state,latitudeList[index][0]);
  }

  const geo=value => (Math.abs(value)<1e-8 ? "0°" : fmt(Math.abs(value))+"°"+(value>0?"N":"S"));

  function a2View(state) {
    const angle=state.latitude*degrees;
    const magneticLatitude=Math.asin(Math.sin(angle-earthTilt));
    const inclination=Math.atan2(2*Math.sin(magneticLatitude),Math.cos(magneticLatitude));
    const place=latitudeList.find(([key])=>key===state.position)?.[1]??"自選地點";
    const example=magnitudeExamples.find(([key])=>key===state.example);
    const orientation=Math.abs(inclination)<1e-10?"水平":inclination>0?"斜向下":"斜向上";
    const status=place+"，磁傾角 "+signed(inclination/degrees,1)+"°，地磁"+orientation+"。"
      +example[1]+" "+example[3]+"。";
    return {position:state.position,latitude:state.latitude,magneticLatitude:magneticLatitude/degrees,place,
      inclination:inclination/degrees,orientation,example:state.example,exampleName:example[1],
      exampleText:example[3],range:example.slice(4),horizontal:Math.cos(inclination),down:Math.sin(inclination),status};
  }

  function a2Controls(state,ui,canvas,change) {
    const place=ui.row();
    ui.group(place,"a2-place","地點",latitudeList.map(([key,name])=>[key,name]),()=>state.position,
             key=>{stop(state);setLatitude(state,key);});
    const details=ui.row();
    ui.range(details,"a2-lat","地理緯度",()=>[-90,90,"any"],()=>state.latitude,
             value=>{stop(state);state.latitude=value;state.position="";},geo);
    selectOption(details,"a2-example","量級例子",magnitudeExamples.map(([key,name])=>[key,name]),
                 ()=>state.example,value=>{stop(state);state.example=value;change();},ui);
    transport(ui,ui.row(),"a2",state,a2Step,a2Initial,"下一地點");
  }

  function drawEarth(ctx,latitude) {
    const x=184,y=144,r=69;
    const tilted=(horizontal,vertical)=>[
      x+horizontal*Math.cos(earthTilt)+vertical*Math.sin(earthTilt),
      y-horizontal*Math.sin(earthTilt)+vertical*Math.cos(earthTilt),
    ];
    circle(ctx,x,y,r,"#e9f1eb","#9eadb0");
    ctx.setLineDash([4,4]);
    line(ctx,[[x,y-r-18],[x,y+r+19]],"#87999b",1.4);
    ctx.setLineDash([]);
    for (const side of [-1,1]) {
      for (const apex of [1.31,1.59,1.92]) {
        const foot=Math.acos(1/Math.sqrt(apex));
        const points=Array.from({length:65},(_,i)=>{
          const latitude=foot*(2*i/64-1);
          const radius=r*apex*Math.cos(latitude)**2;
          return tilted(side*radius*Math.cos(latitude),-radius*Math.sin(latitude));
        });
        line(ctx,points,SAFE,1.55);
        const [ax,ay]=points[32], [bx,by]=points[35];
        markVector(ctx,ax,ay,bx-ax,by-ay,8,SAFE);
      }
    }
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(-earthTilt);
    box(ctx,-12,-37,24,37,NEG,null,2);
    box(ctx,-12,0,24,37,POS,null,2);
    ctx.restore();
    label(ctx,"S",...tilted(0,-13),"#fff",19,"center");
    label(ctx,"N",...tilted(0,27),"#fff",19,"center");
    label(ctx,"地理北極",x-10,59,MUTED,14,"right");
    label(ctx,"地理南極",x-10,235,MUTED,14,"right");
    const angle=latitude*degrees;
    circle(ctx,x+r*Math.cos(angle),y-r*Math.sin(angle),5,POS,CARD);
    label(ctx,"等效磁鐵",x+20,y+5,MUTED,14);
  }

  function drawRuler(ctx,view) {
    box(ctx,12,276,736,118,CARD);
    label(ctx,view.exampleName,31,305,INK,19);
    label(ctx,view.exampleText,728,305,SAFE,21,"right");
    const tickTexts=["10⁻⁶","10⁻⁵","10⁻⁴","10⁻³","10⁻²","10⁻¹","10⁰","10¹"];
    const at=value=>42+671*(Math.log10(value)+6)/(Math.log10(20)+6);
    line(ctx,[[at(1e-6),344],[at(20),344]],RULE,3);
    for (let power=-6;power<=1;power++) {
      const x=at(10**power);
      line(ctx,[[x,340],[x,350]],MUTED,1.25);
      label(ctx,tickTexts[power+6],x,368,MUTED,14,"center");
    }
    const [low,high]=view.range.map(at);
    for (const value of new Set(magnitudeExamples.flatMap(item=>item.slice(4)))) {
      circle(ctx,at(value),344,2.6,"#739490");
    }
    if (low!==high) {
      line(ctx,[[low,330],[high,330]],SAFE,5);
      line(ctx,[[low,325],[low,336]],SAFE,2);
      line(ctx,[[high,325],[high,336]],SAFE,2);
    } else {
      circle(ctx,low,344,7,SAFE,"#fff");
    }
    label(ctx,"20",at(20),368,MUTED,14,"center");
    label(ctx,"磁場的強度／T",728,386,MUTED,14,"right");
  }

  function drawA2(ctx,_state,view) {
    box(ctx,12,12,359,251,CARD);
    box(ctx,384,12,364,251,CARD);
    label(ctx,"地球剖面",30,37,INK,20);
    drawEarth(ctx,view.latitude);
    label(ctx,view.place,403,38,INK,21);
    subLabel(ctx,"λ_地",404,69,INK,17);
    label(ctx,geo(view.latitude),548,69,INK,17,"right");
    subLabel(ctx,"λ_磁",576,69,INK,17);
    label(ctx,signed(view.magneticLatitude,2)+"°",730,69,INK,17,"right");
    line(ctx,[[401,87],[731,87]],RULE,1);
    const centerX=532,centerY=151,depth=54;
    const ex=centerX+depth*view.horizontal, ey=centerY+depth*view.down;
    line(ctx,[[405,centerY],[729,centerY]],"#96aba9",1.5);
    const inclination=view.inclination*degrees;
    if (Math.abs(inclination)>.001) {
      ctx.beginPath();
      ctx.arc(centerX,centerY,27,Math.min(0,inclination),Math.max(0,inclination));
      ctx.strokeStyle=POS;
      ctx.lineWidth=2;
      ctx.stroke();
    }
    arrow(ctx,centerX,centerY,ex,ey,SAFE,3,11);
    subLabel(ctx,"B_地",405,114,SAFE,20);
    label(ctx,"水平桌面",729,175,MUTED,15,"right");
    label(ctx,view.orientation,728,119,SAFE,19,"right");
    subLabel(ctx,"B_水平",404,221,INK,19);
    label(ctx,fmt(view.horizontal),546,221,INK,17,"right");
    subLabel(ctx,"B_垂直",575,221,INK,19);
    label(ctx,signed(view.down),731,221,INK,17,"right");
    label(ctx,"分量以地磁幅度為 1",404,248,MUTED,14);
    label(ctx,"磁傾角 "+signed(view.inclination,1)+"°",730,248,INK,16,"right");
    drawRuler(ctx,view);
  }

  const phoneStages=[
    ["flat","平放初態",45,0],
    ["yaw","③ 令 x 分量為零",0,0],
    ["onlyY","④ 只餘 y 分量",0,-32],
    ["onlyZ","④ 只餘 z 分量",0,58],
  ];
  const a3Initial=()=>({yaw:45,pitch:0,pose:"flat",interference:false,paused:true,elapsed:0});

  function setPhoneStage(state,key) {
    const [, ,yaw,pitch]=phoneStages.find(([name])=>name===key);
    Object.assign(state,{pose:key,yaw,pitch});
  }

  function a3Step(state) {
    const index=(phoneStages.findIndex(([name])=>name===state.pose)+1)%phoneStages.length;
    setPhoneStage(state,phoneStages[index][0]);
  }

  function a3Preset(state,key) {
    if (key!=="a3-flat") return false;
    Object.assign(state,a3Initial());
    return true;
  }

  function a3View(state) {
    const yaw=state.yaw*degrees, pitch=state.pitch*degrees;
    const sinA=Math.sin(yaw),cosA=Math.cos(yaw),sinT=Math.sin(pitch),cosT=Math.cos(pitch);
    const basis=[
      [cosA,-sinA,0],
      [sinA*cosT,cosA*cosT,sinT],
      [-sinA*sinT,-cosA*sinT,cosT],
    ];
    const north=10*Math.cos(32*degrees), up=-10*Math.sin(32*degrees);
    const offset=state.interference?[6,-4,8]:[0,0,0];
    const clean=basis.map(([,n,u])=>north*n+up*u);
    const components=clean.map((value,index)=>value+offset[index]).map(value=>Math.abs(value)<1e-10?0:value);
    const magnitude=Math.hypot(...components);
    const total=[0,1,2].map(index=>basis.reduce((sum,axis,component)=>sum+axis[index]*components[component],0));
    const poseName=phoneStages.find(([name])=>name===state.pose)?.[1]??"自選姿態";
    const status=poseName+"。x、y、z 為 "+components.map(value=>signed(value)).join("、")+
      " µT。合場 "+magnitude.toPrecision(3)+" µT。";
    return {yaw:state.yaw,pitch:state.pitch,pose:state.pose,poseName,interference:state.interference,basis,
      components,magnitude,total,status};
  }

  function a3Controls(state,ui) {
    const poses=ui.row();
    ui.group(poses,"a3-pose","姿態預設",phoneStages.map(([key,name])=>[key,name]),()=>state.pose,
             key=>{stop(state);setPhoneStage(state,key);});
    const sliders=ui.row();
    ui.range(sliders,"a3-yaw","水平轉角",()=>[-180,180,1],()=>state.yaw,
             value=>{stop(state);state.yaw=value;state.pose="";},value=>signed(value,0)+"°");
    ui.range(sliders,"a3-pitch","俯仰傾角",()=>[-90,90,1],()=>state.pitch,
             value=>{stop(state);state.pitch=value;state.pose="";},value=>signed(value,0)+"°");
    const actions=ui.row();
    ui.group(actions,"a3-disturb","干擾",[[false,"無干擾"],[true,"耳機磁鐵"]],()=>state.interference,
             value=>{stop(state);state.interference=value;});
    transport(ui,actions,"a3",state,a3Step,a3Initial);
  }

  function drawPhone(ctx,view) {
    const project=([e,n,u])=>[197+86*(.89*e-.51*n),173+86*(.25*e+.48*n-.86*u)];
    const local=(x,y,z)=>[0,1,2].map(i=>x*view.basis[0][i]+y*view.basis[1][i]+z*view.basis[2][i]);
    const point=(x,y,z)=>project(local(x,y,z));
    const shell=(w,h,z)=>[point(-w,-h,z),point(w,-h,z),point(w,h,z),point(-w,h,z)];
    const projectedDesk=[[-1.35,-1.10,-.94],[1.35,-1.10,-.94],[1.35,1.10,-.94],[-1.35,1.10,-.94]].map(project);
    polygon(ctx,projectedDesk,"#eef3ee","#dae2dd");
    const bottom=shell(.5,.98,-.09), top=shell(.5,.98,.02);
    for (let i=0;i<4;i++) {
      const next=(i+1)%4;
      polygon(ctx,[top[i],top[next],bottom[next],bottom[i]],"#537079","#294258");
    }
    polygon(ctx,top,"#203745",INK);
    polygon(ctx,shell(.43,.88,.025),"#dce8e8","#abc4c6");
    line(ctx,[point(-.15,.81,.03),point(.15,.81,.03)],INK,3);
    const origin=point(0,0,.045);
    for (const [i,color] of directionColors.entries()) {
      const position=[0,0,.045];
      position[i]+=1.05;
      const tip=point(...position);
      if (Math.hypot(tip[0]-origin[0],tip[1]-origin[1])>3) arrow(ctx,...origin,...tip,color,3,10);
      else circle(ctx,...origin,4,color,CARD);
    }
    circle(ctx,...origin,3.6,CARD,INK);
    const worldOrigin=[89,117];
    const map=project(view.total.map(v=>v/10));
    const center=project([0,0,0]);
    markVector(ctx,...worldOrigin,map[0]-center[0],map[1]-center[1],48,INK);
    label(ctx,"磁場方向",38,66,INK,15);
    label(ctx,"+x 向右",35,358,SAFE,17);
    label(ctx,"+y 向機頂",136,358,NEG,17);
    label(ctx,"+z 向螢幕外",258,358,POS,17);
    label(ctx,"方位 "+signed(view.yaw,0)+"°",35,382,MUTED,15);
    label(ctx,"俯仰 "+signed(view.pitch,0)+"°",357,382,MUTED,15,"right");
  }

  function drawA3(ctx,_state,view) {
    box(ctx,12,12,365,382,CARD);
    box(ctx,389,12,359,382,CARD);
    label(ctx,"手機姿態",29,38,INK,20);
    drawPhone(ctx,view);
    label(ctx,view.poseName,405,40,INK,22);
    label(ctx,"三軸讀數／µT",405,71,MUTED,16);
    for (const [i,name] of ["B_x","B_y","B_z"].entries()) {
      const y=114+i*54;
      const color=directionColors[i],value=view.components[i];
      subLabel(ctx,name,406,y,color,22);
      const zero=559,end=zero+value*4.12;
      line(ctx,[[480,y-5],[640,y-5]],"#d8e3df",3);
      line(ctx,[[zero,y-16],[zero,y+7]],MUTED,1);
      if (value) line(ctx,[[zero,y-5],[end,y-5]],color,5);
      label(ctx,signed(value),728,y,INK,21,"right");
    }
    line(ctx,[[403,253],[732,253]],RULE,1);
    subLabel(ctx,"B_合",406,290,SAFE,26);
    label(ctx,view.magnitude.toPrecision(3)+" µT",730,290,SAFE,28,"right");
    label(ctx,view.interference?"附近耳機磁鐵改變合場":"無干擾，旋轉時合場強度維持",406,337,view.interference?POS:SAFE,19);
    label(ctx,"香港地磁模型讀數",406,374,MUTED,15);
  }

  const MODELS={
    a1:{init:a1Initial,view:a1View,controls:a1Controls,draw:drawA1,animated:true,
        advance:(state,elapsed)=>timedStep(state,elapsed,a1Step),preset:a1Preset},
    a2:{init:a2Initial,view:a2View,controls:a2Controls,draw:drawA2,animated:true,
        advance:(state,elapsed)=>timedStep(state,elapsed,a2Step)},
    a3:{init:a3Initial,view:a3View,controls:a3Controls,draw:drawA3,animated:true,
        advance:(state,elapsed)=>timedStep(state,elapsed,a3Step),preset:a3Preset},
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
