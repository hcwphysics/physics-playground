(() => {
  "use strict";

  const W = 760, H = 406, TAU = Math.PI * 2, g = 9.81;
  const rotorDropLimit = 70, riderFoot = 23;
  const ink = "#15283b", blue = "#175e7a", warm = "#973f2e",
    teal = "#17685e", muted = "#536a75", rule = "#cbd4d0";
  const font = '"Noto Sans HK","Microsoft JhengHei","PingFang HK",system-ui,sans-serif';
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const rad = degrees => degrees * Math.PI / 180;
  const deg = radians => radians * 180 / Math.PI;
  const at = (x, y, radius, angle) => [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];

  function line(ctx, x, y, ex, ey, color = ink, width = 2, dashed = false) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dashed ? [7, 5] : []);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function arrow(ctx, x, y, ex, ey, color = ink, dashed = false) {
    const distance = Math.hypot(ex - x, ey - y);
    if (distance < 2) return;
    const a = Math.atan2(ey - y, ex - x);
    const tip = Math.min(13, distance * .38);
    const [ax, ay] = at(ex, ey, tip, a + Math.PI - .47);
    const [bx, by] = at(ex, ey, tip, a + Math.PI + .47);
    line(ctx, x, y, ex, ey, color, dashed ? 3 : 4, dashed);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.closePath();
    ctx.fill();
  }

  function text(ctx, value, x, y, color = ink, size = 23, alignment = "left", weight = 680) {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.textAlign = alignment;
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, y);
  }

  function shape(ctx, x, y, width, height, radius = 8, fill = "#edf3f0", stroke = rule) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function ellipse(ctx, x, y, rx, ry, stroke = teal, width = 2, dashed = false, fill = "") {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.setLineDash(dashed ? [5, 6] : []);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function dot(ctx, x, y, radius = 7, fill = ink) {
    ellipse(ctx, x, y, radius, radius, null, 0, false, fill);
  }

  function arc(ctx, x, y, radius, start, end, color = muted) {
    ctx.beginPath();
    ctx.arc(x, y, radius, start, end);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function car(ctx, x, y, heading, size = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    ctx.scale(size, size);
    shape(ctx,-20,-13,40,26,7,"#b1563d","#693728");
    shape(ctx,-8,-9,18,18,3,"#e9f1ee","#754438");
    line(ctx,6,-9,6,9,"#754438",1.5);
    dot(ctx,17,-7,2,"#ffdd7b");
    dot(ctx,17,7,2,"#ffdd7b");
    ctx.restore();
  }

  function plane(ctx, x, y, heading) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(heading);
    ctx.beginPath();
    ctx.moveTo(25,0);
    for (const [px,py] of [[12,-4],[0,-5],[-13,-18],[-19,-18],[-14,-5],[-23,-4],[-23,4],[-14,5],[-19,18],[-13,18],[0,5],[12,4]]) ctx.lineTo(px,py);
    ctx.closePath();
    ctx.fillStyle="#2b647a";
    ctx.fill();
    ctx.restore();
  }

  function polarTrack(ctx, x, y, radius, phase, object, {road = false, vector = true, label = false} = {}) {
    if (road) ellipse(ctx,x,y,radius,radius,"#dfe6e0",35);
    ellipse(ctx,x,y,radius,radius,teal,2,true);
    const [px,py] = at(x,y,radius,phase);
    line(ctx,x,y,px,py,rule,1.7,true);
    dot(ctx,x,y,4,teal);
    if (label) text(ctx,"圓心",x,y+20,muted,19,"center");
    object(ctx,px,py,phase+Math.PI/2);
    if (vector) {
      const [vx,vy] = at(px,py,51,phase+Math.PI/2);
      arrow(ctx,px,py,vx,vy,teal);
      text(ctx,"v",vx,clamp(vy-15,28,380),teal,22,"center");
    }
    return [px,py];
  }

  function labelPanel(ctx, x, y, width, title, detail, color=ink) {
    shape(ctx,x,y,width,61,7,"#eef4ef");
    text(ctx,title,x+11,y+17,muted,17);
    text(ctx,detail,x+11,y+41,color,23);
  }

  function bar(ctx, name, value, limit, x, y, width, color, shown = Math.round(value)+" N") {
    text(ctx,name,x,y,ink,18);
    text(ctx,shown,x+width,y,color,19,"right");
    shape(ctx,x,y+14,width,11,5,"#e0e8e4",null);
    if (value > 0) shape(ctx,x,y+14,Math.max(2,width*clamp(value/limit,0,1)),11,5,color,null);
  }

  function forceBox(ctx, x, y, {top="法向力 R", across="側向摩擦力 f", down="重量 mg", horiz=93, vert=87, up=vert, showX=true, showY=true} = {}) {
    shape(ctx,x-36,y-23,72,46,6,"#dce9e7","#9db5b4");
    if (showY) {
      arrow(ctx,x,y,x,y-up);
      arrow(ctx,x,y,x,y+vert);
      text(ctx,top,x+12,y-up-12,blue,21);
      text(ctx,down,x+12,y+vert+15,blue,21);
    }
    if (showX) {
      arrow(ctx,x,y,x-horiz,y);
      text(ctx,across,x-horiz-6,y-18,warm,21,"right");
    }
    dot(ctx,x,y,4);
  }

  const bankTheta = Math.atan(20 ** 2 / (g * 580));
  function bankForces(speed) {
    const required = 1500 * speed ** 2 / 580;
    const mg = 1500 * g;
    const normal = required*Math.sin(bankTheta)+mg*Math.cos(bankTheta);
    const friction = speed === 20 ? 0 : required*Math.cos(bankTheta)-mg*Math.sin(bankTheta);
    return {required, normal, friction, normalX: normal*Math.sin(bankTheta)};
  }

  function tiltedForces(ctx, x, y, angle, symbol, opts = {}) {
    const {height = 110, friction = 0, showX = true, showY = true, face = "road", label = true} = opts;
    const dx = -Math.sin(angle)*height, dy = -Math.cos(angle)*height;
    if (face === "road") line(ctx,x-125,y+Math.tan(angle)*125+13,x+125,y-Math.tan(angle)*125+13,"#9eaca7",3);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(-angle);
    if (face === "wing") {
      shape(ctx,-74,-5,148,10,3,"#aac3c8");
      ellipse(ctx,0,0,21,12,muted,1.5,false,"#dae8e9");
    } else {
      shape(ctx,-28,-17,56,28,5,"#dce9e7","#9db5b4");
    }
    ctx.restore();
    const mgLength = height*Math.cos(angle);
    if (showX && Math.abs(dx)>3) {
      arrow(ctx,x,y,x+dx,y,warm,true);
      text(ctx,symbol+" sin θ",x+dx-8,y-13,warm,19,"right");
    }
    if (showY) {
      arrow(ctx,x,y,x,y+dy,blue,true);
      text(ctx,symbol+" cos θ",x+12,y+dy+12,blue,19);
    }
    arrow(ctx,x,y,x+dx,y+dy);
    arrow(ctx,x,y,x,y+mgLength);
    const fullName = symbol === "R" ? "法向力 R" : "升力 L";
    text(ctx,label ? fullName : symbol,x+dx-9,y+dy-13,ink,22,"right");
    text(ctx,label ? "重量 mg" : "mg",x+11,y+mgLength+13,blue,20);
    if (angle > .01) {
      arc(ctx,x,y,34,-Math.PI/2-angle,-Math.PI/2,muted);
      text(ctx,"θ",x-26,y-42,muted,20,"center");
    }
    if (friction) {
      const fx = -Math.sign(friction)*Math.cos(angle)*(Math.abs(friction)+30);
      const fy = Math.sign(friction)*Math.sin(angle)*(Math.abs(friction)+30);
      arrow(ctx,x,y,x+fx,y+fy);
      text(ctx,label ? "摩擦力 f" : "f",x+fx+Math.sign(fx)*8,y+fy+20,warm,20,friction>0?"right":"left");
    }
    dot(ctx,x,y,4);
  }

  function drawFlat(ctx,s) {
    if (["flat-force","quiz-flat","method"].includes(s.key)) {
      text(ctx,"水平路面 · 車尾隔離體圖",380,34,ink,27,"center");
      line(ctx,160,242,600,242,rule,3);
      const teaching = s.figure.closest("section").id==="h03-v00";
      forceBox(ctx,418,212,{horiz:124,vert:110,showY:!teaching || s.step>=1,showX:!teaching || s.step>=2,
        across:s.key==="quiz-flat"?"f":"側向摩擦力 f",top:s.key==="quiz-flat"?"R":"法向力 R",down:s.key==="quiz-flat"?"mg":"重量 mg"});
      text(ctx,"← 圓心方向",169,339,teal,22,"center");
      if (s.key==="method") text(ctx,"水平向內　｜　垂直向上",468,363,muted,21,"center");
      return;
    }
    const lab = s.key === "flat-lab";
    const cx = 190, cy = 211, radius = lab ? 78+(s.radius-10)*.68 : 120;
    text(ctx,"俯視 · 彎道",190,27,ink,23,"center");
    if (s.clip === "skid") {
      ellipse(ctx,cx,cy,radius,radius,"#dfe6e0",35);
      ellipse(ctx,cx,cy,radius,radius,teal,2,true);
      const a=s.frozen, [px,py]=at(cx,cy,radius,a), run=clamp(s.elapsed/2.3,0,1)*92;
      const [vx,vy]=at(px,py,run,a+Math.PI/2);
      const [ex,ey]=at(vx,vy,run**2/400,a+Math.PI);
      const [mx,my]=at(px,py,run*.52,a+Math.PI/2);
      ctx.beginPath(); ctx.moveTo(px,py); ctx.quadraticCurveTo(mx,my,ex,ey);
      ctx.strokeStyle=warm; ctx.lineWidth=3; ctx.stroke();
      car(ctx,ex,ey,a+Math.PI/2+.13);
      text(ctx,"摩擦力不足 · 打滑路徑示意",190,383,warm,18,"center");
    } else {
      polarTrack(ctx,cx,cy,radius,s.phase,car,{road:true,label:true});
      text(ctx,lab ? "半徑 r = "+s.radius+" m" : "沿圓形路徑移動",190,383,muted,21,"center");
    }
    if (lab) {
      const needed=800*s.speed**2/s.radius;
      const max=Math.max(6000,Math.ceil(needed/1000)*1000);
      text(ctx,"車尾隔離體圖",566,26,ink,22,"center");
      forceBox(ctx,593,135,{horiz:64*Math.min(needed,5500)/5500+12,vert:54,across:needed>5500?"摩擦力上限":"側向摩擦力 f"});
      bar(ctx,"所需向心力",needed,max,408,255,314,warm);
      bar(ctx,"最大側向摩擦力",5500,max,408,308,314,blue);
      text(ctx,"共用刻度：0–"+max+" N",408,359,muted,18);
    } else {
      text(ctx,"線速度 v",415,168,teal,30);
      text(ctx,"沿當前位置的切線",415,211,ink,24);
      text(ctx,"淨力一直指向圓心",415,257,ink,24);
    }
  }

  function drawMicrowave(ctx,s) {
    shape(ctx,51,52,450,308,18,"#e4ece8","#7a9891");
    shape(ctx,73,69,370,267,11,"#f4f7f2","#95aba4");
    shape(ctx,455,97,27,55,4,"#496976",null);
    for (let i=0;i<4;i++) dot(ctx,469,185+i*30,6,muted);
    text(ctx,"轉盤俯視",239,26,ink,25,"center");
    const cx=255, cy=202, rad=84;
    ellipse(ctx,cx,cy,107,107,blue,2,false,"#e7f2f2");
    ellipse(ctx,cx,cy,rad,rad,teal,2,true);
    dot(ctx,cx,cy,4,teal);
    const playing = s.clip === "bowl";
    const a = playing ? s.frozen : s.phase;
    const [startX,startY] = at(cx,cy,rad,a);
    const progress = playing ? clamp(s.elapsed/2.9,0,1) : 0;
    const frac = 2*progress-progress**2;
    const [px,py] = at(startX,startY,frac*57,a+Math.PI/2);
    if (playing) {
      const [ex,ey]=at(startX,startY,57,a+Math.PI/2);
      arrow(ctx,startX,startY,ex,ey,teal,true);
      text(ctx,"2 cm（放大示意）",244,383,teal,21,"center");
    } else {
      line(ctx,cx,cy,px,py,teal,2,true);
      text(ctx,"10 cm",250,383,teal,20,"center");
    }
    ellipse(ctx,px,py,19,19,"#8b693c",1.7,false,"#e8bc72");
    ellipse(ctx,px,py,13,13,"#dbc199",1,false,"#ffebbe");
    const revealRiceForces = s.key === "microwave" && s.step===1;
    const showForce = s.key === "microwave-stop" || revealRiceForces;
    if (showForce && progress<1) {
      const [ex,ey]=playing ? at(px,py,60,a-Math.PI/2) : at(px,py,64,a+Math.PI);
      arrow(ctx,px,py,ex,ey);
      text(ctx,"f",ex,ey-11,warm,24,"center");
    }
    if (s.key==="microwave-stop") {
      text(ctx,playing?"停轉後 · 動摩擦":"轉動時 · 靜摩擦",535,99,ink,22);
      text(ctx,playing?"反切線方向":"指向圓心",535,142,warm,24);
      text(ctx,playing?"減速至靜止":"0.25 圈每秒",535,182,muted,21);
      if (playing) {
        labelPanel(ctx,526,206,209,"滑行距離",(2*frac).toFixed(2)+" cm",teal);
        labelPanel(ctx,526,279,209,"瞬時速率",(.05*Math.PI*(1-progress)).toFixed(3)+" m s⁻¹",teal);
      }
    } else if (revealRiceForces) {
      text(ctx,"側面隔離體圖",614,75,ink,21,"center");
      forceBox(ctx,630,202,{vert:67,horiz:63,across:"f"});
    } else {
      text(ctx,s.step>=3?"加速度向內":"觀察碗子的軌跡",535,141,ink,23);
      text(ctx,"沿水平圓形路徑",535,188,teal,20);
    }
  }

  function drawFlight(ctx,s) {
    const twin=s.key==="flight-intro";
    const motion=twin || s.key==="flight";
    const angle=s.key==="flight-example"?rad(5):s.key==="flight-practice"?rad(20):rad(24);
    const x=s.components && s.shownX, y=s.components && s.shownY;
    if (twin) {
      shape(ctx,22,21,350,364,10,"#f1f5f2");
      shape(ctx,388,21,350,364,10,"#f1f5f2");
      text(ctx,"機翼水平 · 直線",197,47,ink,24,"center");
      text(ctx,"機身傾斜 · 彎道",563,47,ink,24,"center");
      ctx.save(); ctx.beginPath(); ctx.rect(37,74,309,124); ctx.clip();
      line(ctx,41,135,351,135,teal,2,true);
      plane(ctx,30+(s.time*100)%353,135,0);
      ctx.restore();
      polarTrack(ctx,563,130,57,s.phase,plane,{vector:false});
      tiltedForces(ctx,207,268,0,"L",{height:65,showX:false,showY:false,face:"wing",label:false});
      tiltedForces(ctx,576,268,angle,"L",{height:70,showX:x,showY:false,face:"wing",label:false});
      return;
    }
    if (motion) {
      text(ctx,"俯視 · 水平圓形路徑",205,44,ink,24,"center");
      polarTrack(ctx,202,217,104,s.phase,plane,{label:true});
      text(ctx,"正面 · 升力垂直於機翼",549,44,ink,23,"center");
      tiltedForces(ctx,572,211,angle,"L",{height:115,showX:x,showY:y,face:"wing"});
    } else {
      text(ctx,"隔離體圖 · 以垂直線量度 θ",379,35,ink,25,"center");
      tiltedForces(ctx,420,204,angle,"L",{height:122,showX:x,showY:y,face:"wing"});
      text(ctx,"← 圓心方向",113,353,teal,22);
    }
  }

  function drawBank(ctx,s) {
    const lab=s.key==="bank-lab";
    const quiz=s.key==="quiz-bank";
    const ideal=s.key==="bank-ideal";
    const enlarged=lab || s.key==="bank-force" || ideal;
    const angle=s.key==="bank-practice"?rad(30):rad(24);
    const speed=s.bank;
    const numbers=bankForces(speed);
    const isPredicting=lab && (s.step===1 || s.step===3);
    if (lab) {
      text(ctx,"← 圓心方向",24,24,teal,20);
      text(ctx,"實際傾角 "+deg(bankTheta).toFixed(2)+"°",195,342,ink,20,"center");
      text(ctx,"橫切面 · 傾角經視覺放大",195,373,muted,19,"center");
      tiltedForces(ctx,205,186,angle,"R",{height:102,friction:isPredicting ? 0 : numbers.friction/10,showX:s.components,showY:s.components});
      text(ctx,"俯視 · "+speed+" m s⁻¹",565,25,ink,23,"center");
      polarTrack(ctx,568,115,56,s.phase,car,{road:true,vector:false});
      bar(ctx,"法向力水平分量 R sin θ",numbers.normalX,1600,430,211,294,warm);
      bar(ctx,"所需向心力",numbers.required,1600,430,263,294,warm);
      text(ctx,"共用水平力刻度：0–1600 N",430,308,muted,17);
      const label=speed===16?"約 372 N 向外":speed===24?"約 454 N 向內":"0 N";
      text(ctx,isPredicting?"先判斷哪方向有滑動趨勢":"側向摩擦力 f　"+label,424,351,warm,18);
      return;
    }
    const x=s.components && s.shownX, y=s.components && s.shownY;
    text(ctx,"← 圓心方向",90,48,teal,22);
    tiltedForces(ctx,422,203,angle,"R",{height:119,friction:quiz?-45:0,showX:x,showY:y,label:!quiz});
    text(ctx,ideal?"理想情況 · 側向摩擦力 f = 0":"傾斜路面橫切面",380,351,ink,23,"center");
    if (enlarged) text(ctx,"傾角經視覺放大",380,381,muted,18,"center");
  }

  function drawAxes(ctx,s) {
    shape(ctx,22,21,350,364,10,"#f1f5f2");
    shape(ctx,388,21,350,364,10,"#f1f5f2");
    for (const [i,center] of [197,563].entries()) {
      text(ctx,i?"在傾斜路面轉彎":"沿斜坡滑落",center,54,ink,23,"center");
      line(ctx,center-131,256,center+131,148,muted,3);
      car(ctx,center,190,-.39,1.3);
      if (s.step>=1) {
        const apexX=center-26, apexY=180;
        const alpha = .75 + .25*Math.cos(s.time*2.3);
        ctx.save(); ctx.globalAlpha=alpha;
        arrow(ctx,apexX,apexY,apexX-83,apexY+(i?0:35),teal);
        text(ctx,"加速度 a",apexX-57,apexY-22,teal,21,"center");
        ctx.restore();
      }
      if (s.step>=2 && s.components) {
        line(ctx,center-61,288+(i?0:15),center+65,288-(i?0:36),warm,3,true);
        line(ctx,center,287,center-(i?0:32),215,blue,3,true);
        text(ctx,i?"水平／垂直":"平行／垂直於斜面",center,342,ink,20,"center");
      }
    }
  }

  function drawTriangles(ctx,s) {
    const a=rad(26), fast=s.step<2;
    text(ctx,"法向力 R",198,45,ink,28,"center");
    text(ctx,"摩擦力 f",559,45,ink,28,"center");
    const x=241,y=268, dy=151, dx=dy*Math.tan(a);
    arrow(ctx,x,y,x-dx,y-dy);
    arrow(ctx,x,y,x-dx,y,warm,true);
    arrow(ctx,x-dx,y,x-dx,y-dy,blue,true);
    arc(ctx,x,y,45,-Math.PI/2-a,-Math.PI/2);
    line(ctx,x,y,x,y-dy,muted,1.5,true);
    text(ctx,"θ",x-27,y-58,ink,24);
    text(ctx,"R sin θ",190,306,warm,23,"center");
    text(ctx,"R cos θ",135,178,blue,23,"right");
    const fx=fast?650:471, fy=fast?155:245, hs=fast?-167:167, vs=-hs*Math.tan(a);
    arrow(ctx,fx,fy,fx+hs,fy+vs);
    arrow(ctx,fx,fy,fx+hs,fy,warm,true);
    arrow(ctx,fx+hs,fy,fx+hs,fy+vs,blue,true);
    if (fast) arc(ctx,fx,fy,48,Math.PI-a,Math.PI);
    else arc(ctx,fx,fy,48,-a,0);
    text(ctx,"θ",fx+Math.sign(hs)*63,fy+Math.sign(vs)*24,ink,21,"center");
    text(ctx,"f cos θ",fx+hs/2,fy+Math.sign(vs)*-24,warm,23,"center");
    text(ctx,"f sin θ",fx+hs+(fast?-10:10),fy+vs/2,blue,23,fast?"right":"left");
    text(ctx,fast?"過快：沿坡向下":"過慢：沿坡向上",560,326,ink,23,"center");
    text(ctx,"← 水平向內",380,371,teal,22,"center");
  }

  function rider(ctx,x,y,size=1) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(size,size);
    dot(ctx,0,-49,11,"#d89663");
    shape(ctx,-13,-36,26,36,6,"#457d83",ink);
    line(ctx,-6,-1,-9,riderFoot,ink,5);
    line(ctx,7,-1,10,riderFoot,ink,5);
    line(ctx,-10,-28,-20,-7,ink,4);
    line(ctx,10,-28,20,-7,ink,4);
    ctx.restore();
  }

  function rotorOmega(s) {
    if (s.key!=="rotor-once") return s.omega;
    if (!s.stage) return 0;
    if (s.stage===1) return 3.7*clamp(s.elapsed/2.3,0,1);
    return 3.7;
  }

  function rotorFloor(s) {
    if (s.key!=="rotor-once") return 1;
    if (s.stage<=2) return 0;
    if (s.stage===3) return clamp(s.elapsed/2.1,0,1);
    return 1;
  }

  function drawRotor(ctx,s) {
    if (s.key==="quiz-rotor") {
      text(ctx,"隔離體圖 · 旋轉箱",380,36,ink,27,"center");
      forceBox(ctx,405,200,{across:"R",top:"f",down:"mg",horiz:121,vert:112});
      text(ctx,"← 圓心方向",144,350,teal,22);
      return;
    }
    const cx=210, rx=153, ry=48, yFloor=277+80*rotorFloor(s);
    const [px,py]=at(cx,216,rx-23,s.phase);
    const riderScale=1.25;
    const floorAtRider=yFloor+(py-216)*ry/rx;
    const yPerson=s.key==="rotor-limit"
      ? floorAtRider-riderFoot*riderScale-(rotorDropLimit-s.drop)
      : 237+(py-216)*.27;
    text(ctx,"旋轉箱 · 剖面",210,30,ink,25,"center");
    shape(ctx,57,101,306,249,13,"#e9f0ed",rule);
    ellipse(ctx,cx,101,rx,ry,"#577982",2.5);
    ellipse(ctx,cx,yFloor,rx,ry,"#658188",2,false,"#b9cecc");
    line(ctx,57,101,57,348,"#577982",3);
    line(ctx,363,101,363,348,"#577982",3);
    ellipse(ctx,cx,214,rx-23,36,teal,2,true);
    rider(ctx,px,yPerson,riderScale);
    text(ctx,"地板",69,clamp(yFloor+25,280,389),muted,20);
    const w=rotorOmega(s), normal=60*2*w*w, maxF=.5*normal, mg=60*g;
    if (s.key==="rotor-once") {
      const state=s.stage===0?"開始前":s.stage<=2?"① 加速，法向力增大":s.stage<=4?"② 地板下降":"③ 離地，穩定旋轉";
      text(ctx,state,422,75,ink,25);
      labelPanel(ctx,420,110,290,"示範角速率",w.toFixed(2)+" rad s⁻¹",teal);
      labelPanel(ctx,420,183,290,"徑向法向力",Math.round(normal)+" N",warm);
      if (s.stage>=4) text(ctx,"牆壁的摩擦力向上",422,293,blue,23);
      return;
    }
    const safe=maxF>=mg;
    text(ctx,s.key==="rotor-limit"?"示範 · m = 60 kg，r = 2.0 m，μₛ = 0.50":"參加者隔離體圖",403,30,ink,19);
    forceBox(ctx,595,143,{horiz:96,vert:63,up:63*Math.min(1,maxF/mg),
      top:safe?"摩擦力 f":"摩擦力不足",across:"法向力 R"});
    if (s.key==="rotor-limit") {
      bar(ctx,"最大靜摩擦力",maxF,1300,423,264,283,blue);
      bar(ctx,"重量",mg,1300,423,315,283,warm);
      text(ctx,safe?"摩擦力足以平衡重量":"低於臨界轉速 · 滑落示意",423,368,safe?teal:warm,19);
    } else {
      text(ctx,"← 向內 · R 提供向心力",414,286,warm,22);
      text(ctx,"↑ 向上 · f 抵銷重量",414,330,blue,22);
    }
  }

  function conePose(ctx,{x,top,L,theta,phase,scale=300,label=true,object="ball"}) {
    const radius=L*Math.sin(theta)*scale;
    const height=L*Math.cos(theta)*scale;
    const y=top+height;
    const flat=.31;
    const bx=x+Math.cos(phase)*radius;
    const by=y+Math.sin(phase)*radius*flat;
    line(ctx,x,top,x,y,muted,1.7,true);
    ellipse(ctx,x,y,radius,radius*flat,teal,2.2,true);
    dot(ctx,x,top,6,ink);
    line(ctx,x,top,bx,by,ink,3);
    if (object==="plane") plane(ctx,bx,by,phase+Math.PI/2);
    else dot(ctx,bx,by,14,"#37796f");
    if (label) {
      text(ctx,"固定點",x+14,top-12,ink,20);
      text(ctx,"L",x+(bx-x)*.58+12,top+(by-top)*.46,ink,24);
      text(ctx,"θ",x+(bx<x?-21:18),top+40,muted,24,"center");
      line(ctx,x,y,x+radius,y,rule,2,true);
      text(ctx,"r",x+radius*.65,y+23,teal,23);
    }
    return {bx,by,y,radius};
  }

  function coneForces(ctx,x,y,angle,vertical,{showX=true,showY=true, shortNames=false}={}) {
    const horiz=vertical*Math.tan(angle);
    if (showX) {
      arrow(ctx,x,y,x-horiz,y,warm,true);
      if (shortNames) {
        text(ctx,"T sin θ",x-horiz/2,y+vertical+13,warm,19,"center");
      } else {
        text(ctx,"T sin θ",x-horiz-11,y+8,warm,19,"right");
      }
    }
    if (showY) {
      arrow(ctx,x,y,x,y-vertical,blue,true);
      if (shortNames) {
        text(ctx,"T cos θ",x,y-vertical-39,blue,19,"center");
      } else {
        text(ctx,"T cos θ",x+11,y-vertical+10,blue,19);
      }
    }
    arrow(ctx,x,y,x-horiz,y-vertical);
    arrow(ctx,x,y,x,y+vertical);
    text(ctx,shortNames?"T":"張力 T",x-horiz-6,y-vertical-17,ink,23,"right");
    text(ctx,shortNames?"mg":"重量 mg",x+12,y+(shortNames?8:vertical+17),blue,20);
    dot(ctx,x,y,6,teal);
  }

  function drawCone(ctx,s) {
    if (s.key==="nuts-force") {
      text(ctx,"靜止的螺絲帽",380,42,ink,26,"center");
      forceBox(ctx,366,203,{top:"張力 T",down:"重量 Mg",showX:false,vert:96});
      return;
    }
    const lab=s.key==="cone-lab", angle=lab?Math.acos(g/(s.omega**2*.5)):rad(30);
    if (s.key==="cone-geometry") {
      const x=305,y=78, r=125, h=216;
      line(ctx,x,y,x,y+h,blue,2,true);
      line(ctx,x,y+h,x+r,y+h,teal,3);
      line(ctx,x,y,x+r,y+h,ink,4);
      dot(ctx,x+r,y+h,11,teal);
      text(ctx,"L",x+r/2+23,y+h/2,ink,28);
      text(ctx,"r",x+r/2,y+h+23,teal,27);
      arc(ctx,x,y,66,Math.PI/3,Math.PI/2);
      text(ctx,"θ",x+28,y+66,ink,27);
      text(ctx,"水平圓形路徑的半徑",380,356,teal,24,"center");
      return;
    }
    if (s.key==="cone-force" || s.key==="cone-example") {
      text(ctx,"錐擺 · 隔離體圖",380,37,ink,27,"center");
      coneForces(ctx,440,216,angle,118,{showX:s.components&&s.shownX,showY:s.components&&s.shownY});
      text(ctx,"← 圓心方向",135,360,teal,22);
      return;
    }
    text(ctx,"透視 · 水平圓形路徑",210,30,ink,22,"center");
    conePose(ctx,{x:210, top:74, L:.5,theta:angle,phase:s.phase,scale:300});
    if (lab) {
      const tension=.3*s.omega**2*.5;
      text(ctx,"同一尺度 · 受力",585,34,ink,23,"center");
      coneForces(ctx,690,163,angle,18,{showX:s.components,showY:s.components,shortNames:true});
      const panelX=430;
      labelPanel(ctx,panelX,218,295,"繩子與垂直線的夾角",deg(angle).toFixed(1)+"°",ink);
      labelPanel(ctx,panelX,286,295,"張力／垂直分量",tension.toFixed(2)+" N ／2.943 N",blue);
      text(ctx,"m = 0.30 kg，L = 0.50 m（示範）",panelX,377,muted,17);
    } else {
      text(ctx,"擺錘沿水平面移動",449,169,ink,26);
      text(ctx,"觀察固定點、繩與軌道",449,220,muted,22);
    }
  }

  function drawDual(ctx,s) {
    const ex=s.dualMode==="experiment", real=ex?Math.acos(.02):Math.acos(1/s.relativeOmega**2);
    const drawAngle=ex?rad(65):real;
    const rel=ex?s.relativeLength:1;
    text(ctx,ex?"實驗 9a · 固定螺絲帽":"玩具飛機 · 固定繩長",204,34,ink,23,"center");
    if (ex) {
      shape(ctx,193,71,13,122,6,"#b1cbd0",blue);
      line(ctx,199,188,199,253,muted,2);
      shape(ctx,184,251,30,36,5,"#bf9c67",ink);
      dot(ctx,199,198,3,warm);
      text(ctx,"紙標記",218,199,muted,16);
    }
    const p=conePose(ctx,{x:200,top:66,L:rel*.67,theta:drawAngle,phase:s.phase,scale:227,label:false,object:ex?"ball":"plane"});
    if (ex) {
      arrow(ctx,p.bx,p.by,p.bx,p.by+34);
      text(ctx,"mg",p.bx+10,p.by+38,blue,17);
      const edx=200-p.bx,edy=66-p.by, scale=57/Math.hypot(edx,edy);
      arrow(ctx,p.bx,p.by,p.bx+edx*scale,p.by+edy*scale);
      text(ctx,"T",p.bx+edx*scale-12,p.by+edy*scale,ink,20);
    }
    text(ctx,ex?"傾角經縮小示意，原例題實際為 88.9°":"繩長 L 固定",200,374,muted,17,"center");
    labelPanel(ctx,427,66,297,"實際傾角 θ",deg(real).toFixed(1)+"°");
    labelPanel(ctx,427,150,297,ex?"繩的張力 T":"相對角速率",ex?"9.81 N":s.relativeOmega.toFixed(2)+" × 臨界角速率",blue);
    labelPanel(ctx,427,234,297,ex?"角速率 ω ／原值":"角速率愈大",ex?(1/Math.sqrt(rel)).toFixed(3)+" ×":"cos θ 愈小，θ 愈大",warm);
  }

  function drawSync(ctx,s) {
    for (const [i,x] of [196,564].entries()) {
      shape(ctx,x-171,21,342,345,9,"#eef4ef");
      const L=i?.72:.48, h=.36;
      text(ctx,"繩長 "+L.toFixed(2)+" m",x,49,ink,24,"center");
      const p=conePose(ctx,{x,top:97,L,theta:Math.acos(h/L),phase:s.phase,scale:213,label:false});
      line(ctx,x-115,97,x-115,p.y,blue,3,true);
      text(ctx,"h",x-135,137,blue,23);
      text(ctx,"相同 h = 0.36 m",x,308,blue,22,"center");
      text(ctx,"已轉 "+(s.time*Math.sqrt(g/h)/TAU).toFixed(2)+" 圈",x,341,teal,20,"center");
    }
    text(ctx,"同時出發 · 同一角速率",380,390,ink,21,"center");
  }

  const renderers = {
    method:drawFlat,"flat-intro":drawFlat,"flat-force":drawFlat,"flat-lab":drawFlat,"quiz-flat":drawFlat,
    microwave:drawMicrowave,"microwave-stop":drawMicrowave,
    "flight-intro":drawFlight,flight:drawFlight,"flight-force":drawFlight,"flight-example":drawFlight,"flight-practice":drawFlight,
    "bank-ideal":drawBank,"bank-force":drawBank,"bank-lab":drawBank,"bank-practice":drawBank,"quiz-bank":drawBank,
    "axis-compare":drawAxes,"bank-triangles":drawTriangles,
    "rotor-once":drawRotor,"rotor-force":drawRotor,"rotor-limit":drawRotor,"quiz-rotor":drawRotor,
    "cone-intro":drawCone,"cone-lab":drawCone,"cone-force":drawCone,"cone-geometry":drawCone,
    "cone-example":drawCone,"nuts-force":drawCone,dual:drawDual,"synced-cones":drawSync
  };
  const componentModels = new Set(["flight-intro","flight","bank-ideal","bank-lab","axis-compare","cone-lab"]);

  function angularRate(s) {
    if (s.key.startsWith("microwave")) return Math.PI/2;
    if (s.key.startsWith("rotor")) return rotorOmega(s)*.74;
    if (s.key==="cone-lab") return s.omega*.67;
    if (s.key==="synced-cones") return Math.sqrt(g/.36);
    if (s.key==="flat-lab") return s.speed/s.radius;
    if (s.key==="bank-lab") return s.bank/23;
    if (s.key==="dual") return s.dualMode==="experiment"?1.85/Math.sqrt(s.relativeLength):1.45*s.relativeOmega;
    return .92;
  }

  function mount({fragment, onChange}) {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const sessions = new Map();
    let current, frame = 0, last = null, suspended = false, focused = true;

    function redraw(s) {
      const ctx=s.ctx;
      ctx.clearRect(0,0,W,H);
      ctx.fillStyle="#fdfdf8";
      ctx.fillRect(0,0,W,H);
      renderers[s.key](ctx,s);
      s.figure.dataset.phase=String(s.stage);
      s.figure.dataset.clip=s.clip;
      s.figure.dataset.step=String(s.step);
      s.figure.dataset.playing=String(s.playing && s===current && !suspended && focused && !document.hidden);
    }

    function available(s) {
      return s?.playing && !suspended && focused && !document.hidden;
    }

    function sync() {
      cancelAnimationFrame(frame);
      frame=0;
      last=null;
      if (current) {
        redraw(current);
        if (available(current)) frame=requestAnimationFrame(tick);
      }
    }

    function settle(s) {
      if (s.mode==="once" && s.key==="rotor-once" && s.stage % 2===1 && s.stage<5) {
        s.stage++;
      }
      s.playing=false;
      repaintControls(s);
    }

    function tick(now) {
      frame=0;
      const s=current;
      if (!available(s)) return;
      const dt=last===null?0:Math.min((now-last)/1000,.075)*(s.slow?.5:1);
      last=now;
      s.time+=dt;
      s.phase=(s.phase+angularRate(s)*dt)%TAU;
      s.elapsed+=dt;
      if (s.key==="rotor-limit") {
        s.drop=s.omega < Math.sqrt(g) ? Math.min(s.drop+dt*78,rotorDropLimit) : 0;
      }
      if (s.elapsed>=s.stopAt) {
        s.elapsed=s.stopAt;
        settle(s);
      }
      redraw(s);
      if (available(s)) frame=requestAnimationFrame(tick);
    }

    function setPlaying(s, plays) {
      s.playing=plays;
      repaintControls(s);
      if (s===current) sync();
    }

    function runClip(s, clip, duration) {
      if (s.clip!==clip) s.frozen=s.phase;
      s.clip=clip;
      s.elapsed=0;
      s.stopAt=duration;
      if (reduced.matches) {
        s.elapsed=duration;
        settle(s);
        if (s===current) sync();
      } else setPlaying(s,true);
    }

    function rotorAdvance(s) {
      if (s.stage===5) return false;
      if (s.stage%2===1) {
        s.elapsed=s.stopAt;
        settle(s);
        sync();
      } else {
        s.stage++;
        s.elapsed=0;
        s.stopAt=s.stage===1?2.3:s.stage===3?2.1:Infinity;
        if (reduced.matches && s.stage<5) {
          s.elapsed=s.stopAt;
          settle(s);
          sync();
        } else setPlaying(s,!reduced.matches);
      }
      return true;
    }

    function finish(s) {
      s.elapsed=s.stopAt;
      settle(s);
      sync();
    }

    function button(parent,label,action,kind) {
      const control=document.createElement("button");
      control.type="button";
      control.textContent=label;
      if (kind) control.dataset.motionAction=kind;
      control.addEventListener("click",event=>{
        action();
        if (event.detail>0) control.blur();
      });
      parent.append(control);
      return control;
    }

    function range(s,parent,key,label,min,max,step,display,commit) {
      const row=document.createElement("label");
      row.className="range-row";
      const caption=document.createElement("span");
      caption.textContent=label;
      const input=document.createElement("input");
      input.type="range";
      input.min=String(min);
      input.max=String(max);
      input.step=String(step);
      input.defaultValue=String(s[key]);
      input.dataset.quantity=key;
      input.setAttribute("data-prevent-swipe","");
      const value=document.createElement("output");
      value.value=display(s[key]);
      input.setAttribute("aria-valuetext",value.value);
      row.append(caption,input,value);
      parent.append(row);
      function update() {
        s[key]=input.valueAsNumber;
        value.value=display(s[key]);
        input.setAttribute("aria-valuetext",value.value);
      }
      input.addEventListener("input",()=>{
        update();
        redraw(s);
        if (s.key==="flat-lab") repaintControls(s);
      });
      input.addEventListener("change",()=>{ update(); commit?.(); });
      input.addEventListener("pointerup",()=>input.blur());
      return row;
    }

    function repaintControls(s) {
      const b=s.buttons;
      if (b.play) {
        const rotor=s.key==="rotor-once";
        b.play.textContent=s.playing?"暫停":rotor && s.stage===0?"播放":s.elapsed>=s.stopAt?"從頭播放":"繼續播放";
        if (rotor && (s.stage===2||s.stage===4)) b.play.textContent="繼續下一段";
      }
      if (b.skid) b.skid.disabled=800*s.speed**2/s.radius<=5500;
      if (b.slow) b.slow.setAttribute("aria-pressed",String(s.slow));
      if (b.components) b.components.setAttribute("aria-pressed",String(s.components));
      if (b.dual) b.dual.forEach((el,i)=>el.setAttribute("aria-pressed",String(s.dualMode===(i?"plane":"experiment"))));
      if (b.bank) b.bank.forEach((el,i)=>el.setAttribute("aria-pressed",String(s.bank===[20,24,16][i])));
      if (b.rows) {
        b.rows[0].hidden=s.dualMode!=="experiment";
        b.rows[1].hidden=s.dualMode!=="plane";
      }
      if (s===current) onChange?.();
    }

    function setControls(s) {
      if (s.mode==="step") return;
      const parent=s.figure.querySelector(".motion-controls");
      const b=s.buttons;
      const stateLabel=document.createElement("span");
      stateLabel.className="strategy";
      stateLabel.textContent=s.mode==="once"?"單次 · 關鍵停格":"循環播放";
      parent.append(stateLabel);
      b.play=button(parent,"播放",()=>{
        if (s.playing) return setPlaying(s,false);
        if (s.key==="rotor-once" && (s.stage%2===0)) return rotorAdvance(s);
        if (s.clip && s.elapsed>=s.stopAt) return runClip(s,s.clip,s.stopAt);
        setPlaying(s,true);
      },"play");
      b.slow=button(parent,"0.5×",()=>{s.slow=!s.slow;repaintControls(s);},"slow");
      if (componentModels.has(s.key)) {
        b.components=button(parent,"分量",()=>{
          s.components=!s.components;
          s.figure.classList.toggle("components-off",!s.components);
          repaintControls(s); redraw(s);
        },"components");
      }
      if (s.key==="flat-lab") {
        b.skid=button(parent,"播放打滑",()=>runClip(s,"skid",2.3),"skid");
        function setFlatConditions() {
          const desired=800*s.speed**2/s.radius;
          if (desired>5500) runClip(s,"skid",2.3);
          else {
            s.clip="";s.stopAt=Infinity;s.elapsed=0;
            setPlaying(s,!reduced.matches);
          }
        }
        const radius=range(s,parent,"radius","半徑 r",10,60,1,n=>n+" m",setFlatConditions);
        const speed=range(s,parent,"speed","速率 v",4,20,.5,n=>n.toFixed(1)+" m s⁻¹",setFlatConditions);
        button(parent,"還原",()=>{
          for (const row of [radius,speed]) {
            const input=row.querySelector("input");
            input.value=input.defaultValue;
            input.dispatchEvent(new Event("input"));
          }
          setFlatConditions();
        },"reset");
      }
      if (s.key==="microwave-stop") {
        button(parent,"轉盤停止",()=>runClip(s,"bowl",2.9),"stop-bowl");
        button(parent,"↻ 重播",()=>runClip(s,"bowl",2.9),"replay");
      }
      if (s.key==="bank-lab") {
        b.bank=["理想","過快","過慢"].map((name,i)=>button(parent,name,()=>{
          s.bank=[20,24,16][i];
          fragment([-1,1,3][i]);
          repaintControls(s);
          redraw(s);
        },["bank-ideal","bank-fast","bank-slow"][i]));
      }
      if (s.key==="rotor-once") {
        button(parent,"↻ 重播",()=>{
          s.stage=0; s.elapsed=0; s.stopAt=Infinity; s.phase=-.3;
          rotorAdvance(s);
        },"replay");
      }
      if (s.key==="rotor-limit") {
        range(s,parent,"omega","角速率 ω",1.3,4.6,.02,n=>n.toFixed(2)+" rad s⁻¹",()=>sync());
      }
      if (s.key==="cone-lab") {
        const row=range(s,parent,"omega","角速率 ω",4.46,15,.01,n=>n.toFixed(2)+" rad s⁻¹");
        button(parent,"還原",()=>{
          const input=row.querySelector("input");
          input.value=input.defaultValue;
          input.dispatchEvent(new Event("input"));
        },"reset");
      }
      if (s.key==="dual") {
        b.dual=["實驗 9a","玩具飛機"].map((name,i)=>button(parent,name,()=>{
          s.dualMode=i?"plane":"experiment";
          repaintControls(s); redraw(s);
        },i?"dual-plane":"dual-experiment"));
        b.rows=[
          range(s,parent,"relativeLength","相對繩長 L/L₀",.5,1.5,.05,n=>n.toFixed(2)),
          range(s,parent,"relativeOmega","相對角速率",1.05,2.05,.05,n=>n.toFixed(2)+" ×"),
        ];
      }
      repaintControls(s);
    }

    for (const figure of document.querySelectorAll("figure[data-model]")) {
      const canvas=figure.querySelector("canvas");
      const ratio=Math.min(devicePixelRatio || 1,2);
      canvas.width=W*ratio;
      canvas.height=H*ratio;
      const ctx=canvas.getContext("2d");
      ctx.setTransform(ratio,0,0,ratio,0,0);
      const key=figure.dataset.model;
      const s={
        key,mode:figure.dataset.mode,figure,ctx,buttons:{},step:0,shownX:false,shownY:false,
        playing:figure.dataset.mode==="loop" && !reduced.matches,slow:false,components:true,
        radius:20,speed:10,bank:20,omega:key==="cone-lab"?4.76:3.7,
        dualMode:"experiment",relativeLength:1,relativeOmega:1.15,drop:0,
        phase:-.3,frozen:0,time:0,elapsed:0,stage:0,stopAt:Infinity,clip:""
      };
      setControls(s);
      redraw(s);
      sessions.set(figure.closest("section"),s);
    }

    document.addEventListener("visibilitychange",sync);
    window.addEventListener("blur",()=>{focused=false;sync();});
    window.addEventListener("focus",()=>{focused=true;sync();});
    window.addEventListener("pagehide",()=>{focused=false;sync();});
    window.addEventListener("pageshow",()=>{focused=true;sync();});
    reduced.addEventListener("change",()=>{
      if (reduced.matches) {
        for (const session of sessions.values()) {
          session.playing=false;
          repaintControls(session);
        }
      }
      sync();
    });

    return {
      activate(slide) {
        const previous=current;
        current=sessions.get(slide);
        if (previous && previous!==current) redraw(previous);
        sync();
      },
      step(value) {
        if (!current) return;
        current.step=value;
        const slide=current.figure.closest("section");
        current.shownX=Boolean(slide.querySelector(".reveal-note.x:is(:not(.fragment), .visible)"));
        current.shownY=Boolean(slide.querySelector(".reveal-note.y:is(:not(.fragment), .visible)"));
        if (current.key==="bank-lab") {
          current.bank=value===0?20:value<=2?24:16;
          repaintControls(current);
        }
        redraw(current);
      },
      suspend(value) { suspended=value;sync(); },
      advance() {
        if (!current) return false;
        if (current.key==="rotor-once") return rotorAdvance(current);
        if (current.key==="microwave-stop" && !current.clip) {
          runClip(current,"bowl",2.9);
          return true;
        }
        if (current.clip && current.elapsed<current.stopAt) {
          finish(current);
          return true;
        }
        return false;
      },
      retreat() {
        if (!current) return false;
        if (current.key==="rotor-once" && current.stage) {
          current.stage=current.stage>=4?2:0;
          current.elapsed=0; current.stopAt=Infinity;
          setPlaying(current,false);
          return true;
        }
        if (current.clip) {
          current.clip="";
          current.stopAt=Infinity;
          current.elapsed=0;
          setPlaying(current,!reduced.matches);
          return true;
        }
        return false;
      },
      inspect() {
        return {scheduled:frame!==0,model:current?.key,stage:current?.stage,time:current?.time};
      }
    };
  }

  window.OxfordMotion={mount};
})();
