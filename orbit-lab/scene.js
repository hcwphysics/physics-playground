"use strict";
// The camera is orthographic. This basis rotates the physical orbit plane into view.
const orbitColors = ["#80ddf2", "#ffbd69"];
class OrbitView {
  constructor(host, labels) {
    this.host = host;
    this.labels = labels;
    this.top = false;
    this.anchors = [0,1].map(() => {
      const el = document.createElement("span");
      el.className = "sky-label"; labels.append(el); return el;
    });
    this.canvas = document.createElement("canvas");
    try {
      this.renderer = new THREE.WebGLRenderer({canvas:this.canvas, alpha:true, antialias:true, powerPreference:"low-power"});
      this.init3D();
    } catch (err) {
      this.renderer = null; this.canvas = document.createElement("canvas");
      this.ctx = this.canvas.getContext("2d");
      this.flatEarth = new Image(); this.flatEarth.onload = () => this.draw();
      this.flatEarth.src = window.earthTextureURL;
      document.getElementById("rendererNote").hidden = false;
    }
    host.prepend(this.canvas);
    let seed = 53289;
    const rand = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
    this.stars = Array.from({length:460}, () => [rand(),rand(),rand(),rand()]);
    const sky = document.createElement("canvas");
    sky.width = 1000; sky.height = 500;
    const ctx = sky.getContext("2d");
    for (const [x,y,s,a] of this.stars) {
      ctx.fillStyle = "rgba(196,222,249," + (.2 + a*.66) + ")";
      ctx.beginPath(); ctx.arc(x*1000,y*500,.3+s**4*1.1,0,TAU); ctx.fill();
    }
    host.style.backgroundImage = "url(" + sky.toDataURL() + "), radial-gradient(ellipse at 52% 45%, #192d43 0%, #0b1522 45%, #070d16 85%)";
    host.style.backgroundSize = "cover";
    this.observer = new ResizeObserver(() => this.resize()); this.observer.observe(host);
  }
  init3D() {
    const T = THREE;
    this.scene = new T.Scene();
    this.camera = new T.OrthographicCamera(-3,3,2,-2,.1,50);
    this.camera.position.z = 15;
    this.scene.add(new T.AmbientLight(0xc2d9f4,.87));
    const sun = new T.DirectionalLight(0xfff1db,3.05);
    sun.position.set(-4,5,5); this.scene.add(sun);
    const rim = new T.DirectionalLight(0x4d99df,1.0);
    rim.position.set(2,1,-1); this.scene.add(rim);
    const texture = new T.TextureLoader().load(window.earthTextureURL, () => this.draw());
    texture.colorSpace = T.SRGBColorSpace;
    this.planetGeo = new T.SphereGeometry(1,72,48);
    this.earthMat = new T.MeshPhongMaterial({map:texture,shininess:9,specular:0x263e4e});
    this.otherMat = new T.MeshPhongMaterial({map:texture,color:0xe0ae82,shininess:5});
    this.haloMat = new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.BackSide,blending:T.AdditiveBlending,
      vertexShader:"varying vec3 n; void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
      fragmentShader:"varying vec3 n; void main(){float z=abs(normalize(n).z);float f=pow(1.0-z,4.0)*smoothstep(0.0,0.25,z);gl_FragColor=vec4(0.28,0.65,1.0,1.35*f);}"});
    this.group = new T.Group(); this.scene.add(this.group);
  }
  plane(x,y) {
    const c = this.top ? 1 : .53, s = this.top ? 0 : Math.sqrt(1-c*c);
    const tilt = this.top ? 0 : .21, ct = Math.cos(tilt), st = Math.sin(tilt);
    return [x*ct-y*c*st,x*st+y*c*ct,y*s];
  }
  configure(config) {
    this.cfg = config;
    this.centers = config.split ? [-2.35,2.35] : [0,0];
    this.extent = Math.max(...config.radii);
    if (this.renderer) {
      this.group.traverse(o => {
        if (o.geometry && o.geometry !== this.planetGeo) o.geometry.dispose();
        if (o.material && ![this.earthMat,this.otherMat,this.haloMat].includes(o.material)) o.material.dispose();
      });
      this.group.clear();
      this.buildWorld();
    }
    this.frame = null; this.resize();
  }
  objectLine(points,color,opacity=1) {
    const T = THREE, geo = new T.BufferGeometry().setFromPoints(points.map(p => new T.Vector3(...p)));
    const line = new T.Line(geo,new T.LineBasicMaterial({color,transparent:true,opacity}));
    this.group.add(line); return line;
  }
  ringPoints(i, span=TAU, start=0, n=200) {
    const r = this.cfg.radii[i], cx = this.centers[i];
    return Array.from({length:n+1},(_,j) => {
      const a = start+span*j/n, p = this.plane(r*Math.cos(a),r*Math.sin(a));
      p[0] += cx; return p;
    });
  }
  buildWorld() {
    const T = THREE, cfg = this.cfg;
    this.spokes=[];
    if (cfg.disc) {
      const pts = this.ringPoints(1,TAU,0,120);
      const verts = [];
      for(let i=0;i<pts.length-1;i++) verts.push(0,0,0,...pts[i],...pts[i+1]);
      const geo = new T.BufferGeometry();
      geo.setAttribute("position",new T.Float32BufferAttribute(verts,3));
      this.group.add(new T.Mesh(geo,new T.MeshBasicMaterial({color:0x244459,side:T.DoubleSide,transparent:true,opacity:.78,depthWrite:false})));
      for(let i=0;i<12;i++) {
        const spoke=this.objectLine([[0,0,0],pts[i*10]],0x63829a,.64);
        spoke.frustumCulled=false;this.spokes.push(spoke);
      }
    } else {
      for(const cx of new Set(this.centers)) {
        const planet = new T.Mesh(this.planetGeo,cx>0 ? this.otherMat : this.earthMat);
        planet.position.x = cx; planet.rotation.set(.36,3.25,-.13);
        this.group.add(planet);
        const halo = new T.Mesh(this.planetGeo,this.haloMat);
        halo.scale.setScalar(1.047); halo.position.x = cx; this.group.add(halo);
      }
    }
    this.sats = []; this.arrows = []; this.trails = [];
    cfg.radii.forEach((r,i) => {
      if(i === 0 || r !== cfg.radii[0] || cfg.split) {
        this.objectLine(this.ringPoints(i),cfg.reference ? "#99a8be" : orbitColors[i],.72);
        for(let k=0;k<48;k++) {
          const a = TAU*k/48, outer=r*(k%4===0?1.038:1.017);
          const p = this.plane(r*Math.cos(a),r*Math.sin(a)), q=this.plane(outer*Math.cos(a),outer*Math.sin(a));
          p[0]+=this.centers[i]; q[0]+=this.centers[i]; this.objectLine([p,q],orbitColors[i],.35);
        }
      }
      const sat = new T.Group(), color=orbitColors[i];
      const box = (x,y,z,material,offset=0) => {
        const mesh=new T.Mesh(new T.BoxGeometry(x,y,z),material); mesh.position.x=offset; sat.add(mesh);
      };
      const metal = new T.MeshStandardMaterial({color:0xd2dbe1,metalness:.35,roughness:.5,emissive:0x15191a});
      const solar = new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.26,metalness:.25});
      box(.11,.12,.10,metal); box(.4,.019,.023,metal); box(.135,.086,.027,solar,-.14); box(.135,.086,.027,solar,.14);
      sat.scale.setScalar(this.extent*.37); this.group.add(sat); this.sats.push(sat);
      const arrow = new T.ArrowHelper(new T.Vector3(-1,0,0),new T.Vector3(),1,color);
      this.group.add(arrow); this.arrows.push(arrow);
      const trail=this.objectLine([[0,0,0],[0,0,0]],color,.95);
      this.trails.push(trail);
    });
  }
  resize() {
    this.w = this.host.clientWidth; this.h = this.host.clientHeight;
    if (!this.cfg || !this.w || !this.h) return;
    const aspect = this.w/this.h;
    const displayExtent=Math.max(this.extent,this.flightExtent||0);
    const halfW = this.cfg.split ? 4.85 : displayExtent*1.16;
    const halfH = Math.max(this.cfg.split ? 1.64 : 1.29, displayExtent*(this.top?1.19:.81));
    this.hh = Math.max(halfH,halfW/aspect);
    this.pixel = this.h/(2*this.hh);
    const dpr = Math.min(window.devicePixelRatio||1,1.8);
    if (this.renderer) {
      Object.assign(this.camera,{left:-this.hh*aspect,right:this.hh*aspect,top:this.hh,bottom:-this.hh});
      this.camera.updateProjectionMatrix(); this.renderer.setPixelRatio(dpr); this.renderer.setSize(this.w,this.h,false);
    } else {
      this.canvas.width = Math.round(this.w*dpr); this.canvas.height = Math.round(this.h*dpr);
      this.ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    this.draw();
  }
  pos(x,y,i) {const p=this.plane(x,y); p[0]+=this.centers[i]; return p;}
  screen(p) {return [this.w/2+p[0]*this.pixel, this.h/2-p[1]*this.pixel];}
  setFrame(frame) {this.frame=frame; this.draw();}
  draw() {
    if(!this.cfg || !this.frame || !this.pixel) return;
    const cfg=this.cfg, f=this.frame;
    this.drawMeasure();
    if(!this.renderer) this.drawFlat();
    else if(cfg.disc) this.spokes.forEach((line,k)=>{
      const a=f.discAngle+TAU*k/12,p=this.plane(this.extent*Math.cos(a),this.extent*Math.sin(a));
      const attr=line.geometry.attributes.position;attr.setXYZ(1,...p);attr.needsUpdate=true;
    });
    this.anchors.forEach((el,i) => {
      const point=f.points[i]; el.hidden=!point;
      if(!point) return;
      const p=this.pos(point.x,point.y,i), [x,y]=this.screen(p);
      el.style.left=x+"px"; el.style.top=y+"px"; el.style.color=orbitColors[i];
      const name=cfg.names[i]+(f.counts ? " · "+f.counts[i]+" 圈" : "");
      if(el.textContent!==name) el.textContent=name;
      const tail = f.trails?.[i] || [];
      const len = f.arrowLengths?.[i] || 0;
      if(this.renderer) {
        const sat=this.sats[i]; sat.position.set(...p); sat.rotation.set(.22,.2,Math.atan2(point.y,point.x)+.35);
        const arrow=this.arrows[i]; arrow.visible=len>0;
        if(len>0) {
          const dir=new THREE.Vector3(this.centers[i]-p[0],-p[1],-p[2]).normalize();
          arrow.position.copy(sat.position); arrow.setDirection(dir); arrow.setLength(len,Math.min(.13*len,.09*this.extent),Math.min(.1*len,.06*this.extent));
        }
        const line=this.trails[i];
        line.visible=tail.length>1;
        if(line.visible) {
          if(!line.geometry.attributes.position || line.geometry.attributes.position.count<tail.length) {
            line.geometry.dispose(); line.geometry=new THREE.BufferGeometry();
            line.geometry.setAttribute("position",new THREE.Float32BufferAttribute(new Float32Array(Math.max(80,tail.length*2)*3),3));
          }
          const attr=line.geometry.attributes.position;
          tail.forEach((pt,j) => attr.setXYZ(j,...this.pos(pt.x,pt.y,i)));
          attr.needsUpdate=true; line.geometry.setDrawRange(0,tail.length); line.frustumCulled=false;
        }
      }
    });
    if(this.renderer) this.renderer.render(this.scene,this.camera);
  }
  drawMeasure() {
    const svg=document.getElementById("measure"),i=this.measured;
    if(i==null){if(svg.firstChild)svg.replaceChildren();return;}
    const pt=this.frame.points[i],r=this.cfg.radii[i];
    const [cx,cy]=this.screen([0,0,0]);
    const [x,y]=this.screen(this.pos(pt.x,pt.y,i));
    const dx=x-cx,dy=y-cy,sx=cx+dx/r,sy=cy+dy/r;
    const tag=(t,label,offset,cls)=>'<text class="'+cls+'" x="'+(cx+t*dx)+'" y="'+(cy+t*dy+offset)+'">'+label+'</text>';
    const line=(startX,startY,endX,endY,cls="")=>'<line class="'+cls+'" x1="'+startX+'" y1="'+startY+'" x2="'+endX+'" y2="'+endY+'"/>';
    let markup;
    if(this.measurePart==="height"){
      markup=line(sx,sy,x,y,"height-focus")+tag(1/r,"地表",19,"")+tag((1+1/r)/2,"高度 h",-8,"");
    }else if(this.measurePart==="radius"){
      markup=line(cx,cy,x,y,"radius-focus")+tag(0,"地心",19,"")+tag(.5,"軌道半徑 r",-8,"");
    }else{
      markup=line(cx,cy,sx,sy)+line(sx,sy,x,y,"height")+
        tag(.5/r,"Rᴇ",-8,"")+tag((1+1/r)/2,"h = "+(r-1)+"Rᴇ",-8,"height")+tag(.5,"r = "+r+"Rᴇ",19,"total");
    }
    if(this.measureMarkup!==markup||!svg.firstChild){svg.innerHTML=markup;this.measureMarkup=markup;}
  }
  drawFlat() {
    const ctx=this.ctx, cfg=this.cfg, f=this.frame, px=this.pixel;
    ctx.clearRect(0,0,this.w,this.h);
    const path=(points,color,width=1) => {
      ctx.beginPath(); points.forEach((p,j)=>{const q=this.screen(p); if(j)ctx.lineTo(...q);else ctx.moveTo(...q);});
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    };
    cfg.radii.forEach((r,i)=>{if(!i||r!==cfg.radii[0]||cfg.split)path(this.ringPoints(i),orbitColors[i]);});
    if(cfg.disc) {
      ctx.fillStyle="#20425988";ctx.fill();
      for(let k=0;k<12;k++){
        const a=f.discAngle+TAU*k/12;
        path([[0,0,0],this.plane(this.extent*Math.cos(a),this.extent*Math.sin(a))],"#5a8293");
      }
    } else for(const cx of new Set(this.centers)) {
      const [x,y]=this.screen([cx,0,0]);ctx.save();ctx.beginPath();ctx.arc(x,y,px,0,TAU);ctx.clip();
      ctx.fillStyle="#245b96";ctx.fillRect(x-px,y-px,2*px,2*px);
      if(this.flatEarth.complete && this.flatEarth.naturalWidth)ctx.drawImage(this.flatEarth,900,0,1024,1024,x-px,y-px,2*px,2*px);
      const g=ctx.createRadialGradient(x-px*.45,y-px*.45,px*.2,x,y,px*1.12);g.addColorStop(0,"#00101c00");g.addColorStop(1,"#030d22ef");ctx.fillStyle=g;ctx.fillRect(x-px,y-px,2*px,2*px);ctx.restore();
    }
    f.points.forEach((pt,i)=>{
      const p=this.pos(pt.x,pt.y,i),[x,y]=this.screen(p),color=orbitColors[i];
      path((f.trails?.[i]||[]).map(v=>this.pos(v.x,v.y,i)),color,2);
      ctx.fillStyle=color;ctx.fillRect(x-9,y-2,18,4);ctx.fillStyle="#f1f5f5";ctx.fillRect(x-3,y-4,6,8);
      const len=f.arrowLengths?.[i];
      if(len) {
        const k=1-len/Math.hypot(pt.x,pt.y),q=this.pos(pt.x*k,pt.y*k,i);
        path([p,q],color,2);const [ex,ey]=this.screen(q),ang=Math.atan2(ey-y,ex-x);
        ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(ex-6*Math.cos(ang-.5),ey-6*Math.sin(ang-.5));ctx.lineTo(ex-6*Math.cos(ang+.5),ey-6*Math.sin(ang+.5));ctx.fillStyle=color;ctx.fill();
      }
    });
  }
}
