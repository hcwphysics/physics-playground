(() => {
  "use strict";

  const WIDTH = 760, HEIGHT = 406, TAU = 2*Math.PI;
  const G = 6.67e-11, earthG = 9.81, earthRadius = 6.37e6;
  const ink = "#15283b", blue = "#175e7a", force = "#973f2e",
    teal = "#17685e", muted = "#4d6170", rule = "#cbd4d0";
  const paper = "#fdfdf8";
  const font = '"Noto Sans HK","Microsoft JhengHei","PingFang HK",system-ui,sans-serif';
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  const fieldAt = radius => earthG/radius**2;
  const minForce = G/25, maxForce = 25*G;
  const appleCycle = 2.40, appleFall = 2.12, moonPeriod = 7.5;
  const supDigits = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const earthImage = new Image();
  earthImage.src = "media/oxford/image57.png";

  function ordinate(cx, cy, r, angle) {
    return [cx + r*Math.cos(angle), cy + r*Math.sin(angle)];
  }

  function label(ctx, value, x, y, color=ink, size=21, align="left", weight=680) {
    ctx.fillStyle = color;
    ctx.font = weight + " " + size + "px " + font;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, y);
  }

  function box(ctx, x, y, w, h, fill, stroke=rule, radius=10) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle=fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle=stroke;
      ctx.lineWidth=1.5;
      ctx.stroke();
    }
  }

  function line(ctx, x, y, ex, ey, color=rule, width=2, dash=[]) {
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(ex,ey);
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function arrow(ctx, x, y, ex, ey, color, width=4) {
    const distance=Math.hypot(ex-x,ey-y);
    if (distance<.5) return;
    const angle=Math.atan2(ey-y,ex-x);
    const head=Math.min(12,distance*.42);
    const [ax,ay]=ordinate(ex,ey,head,angle+Math.PI-.54);
    const [bx,by]=ordinate(ex,ey,head,angle+Math.PI+.54);
    line(ctx,x,y,ex,ey,color,width);
    ctx.beginPath();
    ctx.moveTo(ex,ey);
    ctx.lineTo(ax,ay);
    ctx.lineTo(bx,by);
    ctx.closePath();
    ctx.fillStyle=color;
    ctx.fill();
  }

  function dot(ctx,x,y,r,color,edge) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,TAU);
    ctx.fillStyle=color;
    ctx.fill();
    if (edge) {
      ctx.strokeStyle=edge;
      ctx.lineWidth=1.5;
      ctx.stroke();
    }
  }

  function sphere(ctx,x,y,r,light,dark) {
    const gradient=ctx.createRadialGradient(x-r*.30,y-r*.33,1,x,y,r);
    gradient.addColorStop(0,light);
    gradient.addColorStop(1,dark);
    dot(ctx,x,y,r,gradient,dark);
  }

  function earth(ctx,x,y,r) {
    if (!earthImage.complete || !earthImage.naturalWidth) {
      sphere(ctx,x,y,r,"#a6cfcc",blue);
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(x,y,r,0,TAU);
    ctx.clip();
    // The Earth is cropped from the Oxford P-point illustration, before its arrow.
    ctx.drawImage(earthImage,128,170,452,456,x-r,y-r,2*r,2*r);
    ctx.restore();
  }

  function scientific(value, decimals=2) {
    const [mantissa, exponent] = value.toExponential(decimals).split("e");
    const superscript = String(Number(exponent)).split("").map(c=>c==="-"?"⁻":supDigits[Number(c)]).join("");
    return mantissa + " × 10" + superscript;
  }

  function decimal(value,digits=4) {
    return Number(value.toFixed(digits)).toString();
  }

  function distanceLine(ctx, x, ex, y, dashed=false) {
    const dash=dashed?[7,5]:[];
    line(ctx,x,y,ex,y,teal,2.5,dash);
    line(ctx,x,y-5,x,y+5,teal,2);
    if (ex!==x) line(ctx,ex,y-5,ex,y+5,teal,2);
  }

  function paperCaption(ctx,value="距離與大小示意") {
    label(ctx,value,380,387,muted,16,"center",580);
  }

  function drawApple(ctx,x,y) {
    dot(ctx,x-5,y,9,"#b44732");
    dot(ctx,x+5,y,9,"#bd4b34");
    line(ctx,x,y-8,x+1,y-15,"#775937",2.6);
    ctx.beginPath();
    ctx.ellipse(x+5,y-12,5,2.5,-.55,0,TAU);
    ctx.fillStyle="#3c7461";
    ctx.fill();
  }

  function appleMoonState(time) {
    return {
      fall: clamp((time % appleCycle)/appleFall,0,1),
      phase: -.55 + TAU*time/moonPeriod,
    };
  }

  function drawAppleMoon(ctx,s) {
    box(ctx,15,15,356,351,"#f3f6e9");
    box(ctx,389,15,356,351,"#e7f0f3");
    label(ctx,"蘋果落地",193,44,ink,24,"center");
    label(ctx,"月球繞地",567,44,ink,24,"center");
    const {fall,phase}=appleMoonState(s.elapsed);

    line(ctx,42,294,342,294,"#8aac76",4);
    box(ctx,91,91,23,202,"#98744f",null,4);
    dot(ctx,75,109,39,"#98bd78");
    dot(ctx,114,102,49,"#91b976");
    dot(ctx,155,115,35,"#a5c584");
    line(ctx,112,155,191,121,"#8f714e",9);
    line(ctx,208,140,208,280,teal,1.7,[5,5]);
    const appleY = 141 + 140*fall**2;
    drawApple(ctx,208,appleY);
    arrow(ctx,246,appleY-13,246,appleY+23,force);
    label(ctx,"引力 F",246,321,force,21,"center");
    label(ctx,"向下，指向地球",193,346,muted,17,"center");

    const cx=566, cy=190, rx=96, ry=96;
    ctx.beginPath();
    ctx.ellipse(cx,cy,rx,ry,0,0,TAU);
    ctx.setLineDash([6,5]);ctx.lineWidth=2;ctx.strokeStyle=teal;ctx.stroke();ctx.setLineDash([]);
    earth(ctx,cx,cy,41);
    const px=cx+rx*Math.cos(phase), py=cy+ry*Math.sin(phase);
    const angle=Math.atan2(cy-py,cx-px);
    const [startX,startY]=ordinate(px,py,13,angle);
    const [endX,endY]=ordinate(px,py,56,angle);
    sphere(ctx,px,py,13,"#e5e3d7","#7a8792");
    arrow(ctx,startX,startY,endX,endY,force);
    label(ctx,"引力 F",567,321,force,21,"center");
    label(ctx,"向內，指向地心",567,346,muted,17,"center");
    paperCaption(ctx,"播放時間已調整 · 距離與大小示意");
  }

  function attraction(s) {
    const value=G*s.massA*s.massB/s.distance**2;
    const length=22 + 58*clamp(Math.log(value/minForce)/Math.log(maxForce/minForce),0,1);
    return {value,length};
  }

  function drawForcePair(ctx,s) {
    box(ctx,18,19,724,366,"#f3f6f2");
    const {massA,massB,distance,step}=s;
    const {value,length}=attraction(s);
    const separation = 270 + 28*(distance-1);
    const a=380-separation/2, b=380+separation/2, y=166;
    const size = m => 26 + 3.5*(m-1);
    const rA=size(massA), rB=size(massB);
    const pulse=3+3*(1+Math.sin(TAU*s.elapsed/2))/2;
    dot(ctx,a,y,rA+pulse,"#dce9e7");
    dot(ctx,b,y,rB+pulse,"#eee3cb");
    sphere(ctx,a,y,rA,"#c4dfe1","#467d87");
    sphere(ctx,b,y,rB,"#f5eabc","#b78a48");
    dot(ctx,a,y,4,ink);dot(ctx,b,y,4,ink);
    label(ctx,"物體 A",a,61,ink,24,"center");
    label(ctx,"m_A = "+massA.toFixed(1)+" kg",a,95,muted,20,"center");
    label(ctx,"物體 B",b,61,ink,24,"center");
    label(ctx,"m_B = "+massB.toFixed(1)+" kg",b,95,muted,20,"center");
    line(ctx,a+rA,y,b-rB,y,"#91a4a2",1.6,[4,5]);
    const xA=a+rA+5, xB=b-rB-5;
    if (step>=1) {
      arrow(ctx,xA,y,xA+length,y,force,4.5);
      arrow(ctx,xB,y,xB-length,y,force,4.5);
      label(ctx,"B 作用於 A · F_AB",a,220,force,20,"center");
      label(ctx,"A 作用於 B · F_BA",b,220,force,20,"center");
    }
    distanceLine(ctx,a,b,258);
    label(ctx,"重心距離 r = "+distance.toFixed(1)+" m",380,288,teal,20,"center");
    box(ctx,120,313,520,49,"#fcfcf6",rule,8);
    label(ctx,step>=1?"兩力各為 "+scientific(value)+" N":"調整兩個質量及重心距離",380,338,step>=1?force:muted,24,"center");
    label(ctx,"對數箭長 · 距離與大小示意",380,381,muted,16,"center",570);
  }

  function graph(ctx,{x,y,w,h,radius,kind,visible=true,pulse=0}) {
    const isForce=kind==="force", technique=kind==="technique";
    const axisColor=isForce?force:blue;
    const labelY=technique?"y / F₀":isForce?"F / F₀":kind==="field"?"g / N kg⁻¹":"g / m s⁻²";
    const labelX=technique?"x / r₀":isForce?"r / r₀":"r / R_E";
    const left=x+64, right=x+w-25, top=y+79, bottom=y+h-73;
    const gx=r=>left+(right-left)*(r-1)/3;
    const gy=g=>bottom-(bottom-top)*g;
    const topLabel=technique||isForce?"1.00":"9.81";
    label(ctx,labelY,x+21,y+27,axisColor,20);
    line(ctx,left,top,left,bottom,ink,1.8);
    line(ctx,left,bottom,right+6,bottom,ink,1.8);
    line(ctx,left,top,right,top,rule,1.3,[4,5]);
    label(ctx,topLabel,left-9,top,muted,16,"right");
    label(ctx,"0",left-9,bottom,muted,16,"right");
    for(let r=1;r<=4;r++){
      const px=gx(r);
      line(ctx,px,bottom,px,bottom+5,ink,1.5);
      label(ctx,String(r),px,bottom+20,muted,16,"center");
    }
    label(ctx,labelX,(left+right)/2,bottom+45,teal,18,"center");
    if (!visible) return;
    ctx.beginPath();
    for(let i=0;i<=120;i++){
      const r=1+i/40;
      if(i===0) ctx.moveTo(gx(r),gy(1/r**2));
      else ctx.lineTo(gx(r),gy(1/r**2));
    }
    ctx.strokeStyle=axisColor;ctx.lineWidth=3.2;ctx.stroke();
    for(let r=1;r<=4;r++) dot(ctx,gx(r),gy(1/r**2),4.5,axisColor);
    if (radius!==null) {
      const px=gx(radius),py=gy(1/radius**2);
      line(ctx,px,py,px,bottom,teal,1.5,[5,5]);
      dot(ctx,px,py,9+pulse,"#dcebe4");
      dot(ctx,px,py,5.8,axisColor,"#fffdf7");
    }
  }

  function drawInverse(ctx,s) {
    const isForce=s.model==="inverse-force";
    const needed=s.model==="inverse-g"?2:1;
    const show=isForce || s.step>=needed;
    const {radius}=s;
    const t=1/radius**2, centerX=108, cy=142, globe=52, surface=centerX+globe;
    const px=surface+(radius-1)*59;
    box(ctx,16,15,354,353,"#eef4ec");
    box(ctx,387,15,357,353,"#f6f7f1");
    label(ctx,"地心距離與離地高度",193,46,ink,23,"center");
    earth(ctx,centerX,cy,globe);
    line(ctx,centerX,cy,px,cy,teal,1.6,[4,5]);
    dot(ctx,centerX,cy,3.8,"#fffae6");
    dot(ctx,px,cy,6,teal,"#faffff");
    label(ctx,"地心",centerX,205,teal,17,"center");
    distanceLine(ctx,centerX,px,254);
    label(ctx,"距地心 r = "+radius.toFixed(2)+" R_E",190,231,teal,20,"center");
    distanceLine(ctx,surface,px,302,true);
    const altitude=radius-1;
    label(ctx,"離地表 h = "+altitude.toFixed(2)+" R_E",190,279,teal,20,"center");
    label(ctx,isForce?"示意取 r₀ = R_E":"r = R_E + h",193,337,ink,19,"center");

    graph(ctx,{x:387,y:13,w:357,h:309,radius,kind:isForce?"force":"gravity",visible:show,pulse:1+Math.sin(s.elapsed*4)});
    if (show) {
      const result = isForce
        ? "F / F₀ = "+([1,2,3,4].includes(radius)?["1","1/4","1/9","1/16"][radius-1]:decimal(t,4))
        : "g = "+decimal(fieldAt(radius),6)+" m s⁻²";
      label(ctx,result,565,341,isForce?force:blue,22,"center");
    }
    paperCaption(ctx);
  }

  function drawTechnique(ctx,s) {
    box(ctx,16,15,728,353,"#f6f7f1");
    graph(ctx,{x:62,y:19,w:640,h:341,radius:null,kind:"technique",visible:s.step>=1});
  }

  const APPROACH_MASS=1000;
  const APPROACH_END=5;

  function fallingTrack() {
    const samples=600, step=2/samples, times=[0];
    for(let i=0;i<samples;i++) {
      const radius=3-step*(i+.5);
      const speed=Math.sqrt(1000**2+2*earthG*earthRadius*(1/radius-1/3));
      times.push(times[i]+step*earthRadius/speed);
    }
    const ratio=APPROACH_END/times[samples];
    return times.map(t=>t*ratio);
  }
  const approachTime=fallingTrack();
  const approachStop=approachTime[300];
  const checkpoints=[0,approachStop,APPROACH_END,APPROACH_END];

  function approachRadius(time) {
    if (time<=0) return 3;
    if (time===approachStop) return 2;
    if (time>=APPROACH_END) return 1;
    let left=0,right=approachTime.length-1;
    while (right-left>1) {
      const mid=(left+right)>>1;
      if (approachTime[mid]<=time) left=mid;
      else right=mid;
    }
    const part=(time-approachTime[left])/(approachTime[right]-approachTime[left]);
    return 3-(left+part)/300;
  }

  function ship(ctx,x,y) {
    ctx.save();
    ctx.translate(x,y);
    ctx.fillStyle="#365d6d";
    ctx.beginPath();
    ctx.moveTo(-15,0);
    ctx.lineTo(-1,-8);ctx.lineTo(15,-7);ctx.lineTo(17,7);ctx.lineTo(-1,8);
    ctx.closePath();ctx.fill();
    box(ctx,7,-15,9,30,"#659ba7",null,2);
    dot(ctx,-3,0,3.5,"#e4f0ea");
    ctx.restore();
  }

  function meter(ctx,x,y,w,name,value,scale,color) {
    label(ctx,name,x,y,color,21);
    label(ctx,value,x+w,y,color,21,"right");
    box(ctx,x,y+19,w,11,"#e2e9e4",null,5);
    box(ctx,x,y+19,w*clamp(scale,0,1),11,color,null,5);
  }

  function drawApproach(ctx,s) {
    const r=approachRadius(s.elapsed), g=fieldAt(r);
    const x=173+(r-1)*87, cy=181;
    box(ctx,16,16,359,352,"#edf2ee");
    box(ctx,390,16,354,352,"#faf7ee");
    label(ctx,"太空船飛向地球",195,43,ink,23,"center");
    label(ctx,"只受地球引力",195,77,muted,17,"center");
    earth(ctx,100,cy,54);
    line(ctx,100,cy,347,cy,teal,1.6,[5,5]);
    dot(ctx,100,cy,4,"#fafff9");
    arrow(ctx,x+2,cy+32,x-26-30*g/earthG,cy+32,force);
    ship(ctx,x,cy);
    label(ctx,"引力",247,245,force,18,"center");
    distanceLine(ctx,100,x,276);
    label(ctx,"r = "+r.toFixed(2)+" R_E",195,303,teal,22,"center");
    label(ctx,s.elapsed>=APPROACH_END?"地表停格":s.elapsed===approachStop?"觀察停格":"沿半徑向地球移動",195,337,muted,17,"center");
    label(ctx,"太空船的質量、重量和加速度",567,45,ink,20,"center");
    meter(ctx,411,98,311,"質量 m","1 000 kg",1,ink);
    meter(ctx,411,180,311,"重量 W",decimal(APPROACH_MASS*g,1)+" N",g/earthG,force);
    meter(ctx,411,262,311,"加速度 a",decimal(g,4)+" m s⁻²",g/earthG,blue);
    paperCaption(ctx,"示範質量 1 000 kg · 距離與大小示意");
  }

  const bodies = {
    earth: {name:"地球", mass:"5.97 × 10²⁴ kg", radius:"6.37 × 10⁶ m", g:earthG, shown:"9.81", sky:"#e7f0f3", land:"#628b75"},
    moon: {name:"月球", mass:"7.35 × 10²² kg", radius:"1.74 × 10⁶ m", g:G*7.35e22/(1.74e6**2), shown:"1.62", sky:"#f0f1eb", land:"#849299"},
    p: {name:"行星 P", mass:"1.2 M_E", radius:"R_E", g:1.2*earthG, shown:"11.8", sky:"#f8f1e5", land:"#af9262"},
    q: {name:"行星 Q", mass:"M_E", radius:"1.5 R_E", g:earthG/1.5**2, shown:"4.36", sky:"#eaf1ea", land:"#6d987b"},
    r: {name:"行星 R", mass:"2 M_E", radius:"3 R_E", g:2*earthG/9, shown:"2.18", sky:"#f1ece7", land:"#9c7c64"},
  };
  const dropHeight=10;
  const dropDuration = body => Math.sqrt(2*dropHeight/body.g);

  function presentWeight(body,mass) {
    return (mass===1 ? body.shown : Number((body.g*mass).toPrecision(3)).toString())+" N";
  }

  function drawDrop(ctx,body,x,time,mass,showG,showW) {
    const w=356, cx=x+w/2;
    const y0=89, ground=226, dist=Math.min(dropHeight,.5*body.g*time*time);
    const markerY=y0+(ground-y0-10)*dist/dropHeight;
    box(ctx,x,16,w,358,body.sky);
    label(ctx,body.name,cx,46,ink,24,"center");
    line(ctx,cx,y0,cx,ground,teal,1.6,[5,4]);
    line(ctx,x+28,ground,x+w-27,ground,body.land,4);
    const rulerX=x+70;
    line(ctx,rulerX,y0,rulerX,ground,teal,1.8);
    line(ctx,rulerX-4,y0,rulerX+4,y0,teal);
    line(ctx,rulerX-4,ground,rulerX+4,ground,teal);
    label(ctx,"10 m",rulerX-9,(y0+ground)/2,teal,17,"right");
    sphere(ctx,cx,markerY,10,"#c6dfdf","#31737e");
    if (dist<dropHeight) arrow(ctx,cx+34,markerY-10,cx+34,markerY+21,force,3);
    label(ctx,dist>=dropHeight?"到達地面":"下落 "+dist.toFixed(1)+" m",x+w-24,118,ink,16,"right");
    label(ctx,"質量 M",x+19,253,blue,17);
    label(ctx,body.mass,x+w-19,253,blue,19,"right");
    label(ctx,"半徑 R",x+19,283,teal,17);
    label(ctx,body.radius,x+w-19,283,teal,19,"right");
    if(showG){
      label(ctx,"表面 g",x+19,313,blue,17);
      label(ctx,body.shown+" m s⁻²",x+w-19,313,blue,19,"right");
    }
    if(showW){
      label(ctx,"重量 W",x+19,343,force,17);
      label(ctx,presentWeight(body,mass),x+w-19,343,force,19,"right");
    }
  }

  function dropReadout(s) {
    const body=bodies[s.planet];
    const mass=s.model==="fall-moon"?140:1;
    const showG=s.step>=(s.model==="fall-moon"?1:2);
    const showW=s.step>=2;
    const end=Math.max(dropDuration(bodies.earth),dropDuration(body));
    const time=s.elapsed%(end+.52);
    return {body,mass,showG,showW,end,time};
  }

  function drawFall(ctx,s) {
    const {body,mass,showG,showW,time}=dropReadout(s);
    drawDrop(ctx,bodies.earth,15,time,mass,showG,showW);
    drawDrop(ctx,body,389,time,mass,showG,showW);
    paperCaption(ctx,"同時放手 · m = "+mass+" kg · t = "+time.toFixed(2)+" s · 大小示意");
  }

  function probeValues(s) {
    const g=fieldAt(s.radius);
    return {g,f:s.probeMass*g};
  }

  function drawProbe(ctx,s) {
    const hasGraph=s.model==="probe-graph";
    const {g,f}=probeValues(s);
    const x=121,y=157,r=52;
    const px=x+r+54*(s.radius-1);
    const mass=s.probeMass;
    box(ctx,16,15,354,354,"#eaf1f3");
    box(ctx,385,15,360,354,"#f6f7f1");
    label(ctx,"地球與 P 點",192,44,ink,23,"center");
    if(s.lines) {
      for(let i=0;i<8;i++){
        const angle=(i+.5)*TAU/8;
        const [sx,sy]=ordinate(x,y,108,angle);
        const [ex,ey]=ordinate(x,y,58,angle);
        arrow(ctx,sx,sy,ex,ey,blue,1.65);
      }
    }
    earth(ctx,x,y,r);
    dot(ctx,x,y,4,"#fffdf7");
    line(ctx,x,y,px,y,teal,1.8,[5,5]);
    dot(ctx,px,y,10+1.5*Math.sin(TAU*s.elapsed/2),"#d4e8e5");
    dot(ctx,px,y,mass?6+mass*.5:5,mass?ink:paper,teal);
    label(ctx,mass?"P":"空點 P",clamp(px,208,335),102,teal,19,"center");
    const lower=mass ? 306 : 268;
    line(ctx,px,y+10,px,lower,teal,1.5,[3,5]);
    if(s.step>=1) {
      const len=31+55*g/earthG;
      arrow(ctx,px,264,px-len,264,blue);
      label(ctx,"場強 g",30,278,blue,17);
    }
    if(mass) {
      const len=30+63*f/(earthG*5);
      arrow(ctx,px,309,px-len,309,force);
      label(ctx,"引力 F",30,323,force,17);
    } else {
      label(ctx,"空點沒有受力物體",190,309,force,17,"center");
    }
    label(ctx,"r = "+s.radius.toFixed(2)+" R_E",193,345,teal,18,"center");

    if(hasGraph) {
      graph(ctx,{x:386,y:14,w:357,h:295,radius:s.radius,kind:"field",visible:s.step>=2});
      label(ctx,s.step>=1?"g = "+decimal(g,6)+" N kg⁻¹":"改變檢驗質量，讀出 F",564,323,s.step>=1?blue:muted,19,"center");
      label(ctx,"F = "+decimal(f,6)+" N",564,350,force,19,"center");
    } else {
      label(ctx,"P 點的讀數",565,51,ink,23,"center");
      box(ctx,405,78,319,63,"#f3e8e0",null,8);
      label(ctx,"引力 F",420,101,force,18);
      label(ctx,decimal(f,6)+" N",706,115,force,25,"right");
      label(ctx,"檢驗質量 m₀ = "+mass+" kg",420,177,ink,19);
      if(s.step>=1) {
        box(ctx,405,207,319,84,"#e6eff2",null,8);
        label(ctx,"引力場強度 g",420,231,blue,18);
        label(ctx,decimal(g,6)+" N kg⁻¹",706,265,blue,24,"right");
        label(ctx,mass?"同一點的 g 由場源決定":"P 點仍有引力場",565,326,blue,18,"center");
      }
    }
    paperCaption(ctx);
  }

  function pointView(s) {
    return s.preview || (s.step>=2?"force":s.step===1?s.model==="points-p"?"p":"q":"positions");
  }

  function drawPoints(ctx,s) {
    const view=pointView(s);
    const left=190,right=570,y=176,px=left+33,qx=right-42;
    box(ctx,16,16,728,354,"#f1f5f1");
    label(ctx,"隔離系統",380,46,ink,24,"center");
    label(ctx,"P 點 · X",left,90,ink,23,"center");
    label(ctx,"Q 點 · Y",right,90,ink,23,"center");
    label(ctx,"質量 m₁",left,120,view==="q"?blue:muted,18,"center");
    label(ctx,"質量 m₂",right,120,view==="p"?blue:muted,18,"center");
    line(ctx,left,y,right,y,"#9eb0ae",1.8,[5,5]);
    sphere(ctx,left,y,28,"#c5dfdf","#417783");
    sphere(ctx,right,y,37,"#eadbbe","#a87e4b");
    dot(ctx,left,y,3.6,"#fffdf4");dot(ctx,right,y,3.6,"#fffdf4");
    if(view==="p") arrow(ctx,px,y,px+108,y,blue,4.5);
    if(view==="q") arrow(ctx,qx,y,qx-36,y,blue,4.5);
    if(view==="force") {
      arrow(ctx,px,y,px+72,y,force,4.5);
      arrow(ctx,qx,y,qx-72,y,force,4.5);
    }
    if(view==="p") label(ctx,"Y 於 P 點產生的場強 g_P",380,243,blue,22,"center");
    if(view==="q") label(ctx,"X 於 Q 點產生的場強 g_Q",380,243,blue,22,"center");
    if(view==="force") label(ctx,"X 與 Y 的引力 F_XY、F_YX",380,243,force,22,"center");
    distanceLine(ctx,left,right,281);
    label(ctx,"兩點距離 r",380,306,teal,19,"center");
    label(ctx,"示範設定 m₂ = 3m₁",380,345,muted,18,"center");
    paperCaption(ctx);
  }

  const renderers={
    "apple-moon":drawAppleMoon,
    "force-pair":drawForcePair,
    "inverse-force":drawInverse, "inverse-g":drawInverse, "inverse-height":drawInverse,
    "approach":drawApproach,
    "fall-derive":drawFall, "fall-moon":drawFall, "fall-planets":drawFall,
    "probe-definition":drawProbe, "probe-graph":drawProbe,
    "points-p":drawPoints, "points-q":drawPoints,
    technique:drawTechnique,
  };

  function mount({fragment}) {
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const bySlide=new Map();
    let active=null, frame=0, last=null, suspended=false, focused=true;

    function canPlay(s) {
      return s && s.playing && !suspended && focused && !document.hidden && !reduced.matches;
    }

    function paint(s) {
      const {ctx,figure}=s;
      ctx.clearRect(0,0,WIDTH,HEIGHT);
      ctx.fillStyle=paper;
      ctx.fillRect(0,0,WIDTH,HEIGHT);
      renderers[s.model](ctx,s);
      const playing=String(s===active && Boolean(canPlay(s)));
      if (figure.dataset.playing!==playing) figure.dataset.playing=playing;
      if (figure.dataset.step!==String(s.step)) figure.dataset.step=String(s.step);
      if (s.model.startsWith("points")) figure.dataset.view=pointView(s);
    }

    function sync() {
      cancelAnimationFrame(frame);
      frame=0;
      last=null;
      if (!active) return;
      paint(active);
      if (canPlay(active)) frame=requestAnimationFrame(tick);
    }

    function tick(now) {
      frame=0;
      const s=active;
      if (!canPlay(s)) return;
      const dt=last===null?0:Math.min(.075,(now-last)/1000);
      last=now;
      s.elapsed+=dt*(s.half?.5:1);
      if (s.model==="approach" && s.elapsed>=s.target) {
        s.elapsed=s.target;
        s.playing=false;
        updateControls(s);
      }
      paint(s);
      if (canPlay(s)) frame=requestAnimationFrame(tick);
    }

    function button(parent,caption,action,click) {
      const b=document.createElement("button");
      b.type="button";
      b.textContent=caption;
      b.dataset.motionAction=action;
      b.addEventListener("click",event=>{
        click();
        if (event.detail) b.blur();
      });
      parent.append(b);
      return b;
    }

    function range(s,parent,key,caption,min,max,step,format) {
      const row=document.createElement("label");
      row.className="range-row";
      const name=document.createElement("span");
      name.textContent=caption;
      const input=document.createElement("input");
      input.type="range";
      input.min=min; input.max=max; input.step=step;
      input.defaultValue=s[key];
      input.dataset.quantity=key;
      input.setAttribute("data-prevent-swipe","");
      const output=document.createElement("output");
      row.append(name,input,output);
      parent.append(row);
      s.ranges[key]={input,output,format};
      input.addEventListener("input",()=>{
        s[key]=input.valueAsNumber;
        updateControls(s);
        paint(s);
      });
      input.addEventListener("pointerup",()=>input.blur());
    }

    function reset(s) {
      Object.assign(s,s.defaults);
      s.elapsed=0;
      updateControls(s);
      if (s===active) sync();
    }

    function choiceRow(parent,caption) {
      const row=document.createElement("div");
      row.className="choice-row";
      const label=document.createElement("span");
      label.textContent=caption;
      row.append(label);
      parent.append(row);
      return row;
    }

    function choice(s,parent,caption,options,read,write) {
      const row=choiceRow(parent,caption);
      for (const [name,action,value] of options) {
        const control=button(row,name,action,()=>{
          write(value);
          updateControls(s);
          paint(s);
        });
        s.choices.push({control,read,value});
      }
    }

    function beginSegment(s,step) {
      s.target=checkpoints[step];
      s.elapsed=reduced.matches?s.target:checkpoints[step-1];
      s.playing=!reduced.matches;
    }

    function setApproachStep(s,value,previous) {
      if (value>previous && value<=2 && previous>=0) {
        beginSegment(s,value);
      } else {
        s.elapsed=checkpoints[value];
        s.target=checkpoints[value];
        s.playing=false;
      }
    }

    function playApproach(s) {
      if (s.step===0 || (s.step===1 && s.elapsed>=s.target)) {
        fragment(s.step);
        return;
      }
      s.playing=!s.playing;
      updateControls(s);
      sync();
    }

    function paceControls(s,parent,options) {
      if (options.play) {
        s.playButton=button(parent,"播放","play",()=>{
          if (s.model==="approach") {
            playApproach(s);
          } else {
            s.playing=!s.playing;
            updateControls(s);
            sync();
          }
        });
      }
      if (options.restart) {
        s.replay=button(parent,options.restart,"replay",()=>{
          if (s.model==="approach") {
            if (s.step!==1) fragment(0);
            beginSegment(s,1);
            updateControls(s);
            sync();
          } else {
            s.elapsed=reduced.matches && s.elapsed===0?1:0;
            sync();
          }
        });
      }
      s.slow=button(parent,"0.5×","slow",()=>{
        s.half=!s.half;
        updateControls(s);
      });
    }

    function setupControls(s) {
      const controls=s.figure.querySelector(".motion-controls");
      if (s.model==="apple-moon") {
        paceControls(s,controls,{play:true});
      } else if (s.model==="force-pair") {
        range(s,controls,"massA","質量 m_A",1,5,.1,n=>n.toFixed(1)+" kg");
        range(s,controls,"massB","質量 m_B",1,5,.1,n=>n.toFixed(1)+" kg");
        range(s,controls,"distance","距離 r",1,5,.1,n=>n.toFixed(1)+" m");
      } else if (s.model.startsWith("inverse")) {
        range(s,controls,"radius","距離 r",1,4,.01,n=>n.toFixed(2)+" R_E");
        choice(s,controls,"定位",[
          ["地表","radius-1",1],["+R_E","radius-2",2],["+2R_E","radius-3",3],["+3R_E","radius-4",4],
        ],()=>s.radius,value=>{s.radius=value;});
      } else if (s.model==="approach") {
        paceControls(s,controls,{play:true,restart:"↻ 重播"});
      } else if (s.model.startsWith("fall")) {
        choice(s,controls,"右圖",[
          ["月球","planet-moon","moon"],["行星 P","planet-p","p"],["行星 Q","planet-q","q"],["行星 R","planet-r","r"],
        ],()=>s.planet,value=>{s.planet=value;s.elapsed=reduced.matches?1:0;});
        paceControls(s,controls,{restart:"↻ 同時放手"});
      } else if (s.model.startsWith("probe")) {
        choice(s,controls,"檢驗質量",[
          ["空點 0 kg","probe-0",0],["1 kg","probe-1",1],["2 kg","probe-2",2],["5 kg","probe-5",5],
        ],()=>s.probeMass,value=>{s.probeMass=value;});
        range(s,controls,"radius","距離 r",1,4,.01,n=>n.toFixed(2)+" R_E");
        s.lineButton=button(controls,"顯示場線","field-lines",()=>{
          s.lines=!s.lines;
          updateControls(s);
          paint(s);
        });
      } else if (s.model.startsWith("points")) {
        choice(s,controls,"檢視",[
          ["看 P 點 g","points-p","p"],["看 Q 點 g","points-q","q"],["看互吸力 F","points-force","force"],
        ],()=>pointView(s),value=>{s.preview=value;});
      }
      if (Object.keys(s.ranges).length) {
        s.reset=button(controls,"還原","reset",()=>reset(s));
      }
      updateControls(s);
    }

    function updateControls(s) {
      for (const [key,{input,output,format}] of Object.entries(s.ranges)) {
        if (input.valueAsNumber!==s[key]) input.value=String(s[key]);
        output.value=format(s[key]);
        input.setAttribute("aria-valuetext",output.value);
      }
      for (const {control,read,value} of s.choices) {
        const selected=read()===value;
        control.setAttribute("aria-pressed",String(selected));
        control.disabled=selected;
      }
      if (s.lineButton) {
        s.lineButton.setAttribute("aria-pressed",String(s.lines));
        s.lineButton.textContent=s.lines?"隱藏場線":"顯示場線";
      }
      if (s.slow) {
        s.slow.disabled=reduced.matches;
        s.slow.setAttribute("aria-pressed",String(s.half));
      }
      if (s.playButton) {
        if (s.model==="approach") {
          s.playButton.disabled=s.step>=2 && s.elapsed>=s.target;
          s.playButton.textContent=s.playing?"暫停":s.step===0?"播放":s.playButton.disabled?"已到地表":"繼續";
        } else {
          s.playButton.disabled=reduced.matches;
          s.playButton.textContent=reduced.matches?"靜態畫面":s.playing?"暫停":"繼續播放";
        }
      }
      if (s.reset) {
        s.reset.disabled=Object.entries(s.defaults).every(([key,value])=>s[key]===value);
      }
    }

    for (const figure of document.querySelectorAll("figure[data-model]")) {
      const model=figure.dataset.model;
      const mode=figure.dataset.mode;
      const canvas=figure.querySelector("canvas");
      const ratio=Math.min(window.devicePixelRatio||1,2);
      canvas.width=Math.round(WIDTH*ratio);
      canvas.height=Math.round(HEIGHT*ratio);
      const ctx=canvas.getContext("2d");
      ctx.setTransform(ratio,0,0,ratio,0,0);
      let defaults={};
      if (model==="force-pair") defaults={massA:2,massB:1,distance:2};
      if (model.startsWith("inverse")) defaults={radius:1};
      if (model.startsWith("probe")) defaults={radius:2,probeMass:1,lines:true};
      const s={
        figure,ctx,model,mode,defaults,...defaults,
        playing:mode==="loop",half:false,elapsed:0,step:0,target:0,
        planet:model==="fall-planets"?"p":"moon",preview:"",
        ranges:{},choices:[],
      };
      setupControls(s);
      bySlide.set(figure.closest("[data-coordinate]"),s);
      paint(s);
    }

    window.addEventListener("blur",()=>{focused=false;sync();});
    window.addEventListener("focus",()=>{focused=true;sync();});
    document.addEventListener("visibilitychange",sync);
    earthImage.addEventListener("load",()=>{if (active) paint(active);});
    reduced.addEventListener("change",()=>{
      if (active?.model==="approach" && reduced.matches) {
        active.elapsed=active.target;
        active.playing=false;
      }
      for (const s of bySlide.values()) updateControls(s);
      sync();
    });

    return {
      activate(slide) {
        const incoming=bySlide.get(slide)||null;
        if (active!==incoming && active) active.figure.dataset.playing="false";
        active=incoming;
        sync();
      },
      step(value) {
        const s=active;
        if (!s || s.step===value) return;
        const previous=s.step;
        s.step=value;
        s.preview="";
        if (s.model==="approach") setApproachStep(s,value,previous);
        if (s.model==="inverse-height") {
          if (value===1) {
            s.radiusBeforeExample=s.radius;
            s.radius=3;
          } else {
            s.radius=s.radiusBeforeExample ?? s.defaults.radius;
          }
        }
        updateControls(s);
        sync();
      },
      suspend(value) {
        if (suspended===value) return;
        suspended=value;
        sync();
      },
      inspect() {
        const s=active;
        if (!s) return {scheduled:Boolean(frame)};
        const state={model:s.model,step:s.step,elapsed:s.elapsed,playing:Boolean(canPlay(s)),scheduled:Boolean(frame)};
        if (s.model==="force-pair") Object.assign(state,attraction(s));
        if (s.model==="approach") state.radius=approachRadius(s.elapsed);
        if (s.model.startsWith("probe")) Object.assign(state,probeValues(s));
        if (s.model.startsWith("points")) state.view=pointView(s);
        if (s.model.startsWith("fall")) state.planet=s.planet;
        return state;
      },
    };
  }

  window.OxfordMotion={mount};
})();
