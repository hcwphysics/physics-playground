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

  const beat = 1.45;
  const voltage = value => value.toFixed(1).replace("-", "−") + " V";
  const joules = value => value.toFixed(1) + " J";
  const stepIndex = (state,count) => Math.floor((state.time+.00001)/beat)%count;

  function stepControls(ui, row, state, key, count, reset) {
    const play = ui.button(row,key+"-play","播放",() => { state.paused = !state.paused; });
    play.classList.add("primary-control");
    ui.button(row,key+"-step","下一步",() => {
      state.paused = true;
      const total = count();
      state.time = ((stepIndex(state,total)+1)%total)*beat;
    });
    ui.button(row,key+"-reset","重設",reset);
    ui.observe(() => {
      play.disabled = reducedMotion.matches;
      play.textContent = reducedMotion.matches ? "少動態：定格" : state.paused ? "播放" : "暫停";
    });
  }

  function cell(ctx,x,y,{positiveRight=false,sign=false,scale=1}={}) {
    const side = positiveRight ? 1 : -1;
    const [xp,xn] = [x+9*side*scale,x-9*side*scale];
    box(ctx,x-10*scale,y-5,20*scale,10,CARD,null,0);
    line(ctx,[[xp,y-17*scale],[xp,y+17*scale]],INK,3);
    line(ctx,[[xn,y-10*scale],[xn,y+10*scale]],INK,5*scale);
    if (sign) {
      label(ctx,"+",xp,y-23*scale,POS,18,"center");
      label(ctx,"−",xn,y-23*scale,NEG,18,"center");
    }
  }

  function bulb(ctx, x, y, lit, radius = 23) {
    if (lit) circle(ctx,x,y,radius+5,"#f6ebbd");
    circle(ctx,x,y,radius,lit ? "#fff2bd" : CARD,INK);
    ctx.beginPath();
    ctx.arc(x,y+4,radius*.56,Math.PI,Math.PI*2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function chargeDot(ctx,x,y,paint=SAFE) {
    circle(ctx,x,y,10,CARD,paint);
    label(ctx,"+",x,y+5,paint,16,"center",800);
  }

  const A1_POINTS = {X:[60,104],P:[235,104],Y:[185,193]};
  const a1Initial = () => ({ticks:6,a:"Y",b:"X",next:"a",time:0,paused:true});

  function a1View(state) {
    const dropA=state.ticks/2;
    const potentials={X:0,P:4,Y:4-dropA};
    const stage=stepIndex(state,4);
    const point=["X","P","Y","X"][stage];
    const energy=potentials[point];
    const supplied=stage ? 4 : 0;
    return {
      a:state.a,b:state.b,next:state.next,stage,point,potentials,dropA,dropB:potentials.Y,
      difference:potentials[state.a]-potentials[state.b],supplied,energy,converted:supplied-energy,
      status:"先選 "+state.a+"，再選 "+state.b+"。電勢差 "+voltage(potentials[state.a]-potentials[state.b])+"。",
    };
  }

  function a1Controls(state,ui,canvas,change) {
    function select(kind,value) {
      state[kind] = value;
      state.next = kind==="a" ? "b" : "a";
    }
    const levels=ui.row();
    ui.range(levels,"a1-drop","燈泡 A 的電壓",() => [.5,3.5,.5],() => state.ticks/2,
             value => { state.ticks=Math.round(value*2); state.time=0; },voltage);
    ui.button(levels,"a1-original","原圖 3＋1 V",() => { state.ticks=6; state.time=0; });
    const pairs=ui.row();
    const points=Object.keys(A1_POINTS).map(point=>[point,point]);
    ui.group(pairs,"a1-a","第一點",points,() => state.a,value=>select("a",value));
    ui.group(pairs,"a1-b","第二點",points,() => state.b,value=>select("b",value));
    stepControls(ui,ui.row(),state,"a1",()=>4,()=>Object.assign(state,a1Initial()));

    function hit(event) {
      const rect=canvas.getBoundingClientRect();
      const x=(event.clientX-rect.left)*WIDTH/rect.width;
      const y=(event.clientY-rect.top)*HEIGHT/rect.height;
      return Object.entries(A1_POINTS).find(([,p])=>Math.hypot(x-p[0],y-p[1])<=22)?.[0];
    }
    canvas.addEventListener("pointermove",event=>{canvas.style.cursor=hit(event) ? "pointer" : "";});
    canvas.addEventListener("pointerup",event=>{
      const point=hit(event);
      if (point) {
        select(state.next,point);
        change();
      }
    });
  }

  function drawPotential(ctx,state,view) {
    ctx.clearRect(0,0,WIDTH,HEIGHT);
    ctx.fillStyle="#fdfdf8";
    ctx.fillRect(0,0,WIDTH,HEIGHT);
    box(ctx,12,12,338,239,CARD);
    box(ctx,362,12,386,239,CARD);
    label(ctx,"追蹤 1 C",28,46,INK,22);
    label(ctx,"電勢階梯",379,46,INK,22);

    line(ctx,[[149,104],[60,104],[60,193],[95,193]],NEG,4);
    line(ctx,[[167,104],[311,104],[311,193],[266,193]],POS,4);
    line(ctx,[[112,193],[248,193]],SAFE,4);
    cell(ctx,158,104,{positiveRight:true,sign:true});
    bulb(ctx,251,193,true,19);
    bulb(ctx,110,193,true,19);
    label(ctx,"A",251,160,POS,20,"center");
    label(ctx,"B",110,160,NEG,20,"center");
    arrow(ctx,311,120,311,164,POS,2.8,9);
    arrow(ctx,152,193,139,193,SAFE,2.7,7);
    for (const [key,[x,y]] of Object.entries(A1_POINTS)) {
      const paint=key==="P" ? POS : key==="Y" ? SAFE : NEG;
      circle(ctx,x,y,6,view.a===key || view.b===key ? paint : CARD,paint);
      subLabel(ctx,"V_"+key,x,y+(key==="Y" ? 34 : -16),paint,19,"center");
    }
    const tokens=[[62,139],[234,124],[185,170],[61,211]];
    chargeDot(ctx,...tokens[view.stage]);

    const [x0,y0]=[412,211];
    const yAt = value => y0-value*30;
    const vy=yAt(view.potentials.Y);
    line(ctx,[[x0,62],[x0,y0],[722,y0]],MUTED,1.7);
    line(ctx,[[411,yAt(4)],[722,yAt(4)]],RULE,1.2);
    label(ctx,"電勢 / V",705,45,MUTED,17,"right");
    label(ctx,"4",404,yAt(4)+5,POS,16,"right");
    label(ctx,"0",404,y0+5,NEG,16,"right");
    line(ctx,[[x0,y0],[449,y0],[449,yAt(4)],[539,yAt(4)],[539,vy],[640,vy],[640,y0],[712,y0]],POS,3.1);
    label(ctx,view.potentials.Y.toFixed(1),596,vy-9,SAFE,16,"center");
    for (const [x,title] of [[448,"電池"],[540,"A"],[640,"B"],[707,"位置"]]) {
      label(ctx,title,x,236,MUTED,16,"center");
    }
    const marks=[[427,y0],[482,yAt(4)],[582,vy],[686,y0]];
    circle(ctx,...marks[view.stage],6,CARD,SAFE);

    box(ctx,12,263,736,78,"#eff5f3");
    const formula=view.a==="Y" && view.b==="X" ? "V_YX" : "V_ab";
    subLabel(ctx,formula+" = V_"+view.a+" − V_"+view.b,29,290,INK,22);
    label(ctx,voltage(view.difference),29,323,view.difference<0 ? NEG : SAFE,25);
    label(ctx,"第一點 "+view.a+"　第二點 "+view.b,180,320,MUTED,16);
    for (const [name,x,value] of [["E_供",397,view.supplied],["E_轉",501,view.converted],["E_餘",605,view.energy]]) {
      subLabel(ctx,name,x,287,MUTED,19);
      label(ctx,joules(value),x,321,SAFE,23);
    }
    const story=[
      "外電路的傳統電流由高電勢流向低電勢，Y 經 B 到 X。",
      "電池給 1 C 電荷 4 J 電勢能。",
      "經燈泡 A 轉換 "+joules(view.dropA)+"，電勢降至 "+voltage(view.potentials.Y)+"。",
      "經燈泡 B 再轉換 "+joules(view.dropB)+"，回到 0 V。",
    ][view.stage];
    caption(ctx,story);
  }

  const a2Initial = () => ({connection:"x",polarity:"normal"});
  const VOLTMETER_RANGE=10;
  const SERIES_CURRENT=6/(20+10+300000);
  const SERIES_DROP=300000*SERIES_CURRENT;
  const DIAL=[626,185];
  const needleAngle = fraction => Math.PI*(-.80+.60*fraction);

  function a2View(state) {
    const inSeries=state.connection==="series";
    const reversed=state.polarity==="reverse";
    const [high,low]={
      x:[6,2], y:[2,0], battery:[6,0], series:[6,6-SERIES_DROP],
    }[state.connection];
    const [red,black]=reversed ? [low,high] : [high,low];
    const difference=red-black;
    const amps=inSeries ? SERIES_CURRENT : .2;
    const reading=reversed ? "反接" : inSeries ? "約 6 V" : voltage(difference);
    return {
      ...state,inSeries,reversed,red,black,difference,amps,reading,
      drops:inSeries ? [20*amps,10*amps] : [4,2],
      needle:Math.max(-.14,Math.min(1,difference/VOLTMETER_RANGE)),
      status:(inSeries ? "錯誤串聯。燈泡不亮，電流近乎零。" : "伏特計並聯在選定的兩點。")+
             (reversed ? "極性反接，指針向左。" : "讀數 "+reading+"。"),
    };
  }

  function a2Controls(state,ui) {
    ui.group(ui.row(),"a2-connection","接法",[
      ["x","並聯燈泡 X"],["y","並聯燈泡 Y"],["battery","並聯電池組"],["series","錯誤串聯"],
    ],()=>state.connection,value=>{state.connection=value;});
    const polarity=ui.row();
    ui.group(polarity,"a2-polarity","極性",[["normal","正接（紅接高電勢）"],["reverse","反接"]],
             ()=>state.polarity,value=>{state.polarity=value;});
    ui.button(polarity,"a2-reset","重設",()=>Object.assign(state,a2Initial()));
  }

  function dialPoint(radius,fraction) {
    const angle=needleAngle(fraction);
    return [DIAL[0]+radius*Math.cos(angle),DIAL[1]+radius*Math.sin(angle)];
  }

  function dialArc(ctx,radius,first,last,color,width) {
    ctx.beginPath();
    ctx.arc(...DIAL,radius,needleAngle(first),needleAngle(last));
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.stroke();
  }

  function probe(ctx,x,y,red,captionY) {
    const color=red ? POS : INK;
    circle(ctx,x,y,5,color);
    label(ctx,red ? "+" : "−",x,captionY,color,18,"center");
  }

  function meterSymbol(ctx,x,y,radius=19) {
    circle(ctx,x,y,radius,CARD,INK);
    label(ctx,"V",x,y+7,INK,20,"center");
  }

  function drawVoltmeter(ctx,_,view) {
    frame(ctx,"6 V 電路","伏特計讀數");
    line(ctx,[[52,128],[451,128],[451,238],[52,238],[52,128]],view.inSeries ? MUTED : SAFE,3.2);
    cell(ctx,251,238,{sign:false});
    subLabel(ctx,"V_電池 = 6 V",251,278,INK,18,"center");

    const xLamp=view.inSeries ? 231 : 137;
    const yLamp=view.inSeries ? 360 : 349;
    bulb(ctx,xLamp,128,!view.inSeries);
    bulb(ctx,yLamp,128,!view.inSeries);
    for (const [index,x] of [xLamp,yLamp].entries()) {
      subLabel(ctx,index===0 ? "V_燈X" : "V_燈Y",x,179,INK,19,"center");
      label(ctx,view.inSeries ? "約 0 V" : voltage(view.drops[index]),x,205,SAFE,19,"center");
    }

    if (view.inSeries) {
      meterSymbol(ctx,119,128);
      probe(ctx,83,128,!view.reversed,112);
      probe(ctx,158,128,view.reversed,112);
    } else {
      const [left,right,at,wire]={
        x:[63,218,82,128], y:[274,433,82,128], battery:[100,410,311,238],
      }[view.connection];
      const mid=(left+right)/2;
      const rising=at<wire;
      const near=at+(rising ? -1 : 1)*10;
      line(ctx,[[left,wire],[left,at],[mid,at]],view.reversed ? INK : POS,2.7);
      line(ctx,[[mid,at],[right,at],[right,wire]],view.reversed ? POS : INK,2.7);
      meterSymbol(ctx,mid,at,17);
      probe(ctx,left,wire,!view.reversed,near);
      probe(ctx,right,wire,view.reversed,near);
    }

    dialArc(ctx,86,-.14,0,WARM_WASH,11);
    dialArc(ctx,86,0,1,GREEN_WASH,11);
    dialArc(ctx,86,-.14,1,"#809d98",1.2);
    for (let mark=0;mark<=20;mark++) {
      const fraction=mark/20;
      const major=mark%4===0;
      line(ctx,[dialPoint(major ? 74 : 81,fraction),dialPoint(89,fraction)],major ? INK : MUTED,major ? 1.8 : .9);
      if (major) {
        const [x,y]=dialPoint(104,fraction);
        label(ctx,String(mark/2),x,y+5,INK,16,"center");
      }
    }
    line(ctx,[DIAL,dialPoint(88,view.needle)],view.reversed ? POS : INK,3.4);
    circle(ctx,...DIAL,6,INK);
    metric(ctx,"V_錶",view.reading,222,view.reversed ? POS : SAFE);
    metric(ctx,"V_紅",view.inSeries ? (view.reversed ? "約 0 V" : "約 6 V") : voltage(view.red),259,POS);
    metric(ctx,"V_黑",view.inSeries ? (view.reversed ? "約 6 V" : "約 0 V") : voltage(view.black),291,INK);
    label(ctx,view.reversed ? "反接 · 指針抵反偏止擋" : "正接 · 紅端在較高電勢",
          525,319,view.reversed ? POS : MUTED,16);
    if (view.inSeries) {
      box(ctx,12,345,736,51,WARM_WASH,null,8);
      label(ctx,"伏特計內部電阻極大，串聯令電流近乎零，燈泡不亮。",26,366,POS,17);
      label(ctx,view.reversed ? "伏特計承受幾乎全部電壓，兩端電勢差量值約 6 V。"
                            : "幾乎全部電壓落在伏特計兩端，讀數約 6 V。",26,389,POS,17);
    } else {
      caption(ctx,view.reversed ? "極性反接。把紅端接回電勢較高的一端。"
                                : "伏特計跨兩個結點。紅端在較高電勢，黑端在較低電勢。",
              view.reversed ? POS : SAFE,view.reversed ? WARM_WASH : GREEN_WASH);
    }
  }

  const a3Initial=()=>({mode:"series",supply:6,first:4});

  function a3View(state) {
    const supply=state.supply/2;
    const first=state.mode==="parallel" ? supply : state.first/2;
    const branch=state.mode==="parallel" ? supply : supply-first;
    return {
      mode:state.mode,supply,first,branch,series:state.mode==="series",mixed:state.mode==="mixed",
      status:state.mode==="series" ? "串聯，兩段 "+voltage(first)+" 和 "+voltage(branch)+"。" :
                "兩條支路各 "+voltage(branch)+"，電源 "+voltage(supply)+"。",
    };
  }

  function a3Controls(state,ui) {
    const modes=ui.row();
    ui.group(modes,"a3-mode","電路",[["series","串聯"],["parallel","並聯"],["mixed","混聯（例題 4(c)）"]],
             ()=>state.mode,value=>{
               if (value==="mixed") Object.assign(state,a3Initial());
               state.mode=value;
             });
    ui.button(modes,"a3-reset","重設",()=>Object.assign(state,a3Initial()));
    const knobs=ui.row();
    ui.range(knobs,"a3-supply","電源",()=>[2,6,.5],()=>state.supply/2,value=>{
      state.supply=Math.round(value*2);
      state.first=Math.min(state.first,state.supply-1);
    },voltage);
    const drop=ui.row();
    ui.range(drop,"a3-first","首段／幹線",()=>[.5,(state.supply-1)/2,.5],()=>state.first/2,
             value=>{state.first=Math.round(value*2);},voltage);
    ui.observe(()=>{ drop.hidden=state.mode==="parallel"; });
  }

  function brackets(ctx,name,left,right,y,paint) {
    line(ctx,[[left,y+7],[left,y],[right,y],[right,y+7]],paint,1.7);
    subLabel(ctx,name,(left+right)/2,y-9,paint,19,"center");
  }

  function drawSeriesVoltage(ctx) {
    line(ctx,[[245,107],[61,107],[61,244],[160,244]],POS,4);
    line(ctx,[[181,244],[325,244]],SAFE,4);
    line(ctx,[[343,244],[451,244],[451,107],[263,107]],NEG,4);
    cell(ctx,254,107,{sign:true});
    bulb(ctx,171,244,true);
    bulb(ctx,334,244,true);
    brackets(ctx,"V_1",126,217,197,POS);
    brackets(ctx,"V_2",291,378,197,SAFE);
    circle(ctx,237,244,6,SAFE);
  }

  function drawParallelVoltage(ctx,mixed) {
    const [left,right,top,upper,lower]=[61,449,111,183,263];
    const inlet=mixed ? SAFE : POS;
    line(ctx,[[left,top],[left,lower]],inlet,4);
    line(ctx,[[right,top],[right,lower]],NEG,4);
    const source=mixed ? 339 : 253;
    line(ctx,[[left,top],[mixed ? 148 : source-9,top]],inlet,4);
    if (mixed) line(ctx,[[167,top],[source-9,top]],POS,4);
    line(ctx,[[source+9,top],[right,top]],NEG,4);
    cell(ctx,source,top,{sign:!mixed});
    if (mixed) {
      bulb(ctx,157,top,true,19);
      brackets(ctx,"V_6",left,right,74,SAFE);
    }
    line(ctx,[[left,upper],[243,upper]],inlet,4);
    line(ctx,[[263,upper],[right,upper]],NEG,4);
    bulb(ctx,253,upper,true,19);
    brackets(ctx,mixed ? "V_4" : "V_1",left+24,right-24,154,inlet);
    if (mixed) {
      line(ctx,[[left,lower],[168,lower]],inlet,4);
      line(ctx,[[187,lower],[318,lower]],MUTED,3);
      line(ctx,[[339,lower],[right,lower]],NEG,4);
      bulb(ctx,177,lower,true,19);
      bulb(ctx,329,lower,true,19);
      label(ctx,"內部電勢未指定",252,293,MUTED,16,"center");
      brackets(ctx,"V_5",left+24,right-24,234,inlet);
    } else {
      line(ctx,[[left,lower],[243,lower]],inlet,4);
      line(ctx,[[263,lower],[right,lower]],NEG,4);
      bulb(ctx,253,lower,true,19);
      brackets(ctx,"V_2",left+24,right-24,234,inlet);
    }
    for (const y of [upper,lower]) {
      circle(ctx,left,y,5,inlet);
      circle(ctx,right,y,5,NEG);
    }
  }

  function drawConservation(ctx,_,view) {
    frame(ctx,view.series ? "串聯 · 一條通路" : view.mixed ? "混聯 · 幹線與支路" : "並聯 · 共用電源兩端",
          "電壓讀數");
    if (view.series) drawSeriesVoltage(ctx);
    else drawParallelVoltage(ctx,view.mixed);
    metric(ctx,"ε",voltage(view.supply),94,POS);
    if (view.mixed) {
      metric(ctx,"V_幹",voltage(view.first),128,POS);
      metric(ctx,"V_4",voltage(view.branch),165,SAFE);
      metric(ctx,"V_5",voltage(view.branch),202,SAFE);
      metric(ctx,"V_6",voltage(view.branch),239,SAFE);
      metric(ctx,"V_支",voltage(view.branch),276,SAFE);
      subLabel(ctx,"ε = V_幹 + V_支",525,315,INK,18);
    } else {
      metric(ctx,"V_1",voltage(view.first),148,POS);
      metric(ctx,"V_2",voltage(view.branch),201,SAFE);
      subLabel(ctx,view.series ? "ε = V_1 + V_2" : "ε = V_1 = V_2",525,271,INK,22);
    }
    box(ctx,12,350,736,44,"#eff5f3",null,7);
    for(const [x,color,title,reading] of [
      [28,POS,"高電勢",voltage(view.supply)], [271,SAFE,"中間電勢",view.mode==="parallel" ? "—" : voltage(view.branch)],
      [542,NEG,"參考點","0.0 V"],
    ]) {
      circle(ctx,x+5,372,5,color);
      label(ctx,title+" "+reading,x+18,379,color,18);
    }
  }

  const a4Initial=()=>({mode:"series",series:2,parallel:2,time:0,paused:true});
  const cellCount=state=>state.mode==="mismatch" ? 2 : state[state.mode];
  const cellSteps=state=>state.mode==="series" ? cellCount(state)+2 : 4;

  function a4View(state) {
    const count=cellCount(state);
    const stage=stepIndex(state,cellSteps(state));
    const mismatched=state.mode==="mismatch";
    const series=state.mode==="series";
    const perLoop=mismatched ? null : series ? count : 1;
    const emf=perLoop===null ? null : perLoop*1.5;
    const passed=mismatched ? null : series ? Math.min(count,stage) : stage ? 1 : 0;
    return {
      mode:state.mode,count,stage,perLoop,emf,passed,
      status:mismatched ? "異壓並聯。共同支路內可能有環流。" : "每圈經過 "+perLoop+" 顆，總電動勢 "+voltage(emf)+"。",
    };
  }

  function a4Controls(state,ui) {
    const modes=ui.row();
    ui.group(modes,"a4-mode","接法",[["series","串聯"],["parallel","並聯"],["mismatch","異壓並聯警示"]],
      ()=>state.mode,value=>{state.mode=value;state.time=0;});
    const cells=ui.row();
    function setup(mode,count) {
      state.mode=mode;
      state[mode]=count;
      state.time=0;
    }
    ui.button(cells,"a4-example-series","快測 4 Q4(a) 六串",()=>setup("series",6));
    ui.button(cells,"a4-example-parallel","Q4(b) 三並",()=>setup("parallel",3));
    const quantity=ui.row();
    ui.range(quantity,"a4-count","電池顆數",()=>[1,state.mode==="series" ? 6 : 4,1],
       ()=>cellCount(state),value=>{state[state.mode]=value;state.time=0;},value=>value+" 顆");
    ui.observe(()=>{quantity.hidden=state.mode==="mismatch";});
    stepControls(ui,modes,state,"a4",()=>cellSteps(state),()=>Object.assign(state,a4Initial()));
  }

  function drawCellSeries(ctx,view) {
    const first=62,last=449,top=137,bottom=279;
    line(ctx,[[first,top],[last,top],[last,bottom],[first,bottom],[first,top]],SAFE,3.5);
    const pitch=(last-first)/(view.count+1);
    for(let index=1;index<=view.count;index++) {
      const x=first+pitch*index;
      cell(ctx,x,top,{positiveRight:true,sign:true,scale:.83});
      label(ctx,String(index),x,top+43,MUTED,17,"center");
    }
    bulb(ctx,254,bottom,true);
    arrow(ctx,349,bottom,307,bottom,POS);
    const x=view.stage ? first+pitch*view.passed+22 : first;
    const position=view.stage>view.count ? [181,bottom] : [x,top+22];
    chargeDot(ctx,...position);
  }

  function drawCellParallel(ctx,view) {
    const first=68,last=439,center=253,bottom=303;
    const rows=Array.from({length:view.count},(_,n)=>164+(n-(view.count-1)/2)*48);
    line(ctx,[[first,rows[0]],[first,bottom],[last,bottom],[last,rows[0]]],SAFE,3.5);
    for (const [index,y] of rows.entries()) {
      line(ctx,[[first,y],[last,y]],index===0 ? SAFE : MUTED,index===0 ? 4 : 2.5);
      cell(ctx,center,y,{positiveRight:false,scale:.76,sign:index===0});
    }
    bulb(ctx,center,bottom,true,19);
    arrow(ctx,133,bottom,176,bottom,POS);
    const pos=[[420,rows[0]-14],[210,rows[0]-14],[first,272],[340,bottom]][view.stage];
    chargeDot(ctx,...pos);
  }

  function drawCirculation(ctx,view) {
    const [left,right,top,bottom]=[73,435,132,246];
    line(ctx,[[left,top],[right,top],[right,bottom],[left,bottom],[left,top]],POS,3.2);
    cell(ctx,253,top,{sign:true});
    cell(ctx,253,bottom,{sign:true});
    subLabel(ctx,"ε_1 = 3.0 V",352,top-22,POS,22,"center");
    subLabel(ctx,"ε_2 = 1.5 V",352,bottom-22,POS,22,"center");
    arrow(ctx,196,top,130,top,POS);
    arrow(ctx,133,bottom,198,bottom,POS);
    arrow(ctx,left,168,left,216,POS);
    arrow(ctx,right,221,right,162,POS);
    const pos=[[155,top],[left,189],[309,bottom],[right,179]][view.stage];
    chargeDot(ctx,...pos,POS);
  }

  function drawBatteries(ctx,_,view) {
    const bad=view.mode==="mismatch";
    frame(ctx,bad ? "異壓並聯 · 內部環流" : "1 C 的單圈路徑","電池組");
    if (bad) {
      drawCirculation(ctx,view);
      label(ctx,"異壓並聯",525,102,POS,24);
      metric(ctx,"ε_1","3.0 V",147,POS);
      metric(ctx,"ε_2","1.5 V",192,POS);
      metric(ctx,"ε_總","—",238,POS);
      label(ctx,"共同支路可能有環流",525,292,POS,17);
      caption(ctx,"同向但電動勢不同，可在兩個電池支路內形成環流。",POS,WARM_WASH);
      return;
    }
    if(view.mode==="series") drawCellSeries(ctx,view);
    else drawCellParallel(ctx,view);
    metric(ctx,"ε_單","1.5 V",104,POS);
    metric(ctx,"每圈通過",view.perLoop+" 顆",151,INK);
    metric(ctx,"已經過",view.passed+" 顆",197,INK);
    metric(ctx,"ε_總",voltage(view.emf),247,SAFE);
    label(ctx,(view.perLoop===1 ? "1 × 1.5" : view.perLoop+" × 1.5")+" = "+voltage(view.emf),525,302,SAFE,19);
    caption(ctx,view.mode==="series" ? "同向串聯，1 C 依次從每顆電池獲得能量。"
                                       : "同電動勢、同方向並聯。每圈經過其中一顆。");
  }

  const MODELS = {
    a1:{init:a1Initial,controls:a1Controls,view:a1View,draw:drawPotential,animated:true},
    a2:{init:a2Initial,controls:a2Controls,view:a2View,draw:drawVoltmeter,animated:false},
    a3:{init:a3Initial,controls:a3Controls,view:a3View,draw:drawConservation,animated:false},
    a4:{init:a4Initial,controls:a4Controls,view:a4View,draw:drawBatteries,animated:true},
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
      spec.controls(state, ui, context.canvas, change);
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
                 elapsed:active.state.time ?? null, paused:Boolean(active.state.paused), reduced:reducedMotion.matches };
      },
    };
  }

  window.OxfordMotion = {mount};
})();
