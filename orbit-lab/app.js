"use strict";
const $ = id => document.getElementById(id);
const icon = id => '<svg aria-hidden="true"><use href="#i-'+id+'"/></svg>';
const button = (action,label,cls="",disabled=false) => '<button type="button" data-act="'+action+'" class="'+cls+'" '+(disabled?"disabled":"")+'>'+label+'</button>';
function fresh() {return {phase:0,pred:[],conf:-1,laps:[null,null],seen:[false,false],cancel:[false,false],ex:-1,tr:-1,wrong:false};}
const storageKey="orbitlab.hk.poe.v1";
let records=lessons.map(fresh);
try {
  const saved=JSON.parse(localStorage.getItem(storageKey));
  if(Array.isArray(saved) && saved.length===4) records=saved.map((s,i)=>{
    if(!s || !Number.isInteger(s.phase)||s.phase<0||s.phase>4) return fresh();
    const valid=(v,max)=>Number.isInteger(v)&&v>=0&&v<max?v:-1;
    return {phase:s.phase,pred:lessons[i].predict.map((q,j)=>valid(s.pred?.[j],q.options.length)),conf:valid(s.conf,3),
      laps:[8,1].map((n,j)=>s.laps?.[j]===n?n:null),seen:[0,1].map(j=>s.seen?.[j]===true),cancel:[0,1].map(j=>s.cancel?.[j]===true),
      ex:valid(s.ex,lessons[i].explain.options.length),tr:valid(s.tr,lessons[i].transfer.options.length),wrong:s.wrong===true};
  });
} catch {}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(records));}catch{}}
const firstOpen=records.findIndex(s=>s.phase<4);
const worksheetLessons={
  mass:{lesson:lessons[0],subtitle:"在同一軌道上，比較兩顆衛星的引力、加速度大小和週期。"},
  race:{lesson:lessons[1],subtitle:"比較衛星與轉盤的圈數，找出外圈和內圈的週期比。"},
  height:{lesson:lessons[2],subtitle:"從離地高度找軌道半徑，再比較兩顆衛星所受的引力。"}
};
const worksheetRoute=()=>new URLSearchParams(location.search).get("worksheet");
const initialWorksheet=worksheetRoute();
let mode=Object.hasOwn(worksheetLessons,initialWorksheet)?initialWorksheet:"student", level=firstOpen<0?0:firstOpen, demo=0, disc=false, si=false;
let elapsed=0, playing=false, targetTime=null, speedRatio=1, flight=null, cut=null, impact=false, out=false;
let revealed=false, shownExit=[false,false,false], status="", graphSamples=[], sampleR=2, extended=false, reviewing=false;
let boss=null, sceneCfg=null, bodies=[], previousStamp=0;
const view=new OrbitView($("space"),$("skyLabels"));
const isStudent=()=>mode==="student";
const isHeightWorksheet=()=>mode==="height";
const isRaceWorksheet=()=>mode==="race";
const isMassWorksheet=()=>mode==="mass";
const isWorksheet=()=>Object.hasOwn(worksheetLessons,mode);
const heightWorksheet=new HeightWorksheet($("heightWorksheet"),worksheetLessons.height.lesson.bodies,(index,part)=>{
  view.measured=index;
  view.measurePart=part;
  updateScene();
});
const raceWorksheet=new RaceWorksheet($("raceWorksheet"),selectRaceMode,toggleWorksheetPlayback);
const massWorksheet=new MassWorksheet($("massWorksheet"),updateControls,updateScene,toggleWorksheetPlayback);
const record=()=>records[level];
const lesson=()=>lessons[level];
const completeCount=()=>records.filter(s=>s.phase===4).length;
const waitingForRaceLaps=()=>isStudent()&&level===1&&(record().phase<=1||reviewing)&&!record().laps.every(n=>n!==null);
function canPlay(){
  if(isStudent())return record().phase>0;
  if(isRaceWorksheet())return raceWorksheet.started;
  if(isMassWorksheet())return massWorksheet.started;
  if(mode==="boss")return boss.checked;
  return mode==="teacher"&&demo<3;
}
const point=(r,a)=>({x:r*Math.cos(a),y:r*Math.sin(a)});
const phaseOffsets=[.28,.28+Math.PI];
function setScene(){
  let split=false,reference=false, names=["A","B"];
  if(isStudent()){bodies=lesson().bodies;split=level===3;}
  else if(isWorksheet()){bodies=worksheetLessons[mode].lesson.bodies;}
  else if(mode==="boss"){bodies=boss.bodies;}
  else {bodies=[orbit(demo===2?1+400000/RE:2)];reference=demo===1;names=["衛星"];}
  sceneCfg={radii:bodies.map(b=>b.r),names,split,reference,disc:disc&&(isRaceWorksheet()||(isStudent()&&level===1))};
  view.configure(sceneCfg);
  $("sceneKey").innerHTML=bodies.map((_,i)=>'<span><i class="dot '+(i?"b":"")+'"></i>'+
    (split?(i?"B · 行星 4M":"A · 地球 M"):sceneCfg.disc?"固定點 "+names[i]:bodies.length===1?"衛星":"衛星 "+names[i])+'</span>').join("");
  if(reference) $("sceneKey").insertAdjacentHTML("beforeend","<span>◌ 參考圓</span>");
  updateScene();
}
function resetSim(){
  lapStopped=false;
  elapsed=0;playing=false;targetTime=null;flight=null;cut=null;impact=false;out=false;
  view.flightExtent=0;view.resize();
  updateScene();updateControls();updateReadings();
}
let lapStopped=false;
function speedFor(i){return sceneCfg.disc?bodies[0].omega:bodies[i].omega;}
function lapCounts(){return bodies.map((_,i)=>Math.floor(elapsed*speedFor(i)/TAU+1e-8));}
function updateScene(){
  if(!sceneCfg) return;
  let counts=null,arrowLengths=null;
  const open=canPlay(),teacher=mode==="teacher", flightMode=teacher&&demo===1;
  const points=bodies.map((b,i)=>point(b.r,phaseOffsets[i]+elapsed*speedFor(i)));
  if(cut) {
    const dt=(elapsed-cut.t)/timeUnit;
    points[0]={x:cut.x+cut.vx*dt,y:cut.y+cut.vy*dt};
  }
  if(flight) points[0]={x:flight.x,y:flight.y};
  let trails=bodies.map((b,i)=>{
    if(!elapsed||!open) return [];
    const omega=speedFor(i), arc=Math.min(1.2,elapsed*omega);
    return Array.from({length:24},(_,j)=>point(b.r,phaseOffsets[i]+elapsed*omega-arc*(1-j/23)));
  });
  if(cut) trails=[[{x:cut.x,y:cut.y},points[0]]];
  if(flight) trails=[flight.path.concat([points[0]])];
  if(!teacher&&open) counts=lapCounts();
  if(open&&!isRaceWorksheet()&&!sceneCfg.disc&&!cut&&!(teacher&&demo>=2)){
    const quantity=isMassWorksheet()?massWorksheet.vector:"F";
    const magnitudes=bodies.map(body=>body[quantity]);
    const maxValue=Math.max(...magnitudes),maxLen=Math.min(...sceneCfg.radii)*.42;
    arrowLengths=magnitudes.map(value=>maxLen*value/maxValue);
    if(flightMode&&flight) arrowLengths[0]=Math.min(Math.hypot(flight.x,flight.y)*.8,maxLen*bodies[0].r**2/(flight.x**2+flight.y**2));
  }
  view.setFrame({points,counts,arrowLengths,trails,discAngle:phaseOffsets[0]+elapsed*bodies[0].omega});
  const secs=Math.floor(elapsed);
  $("simTime").textContent=[Math.floor(secs/3600),Math.floor(secs/60)%60,secs%60].map(n=>String(n).padStart(2,"0")).join(":");
}
function buildFlight(){
  const r=bodies[0].r,a=phaseOffsets[0],p=point(r,a),v=speedRatio/Math.sqrt(r);
  return {...p,vx:-v*Math.sin(a),vy:v*Math.cos(a),path:[p],sample:0};
}
// Velocity Verlet in Earth-radius units. Stop at the first surface crossing.
function advanceFlight(seconds){
  let remain=seconds/timeUnit, used=0;
  const f=flight;
  while(remain>1e-9){
    const h=Math.min(.012,remain),r=Math.hypot(f.x,f.y),ax=-f.x/r**3,ay=-f.y/r**3;
    const dx=f.vx*h+.5*ax*h*h,dy=f.vy*h+.5*ay*h*h;
    const nx=f.x+dx,ny=f.y+dy,nr=Math.hypot(nx,ny);
    if(nr<=1){
      const A=dx*dx+dy*dy,B=2*(f.x*dx+f.y*dy),C=r*r-1;
      const fraction=Math.max(0,Math.min(1,(-B-Math.sqrt(Math.max(0,B*B-4*A*C)))/(2*A)));
      f.x+=fraction*dx;f.y+=fraction*dy;used+=h*fraction;impact=true;playing=false;break;
    }
    f.vx+=.5*(ax-nx/nr**3)*h;f.vy+=.5*(ay-ny/nr**3)*h;
    f.x=nx;f.y=ny;used+=h;remain-=h;
    f.sample+=h;if(f.sample>.06){f.path.push({x:nx,y:ny});f.sample=0;if(f.path.length>850)f.path.shift();}
  }
  return used*timeUnit;
}
function frame(stamp){
  const dt=previousStamp?Math.min((stamp-previousStamp)/1000,1):0;previousStamp=stamp;
  if(playing && dt>0 && !document.hidden){
    const classSpeed=bodies[0].T/7;
    const lapPlaybackSeconds=isMassWorksheet()?8:16;
    let delta=dt*(targetTime!==null?targetTime/lapPlaybackSeconds:$("speed").value==="class"?classSpeed:Number($("speed").value));
    const collecting=isRaceWorksheet()||(isStudent()&&level===1&&(record().phase===1||reviewing));
    const lapEnd=collecting?TAU/speedFor(1):Infinity;
    if(collecting)delta=Math.min(delta,Math.max(0,lapEnd-elapsed));
    if(targetTime!==null)delta=Math.min(delta,targetTime-elapsed);
    elapsed+=flight?advanceFlight(delta):delta;
    if(cut&&((elapsed-cut.t)/timeUnit)>=2.8){out=true;playing=false;}
    if(targetTime!==null&&elapsed>=targetTime-1e-6){
      elapsed=targetTime;targetTime=null;playing=false;
      if(isMassWorksheet())massWorksheet.showEvidence(bodies,lapCounts());
    }
    if(collecting&&elapsed>=lapEnd-1e-6){
      elapsed=lapEnd;playing=false;lapStopped=true;targetTime=null;
      if(isRaceWorksheet())raceWorksheet.showReading(lapCounts());
      else renderSheet();
    }
    if(isStudent()&&record().phase===1&&(!collecting||lapStopped)&&elapsed>0 && !record().seen[disc?1:0]){
      record().seen[disc?1:0]=true;save();renderSheet();
    }
    updateScene();
    if(!playing)updateControls();
    if(!playing&&mode==="teacher") renderSheet();
  }
  requestAnimationFrame(frame);
}
function togglePlay(){
  if(!canPlay()||impact||out)return;
  if(lapStopped)resetSim();
  if(!playing&&mode==="teacher"&&demo===1&&!flight){
    flight=buildFlight();
    const q=speedRatio**2;
    view.flightExtent=bodies[0].r*Math.max(1,q/(2-q));view.resize();
  }
  playing=!playing;updateControls();if(mode==="teacher")renderSheet();
}
function playOneLap(satellite=1){
  resetSim();
  targetTime=TAU/speedFor(satellite);
  playing=true;
}
function selectRaceMode(turntable){
  disc=turntable;
  resetSim();
  setScene();
}
function toggleWorksheetPlayback(event){
  if(!canPlay())return;
  if(targetTime!==null){togglePlay();return;}
  if(isRaceWorksheet())raceWorksheet.clearReading();
  playOneLap(isMassWorksheet()?0:1);
  updateControls();
  if(event.currentTarget!==$("playBtn")&&matchMedia("(max-width:740px)").matches){
    $("viewer").scrollIntoView({block:"start"});
  }
}
function updateControls(){
  const open=canPlay();
  const lapWorksheet=isRaceWorksheet()||isMassWorksheet();
  $("playBtn").disabled=!open||impact||out;
  $("playBtn").innerHTML=icon(!open?"lock":playing?"pause":"play")+(!open?"等待預測":playing?"暫停":mode==="teacher"&&demo===1&&!flight?"發射":"播放");
  if(mode==="teacher"&&demo===3)$("playBtn").innerHTML=icon("cards")+"離堂題";
  if(mode==="boss"&&!open)$("playBtn").innerHTML=icon("lock")+"等待作答";
  if(lapWorksheet){
    const worksheet=isMassWorksheet()?massWorksheet:raceWorksheet;
    const satellite=isMassWorksheet()?"A":"B";
    const label=playing?"暫停":targetTime!==null?"繼續觀察":"播放至 "+satellite+" 完成一圈";
    worksheet.playButton.textContent=label;
    $("playBtn").innerHTML=icon(!open?"lock":playing?"pause":"play")+(open?label:"等待預測");
  }
  $("resetBtn").disabled=!open;$("speed").disabled=!open||targetTime!==null;
  $("resetBtn").hidden=lapWorksheet;$("speed").hidden=lapWorksheet;
  $("viewBtn").innerHTML=icon("view")+(view.top?"俯視圖":"斜視圖");
  $("viewBtn").title="切換俯視／斜視";
  $("viewBtn").hidden=isHeightWorksheet();
  $("transport").hidden=isHeightWorksheet();
  $("worksheetJump").hidden=!isWorksheet();
  if(isRaceWorksheet())$("worksheetJump").href=raceWorksheet.started?"#raceMeasureStep":"#raceWorksheet";
  else if(isMassWorksheet())$("worksheetJump").href=massWorksheet.started?"#massObserveStep":"#massWorksheet";
  else $("worksheetJump").href="#heightWorksheet";
  $("worksheetJump").textContent=isRaceWorksheet()&&lapStopped?"去記錄圈數":"到工作紙";
  $("units").hidden=mode==="teacher";
  $("units").textContent=si?"SI 數值 · 切換":"B/A 比例 · 切換";$("units").disabled=!open||waitingForRaceLaps();
}
const ratios=[[1,"1"],[4,"4"],[.25,"¼"],[.5,"½"],[.125,"⅛"],[.0625,"1/16"],[4/9,"4/9"],[2/3,"⅔"],[8,"8"],[2,"2"]];
function ratio(x){return ratios.find(([n])=>Math.abs(n-x)<1e-7)?.[1]||Number(x.toPrecision(3)).toString();}
const spec=[["r","軌道半徑 r","m"],["v","速率 v","m/s"],["omega","角速度 ω","rad/s"],["T","週期 T","s"],["a","加速度 a","m/s²"],["F","引力 F𝗀","N"]];
function metric(name,value,masked=false){return '<div class="metric"><small>'+name+'</small><strong class="'+(masked?"masked":"")+'">'+value+'</strong></div>';}
function updateReadings(){
  if(!bodies.length||isWorksheet())return;
  const open=canPlay();
  if(mode==="teacher"){
    const b=bodies[0];
    let cells=metric("地球半徑 Rᴇ","6370 km")+metric("初始半徑 r",Math.round(b.r*RE/1000)+" km");
    if(demo<2)cells+=metric("初始速率 v",((demo===1?speedRatio:1)*b.v/1000).toFixed(2)+" km/s");
    if(demo===2)cells+=metric("當地 g′",revealed?b.a.toFixed(1)+" m/s²":"待揭曉",!revealed);
    $("readings").innerHTML='<div class="metrics">'+cells+'</div>';return;
  }
  if(waitingForRaceLaps()){
    $("readings").innerHTML='<p class="race-telemetry-note">衛星和轉盤的圈數都記錄後，這裏會顯示週期比及其他數據。</p>';
    return;
  }
  const rows=spec.filter(([key])=>sceneCfg.disc?!["a","F"].includes(key):key!=="r");
  const compare=bodies.map(b=>{
    const a={...b,r:b.r*RE};
    if(sceneCfg.disc){a.omega=bodies[0].omega;a.T=bodies[0].T;a.v=a.omega*a.r;}
    return a;
  });
  const cells=rows.map(([key,name,unit])=>{
    let val="—";
    if(open)val=si?compare.map(b=>Number(b[key].toPrecision(3))).join(" / "):ratio(compare[1][key]/compare[0][key]);
    return metric(name+(si?" · "+unit:""),val,!open);
  }).join("");
  $("readings").innerHTML='<div class="metrics">'+cells+'</div><div class="micro">'+(open?(si?"SI 數值依次顯示 A / B。":"各數值表示 B 是 A 的多少倍。"):"提交預測後顯示觀測數據。")+'</div>';
}
function renderChrome(){
  const student=isStudent(),teacher=mode==="teacher",height=isHeightWorksheet();
  $("studentNav").innerHTML=icon("mission")+"學生任務";$("teacherNav").innerHTML=icon("demo")+"教師演示";$("cardsNav").innerHTML=icon("cards")+"規律卡";
  $("worksheetNav").innerHTML=icon("cards")+"工作紙模式";
  $("studentNav").classList.toggle("active",student||mode==="boss");
  $("teacherNav").classList.toggle("active",teacher);
  $("worksheetNav").classList.toggle("active",isWorksheet());
  $("progress").hidden=isWorksheet();$("missions").hidden=isWorksheet();$("telemetry").hidden=isWorksheet();
  $("space").setAttribute("aria-label",height?"從上方觀察地球和衛星 A、B 的軌道。用工作紙區的按鈕顯示尺標。":"地球、衛星及軌道的模擬畫面");
  if(isWorksheet()){
    const worksheet=worksheetLessons[mode];
    $("title").textContent=worksheet.lesson.name;
    $("subtitle").textContent=worksheet.subtitle;
    return;
  }
  $("title").textContent=teacher?"教師演示":mode==="boss"?"綜合挑戰":"雙衛星軌道實驗室";
  $("subtitle").textContent=teacher?"投影軌道實驗，讓全班先預測，再觀察。":mode==="boss"?"同時改變兩個條件，運用規律卡比較兩顆衛星。":"比較兩顆衛星，從預測、觀察到解釋軌道運動。";
  const n=completeCount();
  $("progress").innerHTML='<div class="progress-line">任務進度 <b>'+String(n).padStart(2,"0")+' / 04</b></div><div class="ticks">'+lessons.map((_,i)=>'<i class="'+(records[i].phase===4?"done":"")+'"></i>').join("")+'</div>';
  $("missions").innerHTML=(teacher?demos:lessons).map((l,i)=>{
    const done=!teacher&&records[i].phase===4,locked=!teacher&&i>0&&records[i-1].phase<4;
    const current=teacher?demo===i:student&&level===i;
    return button("level-"+i,'<span class="num">0'+(i+1)+'</span><span class="mi-name">'+l.name+'</span>'+(locked?icon("lock"):done?icon("check"):""),"mission "+(current?"active ":"")+(done?"done":""),locked);
  }).join("");
}
function choices(action,q,selected,num=""){
  return '<fieldset><legend>'+(num?'<span class="qnum">'+num+'</span>':"")+q.text+'</legend><div class="choices">'+
    q.options.map((t,i)=>'<button data-act="'+action+'-'+i+'" aria-pressed="'+(i===selected)+'" class="'+(i===selected?"chosen":"")+'">'+t+'</button>').join("")+'</div></fieldset>';
}
function sheetHead(tag,name,desc){return '<div class="kicker">'+tag+'</div><h2>'+name+'</h2><p class="conditions">'+desc+'</p>';}
function steps(phase){
  return '<ol class="steps">'+["預測","觀察","解釋","遷移"].map((s,i)=>'<li class="'+(phase===i?"now":phase>i?"past":"")+'"><span class="stepnumber">'+(phase>i?"✓":"0"+(i+1))+'</span>'+s+'</li>').join("")+'</ol>';
}
function observation(l,s){
  let body='<p class="hint">'+l.observe+'</p>';
  const recordedBoth=s.laps.every(n=>n!==null);
  if(level===1)body+='<div class="actions">'+button("gravity","衛星模式","mode-btn "+(!disc?"chosen":""))+button("disc","轉盤模式","mode-btn "+(disc?"chosen":""))+'</div>'+button("lap",icon("play")+"播放至 B 完成一圈","wide")+'<p class="hint">'+(disc?"轉盤上的 A、B 共用同一角速度。":"兩顆衛星各以自己的恆定角速度運行。")+'</p>';
  if(level===1){
    body+='<div class="lap-log">'+["衛星","轉盤"].map((label,i)=>'<div>'+label+' · A:B<strong>'+
      (s.laps[i]===null?'待記錄':s.laps[i]+':1')+'</strong>'+
      (recordedBoth?'<small>週期 T<sub>B</sub>/T<sub>A</sub> = '+s.laps[i]+' 倍</small>':'')+'</div>').join("")+'</div>';
    if(lapStopped&&s.laps[Number(disc)]===null)body+='<label>B 完成一圈時，A 完成了幾圈？ <input id="lapInput" type="number" min="1" step="1" inputmode="numeric"></label>'+button("record-lap","記錄圈數");
  }
  if(level===2)body+='<p class="hint">點選衛星，沿同一條半徑量度。</p><div class="actions">'+button("measure-0","量度 A")+button("measure-1","量度 B")+'</div>';
  if(level===2)body+='<div class="ruler"><b>A</b><span style="width:28%">Rᴇ</span><span class="alt" style="width:28%">h = Rᴇ</span></div><div class="ruler"><b>B</b><span style="width:28%">Rᴇ</span><span class="alt" style="width:56%">h = 2Rᴇ</span></div>';
  const seen=s.seen[0]||s.seen[1],wrong=l.predict.filter((q,i)=>q.answer!==s.pred[i]);
  if(level===1?recordedBoth:seen){
    body+='<div class="'+(wrong.length?"notice":"feedback")+'"><b>'+(wrong.length?(s.conf===2?"直覺被推翻！":"再看一次證據"):"預測與觀察一致")+'</b>'+
      l.predict.map((q,i)=>q.answer===s.pred[i]?"":'<p>'+q.feedback[s.pred[i]]+'</p>').join("")+'</div>';
    if(level===2)body+='<details><summary>延伸比較 · 400 km → 800 km</summary><p class="hint">同一顆衛星移到較高的圓軌道，先預測引力比。</p>'+button("height-extra","揭曉引力比")+(extended?'<p class="formula">(6770 / 7170)² ≈ 0.89</p>':'')+'</details>';
  }
  const ready=reviewing|| (level===1?recordedBoth:seen);
  body+=button(reviewing?"return-card":"explain",reviewing?"返回規律卡":"進入解釋 "+icon("arrow"),"primary wide",!ready);
  if(!ready)body+='<p class="hint">'+(level===1?"兩種模式各記錄一次圈數後進入解釋。":"按觀測窗下方的播放鍵開始觀察。")+'</p>';
  return body;
}
function studentSheet(){
  const l=lesson(),s=record(),p=s.phase;
  let html=sheetHead("MISSION 0"+(level+1)+" / 04",l.name,l.condition)+steps(reviewing?1:p);
  if(reviewing)return html+observation(l,s);
  if(p===0) {
    html+=l.predict.map((q,i)=>choices("p"+i,q,s.pred[i],"Q"+(i+1))).join("");
    html+='<fieldset class="confidence"><legend>你對以上預測有多大信心？</legend><div class="choices">'+["沒把握","普通","很肯定"].map((x,i)=>button("conf-"+i,x,s.conf===i?"chosen":"")).join("")+'</div></fieldset>';
    html+=button("submit-p", "提交預測 "+icon("arrow"),"primary wide",s.conf<0||l.predict.some((_,i)=>!(s.pred[i]>=0)));
  }else if(p===1)html+=observation(l,s);
  else if(p===2){
    html+='<h3>連起觀察與公式</h3>';
    if(level===0)html+='<p class="hint">點選等式兩邊可消去的衛星質量。</p><div class="formula">G M '+button("cancel-0","m",s.cancel[0]?"cancelled":"")+' / r² = '+button("cancel-1","m",s.cancel[1]?"cancelled":"")+' v² / r'+(s.cancel.every(Boolean)?"<br>v² = GM/r":"")+'</div>';
    if(level===1)html+='<p class="formula">v² = GM/r　 ·　 v = ωr</p>';
    html+=choices("ex",l.explain,s.ex)+button("check-ex","確認解釋 "+icon("arrow"),"primary wide",s.ex<0||(level===0&&!s.cancel.every(Boolean)));
  }else if(p===3){
    html+='<h3>遷移題</h3>'+(l.transferNote?'<p class="formula">'+l.transferNote+'</p>':"")+choices("tr",l.transfer,s.tr)+button("check-tr","核對答案 "+icon("arrow"),"primary wide",s.tr<0);
  }else{
    html+='<div class="feedback"><b>✓ 已解鎖規律卡</b><p>'+l.card+'</p></div><p class="hint">'+l.why+'</p>'+
      button(level<3?"next":"boss",level<3?"前往下一關 "+icon("arrow"):"開始綜合挑戰 "+icon("arrow"),"primary wide")+
      '<div class="actions">'+button("cards","查看規律卡")+button("replay","重看觀察")+'</div>';
    if(level===1)html+='<details><summary>選做 · 記錄軌道數據</summary>'+graphPanel()+'</details>';
  }
  return html;
}
function graphPanel(){
  const data=graphSamples.slice().sort((a,b)=>a-b);
  function chart(linear){
    const xmax=linear?125:5, ymax=linear?125:5**1.5;
    const xy=r=>[33+(linear?r**3:r)/xmax*158,101-(linear?r**3:r**1.5)/ymax*79];
    const points=data.map(xy);
    return '<svg viewBox="0 0 220 130" class="chart" role="img" aria-label="'+(linear?"週期平方對半徑立方":"週期對半徑")+'"><path class="axis" d="M33 13v88h166"/><text x="3" y="16">'+(linear?"T²/T₀²":"T/T₀")+'</text><text x="159" y="121">'+(linear?"r³/r₀³":"r/r₀")+'</text><text x="20" y="114">0</text><polyline points="'+points.map(p=>p.join(",")).join(" ")+'"/>'+points.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3"/>').join("")+'</svg>';
  }
  return '<p class="hint">固定 M，以 A 的半徑、週期作為 r₀、T₀。</p><label>r / r₀ = <b id="sampleVal">'+sampleR+'</b><input id="sampleRadius" type="range" min="1" max="5" step=".5" value="'+sampleR+'"></label>'+button("sample","記錄此半徑")+'<p class="hint">已記錄 '+data.length+' 組。</p>'+chart(false)+chart(true);
}
const exitItems=[
  ["畫出只受地球引力的圓軌道衛星的受力圖。","從衛星畫一支指向地心的箭頭，標記 F𝗀。"],
  ["同一圓軌道上，兩星質量比為 1:2。比較其週期及所受引力。","週期比 1:1；引力比 1:2。"],
  ["衛星高度由 Rᴇ 變為 3Rᴇ。新圓軌道的速率是原來的多少倍？","r 從 2Rᴇ 變為 4Rᴇ；v 變為原來的 1/√2 倍。"]
];
function teacherSheet(){
  const d=demos[demo];
  let html=sheetHead("DEMONSTRATION 0"+(demo+1),d.name,d.condition);
  if(demo===0){
    html+='<h3>引力消失，衛星會往哪裏飛？</h3><p class="hint">請學生用手指出方向，再關掉引力。</p>'+
      button("cut","關掉萬有引力","primary wide",!!cut)+
      (cut?'<p class="feedback">引力已關掉。衛星保持當刻的切向速度，沿直線前進。</p>':'');
  }else if(demo===1){
    html+='<h3>發射時的切向速率</h3><label><span class="mini" id="vVal">'+speedRatio.toFixed(2)+' × 圓軌道速率</span><input id="launchSpeed" type="range" min=".55" max="1.18" step=".01" value="'+speedRatio+'" '+(flight?"disabled":"")+'></label>';
    html+='<div class="actions">'+[60,95,100].map(n=>button("preset-"+n,(n/100).toFixed(2)+" ×")).join("")+'</div>';
    if(!flight)html+='<div id="bars">'+forceBars()+'</div>'+button("launch","發射 "+icon("play"),"primary wide");
    else html+='<p class="'+(impact?"notice":"feedback")+'">'+(impact?"衛星已碰到地表，模擬停在首次接觸的位置。":speedRatio===1?"衛星沿參考圓運動。":speedRatio<1?"觀察軌跡如何偏向參考圓內側。":"觀察軌跡如何偏向參考圓外側，引力仍指向地心。")+'</p>';
  }else if(demo===2){
    html+='<h3>當地的 g′ 大約是多少？</h3><p class="formula">0　／　1　／　5　／　9 m s⁻²</p>'+button("iss",revealed?"收起受力圖":"揭曉及比較受力圖","primary wide");
    if(revealed) html+='<p class="feedback">g′ ≈ 8.7 m/s²，約為地面的 89%。太空人和太空站一起自由下墜。</p><div class="fbd"><div>地面上的人<strong>↑ N</strong>●<strong>↓ F𝗀</strong>磅秤讀數 mg</div><div>站內的太空人<strong>　</strong>●<strong>↓ F𝗀</strong>磅秤讀數 0</div></div>';
  }else{
    html+=exitItems.map(([q,a],i)=>'<div class="card-row"><p><b>0'+(i+1)+'</b>　'+q+'</p>'+button("exit-"+i,shownExit[i]?"收起答案":"揭曉答案")+(shownExit[i]?'<p class="feedback">'+a+'</p>':'')+'</div>').join("");
  }
  if(demo<2)html+=button("demo-reset",icon("reset")+"重新設定","wide");
  if(demo<3)html+=button("demo-next","下一個演示 "+icon("arrow"),"wide");
  return html;
}
function forceBars(){
  const q=speedRatio**2,top=Math.max(1,q);
  return '<div class="forcebar">引力 F𝗀<i style="width:'+100/top+'%"></i></div><div class="forcebar">沿參考圓所需的向心力 mv²/r<i class="warm" style="width:'+100*q/top+'%"></i></div><p class="hint">發射點的力比　1 : '+q.toFixed(2)+'</p>';
}
const bossFields=[["v","速率 v"],["T","週期 T"],["a","加速度 a"],["F","引力 F𝗀"]];
function beginBoss(){
  const pool=[[2,.5],[.5,2],[2,4],[.5,.25],[3,3],[2,2],[3,.5],[.5,.5]];
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  boss={round:0,score:0,questions:pool.slice(0,5),finished:false};
  mode="boss";newBossRound();
}
function newBossRound(){
  const [r,m]=boss.questions[boss.round];Object.assign(boss,{bodies:[orbit(3),orbit(3*r,1000*m)],answers:[],checked:false});
  restartView();
}
function bossSheet(){
  if(boss.finished)return sheetHead("CHALLENGE COMPLETE","綜合挑戰完成","五題已完成。整組四個物理量都判斷正確才計一分。")+'<p class="formula">得分　'+boss.score+' / 5</p>'+button("boss","再挑戰五題","primary wide")+button("cards","查看規律卡","wide");
  const [r,m]=boss.questions[boss.round];
  let html=sheetHead("CHALLENGE 0"+(boss.round+1)+" / 05","綜合挑戰","同一中心天體；B 的軌道半徑是 A 的 "+ratio(r)+" 倍，衛星質量是 "+ratio(m)+" 倍。");
  const model=boss.bodies;
  bossFields.forEach(([key,label],i)=>{
    if(!boss.checked)html+=choices("boss"+i,item(label+"：B 與 A 比較",["較小","相同","較大"],0),boss.answers[i]);
    else html+='<p class="formula">'+label+'　B/A = '+ratio(model[1][key]/model[0][key])+'　'+(boss.answers[i]===bossAnswer(key)?"✓":"再留意比例")+'</p>';
  });
  return html+(boss.checked?button("boss-next",boss.round===4?"查看得分":"下一題","primary wide"):button("check-boss","驗證預測","primary wide",bossFields.some((_,i)=>boss.answers[i]===undefined)));
}
function bossAnswer(key){
  const q=boss.bodies[1][key]/boss.bodies[0][key];
  return Math.abs(q-1)<1e-8?1:q>1?2:0;
}
function renderSheet(){
  $("worksheet").hidden=isWorksheet();
  $("heightWorksheet").hidden=!isHeightWorksheet();
  $("raceWorksheet").hidden=!isRaceWorksheet();
  $("massWorksheet").hidden=!isMassWorksheet();
  if(isWorksheet())return;
  const focused=document.activeElement?.dataset?.act,oldFocus=$("worksheet").contains(document.activeElement);
  $("worksheet").innerHTML=(isStudent()?studentSheet():mode==="teacher"?teacherSheet():bossSheet())+(status?'<p role="status" class="notice">'+status+'</p>':"");
  if(oldFocus&&focused)$("worksheet").querySelector('[data-act="'+focused+'"]')?.focus({preventScroll:true});
}
function restartView(){
  lapStopped=false;view.measured=null;view.measurePart=null;
  view.top=isWorksheet()||(mode==="teacher"&&demo===1);
  elapsed=0;playing=false;targetTime=null;cut=null;flight=null;out=false;impact=false;
  view.flightExtent=0;
  disc=isRaceWorksheet()&&raceWorksheet.mode===1;
  si=false;status="";extended=false;reviewing=false;
  $("speed").value="class";setScene();renderChrome();renderSheet();updateControls();updateReadings();
  if(isHeightWorksheet())heightWorksheet.restoreView();
  if(isRaceWorksheet())raceWorksheet.clearReading();
  const activeWorksheet=isWorksheet()?mode:null;
  if(activeWorksheet!==worksheetRoute()){
    const url=new URL(location.href);
    if(activeWorksheet)url.searchParams.set("worksheet",activeWorksheet);
    else url.searchParams.delete("worksheet");
    try{history.replaceState(null,"",url);}catch{}
  }
}
function modalWorksheets(){
  playing=false;
  updateControls();
  $("modalTitle").textContent="選擇工作紙模式";
  $("modalBody").innerHTML=Object.entries(worksheetLessons).map(([key,worksheet],index)=>
    button("worksheet-"+key,"第 "+(index+1)+" 關 · "+worksheet.lesson.name,"wide")).join("");
  $("modal").showModal();
}
function modalCards(){
  playing=false;updateControls();$("modalTitle").textContent="我的規律卡";
  $("modalBody").innerHTML=lessons.map((l,i)=>'<div class="card-row"><strong>0'+(i+1)+' · '+l.name+'</strong><p>'+(records[i].phase===4?l.card:"完成這關的遷移題後解鎖。")+'</p></div>').join("")+(completeCount()===4?button("boss","開始綜合挑戰","primary wide"):"")+button("new-student","新一輪學生任務","wide");
  $("modal").showModal();
}
function chooseAction(act){
  const [name,index]=act.split("-"),i=Number(index),s=record();
  status="";
  if(name==="worksheet"&&Object.hasOwn(worksheetLessons,index)){
    $("modal").close();
    mode=index;
    restartView();
    return;
  }
  if(name==="level"){
    if(mode==="teacher"){demo=i;revealed=false;speedRatio=1;}
    else {if(i>0&&records[i-1].phase!==4)return;mode="student";level=i;}
    restartView();return;
  }
  if(name==="p0"||name==="p1"){s.pred[Number(name[1])]=i;}
  else if(name==="conf")s.conf=i;
  else if(act==="submit-p"){if(s.conf<0||lesson().predict.some((_,j)=>!(s.pred[j]>=0)))return;s.phase=1;}
  else if(act==="gravity"||act==="disc"){disc=act==="disc";resetSim();setScene();updateReadings();}
  else if(act==="lap"){playOneLap();}
  else if(act==="record-lap"&&lapStopped){
    const value=$("lapInput").valueAsNumber;
    if(value===lapCounts()[0])s.laps[Number(disc)]=value;
    else status="再看 A 旁邊的圈數，然後重新記錄。";
  }
  else if(name==="measure"){playing=false;view.top=true;view.measured=i;setScene();}
  else if(name==="preset"){speedRatio=i/100;resetSim();}
  else if(act==="height-extra"){extended=true;}
  else if(act==="explain"){view.measured=null;lapStopped=false;s.phase=2;playing=false;targetTime=null;}
  else if(name==="cancel"){s.cancel[i]=!s.cancel[i];}
  else if(name==="ex"){s.ex=i;}
  else if(act==="check-ex"){
    if(s.ex===lesson().explain.answer){s.phase=3;}else {s.wrong=true;status=lesson().explainHint;}
  }
  else if(name==="tr"){s.tr=i;}
  else if(act==="check-tr"){
    if(s.tr===lesson().transfer.answer){s.phase=4;playing=false;}else {s.wrong=true;status=lesson().why+" 請重新選擇。";}
  }
  else if(act==="next"){level++;restartView();return;}
  else if(act==="cards"){modalCards();return;}
  else if(act==="new-student"){
    $("modalTitle").textContent="重新開始學生任務？";
    $("modalBody").innerHTML='<p class="hint">這部裝置本輪的預測和規律卡會被清除。</p><div class="actions">'+button("keep-progress","保留進度")+button("clear-progress","清除本輪並開始","primary")+'</div>';return;
  }
  else if(act==="keep-progress"){$("modal").close();return;}
  else if(act==="clear-progress"){
    records=lessons.map(fresh);level=0;mode="student";graphSamples=[];sampleR=2;boss=null;
    save();$("modal").close();restartView();return;
  }
  else if(act==="replay"){reviewing=true;resetSim();}
  else if(act==="return-card"){reviewing=false;playing=false;targetTime=null;}
  else if(act==="sample"){
    if(!graphSamples.includes(sampleR))graphSamples.push(sampleR);
    renderSheet();$("worksheet").querySelector("details").open=true;return;
  }
  else if(act==="cut"){
    if(cut)return;
    const b=bodies[0],a=phaseOffsets[0]+elapsed*b.omega,v=1/Math.sqrt(b.r);
    cut={...point(b.r,a),vx:-v*Math.sin(a),vy:v*Math.cos(a),t:elapsed};playing=true;
  }
  else if(act==="launch"){togglePlay();return;}
  else if(act==="demo-reset"){resetSim();}
  else if(act==="demo-next"){demo++;revealed=false;speedRatio=1;restartView();return;}
  else if(act==="iss"){revealed=!revealed;}
  else if(name==="exit"){shownExit[i]=!shownExit[i];}
  else if(act==="boss"){
    if(completeCount()<4)return;
    if($("modal").open)$("modal").close();beginBoss();return;
  }
  else if(/^boss[0-3]$/.test(name)){boss.answers[Number(name.slice(-1))]=i;}
  else if(act==="check-boss"&&!boss.checked){
    boss.checked=true;if(bossFields.every(([k],j)=>boss.answers[j]===bossAnswer(k)))boss.score++;
    playing=true;
  }
  else if(act==="boss-next"){
    if(boss.round===4){boss.finished=true;playing=false;}else{boss.round++;newBossRound();return;}
  }
  save();renderChrome();renderSheet();updateControls();updateReadings();updateScene();
  if(act==="height-extra")$("worksheet").querySelector("details").open=true;
  if(["submit-p","lap","cut","launch"].includes(act)&&matchMedia("(max-width:740px)").matches)$("viewer").scrollIntoView({block:"start"});
}
document.addEventListener("click",e=>{
  const button=e.target.closest("button[data-act]");if(button&&!button.disabled)chooseAction(button.dataset.act);
});
$("studentNav").onclick=()=>{mode="student";restartView();};
$("teacherNav").onclick=()=>{mode="teacher";restartView();};
$("worksheetNav").onclick=modalWorksheets;
$("cardsNav").onclick=modalCards;$("closeModal").onclick=()=>$("modal").close();
$("playBtn").onclick=event=>{
  if(isRaceWorksheet()||isMassWorksheet())toggleWorksheetPlayback(event);
  else togglePlay();
};
$("resetBtn").onclick=()=>{resetSim();renderSheet();};
$("units").onclick=()=>{si=!si;updateControls();updateReadings();};
$("viewBtn").onclick=()=>{view.measured=null;view.top=!view.top;setScene();updateControls();};
$("fullBtn").onclick=async()=>{
  const viewer=$("viewer");
  if(document.fullscreenElement)await document.exitFullscreen();
  else if(viewer.classList.contains("zoomed"))viewer.classList.remove("zoomed");
  else try{await viewer.requestFullscreen();}catch{viewer.classList.add("zoomed");}
};
$("space").addEventListener("click",event=>{
  const canMeasure=isStudent()&&level===2&&(record().phase===1||reviewing);
  if(!isHeightWorksheet()&&!canMeasure)return;
  const bounds=$("space").getBoundingClientRect();
  const x=event.clientX-bounds.left,y=event.clientY-bounds.top;
  view.frame.points.forEach((p,i)=>{
    const [sx,sy]=view.screen(view.pos(p.x,p.y,i));
    if(Math.hypot(x-sx,y-sy)<30||view.anchors[i].contains(event.target)){
      if(isHeightWorksheet())heightWorksheet.measure(i);
      else chooseAction("measure-"+i);
    }
  });
});
document.addEventListener("keydown",e=>{if(e.key==="Escape")$("viewer").classList.remove("zoomed");});
document.addEventListener("input",e=>{
  if(e.target.id==="launchSpeed"){speedRatio=Number(e.target.value);$("vVal").textContent=speedRatio.toFixed(2)+" × 圓軌道速率";$("bars").innerHTML=forceBars();updateReadings();}
  if(e.target.id==="sampleRadius"){sampleR=Number(e.target.value);$("sampleVal").textContent=sampleR;}
});
document.addEventListener("visibilitychange",()=>{previousStamp=0;});
restartView();requestAnimationFrame(frame);
