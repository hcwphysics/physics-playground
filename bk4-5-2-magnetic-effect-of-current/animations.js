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

  const wireRadius=.15;
  const fieldNames={wire:"長直導線",loop:"扁平圓形線圈（5 匝）",solenoid:"長螺線管（10 匝）"};
  const fieldModes={lines:"磁力線",filings:"鐵屑",both:"疊加"};
  const ringLocations={
    loop:[-.14,-.07,0,.07,.14],
    solenoid:Array.from({length:10},(_,i)=>-2.7+i*.6),
  };
  const elementRadius=1;
  const loopParts=Array.from({length:96},(_,i)=>{
    const step=2*Math.PI/96, angle=(i+.5)*step;
    return [elementRadius*Math.cos(angle),elementRadius*Math.sin(angle),
      -elementRadius*Math.sin(angle)*step,elementRadius*Math.cos(angle)*step];
  });
  const fieldLayers=new Map();
  const axialReference=new Map();
  const drawingScale=57;
  const projectField=([x,y])=>[270+drawingScale*x,202-drawingScale*y];
  const plotHalfWidth=4.2,plotHalfHeight=2.1;

  function nearConductor(shape,x,y) {
    if (shape==="wire") return Math.hypot(x,y)<wireRadius;
    return ringLocations[shape].some(turn=>Math.hypot(x-turn,Math.abs(y)-elementRadius)<.12);
  }

  function coilVector(shape,x,y) {
    let bx=0,by=0;
    for (const turn of ringLocations[shape]) {
      const dx=x-turn;
      for (const [py,pz,dy,dz] of loopParts) {
        const deltaY=y-py;
        const r2=dx*dx+deltaY*deltaY+pz*pz;
        const multiplier=1/(r2*Math.sqrt(r2));
        bx+=(-dy*pz-dz*deltaY)*multiplier;
        by+=dz*dx*multiplier;
      }
    }
    return [bx,by];
  }

  function fieldVector(shape,x,y) {
    if (nearConductor(shape,x,y)) return null;
    if (shape==="wire") {
      const r2=x*x+y*y;
      return [-y/r2,x/r2];
    }
    if (!axialReference.has(shape)) axialReference.set(shape,coilVector(shape,0,0)[0]);
    const reference=axialReference.get(shape);
    return coilVector(shape,x,y).map(component=>component/reference);
  }

  function unitDirection(shape,x,y) {
    if (Math.abs(x)>plotHalfWidth || Math.abs(y)>plotHalfHeight) return null;
    const vector=fieldVector(shape,x,y);
    if (!vector) return null;
    const length=Math.hypot(...vector);
    return length<.002 ? null : vector.map(value=>value/length);
  }

  function fieldTrace(shape,seed,sense) {
    let [x,y]=seed;
    const points=[seed];
    const step=.041;
    for (let i=0;i<1200;i++) {
      const tangent=unitDirection(shape,x,y);
      if (!tangent) break;
      const middle=unitDirection(shape,x+sense*step*tangent[0]/2,y+sense*step*tangent[1]/2);
      if (!middle) break;
      x+=sense*step*middle[0];
      y+=sense*step*middle[1];
      if (!unitDirection(shape,x,y)) break;
      points.push([x,y]);
      if (i>25 && Math.hypot(x-seed[0],y-seed[1])<step*.8) return {points:[...points,seed],closed:true};
    }
    return {points,closed:false};
  }

  function fieldLayer(shape) {
    if (fieldLayers.has(shape)) return fieldLayers.get(shape);
    let curves;
    if (shape==="wire") {
      curves=[.34,.53,.79,1.13,1.55,2.04].map(radius=>
        Array.from({length:101},(_,i)=>{
          const theta=2*Math.PI*i/100;
          return [radius*Math.cos(theta),radius*Math.sin(theta)];
        }));
    } else {
      curves=[-1.73,-1.34,-.87,-.70,-.49,-.27,.27,.49,.70,.87,1.34,1.73].map(y=>{
        const seed=[0,y],forward=fieldTrace(shape,seed,1);
        if (forward.closed) return forward.points;
        const reverse=fieldTrace(shape,seed,-1);
        return reverse.closed ? reverse.points.reverse() : reverse.points.reverse().concat(forward.points.slice(1));
      });
      curves.push([[-plotHalfWidth,0],[0,0],[plotHalfWidth,0]]);
    }
    const filings=[];
    for (let row=0;row<20;row++) {
      for (let col=0;col<39;col++) {
        const seed=col+row*39;
        const x=-4.09+col*.214+.048*Math.sin(15.42*seed);
        const y=-2.03+row*.211+.045*Math.cos(18.23*seed);
        const vector=fieldVector(shape,x,y);
        if (!vector) continue;
        const length=Math.hypot(...vector);
        const density=.22+.67*Math.min(1,length);
        const random=Math.sin(seed*72.51+4)*41857.1;
        if (length<.009 || random-Math.floor(random)>density) continue;
        const [px,py]=projectField([x,y]);
        const factor=2+2*Math.min(1,length);
        const dx=vector[0]/length*factor,dy=-vector[1]/length*factor;
        filings.push([[px-dx,py-dy],[px+dx,py+dy]]);
      }
    }
    const layer={curves,filings};
    fieldLayers.set(shape,layer);
    return layer;
  }

  const a1Initial=()=>({shape:"wire",sense:1,enabled:true,background:false,mode:"lines",x:0,y:1,paused:true,elapsed:0});

  function a1Preset(state,key) {
    const presets={
      "a1-clip":{enabled:false,background:true,mode:"both"},
      "a1-filings":{mode:"filings"},
      "a1-wire":{mode:"lines"},
    };
    if (!presets[key]) return false;
    Object.assign(state,a1Initial(),presets[key]);
    return true;
  }

  function a1Step(state) {
    if (state.background) {
      state.enabled=!state.enabled;
      return;
    }
    const order=Object.keys(fieldNames);
    state.shape=order[(order.indexOf(state.shape)+1)%order.length];
    state.x=0;
    state.y=state.shape==="wire"?1:0;
  }

  function a1View(state) {
    const vector=fieldVector(state.shape,state.x,state.y);
    const wire=vector && vector.map(value=>state.enabled?value*state.sense:0);
    const earth=state.background?1:0;
    const net=wire && [wire[0],wire[1]+earth];
    const magnitude=net && Math.hypot(...net);
    const direction=net && magnitude>1e-8?Math.atan2(net[1],net[0])/degrees:null;
    const reason=!wire?"探點太近導體":direction===null?"此點沒有可讀場向":"合場 "+fmt(magnitude)+" 相對單位";
    const status=fieldNames[state.shape]+"，"+(state.enabled?"通電":"斷電")+"，"+reason+"。"+
      (direction===null?"":"磁針："+fmt(direction,1)+"°（由 +x 逆時針起算）。");
    return {...state,wire,earth,net,magnitude,direction,reason,status};
  }

  function a1Controls(state,ui,_canvas,change) {
    const sources=ui.row();
    selectOption(sources,"a1-shape","導體",Object.entries(fieldNames),()=>state.shape,value=>{
      stop(state);
      Object.assign(state,{shape:value,background:false,x:0,y:value==="wire"?1:0});
      change();
    },ui);
    ui.group(sources,"a1-current","方向",[["plus","出頁"],["minus","入頁"]],()=>state.sense>0?"plus":"minus",
             value=>{stop(state);state.sense=value==="plus"?1:-1;});
    const positive=sources.querySelector('[data-motion-action="a1-current-plus"]');
    const negative=sources.querySelector('[data-motion-action="a1-current-minus"]');
    const power=ui.button(sources,"a1-power","斷開開關",()=>{stop(state);state.enabled=!state.enabled;});
    ui.observe(()=>{
      positive.textContent=state.shape==="wire"?"圓點・出頁":"正端看逆時針";
      negative.textContent=state.shape==="wire"?"交叉・入頁":"正端看順時針";
      power.textContent=state.enabled?"斷開開關":"合上開關";
      power.setAttribute("aria-pressed",String(state.enabled));
    });
    const views=ui.row();
    ui.group(views,"a1-view","顯示",Object.entries(fieldModes),()=>state.mode,value=>{stop(state);state.mode=value;});
    ui.button(views,"a1-center","上方／軸心",()=>{stop(state);state.x=0;state.y=state.shape==="wire"?1:0;});
    ui.button(views,"a1-near","近線探點",()=>{stop(state);state.x=0;state.y=state.shape==="wire"?.4:.8;});
    const earth=ui.button(views,"a1-earth","地磁背景",()=>{stop(state);state.background=!state.background;});
    ui.observe(()=>earth.setAttribute("aria-pressed",String(state.background)));
    const probe=ui.row();
    ui.range(probe,"a1-x","探點 x",()=>[-4.2,4.2,.1],()=>state.x,value=>{stop(state);state.x=value;},value=>fmt(value,1));
    ui.range(probe,"a1-y","探點 y",()=>[-2.1,2.1,.1],()=>state.y,value=>{stop(state);state.y=value;},value=>fmt(value,1));
    transport(ui,ui.row(),"a1",state,a1Step,a1Initial);
  }

  function conductorMark(ctx,x,y,sign,active=true) {
    circle(ctx,x,y,10,WARM_WASH,active?POS:MUTED);
    if (!active) return;
    if (sign>0) circle(ctx,x,y,3.5,POS);
    else {
      line(ctx,[[x-4,y-4],[x+4,y+4]],POS,2);
      line(ctx,[[x-4,y+4],[x+4,y-4]],POS,2);
    }
  }

  function drawConductor(ctx,view) {
    if (view.shape==="wire") {
      conductorMark(ctx,...projectField([0,0]),view.sense,view.enabled);
      return;
    }
    const positions=view.shape==="loop"?[-.14,0,.14]:ringLocations.solenoid;
    const left=projectField([positions[0],1])[0],right=projectField([positions.at(-1),1])[0];
    box(ctx,left-9,142,right-left+18,120,"#e6efeb65","#9aafaa",7);
    for (const position of positions) {
      const x=projectField([position,0])[0];
      if (view.shape==="loop") {
        circle(ctx,x,145,3.5,view.enabled?POS:MUTED);
        circle(ctx,x,259,3.5,view.enabled?NEG:MUTED);
      } else {
        conductorMark(ctx,x,145,view.sense,view.enabled);
        conductorMark(ctx,x,259,-view.sense,view.enabled);
      }
    }
    if (view.shape==="loop") {
      conductorMark(ctx,270,145,view.sense,view.enabled);
      conductorMark(ctx,270,259,-view.sense,view.enabled);
    }
    if (view.enabled) {
      label(ctx,view.sense>0?"S":"N",Math.max(83,left-25),132,view.sense>0?NEG:POS,16,"center");
      label(ctx,view.sense>0?"N":"S",Math.min(455,right+25),132,view.sense>0?POS:NEG,16,"center");
    }
  }

  function modelRows(ctx,rows,x,right,start,spacing,size=19) {
    rows.forEach(([symbol,value,colour],index)=>{
      const y=start+index*spacing;
      subLabel(ctx,symbol,x,y,colour??INK,size);
      label(ctx,value,right,y,colour??INK,size,"right");
    });
  }

  function drawA1(ctx,_state,view) {
    box(ctx,12,12,514,382,CARD);
    box(ctx,538,12,210,382,CARD);
    label(ctx,fieldNames[view.shape],27,39,INK,21);
    const layer=fieldLayer(view.shape);
    ctx.save();
    ctx.beginPath();
    ctx.rect(23,53,492,273);
    ctx.clip();
    line(ctx,[[31,202],[510,202]],RULE,1);
    line(ctx,[[270,75],[270,326]],RULE,1);
    drawConductor(ctx,view);
    if (view.enabled && view.mode!=="lines") {
      for (const piece of layer.filings) line(ctx,piece,"#879692",1.15);
    }
    if (view.enabled && view.mode!=="filings") {
      for (const curve of layer.curves) {
        const projected=curve.map(projectField);
        line(ctx,projected,SAFE,1.45);
        const mid=Math.floor(projected.length*.44);
        const tail=projected[Math.max(0,mid-1)],head=projected[Math.min(mid+1,projected.length-1)];
        markVector(ctx,...projected[mid],view.sense*(head[0]-tail[0]),view.sense*(head[1]-tail[1]),9,SAFE);
      }
    }
    if (view.background) {
      arrow(ctx,61,128,61,84,NEG,2,9);
    }
    const [x,y]=projectField([view.x,view.y]);
    circle(ctx,x,y,11,CARD,view.net?SAFE:POS);
    if (view.direction!==null) {
      markVector(ctx,x,y,-view.net[0],view.net[1],9,NEG);
      markVector(ctx,x,y,view.net[0],-view.net[1],16,POS);
    }
    ctx.restore();
    label(ctx,view.shape==="wire"?"拇指＝電流　曲指＝磁場":"曲指＝繞線電流　拇指＝管內磁場／N",30,353,INK,19);
    label(ctx,view.background?"藍箭為背景地磁。磁針沿合場。":"磁力線有箭頭，鐵屑線段沿場排列。",30,378,MUTED,16);

    label(ctx,"探針讀數｜相對單位",551,38,INK,18);
    modelRows(ctx,[
      ["I_導",view.enabled?(view.sense>0?"+1":"−1"):"0",POS],
      ["B_電",view.wire?fmt(Math.hypot(...view.wire)):"—"],
      ["B_軸",view.shape==="wire"||!view.wire?"—":signed(view.wire[0])],
      ["B_地",fmt(view.earth),NEG],
      ["B_合",view.net?fmt(view.magnitude):"—",SAFE],
      ["x_探",fmt(view.x,1)],["y_探",fmt(view.y,1)],
    ],552,732,71,39,18);
    label(ctx,view.direction===null?view.reason:"磁針 "+fmt(view.direction,1)+"°",643,365,view.net?SAFE:POS,17,"center");
  }

  const coreTypes={
    air:{name:"空氣",gain:1,colour:"#f5f2e6"},
    soft:{name:"軟鐵",gain:3,colour:"#a1bbb2"},
    steel:{name:"鋼",gain:2.6,colour:"#9aabb9"},
    copper:{name:"銅",gain:1,colour:"#c58c67"},
  };
  const bellPhases=["按鈕及接點閉合","吸引鐵片，鈴錘擊碗","接觸斷路器打開","彈簧回位，電路重閉"];
  const a2Initial=()=>({mode:"scale",current:1,density:500,core:"soft",closed:false,sense:1,lastDrive:0,
    held:false,phase:0,paused:true,elapsed:0});

  function rememberSteel(state) {
    if (state.closed && state.current>0 && state.core==="steel") {
      state.lastDrive=2.6*state.sense*state.current*state.density/500;
    }
  }

  function a2Step(state) {
    if (state.mode==="bell") {
      if (state.held) state.phase=(state.phase+1)%bellPhases.length;
    } else {
      state.closed=!state.closed;
      rememberSteel(state);
    }
  }

  function a2Preset(state,key) {
    if (key!=="a2-scale") return false;
    Object.assign(state,a2Initial());
    return true;
  }

  function a2View(state) {
    const core=coreTypes[state.core];
    const energized=state.closed && state.current>0;
    const residual=!energized && state.core==="steel"?.25*state.lastDrive:0;
    const drive=energized?core.gain*state.sense*state.current*state.density/500:residual;
    const force=.16*drive*drive/(1+drive*drive);
    const support=.1*9.81-force;
    const grams=force===0?0:-1000*force/9.81;
    const contact=state.phase!==2;
    const bellCurrent=Boolean(state.held && contact);
    const phaseName=state.held?bellPhases[state.phase]:"按鈕放開，等待啟動";
    const status=state.mode==="scale"?
      core.name+"核心，"+(energized?"通電":residual?"斷電，鋼心有剩磁":"斷電")+
      "。吸力 "+fmt(force,3)+" N，秤讀數 "+fmt(grams)+" g。"
      :phaseName+"。"+(bellCurrent?"線圈有電流。":"線圈電流為零。");
    return {...state,energized,residual,drive,force,support,grams,contact,bellCurrent,phaseName,status};
  }

  function showRows(ui,rows,visible) {
    ui.observe(()=>{ for (const row of rows) row.hidden=!visible(); });
  }

  function a2Controls(state,ui) {
    const mode=ui.row();
    ui.group(mode,"a2-mode","模式",[["scale","電子秤"],["bell","電鈴"]],()=>state.mode,
             value=>{stop(state);Object.assign(state,{mode:value,held:false,phase:0});});
    const cores=ui.row();
    ui.group(cores,"a2-core","核心",Object.entries(coreTypes).map(([key,entry])=>[key,entry.name]),
      ()=>state.core,value=>{stop(state);state.core=value;state.lastDrive=0;rememberSteel(state);});
    const power=ui.button(cores,"a2-power","合上開關",()=>{stop(state);state.closed=!state.closed;rememberSteel(state);});
    const polarity=ui.button(cores,"a2-polarity","反接電池",()=>{stop(state);state.sense*=-1;rememberSteel(state);});
    ui.observe(()=>{
      power.textContent=state.closed?"斷開開關":"合上開關";
      power.setAttribute("aria-pressed",String(state.closed));
      polarity.setAttribute("aria-pressed",String(state.sense<0));
    });
    const sliders=ui.row();
    ui.range(sliders,"a2-i","電流 I",()=>[0,2,.1],()=>state.current,
             value=>{stop(state);state.current=value;rememberSteel(state);},value=>fmt(value,1)+" A");
    ui.range(sliders,"a2-n","匝密度 n",()=>[100,1000,50],()=>state.density,
             value=>{stop(state);state.density=value;rememberSteel(state);},value=>value+" m⁻¹");
    const scaleActions=ui.row();
    transport(ui,scaleActions,"a2-scale",state,a2Step,()=>a2Initial());
    showRows(ui,[cores,sliders,scaleActions],()=>state.mode==="scale");

    const bell=ui.row();
    const held=ui.button(bell,"a2-bell-press","按住按鈕",()=>{
      stop(state);
      state.held=!state.held;
      state.phase=0;
    });
    transport(ui,bell,"a2-bell",state,a2Step,()=>({...a2Initial(),mode:"bell"}));
    ui.observe(()=>{
      held.textContent=state.held?"放開按鈕":"按住按鈕";
      held.setAttribute("aria-pressed",String(state.held));
      bell.querySelector('[data-motion-action="a2-bell-step"]').disabled=!state.held;
      bell.querySelector('[data-motion-action="a2-bell-play"]').disabled=!state.held||reducedMotion.matches;
    });
    showRows(ui,[bell],()=>state.mode==="bell");
  }

  function drawScale(ctx,view) {
    box(ctx,12,12,415,382,CARD);
    box(ctx,439,12,309,382,CARD);
    label(ctx,"實驗 5c｜固定電磁鐵與砝碼",29,39,INK,20);
    box(ctx,171,74,101,29,BLUE_WASH,RULE,6);
    box(ctx,204,91,35,108,coreTypes[view.core].colour,"#6a8290",7);
    for (let i=0;i<8;i++) {
      const y=112+8.5*i;
      line(ctx,[[184,y+7],[192,y],[251,y],[260,y-6]],view.energized?POS:MUTED,2.5);
    }
    if (view.drive) {
      label(ctx,view.drive>0?"N":"S",220,192,view.drive>0?POS:NEG,16,"center");
    }
    box(ctx,169,257,101,43,"#87989d","#5a7177",5);
    line(ctx,[[131,301],[303,301]],INK,2.5);
    box(ctx,130,304,175,57,GREEN_WASH,SAFE,9);
    box(ctx,160,317,117,31,CARD,RULE,5);
    label(ctx,fmt(view.grams)+" g",218,340,SAFE,20,"center");
    label(ctx,"電子秤已歸零",219,382,MUTED,16,"center");
    line(ctx,[[74,278],[160,278]],MUTED,1);
    label(ctx,"鐵製砝碼",28,269,MUTED,16);
    if (view.force) arrow(ctx,319,276,319,276-Math.max(13,44*view.force/.16),POS,3,8);
    arrow(ctx,343,274,343,314,MUTED,2,8);
    arrow(ctx,366,295,366,295-32*view.support/.981,SAFE,2,8);
    label(ctx,"核心 "+coreTypes[view.core].name,459,39,INK,21);
    modelRows(ctx,[
      ["I_線",fmt(view.energized?view.current:0,1)+" A",POS],
      ["n_線",view.density+" m⁻¹"],
      ["F_磁",fmt(view.force,3)+" N",POS],
      ["F_支持",fmt(view.support,3)+" N",SAFE],
      ["B_餘",fmt(Math.abs(view.residual))+" 相對",NEG],
      ["m_顯",fmt(view.grams)+" g",SAFE],
    ],456,727,78,45,20);
    label(ctx,"向上的磁力令秤的支持力減小",457,370,MUTED,16);
  }

  function drawBell(ctx,view) {
    box(ctx,12,12,415,382,CARD);
    box(ctx,439,12,309,382,CARD);
    label(ctx,"電鈴｜按鈕與斷路器串聯",28,39,INK,20);
    const ink=view.bellCurrent?POS:MUTED;
    const strike=view.held && (view.phase===1 || view.phase===2);
    const angleOffset=strike?-27:0;
    line(ctx,[[143,85],[63,85],[63,249],[135,249]],ink,3);
    line(ctx,[[183,85],[216,85]],ink,3);
    line(ctx,[[239,85],[366,85],[366,200],[337,200]],ink,3);
    line(ctx,[[216,72],[216,98]],INK,3.3);
    line(ctx,[[240,77],[240,94]],INK,2.1);
    label(ctx,"電池",221,122,MUTED,15,"center");
    line(ctx,[[143,85],[181,view.held?85:70]],ink,3);
    circle(ctx,143,85,4,CARD,ink);
    circle(ctx,183,85,4,CARD,ink);
    label(ctx,"電鈴按鈕",163,61,MUTED,16,"center");
    line(ctx,[[201,249],[284,249],[284,156],[312+angleOffset,156]],ink,2.8);
    box(ctx,133,177,68,77,"#a0b3b5",INK,7);
    for (let i=0;i<7;i++) {
      const x=139+i*9;
      line(ctx,[[x,181],[x+5,191],[x+5,230],[x,242]],ink,2.2);
    }
    label(ctx,"電磁鐵",167,280,INK,16,"center");
    const springX=316+angleOffset;
    line(ctx,[[321,139],[springX,178],[springX+8,242],[springX+23,312]],INK,4.4);
    box(ctx,springX-16,188,22,42,strike?WARM_WASH:"#d9ddd2",INK,4);
    circle(ctx,337,200,5,CARD,view.contact?SAFE:POS);
    line(ctx,[[springX+5,200],[view.contact?335:321,200]],view.bellCurrent?POS:MUTED,2.6);
    label(ctx,"接觸斷路器",355,236,MUTED,15,"center");
    label(ctx,"彈簧",310,134,MUTED,14,"center");
    circle(ctx,282,315,29,strike?WARM_WASH:BLUE_WASH,NEG);
    circle(ctx,282,315,9,CARD,NEG);
    circle(ctx,springX+23,312,8,STRIKER_PAINT);
    label(ctx,"鐵片拉動鈴錘",311,366,INK,16,"center");
    if (strike && view.phase===1) {
      line(ctx,[[244,298],[237,290]],POS,2.5);
      line(ctx,[[238,313],[226,313]],POS,2.5);
    }

    label(ctx,view.held?"第 "+(view.phase+1)+" 階段":"按鈕放開",457,39,INK,21);
    for (let i=0;i<bellPhases.length;i++) {
      const y=69+i*44,active=view.held&&i===view.phase;
      box(ctx,454,y,280,35,active?GREEN_WASH:"#f8f7f0",active?SAFE:RULE,5);
      label(ctx,(i+1)+"　"+bellPhases[i],463,y+24,active?SAFE:MUTED,17);
    }
    line(ctx,[[455,251],[732,251]],RULE,1);
    modelRows(ctx,[["I_鈴",view.bellCurrent?"有電流":"0 A",view.bellCurrent?POS:INK]],459,728,287,40,21);
    label(ctx,view.contact?"接觸點閉合":"接觸點已斷開",461,330,view.contact?SAFE:POS,19);
    label(ctx,view.bellCurrent?"電磁鐵通電":"線圈無電流，電磁鐵失磁",461,361,MUTED,17);
  }
  const STRIKER_PAINT="#3d4a50";

  function drawA2(ctx,_state,view) {
    if (view.mode==="scale") drawScale(ctx,view);
    else drawBell(ctx,view);
  }

  const permeability=4*Math.PI*1e-7;
  const wireConstant=2e-7;
  const separation=.06;
  const defaultProbe=.024;
  const defaultSpan=[-.15,.21];
  const fittedPoints=[[10,45],[12,45],[17,51],[25,60],[50,81]];
  const fittedResult=x=>36+.88*x;
  const a3Initial=()=>({mode:"pair",ix:2,iy:3,relation:"same",probe:defaultProbe,expanded:false,
    first:0,second:50,components:true,paused:true,elapsed:0});

  function neutralPoint(state) {
    const divisor=state.relation==="same"?state.ix+state.iy:state.ix-state.iy;
    return Math.abs(divisor)<1e-10?null:separation*state.ix/divisor;
  }

  function probeSpan(state) {
    if (!state.expanded) return defaultSpan;
    const neutral=neutralPoint(state)??defaultProbe;
    return [Math.min(defaultSpan[0],neutral-.1),Math.max(defaultSpan[1],neutral+.1)];
  }

  function wirePair(state,x) {
    if (Math.abs(x)<.0015 || Math.abs(x-separation)<.0015) return null;
    const direction=state.relation==="same"?1:-1;
    const bx=-wireConstant*state.ix/x;
    const by=-wireConstant*direction*state.iy/(x-separation);
    const root=neutralPoint(state);
    const sum=root!==null && Math.abs(x-root)<1e-12?0:bx+by;
    return [bx,by,sum].map(value=>value*1e6);
  }

  function a3View(state) {
    const neutral=neutralPoint(state);
    const distance=neutral===null?null:Math.abs(separation-neutral);
    const span=probeSpan(state), fields=wirePair(state,state.probe);
    const y1=fittedResult(state.first),y2=fittedResult(state.second);
    const slopeMicro=(y2-y1)/(state.second-state.first);
    const slope=slopeMicro*1e-6;
    const estimate=2*Math.PI*slope/5;
    const inFrame=neutral!==null && neutral>=span[0] && neutral<=span[1];
    const status=state.mode==="pair" ?
      (neutral===null?"等大反向，沒有有限中和點。":
        "Q 在距 X "+signed(neutral*100)+" cm，距 Y "+fmt(distance*100)+" cm"+(inFrame?"。":"，位於圖窗外。"))+
      (fields?" 探點合磁場 "+signed(fields[2])+" µT。":" 探點太接近導線。")
      :"擬合線兩點給斜率 "+fmt(slopeMicro)+" µT m。地磁截距 36 µT，估算磁導率 "+fmt(estimate*1e6)+"×10⁻⁶ T m A⁻¹。";
    return {...state,neutral,distance,span,fields,inFrame,y1,y2,slopeMicro,slope,estimate,status};
  }

  function a3Preset(state,key) {
    if (key!=="a3-fit") return false;
    Object.assign(state,a3Initial(),{mode:"fit"});
    return true;
  }

  function changePair(state,values) {
    Object.assign(state,values);
    state.expanded=false;
    state.probe=Math.max(defaultSpan[0],Math.min(defaultSpan[1],state.probe));
  }

  function a3Step(state) {
    if (state.mode==="fit") {
      state.second=state.second===50?40:50;
      state.first=state.second===50?0:10;
    } else {
      const ix=state.ix===2?3:2;
      changePair(state,{ix});
      const root=neutralPoint(state);
      if (root!==null) {
        state.expanded=root<defaultSpan[0] || root>defaultSpan[1];
        state.probe=root;
      }
    }
  }

  function a3Controls(state,ui) {
    ui.group(ui.row(),"a3-mode","模式",[["pair","兩平行導線"],["fit","例題 8 擬合線"]],()=>state.mode,
             value=>{stop(state);state.mode=value;});
    const inputs=ui.row();
    ui.range(inputs,"a3-ix","X 電流",()=>[.5,6,.1],()=>state.ix,
      value=>{stop(state);changePair(state,{ix:value});},value=>fmt(value,1)+" A");
    ui.range(inputs,"a3-iy","Y 電流",()=>[.5,6,.1],()=>state.iy,
      value=>{stop(state);changePair(state,{iy:value});},value=>fmt(value,1)+" A");
    const probe=ui.row();
    ui.group(probe,"a3-sense","方向",[["same","同向"],["opposite","反向"]],()=>state.relation,
      value=>{stop(state);changePair(state,{relation:value});});
    ui.range(probe,"a3-probe","探點 x",()=>[...probeSpan(state),"any"],()=>state.probe,
             value=>{stop(state);state.probe=value;},value=>fmt(value*100,1)+" cm");
    const actions=ui.row();
    const zero=ui.button(actions,"a3-null","跳至中和點",()=>{
      stop(state);
      const root=neutralPoint(state);
      if (root===null) return;
      state.expanded=root<defaultSpan[0] || root>defaultSpan[1];
      state.probe=root;
    });
    ui.observe(()=>{zero.disabled=neutralPoint(state)===null;});
    transport(ui,actions,"a3-pair",state,a3Step,a3Initial);
    showRows(ui,[inputs,probe,actions],()=>state.mode==="pair");

    const fitControls=ui.row();
    ui.range(fitControls,"a3-fit-a","左讀點",()=>[0,state.second-2,1],()=>state.first,
      value=>{stop(state);state.first=value;},value=>value+" m⁻¹");
    ui.range(fitControls,"a3-fit-b","右讀點",()=>[state.first+2,54,1],()=>state.second,
      value=>{stop(state);state.second=value;},value=>value+" m⁻¹");
    const fitActions=ui.row();
    ui.button(fitActions,"a3-fit-endpoints","選跨距兩點",()=>{stop(state);state.first=0;state.second=50;});
    const components=ui.button(fitActions,"a3-fit-components","顯示兩貢獻",()=>{
      stop(state);state.components=!state.components;
    });
    ui.observe(()=>components.setAttribute("aria-pressed",String(state.components)));
    transport(ui,fitActions,"a3-fit",state,a3Step,()=>({...a3Initial(),mode:"fit"}));
    showRows(ui,[fitControls,fitActions],()=>state.mode==="fit");
  }

  function drawPair(ctx,view) {
    box(ctx,12,12,504,382,CARD);
    box(ctx,528,12,220,382,CARD);
    label(ctx,"沿兩線連線的有向場強",29,37,INK,20);
    label(ctx,"µT",28,62,MUTED,14);
    const [lo,hi]=view.span, left=65,right=497,top=67,bottom=322;
    const x=value=>left+(right-left)*(value-lo)/(hi-lo);
    const y=value=>(bottom+top)/2-(bottom-top)/2*value/76;
    for (const v of [-60,-30,0,30,60]) {
      line(ctx,[[left,y(v)],[right,y(v)]],v===0?"#869b9b":RULE,1);
      label(ctx,String(v).replace("-","−"),54,y(v)+4,MUTED,14,"right");
    }
    const samples=Array.from({length:286},(_,i)=>{
      const u=lo+(hi-lo)*i/285;
      return [u,wirePair(view,u)];
    });
    ctx.save();
    ctx.beginPath();
    ctx.rect(left,top,right-left,bottom-top);
    ctx.clip();
    for (const [i,color] of [POS,NEG,SAFE].entries()) {
      let series=[];
      for (const [u,field] of samples) {
        const vertical=field?.[i];
        if (vertical===undefined || Math.abs(vertical)>82) {
          if (series.length>1) line(ctx,series,color,i===2?2.9:1.6);
          series=[];
        } else series.push([x(u),y(vertical)]);
      }
      if (series.length>1) line(ctx,series,color,i===2?2.9:1.6);
    }
    for (const [coordinate,sense] of [[0,-1],[separation,view.relation==="same"?-1:1]]) {
      ctx.setLineDash([3,5]);
      line(ctx,[[x(coordinate),top],[x(coordinate),bottom]],"#d5a09a",1);
      ctx.setLineDash([]);
      conductorMark(ctx,x(coordinate),y(0),sense);
    }
    if (view.inFrame) circle(ctx,x(view.neutral),y(0),7,CARD,SAFE);
    line(ctx,[[x(view.probe),top],[x(view.probe),bottom]],MUTED,1);
    if (view.fields && Math.abs(view.fields[2])<76) circle(ctx,x(view.probe),y(view.fields[2]),3,SAFE);
    ctx.restore();
    label(ctx,"X",x(0),343,POS,16,"center");
    label(ctx,"Y",x(separation),x(separation)-x(0)<18?359:343,NEG,16,"center");
    label(ctx,"向上為正",29,378,MUTED,15);
    label(ctx,"X 貢獻",174,378,POS,16,"center");
    label(ctx,"Y 貢獻",276,378,NEG,16,"center");
    label(ctx,"合場",369,378,SAFE,16,"center");
    label(ctx,"x / cm",497,378,MUTED,15,"right");

    label(ctx,"兩線相距 6 cm",545,37,INK,18);
    modelRows(ctx,[
      ["I_X",fmt(view.ix,1)+" A",POS],["I_Y",fmt(view.iy,1)+" A",NEG],
      ["B_X",view.fields?signed(view.fields[0],1):"—",POS],
      ["B_Y",view.fields?signed(view.fields[1],1):"—",NEG],
      ["B_合",view.fields?signed(view.fields[2],1):"—",SAFE],
      ["x_Q",view.neutral===null?"—":signed(view.neutral*100,1)+" cm"],
      ["d_Y",view.distance===null?"—":fmt(view.distance*100,1)+" cm"],
    ],544,733,71,38,18);
    const status=view.neutral===null?"無有限中和點":view.inFrame?"B 讀數單位為 µT":"Q 位於圖窗外";
    label(ctx,status,636,367,SAFE,17,"center");
    const net=view.fields?.[2];
    if (net) markVector(ctx,634,222,0,-Math.sign(net),12,SAFE);
  }

  function drawFit(ctx,view) {
    box(ctx,12,12,504,382,CARD);
    box(ctx,528,12,220,382,CARD);
    label(ctx,"手機量度｜橙色擬合線",27,39,INK,20);
    const left=66,right=493,top=66,bottom=320;
    const x=value=>left+(right-left)*value/60;
    const y=value=>bottom-(bottom-top)*value/100;
    for (let value=0;value<=100;value+=20) {
      line(ctx,[[left,y(value)],[right,y(value)]],RULE,1);
      label(ctx,String(value),55,y(value)+5,MUTED,14,"right");
    }
    for (let value=0;value<=60;value+=10) {
      line(ctx,[[x(value),top],[x(value),bottom]],RULE,1);
      label(ctx,String(value),x(value),344,MUTED,14,"center");
    }
    line(ctx,[[left,bottom],[left,top]],INK,1.4);
    line(ctx,[[left,bottom],[right,bottom]],INK,1.4);
    if (view.components) {
      ctx.setLineDash([4,4]);
      line(ctx,[[left,y(36)],[right,y(36)]],NEG,1.8);
      line(ctx,[[x(view.first),y(view.y1)],[x(view.second),y(view.y1)],[x(view.second),y(view.y2)]],SAFE,2);
      ctx.setLineDash([]);
    }
    line(ctx,[[left,y(36)],[x(54),y(fittedResult(54))]],"#b65d28",2.5);
    for (const [u,v] of fittedPoints) {
      const a=x(u),b=y(v);
      line(ctx,[[a-4,b-4],[a+4,b+4]],INK,1.4);
      line(ctx,[[a-4,b+4],[a+4,b-4]],INK,1.4);
    }
    circle(ctx,x(view.first),y(view.y1),5,CARD,SAFE);
    circle(ctx,x(view.second),y(view.y2),5,CARD,SAFE);
    label(ctx,"左點 ("+view.first+", "+fmt(view.y1,1)+")",27,375,MUTED,15);
    label(ctx,"右點 ("+view.second+", "+fmt(view.y2,1)+")",205,375,MUTED,15);
    label(ctx,"1/r / m⁻¹",499,375,MUTED,15,"right");

    label(ctx,"原題電流 5 A",544,38,INK,19);
    label(ctx,"右讀點分量",544,61,MUTED,14);
    modelRows(ctx,[
      ["B_C",fmt(view.y2-36,1)+" µT",POS],
      ["B_E","36 µT",NEG],
      ["B_垂直",fmt(view.y2,1)+" µT",SAFE],
    ],544,732,94,46,18);
    line(ctx,[[542,209],[733,209]],RULE,1);
    label(ctx,"斜率",544,244,INK,18);
    label(ctx,fmt(view.slopeMicro)+" µT m",730,244,SAFE,18,"right");
    modelRows(ctx,[["μ_0",fmt(view.estimate*1e6)+"×10⁻⁶",SAFE]],544,732,290,36,20);
    label(ctx,"T m A⁻¹",730,320,MUTED,16,"right");
    label(ctx,"縱軸為磁場分量／µT",546,370,MUTED,16);
  }

  function drawA3(ctx,_state,view) {
    if (view.mode==="pair") drawPair(ctx,view);
    else drawFit(ctx,view);
  }

  const coilExamples={
    base:[200,.25,2,.010],
    joined:[400,.50,2,.010],
    compressed:[200,.125,2,.010],
    stretched:[200,.50,2,.010],
    doubleCurrent:[200,.25,4,.010],
    doubleDiameter:[200,.25,2,.020],
    halfArea:[200,.25,2,.010/Math.SQRT2],
  };
  const coilCards={
    base:"例題 9",joined:"兩管串聯",compressed:"壓縮",stretched:"拉長／間距×2",
    doubleCurrent:"電流×2",doubleDiameter:"直徑×2",halfArea:"截面積減半",
  };
  const baselineField=permeability*800*2*1000;
  const a4Initial=()=>({preset:"base",turns:200,length:.25,current:2,radius:.010,paused:true,elapsed:0});

  function coilPreset(state,key) {
    const [turns,length,current,radius]=coilExamples[key];
    Object.assign(state,{preset:key,turns,length,current,radius});
  }
  function a4Step(state) {
    const options=Object.keys(coilExamples);
    coilPreset(state,options[(options.indexOf(state.preset)+1)%options.length]);
  }
  function a4View(state) {
    const density=state.turns/state.length;
    const field=permeability*density*state.current*1000;
    const ratio=state.length/state.radius;
    const long=ratio>=10-1e-10;
    const status=(coilCards[state.preset]??"自選條件")+"。匝密度 "+fmt(density,1)+" m⁻¹，"+
      (long?"中央場 ":"長管理想值 ")+fmt(field)+" mT。"+(long?"":" l/r < 10，比例太短。");
    return {...state,density,field,ratio,long,baseline:baselineField,status};
  }

  function a4Controls(state,ui,_canvas,change) {
    const presets=ui.row();
    const order=["base","joined","compressed","stretched"];
    ui.group(presets,"a4-preset","比較",order.map(key=>[key,coilCards[key]]),()=>state.preset,
             key=>{stop(state);coilPreset(state,key);});
    const shapes=ui.row(), currents=ui.row();
    for (const [row,key,labelText,bounds,format] of [
      [shapes,"turns","匝數 N",[50,1200,1],value=>value+" 匝"],
      [shapes,"length","長度 l",[.1,1,.005],value=>fmt(value*100,1)+" cm"],
      [currents,"current","電流 I",[0,5,.1],value=>fmt(value,1)+" A"],
      [currents,"radius","半徑 r",[.004,.040,"any"],value=>fmt(value*1000,2)+" mm"],
    ]) ui.range(row,"a4-"+key,labelText,()=>bounds,()=>state[key],
                value=>{stop(state);state.preset="";state[key]=value;},format);
    const actions=ui.row();
    const experiments=["doubleCurrent","doubleDiameter","halfArea"];
    selectOption(actions,"a4-scenario","快測比較",[["","選情境"],...experiments.map(key=>[key,coilCards[key]])],
                 ()=>experiments.includes(state.preset)?state.preset:"",value=>{
      if (!value) return;
      stop(state);coilPreset(state,value);change();
    },ui);
    actions.querySelector("option").disabled=true;
    transport(ui,actions,"a4",state,a4Step,a4Initial);
  }

  function drawA4(ctx,_state,view) {
    box(ctx,12,12,501,382,CARD);
    box(ctx,525,12,223,382,CARD);
    label(ctx,"空氣心螺線管",27,39,INK,22);
    label(ctx,coilCards[view.preset]??"自選條件",27,67,MUTED,16);
    const width=180+180*Math.sqrt((view.length-.10)/.90);
    const radius=20+72*view.radius/.040;
    const center=212,left=262-width/2,right=262+width/2;
    box(ctx,left,center-radius,width,radius*2,view.long?GREEN_WASH:"#edeae0",RULE,5);
    line(ctx,[[left-22,center],[right+22,center]],"#a4b6b0",1.2);
    const turns=Math.min(24,Math.max(6,Math.round(4+view.turns/38)));
    for (let index=0;index<turns;index++) {
      const x=left+5+(width-10)*index/(turns-1);
      ctx.beginPath();
      ctx.ellipse(x,center,Math.min(9,width/(2*turns)),radius,-.04,0,2*Math.PI);
      ctx.strokeStyle=view.current?POS:MUTED;
      ctx.lineWidth=1.25;
      ctx.stroke();
    }
    if (view.long && view.field>0) {
      const count=Math.min(7,Math.max(1,Math.round(1+view.field/baselineField*3)));
      for (let index=0;index<count;index++) {
        const y=center+((index+.5)/count-.5)*radius*1.55;
        arrow(ctx,left+width*.22,y,right-width*.20,y,SAFE,2,8);
      }
    }
    const measureY=333;
    line(ctx,[[left,measureY],[right,measureY]],MUTED,1.5);
    line(ctx,[[left,measureY-5],[left,measureY+5]],MUTED,1.5);
    line(ctx,[[right,measureY-5],[right,measureY+5]],MUTED,1.5);
    label(ctx,"長度 "+fmt(view.length,3)+" m",262,357,MUTED,16,"center");
    label(ctx,view.long?"中央場強比較":"短比例，收起勻強區提示",262,380,view.long?SAFE:POS,16,"center");

    label(ctx,view.long?"長管中央讀數":"長管理想值",541,39,view.long?INK:POS,19);
    modelRows(ctx,[
      ["N_總",view.turns+" 匝"],["l_管",fmt(view.length,3)+" m"],["r_管",fmt(view.radius*1000,2)+" mm"],
      ["I_線",fmt(view.current,1)+" A",POS],["n_線",fmt(view.density,0)+" m⁻¹"],
      ["B_心",fmt(view.field)+" mT",SAFE],["B_基準",fmt(view.baseline)+" mT",NEG],
    ],542,733,75,39,18);
    label(ctx,view.long?"l/r = "+fmt(view.ratio,1):"l/r < 10，比例太短",633,370,view.long?MUTED:POS,17,"center");
  }

  const MODELS={
    a1:{init:a1Initial,view:a1View,controls:a1Controls,draw:drawA1,animated:true,
        advance:(s,e)=>timedStep(s,e,a1Step),preset:a1Preset},
    a2:{init:a2Initial,view:a2View,controls:a2Controls,draw:drawA2,animated:true,
        advance:(s,e)=>timedStep(s,e,a2Step),preset:a2Preset},
    a3:{init:a3Initial,view:a3View,controls:a3Controls,draw:drawA3,animated:true,
        advance:(s,e)=>timedStep(s,e,a3Step),preset:a3Preset},
    a4:{init:a4Initial,view:a4View,controls:a4Controls,draw:drawA4,animated:true,
        advance:(s,e)=>timedStep(s,e,a4Step)},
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
