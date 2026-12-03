(() => {
  "use strict";

  const W=760, H=406, TAU=2*Math.PI;
  const ink="#15283b", blue="#175e7a", force="#973f2e", teal="#17685e";
  const muted="#4d6170", rule="#cbd4d0", paper="#fdfdf8";
  const font='"Noto Sans HK","Microsoft JhengHei","PingFang HK",system-ui,sans-serif';
  const G=6.67e-11, ME=5.97e24, RE=6.37e6, GM=G*ME;
  const lowMinutes=92.4, innerRadius=6.77e6, turnSeconds=8.0;
  const racePeriod=TAU*Math.sqrt(innerRadius**3/GM)/60;
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
  const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
  const degrees=angle=>angle*180/Math.PI;
  const point=(x,y,r,angle)=>[x+r*Math.cos(angle),y+r*Math.sin(angle)];

  function typeface(ctx,size,weight) {
    ctx.font=weight+" "+size+"px "+font;
  }

  function label(ctx,text,x,y,color=ink,size=20,align="left",weight=680) {
    typeface(ctx,size,weight);
    ctx.fillStyle=color;
    ctx.textAlign=align;
    ctx.textBaseline="middle";
    ctx.fillText(text,x,y);
  }

  function subLabel(ctx,text,x,y,color=ink,size=20,align="left",weight=680) {
    const fragments=text.split(/_([A-Za-z0-9])/);
    ctx.save();
    const runs=fragments.map((value,i)=>{
      const sub=i%2===1;
      const runSize=sub?size*.70:size;
      typeface(ctx,runSize,weight);
      return {value,runSize,shift:sub?size*.24:0,gap:sub?size*.09:0,width:ctx.measureText(value).width};
    });
    const measure=runs.reduce((width,run)=>width+run.gap+run.width,0);
    let left=x-(align==="right"?measure:align==="center"?measure/2:0);
    for(const run of runs) {
      left+=run.gap;
      if(run.value) label(ctx,run.value,left,y+run.shift,color,run.runSize,"left",weight);
      left+=run.width;
    }
    ctx.restore();
  }

  function shape(ctx,x,y,w,h,fill,stroke=rule,radius=11) {
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,radius);
    ctx.fillStyle=fill;
    ctx.fill();
    if(stroke) {
      ctx.strokeStyle=stroke;
      ctx.lineWidth=1.4;
      ctx.stroke();
    }
  }

  function path(ctx,points,color,width=2,dash=[]) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for(const p of points.slice(1)) ctx.lineTo(...p);
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function line(ctx,x,y,ex,ey,color=rule,width=2,dash=[]) {
    path(ctx,[[x,y],[ex,ey]],color,width,dash);
  }

  function arrow(ctx,x,y,ex,ey,color,width=4,dash=[]) {
    const length=Math.hypot(ex-x,ey-y);
    if(length<1) return;
    line(ctx,x,y,ex,ey,color,width,dash);
    const angle=Math.atan2(ey-y,ex-x);
    const tip=Math.min(12,length*.38);
    ctx.beginPath();
    ctx.moveTo(ex,ey);
    ctx.lineTo(...point(ex,ey,tip,angle+Math.PI-.55));
    ctx.lineTo(...point(ex,ey,tip,angle+Math.PI+.55));
    ctx.closePath();
    ctx.fillStyle=color;
    ctx.fill();
  }

  function dot(ctx,x,y,r,fill,stroke=null) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,TAU);
    if(fill) {
      ctx.fillStyle=fill;
      ctx.fill();
    }
    if(stroke) {
      ctx.strokeStyle=stroke;
      ctx.lineWidth=1.75;
      ctx.stroke();
    }
  }

  function ring(ctx,x,y,r,color,width=2,dash=[]) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,TAU);
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function globe(ctx,x,y,r,angle=0) {
    ctx.save();
    ctx.translate(x,y);
    ctx.beginPath();
    ctx.arc(0,0,r,0,TAU);
    ctx.clip();
    const ocean=ctx.createRadialGradient(-.30*r,-.35*r,.12*r,0,0,1.1*r);
    ocean.addColorStop(0,"#c4dfe0");
    ocean.addColorStop(.52,"#739eb0");
    ocean.addColorStop(1,"#3e6c84");
    ctx.fillStyle=ocean;
    ctx.fillRect(-r,-r,2*r,2*r);
    ctx.rotate(-angle);
    const land=[
      [[-.94,-.14],[-.85,-.57],[-.57,-.71],[-.33,-.61],[-.27,-.36],[-.47,-.22],[-.42,.04],[-.61,.07],[-.68,-.15]],
      [[-.42,.12],[-.25,.11],[-.09,.31],[-.17,.52],[-.24,.72],[-.42,.90],[-.47,.48],[-.58,.29]],
      [[-.11,-.46],[.08,-.67],[.32,-.70],[.58,-.59],[.80,-.58],[.94,-.41],[.64,-.28],[.51,-.00],[.34,-.12],[.37,-.33],[.14,-.28]],
      [[.02,-.22],[.31,-.23],[.41,-.03],[.27,.16],[.19,.43],[.01,.46],[-.14,.26],[-.21,.02]],
      [[.53,.43],[.76,.32],[.91,.53],[.82,.66],[.60,.70],[.51,.61]],
    ];
    for (const contour of land) {
      ctx.beginPath();
      ctx.moveTo(contour[0][0]*r,contour[0][1]*r);
      for(const [u,v] of contour.slice(1))ctx.lineTo(u*r,v*r);
      ctx.closePath();
      ctx.fillStyle="#a9c197";
      ctx.fill();
    }
    ctx.restore();
    ring(ctx,x,y,r,"#486e78",1.4);
  }

  function caption(ctx,text="距離與大小示意") {
    label(ctx,text,380,389,muted,16,"center",560);
  }

  function drawOrbit(ctx,s) {
    const cx=220, cy=203, radius=122;
    const theta=-.64+s.elapsed*TAU/turnSeconds;
    const u=Math.cos(theta), v=Math.sin(theta);
    const x=cx+radius*u, y=cy+radius*v;
    const a=15, dx=-u*a, dy=-v*a, tx=-v*a, ty=u*a;
    shape(ctx,16,16,407,354,"#edf3ef");
    shape(ctx,440,16,304,354,"#f7f7ef");
    label(ctx,"圓形軌道",220,43,ink,24,"center");
    ring(ctx,cx,cy,radius,teal,2,[6,6]);
    globe(ctx,cx,cy,58);
    line(ctx,cx,cy,x,y,teal,1.6,[5,5]);
    dot(ctx,cx,cy,4.5,"#fffdf7",teal);
    arrow(ctx,x,y,x-60*u,y-60*v,force,4.5);
    arrow(ctx,x,y,x-65*v,y+65*u,teal,4.5);
    path(ctx,[[x+dx,y+dy],[x+dx+tx,y+dy+ty],[x+tx,y+ty]],ink,2.4);
    dot(ctx,x,y,7.5,"#fffdf7",ink);

    label(ctx,"引力與切線速度",592,46,ink,23,"center");
    line(ctx,464,86,521,86,rule,1.5);
    subLabel(ctx,"中心天體 M_E",537,87,blue,20);
    arrow(ctx,468,130,516,130,force,4);
    label(ctx,"引力 F 朝地心",536,131,force,20);
    arrow(ctx,468,174,516,174,teal,4);
    label(ctx,"速度 v 沿切線",536,175,teal,20);
    line(ctx,468,215,516,215,teal,1.8,[5,5]);
    label(ctx,"軌道半徑 r",536,216,teal,20);

    shape(ctx,457,250,271,93,"#e9f0ed",null,8);
    if(s.model==="orbit-work" && s.step>=1) {
      label(ctx,"引力不作功",592,279,force,23,"center");
      label(ctx,"速率不變，方向改變",592,315,ink,19,"center");
    } else {
      label(ctx,"F ⟂ v",592,281,ink,28,"center");
      label(ctx,"兩箭嘴在衞星位置成直角",592,314,muted,17,"center");
    }
    caption(ctx);
  }

  const VIEW_TILT=27*Math.PI/180;
  const orbitWorld=132, orbitalCenter=[218,211];
  function projection([x,y,z]) {
    return [
      orbitalCenter[0]+x,
      orbitalCenter[1]+y*Math.sin(VIEW_TILT)-z*Math.cos(VIEW_TILT),
      y*Math.cos(VIEW_TILT)+z*Math.sin(VIEW_TILT),
    ];
  }

  function circlePoints(positions) {
    return Array.from({length:121},(_,i)=>projection(positions(i*TAU/120)));
  }

  function drawParts(ctx,pts,front,color,width,dash=[]) {
    // The globe covers the back segments. Preserve the dashed visible continuation.
    ctx.beginPath();
    for(let i=1;i<pts.length;i++) {
      const a=pts[i-1], b=pts[i];
      if((a[2]+b[2]>=0)!==front) continue;
      ctx.moveTo(a[0],a[1]);
      ctx.lineTo(b[0],b[1]);
    }
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function planePosition(s) {
    const mode=s.mode;
    const high=mode==="latitude";
    const latitude=(s.model==="planes-hk"?22.3:45)*Math.PI/180;
    if(!high) {
      const angle=-.32+s.elapsed*TAU/turnSeconds;
      const track=phi=>mode==="polar"
        ? [orbitWorld*Math.cos(phi),0,orbitWorld*Math.sin(phi)]
        : [orbitWorld*Math.cos(phi),orbitWorld*Math.sin(phi),0];
      return {mode,track,body:track(angle), center:[0,0,0], angle};
    }
    const launch=.47;
    const height=orbitWorld*Math.sin(latitude);
    const cylindricalRadius=orbitWorld*Math.cos(latitude);
    const track=phi=>[cylindricalRadius*Math.cos(phi),cylindricalRadius*Math.sin(phi),height];
    const start=track(launch);
    const tangent=[-Math.sin(launch),Math.cos(launch),0];
    const tangentArc=angle=>start.map((p,i)=>p*Math.cos(angle)+orbitWorld*tangent[i]*Math.sin(angle));
    const angle=s.reduced?.42:Math.min(1,(s.elapsed%3.7)/2.6)*.65;
    return {mode,track,tangentArc,body:tangentArc(angle),center:[0,0,height],angle,latitude};
  }

  function drawPlanes(ctx,s) {
    const set=planePosition(s);
    const invalid=set.mode==="latitude";
    const circle=circlePoints(set.track);
    const equator=circlePoints(phi=>[orbitWorld*Math.cos(phi),orbitWorld*Math.sin(phi),0]);
    const cx=orbitalCenter[0], cy=orbitalCenter[1], radius=66;
    const accent=invalid?"#ac7763":teal;
    shape(ctx,16,16,405,355,"#edf3ef");
    shape(ctx,438,16,307,355,"#f7f6ee");
    const type=invalid?"高緯度假想小圓":set.mode==="polar"?"極地圓軌道":"赤道圓軌道";
    label(ctx,type,218,42,ink,24,"center");
    if(set.mode!=="equator")drawParts(ctx,equator,false,"#aabbb2",1.4,[4,6]);
    drawParts(ctx,circle,false,accent,2.3,[4,5]);
    globe(ctx,cx,cy,radius);
    line(ctx,cx,80,cx,332,"#819d9c",1.5,[4,4]);
    label(ctx,"北",cx+12,75,muted,16);
    label(ctx,"南",cx+12,337,muted,16);
    if(set.mode!=="equator")drawParts(ctx,equator,true,"#9bb9af",1.5,[4,5]);
    drawParts(ctx,circle,true,accent,2.55,invalid?[5,5]:[]);
    const [qx,qy]=projection(set.center);
    if(invalid) {
      const arc=[];
      for(let i=0;i<=30;i++)arc.push(projection(set.tangentArc(set.angle*i/30)).slice(0,2));
      path(ctx,arc,teal,3.6);
      dot(ctx,qx,qy,5.5,paper,force);
    }
    dot(ctx,cx,cy,4.5,"#fffdf7",ink);
    const [px,py,depth]=projection(set.body);
    const partlyBehind=depth<0 && Math.hypot(px-cx,py-cy)<radius;
    if(partlyBehind)ctx.globalAlpha=.48;
    arrow(ctx,px,py,px+(cx-px)*.70,py+(cy-py)*.70,force,4);
    dot(ctx,px,py,7.5,paper,ink);
    ctx.globalAlpha=1;

    if(!invalid) {
      label(ctx,"圓心在地心",592,56,blue,24,"center");
      ring(ctx,591,172,69,teal,2,[5,5]);
      dot(ctx,591,172,8,blue);
      arrow(ctx,656,146,604,167,force,4);
      label(ctx,"引力指向圓心",592,274,force,22,"center");
      label(ctx,"軌道平面穿過地心",592,319,ink,19,"center");
    } else {
      label(ctx,"起點的引力分量",592,48,ink,22,"center");
      const latitude=degrees(set.latitude);
      label(ctx,(s.model==="planes-hk"?"香港北緯 ":"示意北緯 ")+latitude.toFixed(1)+"°",592,80,blue,19,"center");
      const a=689, b=115;
      const fx=124*Math.cos(set.latitude);
      const fz=124*Math.sin(set.latitude);
      arrow(ctx,a,b,a-fx,b,force,2.6,[5,4]);
      arrow(ctx,a,b,a,b+fz,force,2.6,[5,4]);
      line(ctx,a-fx,b,a-fx,b+fz,"#c69787",1.5,[5,4]);
      line(ctx,a,b+fz,a-fx,b+fz,"#c69787",1.5,[5,4]);
      arrow(ctx,a,b,a-fx,b+fz,force,4.3);
      label(ctx,"F",a-fx-14,b+fz+8,force,23,"right");
      label(ctx,"向小圓圓心",467,244,ink,18);
      label(ctx,(fx/124).toFixed(4)+" F",719,244,force,20,"right");
      label(ctx,"向赤道平面",467,275,ink,18);
      label(ctx,(fz/124).toFixed(4)+" F",719,275,force,20,"right");
      line(ctx,463,301,494,301,accent,2.3,[5,4]);
      label(ctx,"假想小圓",506,301,muted,17);
      line(ctx,463,333,494,333,teal,3.4);
      label(ctx,"實際軌道偏離小圓",506,333,teal,17);
    }
    caption(ctx);
  }

  function rates(ratio) {
    return {v:ratio**-.5,omega:ratio**-1.5,T:ratio**1.5};
  }

  function racePhases(s) {
    if(s.reduced)return [Math.PI/2,(Math.PI/2)*rates(s.mode==="mass"?1:s.ratio).omega];
    return [s.phase1,s.phase2];
  }

  function drawRacer(ctx,x,y,r,theta,bodySize,color) {
    const [px,py]=point(x,y,r,theta-Math.PI/2);
    dot(ctx,px,py,bodySize,color,paper);
  }

  function drawRace(ctx,s) {
    const [p1,p2]=racePhases(s);
    if(s.mode==="mass") {
      for(const [i,x,phase,marker,paint] of [[1,16,p1,7,teal],[2,389,p2,11,blue]]) {
        const cx=x+178, cy=194;
        shape(ctx,x,16,355,350,i===1?"#edf3ed":"#e8f0f3");
        subLabel(ctx,i===1?"m_1 = 1.00 kg":"m_2 = 5.00 kg",cx,47,paint,22,"center");
        ring(ctx,cx,cy,104,teal,2.3,[6,5]);
        globe(ctx,cx,cy,46);
        drawRacer(ctx,cx,cy,104,phase,marker,paint);
        subLabel(ctx,i===1?"r_1 = r_2":"v_1 = v_2",cx,334,teal,19,"center");
      }
      caption(ctx,"同半徑、不同質量 · 角速率和週期相同");
      return;
    }

    const {ratio}=s;
    const {v,omega,T}=rates(ratio);
    const cx=210,cy=200,r1=56,r2=r1*ratio;
    shape(ctx,16,15,394,366,"#edf3ee");
    shape(ctx,427,15,317,366,"#f6f7ee");
    ring(ctx,cx,cy,r1,teal,2.2,[5,5]);
    if(ratio===1) {
      ring(ctx,cx,cy,r2,blue,1.7,[2,7]);
    } else {
      ring(ctx,cx,cy,r2,blue,2.5,[7,5]);
    }
    globe(ctx,cx,cy,32);
    drawRacer(ctx,cx,cy,r2,p2,9.5,blue);
    drawRacer(ctx,cx,cy,r1,p1,ratio===1?4.3:7,teal);
    label(ctx,ratio===1?"同一圓形軌道":"內外軌比較",585,47,ink,23,"center");
    subLabel(ctx,"半徑比 r_2/r_1",452,95,teal,20);
    label(ctx,ratio.toFixed(2),720,95,teal,21,"right");
    line(ctx,450,124,720,124,rule);
    subLabel(ctx,"速率比 v_2/v_1",452,157,teal,20);
    label(ctx,v.toFixed(4),720,157,teal,21,"right");
    subLabel(ctx,"角速率比 ω_2/ω_1",452,206,blue,20);
    label(ctx,omega.toFixed(4),720,206,blue,21,"right");
    subLabel(ctx,"週期比 T_2/T_1",452,255,blue,20);
    label(ctx,T.toFixed(4),720,255,blue,21,"right");
    line(ctx,450,291,720,291,rule);
    subLabel(ctx,"外軌週期 T_2",452,331,blue,19);
    label(ctx,(racePeriod*T).toFixed(1)+" 分鐘",720,331,blue,20,"right");
    caption(ctx);
  }

  const syncModes={
    geo:{title:"地球靜止軌道",hours:24,timeLabel:"24 小時",earthTurn:15,drawRadius:120},
    low:{title:"天宮低軌",hours:lowMinutes/60,timeLabel:"92.4 分鐘",earthTurn:60,drawRadius:79},
    high:{title:"超高軌道",hours:36,timeLabel:"36 小時",earthTurn:15,drawRadius:144},
  };

  function syncPosition(mode,elapsed) {
    const setup=syncModes[mode];
    const hours=elapsed*24/setup.earthTurn;
    const earthAngle=TAU*hours/24;
    const satelliteAngle=TAU*hours/setup.hours;
    const drift=360/setup.hours-15;
    const realRadius=Math.cbrt(GM*(setup.hours*3600/TAU)**2);
    const delta=wrap(drift*hours*Math.PI/180);
    const east=realRadius*Math.sin(delta);
    const up=realRadius*Math.cos(delta)-RE;
    return {setup,earthAngle,satelliteAngle,drift,delta,visible:up>=0,viewAngle:Math.atan2(east,up)};
  }

  function effectiveSyncTime(s) {
    if(!s.reduced) return s.elapsed;
    if(s.mode==="low") return .14;
    if(s.mode==="high") return 4;
    return 0;
  }

  function flatSatellite(ctx,x,y,angle=0) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    shape(ctx,-12,-3.9,7.5,7.8,"#547f96",null,1);
    shape(ctx,4.5,-3.9,7.5,7.8,"#547f96",null,1);
    shape(ctx,-4,-6,8,12,"#e5c892",ink,2);
    ctx.restore();
  }

  function skyDot(viewAngle) {
    return [568+116*Math.sin(viewAngle),232-104*Math.cos(viewAngle)];
  }

  function skyTrail(ctx,time) {
    for(let i=0;i<18;i++) {
      const a=time-.68+i*.04, b=a+.04;
      if(a<0 || b>time) continue;
      const older=syncPosition("low",a);
      const newer=syncPosition("low",b);
      if(!older.visible || !newer.visible) continue;
      ctx.globalAlpha=.12+i*.023;
      line(ctx,...skyDot(older.viewAngle),...skyDot(newer.viewAngle),teal,3.2);
    }
    ctx.globalAlpha=1;
  }

  function drawSync(ctx,s) {
    const time=effectiveSyncTime(s);
    const now=syncPosition(s.mode,time);
    const {setup,drift,visible,viewAngle}=now;
    const x=189, y=200, r=47;
    const ground=point(x,y,r,-Math.PI/2-now.earthAngle);
    const orbit=point(x,y,setup.drawRadius,-Math.PI/2-now.satelliteAngle);
    shape(ctx,16,16,352,357,"#e9f1f4");
    shape(ctx,385,16,359,357,"#f5f7ef");
    label(ctx,"北極俯視",191,43,ink,24,"center");
    ring(ctx,x,y,setup.drawRadius,teal,2,[5,5]);
    globe(ctx,x,y,r,now.earthAngle);
    ctx.beginPath();
    ctx.arc(x,y,r+12,2.72,4.10);
    ctx.strokeStyle=blue;ctx.lineWidth=2.4;ctx.stroke();
    arrow(ctx,...point(x,y,r+12,2.77),...point(x,y,r+12,2.60),blue,2.4);
    if(visible)line(ctx,...ground,...orbit,teal,2,[5,5]);
    dot(ctx,...ground,5.7,teal,paper);
    flatSatellite(ctx,...orbit,-now.satelliteAngle);
    dot(ctx,40,355,5,teal);
    label(ctx,"地面觀察站",52,355,teal,16);
    subLabel(ctx,"地球半徑 R_E",342,355,teal,16,"right");

    label(ctx,"地面觀察者視角",565,43,ink,23,"center");
    if(s.model==="earth-sync")label(ctx,"T = "+setup.timeLabel,567,76,blue,20,"center");
    label(ctx,"天頂",568,102,muted,17,"center");
    const sky=[];
    for(let i=0;i<=90;i++)sky.push(skyDot(-Math.PI/2+Math.PI*i/90));
    path(ctx,sky,"#a5bcb7",1.7,[5,5]);
    line(ctx,429,232,706,232,"#809d91",2);
    if(s.mode==="low" && !s.reduced) skyTrail(ctx,time);
    if(visible) {
      const spot=skyDot(viewAngle);
      line(ctx,568,232,...spot,teal,2.1,[4,5]);
      flatSatellite(ctx,...spot,0);
    }
    dot(ctx,568,232,5.5,teal,paper);
    label(ctx,"西",429,257,muted,17,"center");
    label(ctx,"東",706,257,muted,17,"center");
    const direction=drift===0?"天頂位置固定":drift>0?"相對向東超前":"相對向西落後";
    label(ctx,visible?direction:"地平線下 · "+direction,566,282,visible?teal:muted,18,"center");
    label(ctx,"相對角速率",405,322,blue,18);
    const rate=(drift>0?"+":"")+drift.toFixed(1)+"°/小時";
    label(ctx,rate,726,322,blue,20,"right");
    if(s.mode==="low")label(ctx,"低軌慢速示範時基",566,353,muted,17,"center");
    caption(ctx);
  }

  const renderers={
    "orbit-derivation":drawOrbit,"orbit-work":drawOrbit,
    planes:drawPlanes,"planes-hk":drawPlanes,
    race:drawRace,
    "earth-sync":drawSync,tiangong:drawSync,
  };
  const groupFor=model=>{
    if(model.startsWith("orbit"))return "orbit";
    if(model.startsWith("planes"))return "planes";
    return model==="race"?"race":"sync";
  };
  const defaults={planes:"equator","planes-hk":"latitude",race:"mass","earth-sync":"geo",tiangong:"low"};

  function mount() {
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const figures=new Map();
    let active=null, frame=0, last=null, suspended=false, focused=true;

    function available(s) {
      return Boolean(s && s.playing && !suspended && focused && !document.hidden && !reduced.matches);
    }

    function draw(s) {
      const {ctx,figure}=s;
      ctx.clearRect(0,0,W,H);
      ctx.fillStyle=paper;
      ctx.fillRect(0,0,W,H);
      renderers[s.model](ctx,s);
      figure.dataset.playing=String(s===active && available(s));
      figure.dataset.step=String(s.step);
      if(s.mode)figure.dataset.view=s.mode;
    }

    function sync() {
      cancelAnimationFrame(frame);
      frame=0;
      last=null;
      if(!active)return;
      draw(active);
      if(available(active))frame=requestAnimationFrame(tick);
    }

    function tick(now) {
      frame=0;
      const s=active;
      if(!available(s))return;
      const dt=(last===null?0:Math.min((now-last)/1000,.075))*(s.half?.5:1);
      last=now;
      s.elapsed+=dt;
      if(s.group==="race") {
        s.phase1+=TAU*dt/turnSeconds;
        const q=s.mode==="mass"?1:s.ratio;
        if(q===1) s.phase2=s.phase1;
        else s.phase2+=TAU*dt/turnSeconds*rates(q).omega;
      }
      draw(s);
      if(available(s))frame=requestAnimationFrame(tick);
    }

    function button(container,title,action,click) {
      const node=document.createElement("button");
      node.type="button";
      node.textContent=title;
      node.dataset.motionAction=action;
      node.addEventListener("click",event=>{
        click();
        if(event.detail)node.blur();
      });
      container.append(node);
      return node;
    }

    function redraw(s) {
      controlsState(s);
      if(s===active) sync();
      else draw(s);
    }

    function resetClocks(s) {
      s.elapsed=0;
      s.phase1=0;
      s.phase2=0;
    }

    function select(s,mode) {
      s.mode=mode;
      resetClocks(s);
    }

    function switches(s,container,modes) {
      const row=document.createElement("div");
      row.className="choice-row";
      row.setAttribute("role","group");
      row.setAttribute("aria-label","選擇軌道示範");
      container.append(row);
      for(const [mode,title] of modes) {
        s.switches[mode]=button(row,title,"mode-"+mode,()=>{
          select(s,mode);
          redraw(s);
        });
      }
    }

    function setupRange(s,container) {
      const row=document.createElement("label");
      row.className="range-row";
      const name=document.createElement("span");
      const input=document.createElement("input");
      const output=document.createElement("output");
      name.textContent="半徑比 r₂／r₁";
      input.type="range";
      input.min="1";
      input.max="3";
      input.step=".01";
      input.defaultValue="2";
      input.dataset.quantity="ratio";
      input.setAttribute("data-prevent-swipe","");
      row.append(name,input,output);
      container.append(row);
      s.range={row,input,output};
      input.addEventListener("input",()=>{
        s.ratio=input.valueAsNumber;
        if(s.ratio===1)s.phase2=s.phase1;
        controlsState(s);
        draw(s);
      });
      input.addEventListener("pointerup",()=>input.blur());
      s.reset=button(container,"還原","reset",()=>{
        s.ratio=2;
        resetClocks(s);
        redraw(s);
      });
    }

    function controlsState(s) {
      s.play.disabled=reduced.matches;
      s.play.textContent=reduced.matches?"靜態畫面":s.playing?"暫停":"繼續播放";
      s.play.setAttribute("aria-pressed",String(s.playing && !reduced.matches));
      for(const [key,node] of Object.entries(s.switches)) {
        const chosen=s.mode===key;
        node.disabled=chosen;
        node.setAttribute("aria-pressed",String(chosen));
      }
      if(s.slow) {
        s.slow.disabled=reduced.matches;
        s.slow.setAttribute("aria-pressed",String(s.half));
      }
      if(s.range) {
        const {row,input,output}=s.range;
        row.hidden=s.mode!=="radii";
        input.value=String(s.ratio);
        output.value=s.ratio.toFixed(2);
        input.setAttribute("aria-valuetext",output.value);
        s.reset.hidden=row.hidden;
        s.reset.disabled=s.ratio===2;
        s.restart.disabled=reduced.matches;
      }
    }

    function setup(s) {
      const parent=s.figure.querySelector(".motion-controls");
      if(s.group==="planes")switches(s,parent,[
        ["equator","赤道圓軌道 ✓"],["polar","傾斜／極地圓軌道 ✓"],["latitude","高緯度小圓 ✗"],
      ]);
      if(s.group==="race")switches(s,parent,[["mass","同半徑・不同質量"],["radii","內外軌比較"]]);
      if(s.group==="sync")switches(s,parent,Object.entries(syncModes).map(([key,mode])=>[key,mode.title]));
      s.play=button(parent,"暫停","play",()=>{
        s.playing=!s.playing;
        redraw(s);
      });
      if(s.group==="race")s.restart=button(parent,"↻ 同時出發","restart",()=>{
        resetClocks(s);
        s.playing=true;
        redraw(s);
      });
      if(s.group!=="planes")s.slow=button(parent,"0.5×","slow",()=>{
        s.half=!s.half;
        controlsState(s);
      });
      if(s.group==="race")setupRange(s,parent);
      controlsState(s);
    }

    for(const figure of document.querySelectorAll("figure[data-model]")) {
      const {model}=figure.dataset;
      const canvas=figure.querySelector("canvas");
      const ratio=Math.min(window.devicePixelRatio||1,2);
      canvas.width=Math.round(W*ratio);
      canvas.height=Math.round(H*ratio);
      const ctx=canvas.getContext("2d");
      ctx.setTransform(ratio,0,0,ratio,0,0);
      const state={
        ctx,figure,model,group:groupFor(model),mode:defaults[model],
        step:0,ratio:2,phase1:0,phase2:0,elapsed:0,playing:true,half:false,
        reduced:reduced.matches,switches:{},previousMode:null,previousRatio:null,
      };
      figures.set(figure.closest("[data-coordinate]"),state);
      setup(state);
      draw(state);
    }

    window.addEventListener("blur",()=>{focused=false;sync();});
    window.addEventListener("focus",()=>{focused=true;sync();});
    document.addEventListener("visibilitychange",sync);
    reduced.addEventListener("change",()=>{
      for(const state of figures.values()) {
        state.reduced=reduced.matches;
        controlsState(state);
      }
      sync();
    });

    return {
      activate(slide) {
        const next=figures.get(slide)||null;
        if(active && active!==next)active.figure.dataset.playing="false";
        active=next;
        sync();
      },
      step(value) {
        const s=active;
        if(!s || value===s.step)return;
        s.step=value;
        if(s.model==="planes" || s.group==="race") {
          if(value===1) {
            s.previousMode=s.mode;
            s.previousRatio=s.ratio;
            select(s,s.model==="planes"?"latitude":"radii");
          } else {
            select(s,s.previousMode??defaults[s.model]);
            s.ratio=s.previousRatio??2;
          }
        }
        redraw(s);
      },
      suspend(value) {
        if(value===suspended)return;
        suspended=value;
        sync();
      },
      inspect() {
        const s=active;
        if(!s) return {scheduled:Boolean(frame)};
        const state={model:s.model,mode:s.mode,step:s.step,elapsed:s.elapsed,playing:available(s),scheduled:Boolean(frame)};
        if(s.group==="race")Object.assign(state,{ratio:s.ratio,angles:racePhases(s),rates:rates(s.mode==="mass"?1:s.ratio)});
        if(s.group==="planes") {
          const {body,center,angle,latitude}=planePosition(s);
          Object.assign(state,{body,center,angle,latitude});
        }
        if(s.group==="sync")Object.assign(state,syncPosition(s.mode,effectiveSyncTime(s)));
        return state;
      },
    };
  }

  window.OxfordMotion={mount};
})();
