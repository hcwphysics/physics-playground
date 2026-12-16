(() => {
  'use strict';

  const turn = Math.PI * 2;
  const blue = '#187597';
  const orange = '#bd631f';
  const ink = '#19334a';
  const muted = '#526d7c';
  const grid = '#bdcfd2';
  const font = '"Noto Sans HK", "PingFang HK", "Microsoft JhengHei", system-ui, sans-serif';
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const center = {x: 251, y: 217};
  const outerRadius = document.getElementById('outer-radius');
  const fixedOmega = 0.8;
  const radiusScale = 80;
  const speedScale = 52.5;

  function context(canvas) {
    canvas.style.aspectRatio = canvas.width + ' / ' + canvas.height;
    canvas.width *= ratio;
    canvas.height *= ratio;
    const pen = canvas.getContext('2d');
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    return pen;
  }
  const point = (o, r, theta) => ({x:o.x + r*Math.cos(theta), y:o.y - r*Math.sin(theta)});
  const offset = (p, x, y) => ({x:p.x+x, y:p.y+y});

  function line(ctx, a, b, color=grid, width=2, dashed=false) {
    ctx.beginPath();
    ctx.setLineDash(dashed ? [6,7] : []);
    ctx.moveTo(a.x,a.y);
    ctx.lineTo(b.x,b.y);
    ctx.lineWidth=width;
    ctx.strokeStyle=color;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function arc(ctx, o, r, start, angle, color, width=3) {
    if (!angle) return;
    ctx.beginPath();
    ctx.arc(o.x,o.y,r,-start,-start-angle,true);
    ctx.lineWidth=width;
    ctx.strokeStyle=color;
    ctx.stroke();
  }
  const circle = (ctx,o,r,color=grid) => arc(ctx,o,r,0,turn,color,2);
  function dot(ctx, p, color, radius=7) {
    ctx.beginPath();
    ctx.arc(p.x,p.y,radius,0,turn);
    ctx.fillStyle=color;
    ctx.fill();
  }
  function text(ctx, value, x, y, color=ink, size=24, weight=690) {
    ctx.font=weight+' '+size+'px '+font;
    ctx.fillStyle=color;
    ctx.fillText(value,x,y);
  }
  function caption(ctx, value, p, color=ink, size=21) {
    text(ctx,value,p.x,p.y,color,size);
  }
  function panel(ctx, x, y, rows) {
    ctx.beginPath();
    ctx.roundRect(x,y,243,rows.length*67+22,14);
    ctx.fillStyle='#e7f1f2';
    ctx.fill();
    rows.forEach(([name,value,color=ink],i) => {
      const top=y+25+i*67;
      text(ctx,name,x+15,top,muted,17,640);
      text(ctx,value,x+15,top+31,color,23,750);
    });
  }
  function arrow(ctx, a, b, color) {
    const angle=Math.atan2(b.y-a.y,b.x-a.x);
    line(ctx,a,b,color,4);
    ctx.beginPath();
    ctx.moveTo(b.x,b.y);
    ctx.lineTo(b.x-13*Math.cos(angle-.46),b.y-13*Math.sin(angle-.46));
    ctx.lineTo(b.x-13*Math.cos(angle+.46),b.y-13*Math.sin(angle+.46));
    ctx.closePath();
    ctx.fillStyle=color;
    ctx.fill();
    return b;
  }
  function tangent(ctx,p,theta,length,color) {
    return arrow(ctx,p,offset(p,-Math.sin(theta)*length,-Math.cos(theta)*length),color);
  }
  function orbit(ctx,r,angle,options={}) {
    const {o=center,start=0,color=blue,sweep=false,label='',radial=true}=options;
    circle(ctx,o,r);
    if (sweep) arc(ctx,o,r,start,angle,color,6);
    const p=point(o,r,start+angle);
    if(radial) line(ctx,o,p,color,2);
    dot(ctx,p,color,8);
    if(label) {
      const q=point(o,r+16,start+angle);
      caption(ctx,label,offset(q,q.x<o.x?-21:4,q.y<o.y?-4:9),color);
    }
    return p;
  }
  function origin(ctx,o=center) {
    dot(ctx,o,ink,4);
    caption(ctx,'O',offset(o,-20,25),muted,18);
  }
  function wedge(ctx,o,theta, radius=44) {
    arc(ctx,o,radius,0,theta,orange,2.5);
    if (theta>.15 && theta<turn-.01) {
      caption(ctx,'θ',offset(point(o,radius+13,theta/2),4,-5),orange,21);
    }
  }
  function singleArc(ctx,t,maxAngle,seconds,kind) {
    const theta=maxAngle*Math.min(1,t/seconds);
    const r=146, o={x:239,y:219}, start=point(o,r,0);
    circle(ctx,o,r);
    line(ctx,o,start,blue,3);
    caption(ctx,'r',offset(o,68,27),blue);
    dot(ctx,start,muted,5);
    if(kind==='displacement') {
      caption(ctx,'P',offset(start,13,6));
      const end=point(o,r,maxAngle);
      dot(ctx,end,muted,5);
      caption(ctx,'Q',offset(end,-4,-16));
    }
    orbit(ctx,r,theta,{o,color:orange,sweep:true});
    wedge(ctx,o,theta);
    origin(ctx,o);
    if(theta>.23 && kind!=='period') caption(ctx,'s',offset(point(o,r+19,theta*.58),-4,3),orange);

    if (kind==='period') {
      panel(ctx,490,72,[['經過時間',Math.min(t,seconds).toFixed(2)+' s',blue],
        ['已轉圈數',(theta/turn).toFixed(2)+' 圈',orange],
        ['轉過的角 θ',theta===turn?'2π rad':theta.toFixed(2)+' rad',orange],
        ['週期 T','4.00 s']]);
    } else if (kind==='full-turn') {
      panel(ctx,490,129,[['轉過的角 θ',theta===turn?'2π rad':theta.toFixed(2)+' rad',orange],
        ['走過的弧長 s',theta===turn?'2πr':theta.toFixed(2)+'r',blue]]);
    } else {
      panel(ctx,490,129,[['弧長比半徑 s / r',theta.toFixed(2),blue],
        ['轉過的角 θ',theta.toFixed(2)+' rad',orange]]);
    }
  }
  function pair(ctx,thetaA,thetaB,rA,rB,options={}) {
    const {a='A',b='B',sweep=false,speeds,rows,start=0}=options;
    const ao={o:center,start,color:blue,sweep,label:a};
    const bo={o:center,start,color:orange,sweep,label:b};
    line(ctx,center,point(center,rB,start),muted,2,true);
    const pa=orbit(ctx,rA,thetaA,ao);
    const pb=orbit(ctx,rB,thetaB,bo);
    if(speeds) {
      tangent(ctx,pa,start+thetaA,speeds[0],blue);
      tangent(ctx,pb,start+thetaB,speeds[1],orange);
    }
    origin(ctx);
    panel(ctx,490,rows.length===3?103:134,rows);
  }

  function ferrisWheel(ctx, time) {
    const hub = {x: 320, y: 200};
    const radius = 151;
    const angle = Math.PI / 3 + turn * time / 8;
    const pivots = Array.from({length: 8}, (_, index) => point(hub, radius, angle + index * turn / 8));

    line(ctx, {x: 109, y: 388}, {x: 530, y: 388}, '#6a929d', 2);
    line(ctx, hub, {x: 229, y: 387}, '#486b7f', 8);
    line(ctx, hub, {x: 411, y: 387}, '#486b7f', 8);
    line(ctx, {x: 278, y: 291}, {x: 362, y: 291}, '#486b7f', 4);

    for (const pivot of pivots) line(ctx, hub, pivot, '#5f8495', 2.5);
    circle(ctx, hub, radius - 7, '#7197a5');
    ctx.setLineDash([5, 7]);
    circle(ctx, hub, radius, '#b4d4d9');
    ctx.setLineDash([]);
    dot(ctx, hub, '#c4e6e8', 8);

    for (const [index, pivot] of pivots.entries()) {
      const highlight = index === 0;
      const color = highlight ? '#ffd197' : '#b4d5d9';
      line(ctx, pivot, offset(pivot, 0, 11), color, 2.5);
      ctx.beginPath();
      ctx.roundRect(pivot.x - 16, pivot.y + 10, 32, 23, 6);
      ctx.fillStyle = highlight ? '#ec9a48' : '#48788b';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
      line(ctx, offset(pivot, -10, 19), offset(pivot, 10, 19), color, 2);
      dot(ctx, pivot, color, 3.8);
    }

    const track = point(hub, radius, Math.PI / 7);
    const elbow = {x: 512, y: 112};
    line(ctx, track, elbow, '#b4d4d9', 1.5);
    line(ctx, elbow, offset(elbow, 17, 0), '#b4d4d9', 1.5);
    text(ctx, '圓形路徑', 540, 120, '#ecf6f5', 25);
  }

  function angularSpeed(ctx,t) {
    const speed=.7;
    const a={x:191,y:213}, b={x:569,y:213};
    for (const [o,omega,color] of [[a,speed,blue],[b,2*speed,orange]]) {
      line(ctx,o,point(o,118,0),muted,2,true);
      orbit(ctx,118,t*omega,{o,color,sweep:true});
      origin(ctx,o);
      text(ctx,'ω = '+omega.toFixed(2)+' rad s⁻¹',o.x-104,372,color,24);
      text(ctx,'θ = '+(t*omega).toFixed(2)+' rad',o.x-90,406,muted,18);
    }
    text(ctx,'經過 '+t.toFixed(2)+' s',301,44,ink,23);
  }
  function tangentMotion(ctx,t) {
    const angle=(.43+t*.94)%turn, r=148;
    const p=orbit(ctx,r,angle,{o:center});
    const tip=tangent(ctx,p,angle,91,blue);
    origin(ctx);
    const x=tip.x+(tip.x<center.x?-21:9);
    text(ctx,'v',x,tip.y+7,blue,26);
    const along=offset(p,-Math.sin(angle)*13,-Math.cos(angle)*13);
    const inward=offset(p,-Math.cos(angle)*13,Math.sin(angle)*13);
    const corner=offset(along,inward.x-p.x,inward.y-p.y);
    line(ctx,along,corner,muted,2);
    line(ctx,corner,inward,muted,2);
    panel(ctx,490,122,[['線速率 v','恆定',blue],['線速度方向','沿當前位置的切線']]);
  }

  const motions={
    cover:{draw:ferrisWheel},
    radian:{duration:3.2,draw:(ctx,t)=>singleArc(ctx,t,1,3.2,'radian')},
    'full-turn':{duration:4.2,draw:(ctx,t)=>singleArc(ctx,t,turn,4.2,'full-turn')},
    displacement:{duration:3.2,draw:(ctx,t)=>singleArc(ctx,t,1.3,3.2,'displacement')},
    'same-angle':{duration:3.4,draw:(ctx,t)=>{
      const a=1.12*t/3.4;
      pair(ctx,a,a,82,160,{sweep:true,rows:[['共同轉角 θ',a.toFixed(2)+' rad'],['沿弧經過的距離',a ? 'dA < dB' : 'dA = dB = 0',orange]]});
      wedge(ctx,center,a);
    }},
    'angular-speed':{duration:3,draw:angularSpeed},
    tangent:{draw:tangentMotion},
    'equal-omega':{draw:(ctx,t)=>{
      const a=(.52+t*fixedOmega)%turn;
      const radius=outerRadius.valueAsNumber;
      const outerSpeed=radius*fixedOmega;
      pair(ctx,a,a,radiusScale,radius*radiusScale,{
        speeds:[speedScale*fixedOmega,speedScale*outerSpeed],
        rows:[['共同角速率 ω','0.80 rad s⁻¹'],['A 的線速率 vA','0.80 m s⁻¹',blue],
          ['B 的線速率 vB',outerSpeed.toFixed(2)+' m s⁻¹',orange]]
      });
    }},
    'equal-speed':{draw:(ctx,t)=>{
      const speed=1.60;
      const a=(t*speed/2)%turn;
      pair(ctx,2*a,a,radiusScale,2*radiusScale,{a:'P',b:'Q',start:.39,speeds:[speed*speedScale,speed*speedScale],
        rows:[['線速率','vP = vQ'],['半徑','rP < rQ',blue],['角速率','ωP > ωQ',blue]]});
    }},
    carousel:{duration:5,draw:(ctx,t)=>{
      const a=Math.PI*t/5;
      pair(ctx,a,a,101,151.5,{a:'',b:'',sweep:true,rows:[['題目時間',(2*t).toFixed(1)+' / 10 s'],['珊妮半徑','2 m',blue],['思薇半徑','3 m',orange]]});
    }},
    period:{duration:4,draw:(ctx,t)=>singleArc(ctx,t,turn,4,'period')}
  };

  for(const canvas of document.querySelectorAll('[data-angle]')){
    const ctx=context(canvas), o={x:145,y:87}, r=67, angle=turn*Number(canvas.dataset.angle);
    circle(ctx,o,r);
    line(ctx,o,point(o,r,0),muted,2);
    if(angle<turn)line(ctx,o,point(o,r,angle),blue,2);
    arc(ctx,o,r,0,angle,orange,5);
    dot(ctx,o,ink,4);
  }

  const clips=new Map();
  let active=null, frame=0, previous=0;
  function draw(clip,time=clip.elapsed) {
    clip.ctx.clearRect(0,0,760,435);
    clip.model.draw(clip.ctx,time);
  }
  function endOf(clip) { return clip.model.duration ?? Infinity; }
  function update(clip) {
    clip.toggle.textContent=clip.playing?'暫停':clip.elapsed>=endOf(clip)?'從頭播放':clip.elapsed>0?'繼續播放':'播放';
  }
  function tick(now) {
    frame=0;
    if(!active?.playing) return;
    const dt=previous?(now-previous)/1000:0;
    if(!previous || dt>=1/32){
      previous=now;
      active.elapsed=Math.min(endOf(active),active.elapsed+Math.min(dt,.1));
      draw(active);
      if(active.elapsed>=endOf(active)){
        active.playing=false;
        update(active);
        return;
      }
    }
    frame=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    frame=0;
    previous=0;
    if(active?.playing && !document.hidden && !Reveal.isOverview() && !Reveal.isPaused()){
      frame=requestAnimationFrame(tick);
    }
  }
  function start(clip,reset) {
    if(clip!==active)return;
    if(reset || clip.elapsed>=endOf(clip))clip.elapsed=0;
    clip.playing=true;
    draw(clip);
    update(clip);
    sync();
  }
  for(const canvas of document.querySelectorAll('[data-motion]')){
    const figure=canvas.closest('figure');
    const clip={ctx:context(canvas),model:motions[canvas.dataset.motion],toggle:figure.querySelector('[data-toggle]'),
      elapsed:0,playing:false};
    clips.set(figure.closest('section'),clip);
    const mode=document.createElement('small');
    mode.className='playback-mode';
    mode.textContent=clip.model.duration===undefined?'自動循環':'手動播放';
    figure.querySelector('figcaption > span').prepend(mode);
    draw(clip);
    clip.toggle.addEventListener('click',()=>{
      if(clip.playing){clip.playing=false;update(clip);sync();}
      else start(clip,false);
    });
    figure.querySelector('[data-replay]').addEventListener('click',()=>start(clip,true));
  }

  function updateRadius() {
    const radius = outerRadius.valueAsNumber;
    const value = radius.toFixed(1)+' m';
    document.getElementById('outer-radius-value').value = value;
    document.getElementById('outer-speed-value').value = (radius * fixedOmega).toFixed(2)+' m s⁻¹';
    outerRadius.setAttribute('aria-valuetext', value);
    draw(clips.get(outerRadius.closest('section')));
  }
  outerRadius.addEventListener('input', updateRadius);
  document.getElementById('reset-radius').addEventListener('click', () => {
    outerRadius.value = outerRadius.defaultValue;
    updateRadius();
  });
  updateRadius();

  function select(slide) {
    if(active){active.playing=false;update(active);}
    active=clips.get(slide);
    if(active && active.model.duration===undefined && !reduce.matches && !Reveal.isPrintView() && !Reveal.isSpeakerNotes()) {
      start(active,true);
    }else {
      sync();
    }
  }

  Reveal.on('ready',({currentSlide})=>select(currentSlide));
  Reveal.on('slidechanged',({currentSlide})=>select(currentSlide));
  for(const event of ['overviewshown','overviewhidden','paused','resumed'])Reveal.on(event,sync);
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pagehide',()=>cancelAnimationFrame(frame));
  window.addEventListener('pageshow',sync);
  reduce.addEventListener('change',()=>{
    if(active?.playing && reduce.matches){active.playing=false;update(active);}
    sync();
  });
  Reveal.initialize({
    scrollActivationWidth:null,
    width:1440,height:810,margin:0,minScale:.2,maxScale:2.5,center:false,
    controls:true,controlsBackArrows:'visible',slideNumber:'c/t',progress:true,
    hash:true,transition:'none',backgroundTransition:'none',
    keyboardCondition:event=>!event.target?.closest?.('input') && !(event.code==='Space' && event.target?.closest?.('button, a')),
    plugins:[RevealNotes]
  });
})();
