(() => {
  "use strict";

  const W=760, H=406, TAU=2*Math.PI;
  const ink="#15283b", muted="#4d6170", rule="#cbd4d0", paper="#fdfdf8";
  const live="#973f2e", neutral="#175e7a", earth="#17685e", off="#a4b2b1";
  const font='"Microsoft JhengHei","Noto Sans HK","PingFang HK",system-ui,sans-serif';
  const faults=["normal","heavy","short","high"];
  const faultTitles={normal:"正常",heavy:"超負荷",short:"短路",high:"過高電壓"};
  const faultTime={heavy:1.10,short:.65,high:.90};

  function typeface(ctx,size,weight) {
    ctx.font=weight+" "+size+"px "+font;
  }

  function label(ctx,value,x,y,color=ink,size=20,align="left",weight=690) {
    typeface(ctx,size,weight);
    ctx.fillStyle=color;
    ctx.textAlign=align;
    ctx.textBaseline="middle";
    ctx.fillText(value,x,y);
  }

  function subLabel(ctx,value,x,y,color=ink,size=20,align="left",weight=690) {
    ctx.save();
    const runs=value.split(/_([A-Za-z0-9]+)/).map((part,index)=>{
      const sub=index%2===1, runSize=sub?size*.7:size;
      typeface(ctx,runSize,weight);
      return {part,runSize,shift:sub?size*.24:0,gap:sub?size*.09:0,
        width:ctx.measureText(part).width};
    });
    const total=runs.reduce((sum,run)=>sum+run.width+run.gap,0);
    let left=x-(align==="right"?total:align==="center"?total/2:0);
    for (const run of runs) {
      left+=run.gap;
      if(run.part) label(ctx,run.part,left,y+run.shift,color,run.runSize,"left",weight);
      left+=run.width;
    }
    ctx.restore();
  }

  function box(ctx,x,y,w,h,fill,stroke=null,radius=9) {
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,Math.min(w/2,h/2,radius));
    ctx.fillStyle=fill;
    ctx.fill();
    if(stroke) {
      ctx.strokeStyle=stroke;
      ctx.lineWidth=1.2;
      ctx.stroke();
    }
  }

  function line(ctx,points,color=ink,width=2.4,dash=[]) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for(const point of points.slice(1)) ctx.lineTo(...point);
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function dot(ctx,x,y,radius,fill=ink) {
    ctx.fillStyle=fill;
    ctx.beginPath();
    ctx.arc(x,y,radius,0,TAU);
    ctx.fill();
  }

  function trace(ctx,points,offset,color=ink,spacing=58,radius=3) {
    const legs=points.slice(1).map(([x,y],i)=>Math.hypot(x-points[i][0],y-points[i][1]));
    const length=legs.reduce((sum,leg)=>sum+leg,0);
    for(let mark=0;mark<length;mark+=spacing) {
      let d=((mark+offset)%length+length)%length;
      for(let i=0;i<legs.length;i++) {
        const span=legs[i];
        if(d<span) {
          const [x,y]=points[i], [u,v]=points[i+1];
          dot(ctx,x+(u-x)*d/span,y+(v-y)*d/span,radius,color);
          break;
        }
        d-=span;
      }
    }
  }

  function contact(ctx,x,y,closed,color=ink,width=35) {
    line(ctx,[[x,y],[x+width-3,closed?y:y-16]],color,2.5);
    dot(ctx,x,y,4.2,color);
    dot(ctx,x+width,y,4.2,color);
    dot(ctx,x,y,2.3,paper);
    dot(ctx,x+width,y,2.3,paper);
  }

  function fuse(ctx,x,y,opened,heating=false) {
    box(ctx,x,y-11,62,22,heating?"#f2c4aa":"#fffdf7",live,4);
    if(opened) {
      line(ctx,[[x,y],[x+24,y]],live);
      line(ctx,[[x+38,y],[x+62,y]],off);
    } else line(ctx,[[x,y],[x+62,y]],live,3);
  }

  function ground(ctx,x,y) {
    line(ctx,[[x,y-13],[x,y]],earth,2.7);
    for(const [i,w] of [24,16,7].entries()) line(ctx,[[x-w/2,y+i*5],[x+w/2,y+i*5]],earth,2.1);
  }

  function bulb(ctx,x,y,on,r=23) {
    dot(ctx,x,y,r,on?"#f5dfb6":"#e6edeb");
    ctx.strokeStyle=on?live:muted;
    ctx.lineWidth=2.2;
    ctx.stroke();
    line(ctx,[[x-r+2,y],[x-9,y],[x-4,y-7],[x+4,y-7],[x+9,y],[x+r-2,y]],on?live:muted,2);
  }

  function panels(ctx,left,right) {
    box(ctx,22,19,443,332,"#f4f7f3",rule,13);
    box(ctx,480,19,258,332,"#fffdf7",rule,13);
    label(ctx,left,40,46,ink,24);
    label(ctx,right,498,46,ink,23);
  }

  function metric(ctx,name,value,y,color=neutral) {
    subLabel(ctx,name,499,y,color,19);
    subLabel(ctx,value,722,y,color,22,"right",760);
    line(ctx,[[498,y+18],[722,y+18]],rule,1);
  }

  function ribbon(ctx,message,color=muted) {
    const fill=color===live?"#f4e5dd":color===earth?"#e8f0e9":"#edf1ed";
    box(ctx,22,361,716,32,fill,rule,7);
    label(ctx,message,380,377,color,17,"center");
  }

  function drawAC(ctx,s,m) {
    box(ctx,22,19,308,332,"#f4f7f3",rule,13);
    box(ctx,346,19,392,332,"#fffdf7",rule,13);
    label(ctx,"插座及電器",41,46,ink,24);
    label(ctx,"活線對地電勢",366,46,ink,24);
    const [x0,x1]=[404,715], [mid,amp]=[158,65];
    line(ctx,[[x0,77],[x0,237]],rule,1.3);
    line(ctx,[[x0,mid],[x1,mid]],neutral,1.6);
    for(const [sign,y] of [["＋",mid-amp],["−",mid+amp]]) {
      subLabel(ctx,sign+"V_p",394,y,live,17,"right");
      line(ctx,[[x0,y],[x1,y]],rule,1,[4,5]);
    }
    label(ctx,"0 V",393,mid,neutral,16,"right");
    const wave=Array.from({length:81},(_,i)=>[x0+(x1-x0)*i/80,mid-amp*Math.sin(TAU*i/80)]);
    line(ctx,wave,live,3);
    const phase=(m.angle%TAU)/TAU, markerX=x0+(x1-x0)*phase, markerY=mid-amp*m.voltageRatio;
    line(ctx,[[markerX,82],[markerX,232]],muted,1.2,[4,5]);
    dot(ctx,markerX,markerY,5,live);
    subLabel(ctx,"I_L",373,272,neutral,20);
    subLabel(ctx,"I_N",373,305,neutral,20);
    subLabel(ctx,"I_E",373,333,earth,20);
    label(ctx,m.plugged?"同一回路，大小相同":"0 A",712,272,neutral,20,"right");
    label(ctx,m.direction,712,305,neutral,20,"right");
    label(ctx,"0 A",712,333,earth,20,"right");
    box(ctx,48,83,77,190,"#e7efed",rule,12);
    label(ctx,"L",67,126,live,20);
    label(ctx,"N",67,182,neutral,20);
    label(ctx,"E",67,238,earth,20);
    for(const [y,color] of [[128,live],[184,neutral],[240,earth]]) dot(ctx,109,y,4.4,color);
    box(ctx,196,87,104,185,"#f8f3e9",rule,11);
    label(ctx,"電器",247,108,ink,18,"center");
    const left=m.plugged?109:166;
    line(ctx,[[left,128],[246,128],[246,149]],m.plugged?live:off);
    line(ctx,[[left,184],[246,184],[246,165]],m.plugged?neutral:off);
    line(ctx,[[left,240],[246,240],[246,258]],earth,2.4,m.plugged?[]:[4,5]);
    bulb(ctx,246,157,m.plugged,16);
    ground(ctx,246,301);
    line(ctx,[[246,272],[246,288]],earth,2.5);
    if(m.plugged && !s.reduced && Math.abs(m.voltageRatio)>.015) {
      trace(ctx,[[109,128],[246,128],[246,149],[246,184],[109,184]],(1-Math.cos(m.angle))*61,neutral,47);
    }
    label(ctx,m.plugged?"已接上電器":"插座未接上電器",173,326,ink,19,"center");
    ribbon(ctx,m.plugged
      ? s.reduced?"正半週 L→N · 負半週 N→L · 地線正常無電流":"負載成閉合回路 · 地線正常無電流"
      : "市電電勢圖仍顯示 · 負載回路開路");
  }

  function drawRing(ctx,s,m) {
    panels(ctx,s.kind==="ring"?"供電路徑":"並聯插座","插座與電流");
    const flow=m.total>0;
    const L=92,N=215;
    const end=430;
    line(ctx,[[56,L],[end,L]],live,3);
    line(ctx,[[56,N],[end,N]],neutral,3);
    label(ctx,"L",41,L,live,16);
    label(ctx,"N",41,N,neutral,16);
    if(m.ring) {
      line(ctx,[[56,L],[56,63],[end,63],[end,L]],live,2.7);
      line(ctx,[[56,N],[56,251],[end,251],[end,N]],neutral,2.7);
      dot(ctx,56,L,3.7,live); dot(ctx,end,L,3.7,live);
      dot(ctx,56,N,3.7,neutral); dot(ctx,end,N,3.7,neutral);
    }
    for(const [i,x] of [125,242,359].entries()) {
      const on=s.sockets[i];
      line(ctx,[[x,L],[x,128]],live,2.6);
      line(ctx,[[x,N],[x,168]],neutral,2.6);
      dot(ctx,x,L,3.4,live); dot(ctx,x,N,3.4,neutral);
      box(ctx,x-21,127,42,43,on?"#f6e0cb":"#e8edeb",on?live:off,6);
      label(ctx,String(i+1),x,150,on?live:muted,23,"center");
      label(ctx,on?"開 · 2 A":"關 · 0 A",x,289,on?neutral:muted,17,"center");
      if(on && !s.reduced) trace(ctx,[[x,102],[x,125]],s.elapsed*63+i*15,neutral,28,2.5);
    }
    line(ctx,[[58,321],[423,321]],earth,2,[4,4]);
    label(ctx,"E",41,321,earth,16);
    if(flow && !s.reduced) {
      trace(ctx,[[65,L],[417,L]],s.elapsed*73,live,57,2.7);
      trace(ctx,[[417,N],[65,N]],s.elapsed*73,neutral,57,2.7);
      if(m.ring) {
        trace(ctx,[[65,63],[417,63]],s.elapsed*36,live,58,2.5);
        trace(ctx,[[417,251],[65,251]],s.elapsed*36,neutral,58,2.5);
      }
    }
    metric(ctx,"各插座電壓","220 V",92);
    metric(ctx,"總電流",m.total+" A",157);
    metric(ctx,m.ring?"每側約":"主通路",m.perPath+" A",222);
    metric(ctx,"地線 E","0 A",287,earth);
    ribbon(ctx,m.ring?"等效路徑相若時，兩邊電流各約為總量一半":"並聯負載可各自開關，供電端電壓相同");
  }

  function drawFuse(ctx,s,m) {
    panels(ctx,"13 A 保險絲回路",faultTitles[s.mode]);
    const main=m.blown?off:live;
    label(ctx,"L",45,107,live,18);
    label(ctx,"N",45,273,neutral,18);
    line(ctx,[[67,107],[122,107]],live,3);
    fuse(ctx,122,107,m.blown,m.heating);
    line(ctx,[[184,107],[420,107],[420,273],[67,273]],main,2.6);
    line(ctx,[[420,273],[67,273]],neutral,2.4);
    box(ctx,402,162,36,52,m.amps>0&&s.mode!=="short"?"#f7e3cb":"#e9efeb",ink,4);
    label(ctx,"負載",389,237,ink,17,"right");
    if(s.mode==="heavy") {
      line(ctx,[[270,107],[270,273]],main,2.6);
      box(ctx,253,162,34,52,m.blown?"#e9efeb":"#f7e3cb",ink,4);
      label(ctx,"並聯負載",255,237,ink,17,"right");
    }
    if(s.mode==="short") {
      line(ctx,[[302,107],[302,273]],main,4.3);
      label(ctx,"低阻旁路",286,184,m.blown?muted:live,19,"right");
      if(!m.blown && !s.reduced) trace(ctx,[[188,107],[302,107],[302,273],[68,273]],s.elapsed*145,live);
    } else if(!m.blown && !s.reduced) {
      trace(ctx,[[188,107],[420,107],[420,273],[68,273]],s.elapsed*(m.heating?123:68),neutral);
    }
    label(ctx,"13 A　串聯保護",111,72,live,18);
    const input=s.mode==="high"?"110 V → 220 V":"220 V";
    label(ctx,input,65,313,neutral,20);
    metric(ctx,"額定值","13 A",92);
    metric(ctx,"供電 I",m.blown?"0 A":m.ampsLabel,151,m.heating?live:neutral);
    metric(ctx,"保險絲",m.blown?"已熔斷":m.heating?"過流升溫":"完整",210,m.blown||m.heating?live:earth);
    metric(ctx,"負載回路",m.blown?"斷路":s.mode==="short"?"被旁路":"接通",269,m.blown?muted:neutral);
    const message=m.blown?"保險絲已熔斷：請按『更換保險絲』復位":
      s.reduced&&m.heating?"熔斷前定格 · 過流後保險絲會切斷":m.heating?"過流升溫，接着熔斷":"正常電流低於保險絲額定值";
    ribbon(ctx,message,m.blown||m.heating?live:earth);
  }

  function person(ctx,x,y,color) {
    dot(ctx,x,y,11,color);
    line(ctx,[[x,y+11],[x,y+52],[x-13,y+75]],color,3.2);
    line(ctx,[[x,y+52],[x+13,y+75]],color,3.2);
    line(ctx,[[x,y+28],[x-25,y+39]],color,3.2);
    line(ctx,[[x,y+28],[x+23,y+40]],color,3.2);
  }

  function drawTouch(ctx,s,m) {
    panels(ctx,"開關位置與接觸點","量度與判斷");
    const [yl,yn]=[113,274], [left,p]=[64,306];
    label(ctx,"L",41,yl,live,18);
    label(ctx,"N",41,yn,neutral,18);
    const safe=m.hazard?live:earth;
    if(s.onLive) {
      line(ctx,[[left,yl],[122,yl]],live,3);
      contact(ctx,122,yl,s.closed,live,42);
      line(ctx,[[164,yl],[p,yl],[p,yn],[left,yn]],safe,2.6);
      line(ctx,[[p,190],[p,yn],[left,yn]],neutral,2.6);
    } else {
      line(ctx,[[left,yl],[p,yl],[p,yn],[164,yn]],live,2.6);
      contact(ctx,122,yn,s.closed,neutral,42);
      line(ctx,[[left,yn],[122,yn]],neutral,2.6);
      if(s.closed) line(ctx,[[164,yn],[p,yn],[p,190]],neutral,2.6);
    }
    box(ctx,p-17,168,34,61,s.closed?"#f4dfbd":"#e7edeb",ink,5);
    label(ctx,"電器",280,196,ink,16,"right");
    dot(ctx,p,yl,6,safe);
    label(ctx,"P",p+9,yl-22,safe,18);
    const personColor=m.bodyCurrent?live:muted;
    person(ctx,396,204,personColor);
    ground(ctx,396,321);
    if(s.touch) {
      line(ctx,[[p,yl],[370,yl],[370,243]],personColor,2.4,m.bodyCurrent?[]:[5,5]);
      if(m.bodyCurrent && !s.reduced) trace(ctx,[[p,yl],[370,yl],[370,243],[396,257],[409,281]],s.elapsed*92,live,40);
    }
    metric(ctx,"開關位置",s.onLive?"活線 L":"中線 N",88,s.onLive?live:neutral);
    metric(ctx,"正常負載",s.closed?"運作":"停止",147);
    metric(ctx,"P 對地",m.hazard?"活線電勢":"約 0 V",206,safe);
    metric(ctx,"模擬觸碰",!s.touch?"未觸碰":m.bodyCurrent?"人體有電流":"人體無電流",265,m.bodyCurrent?live:earth);
    ribbon(ctx,m.bodyCurrent?"觸碰形成另一條人體對地回路":m.hazard?"P 仍與活線相連":"電器側與活線隔離",m.hazard?live:earth);
  }

  function drawEarth(ctx,s,m) {
    panels(ctx,"金屬外殼的故障","分流與隔離");
    const [top,bottom,ex]=[104,260,423];
    label(ctx,"L",41,top,live,18);
    label(ctx,"N",41,bottom,neutral,18);
    const shell=m.caseLive?live:s.grounded?earth:muted;
    box(ctx,231,81,192,210,m.caseLive?"#f3e1d6":"#edf3ef",shell,14);
    line(ctx,[[62,top],[112,top]],live,2.6);
    fuse(ctx,112,top,m.blown,m.split);
    line(ctx,[[174,top],[299,top],[299,bottom],[62,bottom]],m.blown?off:neutral,2.6);
    line(ctx,[[174,top],[299,top],[299,157]],m.blown?off:live,2.6);
    box(ctx,281,157,36,67,m.normal?"#f0dec3":"#e8ece8",ink,5);
    label(ctx,"電器元件",328,195,ink,17);
    if(s.fault) {
      line(ctx,[[299,top],[340,top],[ex,136]],m.blown?off:live,3);
      dot(ctx,ex,136,5,m.blown?off:live);
      label(ctx,"碰外殼",ex-7,150,m.blown?muted:live,16,"right");
    }
    if(s.grounded) {
      line(ctx,[[ex,272],[ex,309],[69,309]],earth,m.split?5:2.8);
      ground(ctx,69,327);
    }
    if(m.split) {
      const low=[[185,top],[340,top],[ex,136],[ex,309],[69,309]];
      trace(ctx,low,s.elapsed*122,earth,55,3.4);
      line(ctx,[[ex,233],[448,244],[448,309],[ex,309]],live,1.6,[3,5]);
      trace(ctx,[[ex,233],[448,244],[448,309],[ex,309]],s.elapsed*26,live,65,2.2);
    } else if(m.caseLive) {
      line(ctx,[[ex,233],[448,244],[448,306]],live,2.1,[4,5]);
      ground(ctx,448,325);
    } else if(m.normal&&!s.reduced) {
      trace(ctx,[[181,top],[299,top],[299,bottom],[67,bottom]],s.elapsed*63,neutral);
    }
    metric(ctx,"外殼",m.caseLive?"帶活線電勢":s.grounded?"接地":"與 L 分隔",85,shell);
    metric(ctx,"I_load",m.normal?"正常":"0 A",142);
    metric(ctx,"I_E",m.split?"大部分故障電流":"0 A",199,earth);
    subLabel(ctx,"R_E ≪ R_H",498,255,earth,23);
    label(ctx,m.split?"人體路徑的電流較小":m.blown?"低阻分流後已切離活線":"比較地線與人體路徑",498,291,muted,16);
    label(ctx,m.blown?"保險絲熔斷":m.split?"熔斷前分流":"保險絲完整",498,327,m.split||m.blown?live:earth,17);
    ribbon(ctx,m.split?"熔斷前分流 · E 是低阻回路":m.caseLive?"外殼仍連 L · 接觸可經人體到地":m.blown?"熔斷後，電器側與活線隔離":"正常操作 · 地線無電流",m.caseLive?live:earth);
  }

  function drawKettle(ctx,s,m) {
    panels(ctx,"電水煲的家居電路","L、N 與 E 比較");
    const [yL,yN,x]=[111,266,355];
    const active=m.tripped?off:live;
    label(ctx,"L",40,yL,live,18);
    label(ctx,"N",40,yN,neutral,18);
    line(ctx,[[59,yL],[76,yL]],live,2.5);
    fuse(ctx,76,yL,m.fused,s.mode==="short"&&!m.tripped);
    line(ctx,[[138,yL],[406,yL],[406,yN],[59,yN]],active,2.7);
    line(ctx,[[406,yN],[59,yN]],neutral,2.7);
    box(ctx,151,97,56,184,"#edf1eb",rule,6);
    line(ctx,[[151,yL],[207,yL]],active,2.5);
    line(ctx,[[151,yN],[207,yN]],neutral,2.5);
    label(ctx,"M",179,189,ink,24,"center");
    box(ctx,221,97,68,184,m.leakTrip?"#f3ded3":"#e7f0eb",rule,6);
    for(const [y,paint] of [[yL,active],[yN,neutral]]) {
      if(m.leakTrip) {
        line(ctx,[[221,y],[237,y]],paint,2.5);
        contact(ctx,237,y,false,paint,30);
        line(ctx,[[267,y],[289,y]],paint,2.5);
      } else line(ctx,[[221,y],[289,y]],paint,2.5);
    }
    label(ctx,"漏電斷路器",254,73,m.leakTrip?live:ink,17,"center");
    dot(ctx,x,yL,4.4,active);
    dot(ctx,x,yN,4.4,neutral);
    label(ctx,"X",x,89,active,18,"center");
    label(ctx,"Y",x,287,neutral,18,"center");
    box(ctx,386,157,40,59,m.tripped?"#e8ece8":"#f6e3cb",ink,4);
    line(ctx,[[379,132],[448,132],[448,290],[379,290]],muted,1.6,[3,5]);
    line(ctx,[[448,290],[448,320],[426,320]],earth,2.8);
    ground(ctx,426,334);
    if(s.mode==="leak") {
      line(ctx,[[x,yN],[x,310],[448,310]],earth,3);
      if(!m.tripped && !s.reduced) trace(ctx,[[x,yN],[x,310],[448,310]],s.elapsed*78,earth,48);
    }
    if(s.mode==="short") {
      line(ctx,[[x,yL],[x,yN]],m.tripped?off:live,4.2);
      label(ctx,"X–Y 旁路",311,194,m.tripped?muted:live,17,"right");
    }
    if(!m.tripped && !s.reduced) {
      trace(ctx,[[139,yL],[s.mode==="short"?x:406,yL],
        [s.mode==="short"?x:406,yN],[66,yN]],(1-Math.cos(s.elapsed*1.7))*85,neutral,61);
    }
    metric(ctx,"I_L",m.tripped?"0 A":s.mode==="short"?"過流":"正常值",89);
    metric(ctx,"I_N",m.tripped?"0 A":s.mode==="leak"?"較 I_L 小":s.mode==="short"?"等大過流":"與 I_L 等大",150);
    metric(ctx,"I_E",m.tripped?"0 A":s.mode==="leak"?"有分流":"0 A",211,earth);
    label(ctx,m.fused?"保險絲熔斷":m.leakTrip?"漏電斷路器跳掣":s.mode==="leak"?"回流失衡":s.mode==="short"?"低阻旁路":"L / N 正常回流",
      498,278,m.tripped||s.mode!=="normal"?live:earth,20);
    ribbon(ctx,s.mode==="leak"?"Y 接外殼時，部分回流經地線":s.mode==="short"?"X–Y 短路時，過大電流經 L 的保險絲":"M 是千瓦時計 · 正常時 L、N 電流大小相同");
  }

  function drawLamps(ctx,s,m) {
    panels(ctx,"照明支路　220 V","斷路器 C");
    line(ctx,[[59,97],[418,97],[418,281]],neutral,3.1);
    line(ctx,[[59,281],[95,281]],live,3.1);
    contact(ctx,95,281,true,live,43);
    line(ctx,[[138,281],[214,281],[214,128]],live,3.1);
    label(ctx,"C",118,315,live,21,"center");
    label(ctx,"N",42,97,neutral,19);
    label(ctx,"L",42,281,live,19);
    for(const [i,y] of [152,228].entries()) {
      const on=i<m.lamps;
      if(on) line(ctx,[[214,y],[286,y]],live,2.6);
      else {
        line(ctx,[[214,y],[232,y]],live,2.6);
        contact(ctx,232,y,false,off,29);
        line(ctx,[[261,y],[286,y]],off,2.6);
      }
      line(ctx,[[330,y],[418,y]],on?neutral:off,2.6);
      bulb(ctx,308,y,on,22);
      subLabel(ctx,i===0?"L_1":"L_2",309,y-39,on?live:muted,20,"center");
      if(on&&!s.reduced) trace(ctx,[[220,y],[281,y]],s.elapsed*62+i*24,neutral,33,2.5);
    }
    metric(ctx,"點亮燈數",m.lamps+" 盞",90);
    metric(ctx,"每燈電流","0.455 A",155);
    metric(ctx,"C 總電流",m.current.toFixed(3)+" A",220);
    metric(ctx,"C 額定值","1 A",285);
    ribbon(ctx,"每盞電燈 220 V、100 W · 並聯時各用額定電壓",earth);
  }

  function drawLightingFault(ctx,s,m) {
    panels(ctx,"照明電路　S 閉合","對地電勢");
    const [xw,xz,top,bottom]=[203,425,104,250];
    line(ctx,[[55,top],[xw,top],[xz,top],[xz,bottom],[393,bottom]],live,3);
    contact(ctx,357,bottom,true,live,36);
    line(ctx,[[357,bottom],[304,bottom]],live,3);
    bulb(ctx,281,bottom,!m.broken,23);
    const color=m.broken?live:neutral;
    line(ctx,[[258,bottom],[xw,bottom],[m.broken?139:56,bottom]],color,3);
    if(m.broken) {
      line(ctx,[[56,bottom],[108,bottom]],neutral,3);
      dot(ctx,108,bottom,4.6,neutral); dot(ctx,139,bottom,4.6,live);
      label(ctx,"X 到中線斷開",121,294,live,17,"center");
    }
    [[xw,top,"W",live,-24],[xz,top,"Z",live,-24],
      [xz,bottom,"Y",live,26],[xw,bottom,"X",color,26]].forEach(([x,y,name,c,dy])=>{
      dot(ctx,x,y,4.6,c);
      label(ctx,name,x,y+dy,c,18,"center");
    });
    label(ctx,"B（L）",55,80,live,18);
    label(ctx,"A（N）",55,226,neutral,18);
    label(ctx,"S",377,222,live,17,"center");
    subLabel(ctx,"L_1",281,207,ink,23,"center");
    if(!m.broken&&!s.reduced) trace(ctx,[[64,top],[xz,top],[xz,bottom],[65,bottom]],(1-Math.cos(s.elapsed*1.7))*101,neutral);
    metric(ctx,"W・Y・Z","活線電勢",92,live);
    metric(ctx,"X",m.broken?"活線電勢":"約 0 V",150,m.broken?live:neutral);
    metric(ctx,"燈兩端",m.broken?"約 0 V":"220 V",208,neutral);
    metric(ctx,"I_load",m.broken?"0 A":"0.455 A",266,neutral);
    ribbon(ctx,m.broken?"X 與中線斷開 · 燈兩端同電勢，所以燈不亮":"閉合回路有電勢差，L₁ 正常亮燈",m.broken?live:earth);
  }

  function values(s) {
    if(s.model==="a1") {
      const angle=s.reduced ? Math.PI/2 : TAU*s.elapsed/6;
      const voltageRatio=Math.sin(angle);
      const direction=!s.plugged||Math.abs(voltageRatio)<.015 ? "0 A" :
        voltageRatio>0 ? "L → 電器 → N" : "N → 電器 → L";
      return {angle,voltageRatio,direction,plugged:s.plugged};
    }
    if(s.model==="a2") {
      const total=2*s.sockets.filter(Boolean).length;
      return {total,perPath:s.ring?total/2:total,ring:s.ring,sockets:[...s.sockets]};
    }
    if(s.model==="a3") {
      const amps={normal:1000/220,heavy:3000/220,short:null,high:15}[s.mode];
      const ampsLabel={normal:"4.55 A",heavy:"13.6 A",short:"> 13 A",high:"15 A（示意）"}[s.mode];
      return {mode:s.mode,amps:s.locked?0:amps,ampsLabel,blown:s.locked,heating:s.mode!=="normal"&&!s.locked};
    }
    if(s.model==="a4") {
      const hazard=s.closed||!s.onLive;
      return {hazard,bodyCurrent:s.touch&&hazard,closed:s.closed,onLive:s.onLive,touch:s.touch};
    }
    if(s.model==="a5") {
      return {normal:!s.fault&&!s.locked,caseLive:s.fault&&!s.grounded&&!s.locked,
        blown:s.locked,split:s.fault&&s.grounded&&!s.locked,grounded:s.grounded,fault:s.fault};
    }
    if(s.model==="a6-kettle") {
      return {mode:s.mode,tripped:s.locked,leakTrip:s.locked&&s.mode==="leak",fused:s.locked&&s.mode==="short"};
    }
    if(s.model==="a6-lamps") return {lamps:s.lamps,current:s.lamps*100/220};
    return {broken:s.mode==="broken",targetVoltage:s.mode==="broken"?220:0,current:s.mode==="broken"?0:100/220};
  }

  const renderers={a1:drawAC,a2:drawRing,a3:drawFuse,a4:drawTouch,a5:drawEarth,
    "a6-kettle":drawKettle,"a6-lamps":drawLamps,"a6-light-fault":drawLightingFault};

  function mount() {
    const preference=matchMedia("(prefers-reduced-motion: reduce)");
    const figures=new Map();
    let active=null, frame=0, last=null, focused=true, suspended=false;

    function hasAnimation(s) {
      if(s.step<s.start||s.reduced||s.locked) return false;
      if(s.model==="a2") return s.sockets.some(Boolean);
      if(s.model==="a4") return s.touch&&(s.closed||!s.onLive);
      if(s.model==="a5") return !s.fault||s.grounded;
      if(s.model==="a6-light-fault") return s.mode!=="broken";
      return true;
    }

    function running(s) {
      return Boolean(s&&s.playing&&hasAnimation(s)&&focused&&!suspended&&!document.hidden);
    }

    function draw(s) {
      s.ctx.clearRect(0,0,W,H);
      s.ctx.fillStyle=paper;
      s.ctx.fillRect(0,0,W,H);
      renderers[s.model](s.ctx,s,values(s));
      s.figure.dataset.playing=String(active===s&&running(s));
      s.figure.dataset.step=String(s.step);
    }

    function sync() {
      cancelAnimationFrame(frame);
      frame=0;
      last=null;
      if(!active) return;
      draw(active);
      if(running(active)) frame=requestAnimationFrame(tick);
    }

    function tripAfter(s) {
      if(s.model==="a3") return faultTime[s.mode]??Infinity;
      if(s.model==="a5"&&s.fault&&s.grounded) return 1.6;
      if(s.model==="a6-kettle"&&s.mode!=="normal") return s.mode==="leak"?1.10:.85;
      return Infinity;
    }

    function tick(now) {
      frame=0;
      const s=active;
      if(!running(s)) return;
      const dt=last===null?0:Math.min(.125,(now-last)/1000);
      last=now;
      s.elapsed+=dt*(s.slow?.5:1);
      const threshold=tripAfter(s);
      if(Number.isFinite(threshold)) {
        s.age=Math.min(threshold,s.age+dt);
        if(s.age>=threshold) {
          s.locked=true;
          controlsState(s);
        }
      }
      draw(s);
      if(running(s)) frame=requestAnimationFrame(tick);
    }

    function change(s) {
      controlsState(s);
      if(s===active) sync(); else draw(s);
    }

    function addButton(parent,title,action,handler) {
      const node=document.createElement("button");
      node.type="button";
      node.textContent=title;
      node.dataset.motionAction=action;
      node.addEventListener("click",event=>{
        handler();
        if(event.detail) node.blur();
      });
      parent.append(node);
      return node;
    }

    function selectRow(s,parent,labelText,entries) {
      const row=document.createElement("div");
      row.className="choice-row";
      row.setAttribute("role","group");
      row.setAttribute("aria-label",labelText);
      parent.append(row);
      for(const [key,title,at=0] of entries) {
        const node=addButton(row,title,"mode-"+key,()=>{
          s.mode=key;
          s.age=0;
          if(s.model!=="a3") s.locked=false;
          change(s);
        });
        s.choices.push({row,node,key,at});
      }
    }

    function toggle(s,parent,key,labeling,handler=()=>{}) {
      const node=addButton(parent,labeling(s[key]),key,()=>{
        s[key]=!s[key];
        handler();
        change(s);
      });
      s.toggles.push({node,key,labeling});
    }

    function controlsState(s) {
      for(const {node,key,labeling} of s.toggles) {
        node.textContent=labeling(s[key]);
        node.setAttribute("aria-pressed",String(Boolean(s[key])));
      }
      for(const {node,key,row,at} of s.choices) {
        node.hidden=s.step<at;
        node.disabled=s.mode===key;
        node.setAttribute("aria-pressed",String(s.mode===key));
        row.hidden=[...row.children].every(child=>child.hidden);
      }
      if(s.play) {
        s.play.hidden=!hasAnimation(s);
        s.play.textContent=s.playing?"暫停":"繼續";
        s.play.setAttribute("aria-pressed",String(s.playing));
      }
      if(s.speed) {
        s.speed.hidden=s.reduced;
        s.speed.textContent=s.slow?"1×":"0.5×";
        s.speed.setAttribute("aria-pressed",String(s.slow));
        s.speed.setAttribute("aria-label",s.slow?"恢復 1 倍速度":"改用 0.5 倍速度");
      }
      if(s.replace) {
        s.replace.hidden=!s.locked;
        s.replace.classList.toggle("repair-ready",s.locked);
      }
      if(s.reset) s.reset.disabled=!s.fault&&!s.locked;
      for(const [i,node] of s.socketButtons.entries()) {
        node.textContent="插座 "+(i+1)+"："+(s.sockets[i]?"開":"關");
        node.setAttribute("aria-pressed",String(s.sockets[i]));
      }
      for(const [i,node] of s.lampButtons.entries()) {
        node.disabled=s.lamps===i+1;
        node.setAttribute("aria-pressed",String(s.lamps===i+1));
      }
    }

    for(const figure of document.querySelectorAll("figure[data-model]")) {
      const {model,kind,start}=figure.dataset;
      const canvas=figure.querySelector("canvas");
      const ratio=Math.min(devicePixelRatio||1,2);
      canvas.width=Math.round(W*ratio);
      canvas.height=Math.round(H*ratio);
      const ctx=canvas.getContext("2d");
      ctx.setTransform(ratio,0,0,ratio,0,0);
      const s={figure,ctx,model,kind,start:Number(start),step:0,reduced:preference.matches,elapsed:0,
        age:0,mode:"normal",playing:true,slow:false,locked:false,plugged:false,grounded:true,
        fault:false,touch:false,onLive:true,closed:false,ring:kind==="ring",sockets:[false,true,false],
        lamps:1,choices:[],toggles:[],socketButtons:[],lampButtons:[]};
      figures.set(figure.closest("[data-coordinate]"),s);
      const controls=figure.querySelector(".motion-controls");
      if(model==="a1") toggle(s,controls,"plugged",on=>on?"拔出電器":"插上電器");
      if(model==="a2") {
        for(let i=0;i<3;i++) s.socketButtons.push(addButton(controls,"插座 "+(i+1),"socket-"+(i+1),()=>{
          s.sockets[i]=!s.sockets[i];
          change(s);
        }));
        if(kind==="ring") toggle(s,controls,"ring",on=>on?"環形幹線（切至單線）":"單線幹線（切至環形）");
      }
      if(model==="a3") {
        selectRow(s,controls,"過電流情境",faults.map(key=>[key,faultTitles[key]]));
        s.replace=addButton(controls,"更換保險絲","replace",()=>{
          s.locked=false;
          s.age=0;
          s.playing=true;
          change(s);
        });
      }
      if(model==="a4") {
        toggle(s,controls,"onLive",on=>on?"裝活線 L（切至 N）":"裝中線 N（切至 L）");
        toggle(s,controls,"closed",on=>on?"已閉合（打開）":"已打開（閉合）");
        toggle(s,controls,"touch",on=>on?"停止觸碰":"測試觸碰");
      }
      if(model==="a5") {
        toggle(s,controls,"grounded",on=>on?"有地線（切至無）":"無地線（切至有）",()=>{s.age=0;});
        toggle(s,controls,"fault",on=>on?"活線碰外殼（切至正常）":"正常（模擬活線碰外殼）",()=>{s.age=0;});
        s.reset=addButton(controls,"重置故障","reset",()=>{
          s.fault=false;
          s.locked=false;
          s.age=0;
          s.playing=true;
          change(s);
        });
      }
      if(model==="a6-kettle") {
        selectRow(s,controls,"電水煲電路狀態",[["normal","正常"],["leak","Y 碰外殼",kind==="question"?2:1],
          ["short","X–Y 短路",2]]);
      }
      if(model==="a6-lamps") {
        for(const [i,name] of ["單燈 L₁（0.455 A）","雙燈 L₁＋L₂（0.909 A）"].entries()) {
          s.lampButtons.push(addButton(controls,name,"lamps-"+(i+1),()=>{
            s.lamps=i+1;
            change(s);
          }));
        }
      }
      if(model==="a6-light-fault") selectRow(s,controls,"照明電路故障",[["normal","正常亮燈",2],["broken","X 與中線斷開",2]]);
      if(model!=="a4") s.play=addButton(controls,"暫停","play",()=>{
        s.playing=!s.playing;
        change(s);
      });
      if(model==="a1") s.speed=addButton(controls,"0.5×","slow",()=>{
        s.slow=!s.slow;
        change(s);
      });
      controlsState(s);
      draw(s);
    }

    window.addEventListener("blur",()=>{focused=false;sync();});
    window.addEventListener("focus",()=>{focused=true;sync();});
    document.addEventListener("visibilitychange",sync);
    preference.addEventListener("change",()=>{
      for(const s of figures.values()) {
        s.reduced=preference.matches;
        controlsState(s);
        if(s!==active) draw(s);
      }
      sync();
    });

    return {
      activate(slide) {
        const next=figures.get(slide)||null;
        if(active&&active!==next) active.figure.dataset.playing="false";
        active=next;
        sync();
      },
      step(step) {
        if(!active||active.step===step) return;
        const s=active;
        s.step=step;
        if(s.model==="a6-kettle") {
          if(s.kind==="reason") s.mode=["normal","leak","short"][step];
          else if(step<2) s.mode="normal";
          s.locked=false;
          s.age=0;
        }
        if(s.model==="a6-light-fault") s.mode=step===2?"broken":"normal";
        change(s);
      },
      suspend(value) {
        if(value===suspended) return;
        suspended=value;
        sync();
      },
      inspect() {
        const s=active;
        if(!s) return {scheduled:Boolean(frame)};
        return {model:s.model,kind:s.kind,step:s.step,scheduled:Boolean(frame),elapsed:s.elapsed,
          age:s.age,playing:running(s),slow:s.slow,reduced:s.reduced,...values(s)};
      },
    };
  }

  window.OxfordMotion={mount};
})();
