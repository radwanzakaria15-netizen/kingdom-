import * as THREE from "three";

const canvas = document.querySelector("#world");
const scene = new THREE.Scene();
scene.background = new THREE.Color("#9bd2ef");
scene.fog = new THREE.Fog("#b8e1ef", 150, 360);

const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.1, 500);
camera.position.set(25, 22, 34);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

scene.add(new THREE.HemisphereLight(0xe7f7ff, 0x78904b, 2.5));
const sun = new THREE.DirectionalLight(0xfff1d2, 3.8);
sun.position.set(-35, 55, 24);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -65; sun.shadow.camera.right = 65;
sun.shadow.camera.top = 65; sun.shadow.camera.bottom = -65;
sun.shadow.bias = -0.00025;
scene.add(sun);

const mat = (color, roughness = 1) => new THREE.MeshStandardMaterial({ color, roughness });
const grassMat = mat("#75b943"), grassLight = mat("#91cf50"), grassDark = mat("#4d963b");
const soilMat = mat("#b58a52"), stoneMat = mat("#858b83"), woodMat = mat("#80502e");
const leafMats = ["#388b3e", "#4b9e43", "#62ad49", "#2f773b"].map(c => mat(c));
const resources = [];
const waterMat = new THREE.MeshStandardMaterial({ color: "#35a9c5", roughness: 0.22, metalness: 0.08, transparent: true, opacity: 0.91 });
const world = new THREE.Group(); scene.add(world);

function heightAt(x, z) {
  return Math.sin(x * 0.075) * 1.15 + Math.cos(z * 0.065) * 1.0 +
    Math.sin((x + z) * 0.035) * 1.3 + Math.cos((x - z) * 0.045) * 0.55;
}
const groundGeo = new THREE.PlaneGeometry(220, 220, 110, 110);
const gp = groundGeo.attributes.position;
for (let i = 0; i < gp.count; i++) {
  const x = gp.getX(i), z = -gp.getY(i);
  gp.setZ(i, heightAt(x, z));
}
groundGeo.computeVertexNormals();
const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ color: "#91d64e", roughness: 1, vertexColors: false }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; world.add(ground);

function addMesh(geometry, material, x, y, z, parent = world, cast = true) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
function makeTree(x, z, scale = 1) {
  const g = new THREE.Group(); g.position.set(x, heightAt(x,z), z); g.scale.setScalar(scale); world.add(g);
  addMesh(new THREE.CylinderGeometry(.18,.28,1.65,7), woodMat, 0,.8,0,g);
  const shade = leafMats[Math.floor(Math.random()*leafMats.length)];
  const crown = addMesh(new THREE.SphereGeometry(1, 9, 7), shade, 0,2.05,0,g);
  crown.scale.set(1.05, .9, .95);
  const c2 = addMesh(new THREE.SphereGeometry(.72, 8, 7), leafMats[(leafMats.indexOf(shade)+1)%leafMats.length], -.48,2.35,.12,g);
  c2.scale.set(1,.85,1);
  const c3 = addMesh(new THREE.SphereGeometry(.68, 8, 7), shade, .48,2.28,-.12,g);
  c3.scale.set(1,.85,1);
  return g;
}
function makeRock(x,z,s=1) {
  const r=addMesh(new THREE.DodecahedronGeometry(s,0),stoneMat,x,heightAt(x,z)+s*.45,z);
  r.rotation.set(Math.random(),Math.random(),Math.random()); r.scale.y=.65; return r;
}
for(let i=0;i<210;i++){
  const x=(Math.random()-.5)*190,z=(Math.random()-.5)*190;
  if(Math.abs(x)<13 && z>-32 && z<18) continue;
  if(Math.abs(x)<9 && Math.abs(z)<14) continue;
  const tree = makeTree(x,z,.72+Math.random()*.85); resources.push({kind:"wood",mesh:tree,amount:5});
}
for(let i=0;i<75;i++){
  const x=(Math.random()-.5)*170,z=(Math.random()-.5)*170;
  if(Math.abs(x)<14 && Math.abs(z)<20) continue;
  const rock = makeRock(x,z,.25+Math.random()*.65); resources.push({kind:"stone",mesh:rock,amount:4});
}

// A winding stream with raised grassy banks.
const riverPoints = [
  new THREE.Vector3(-2.5,0,-95), new THREE.Vector3(-5,0,-65),
  new THREE.Vector3(1,0,-42), new THREE.Vector3(8,0,-20),
  new THREE.Vector3(5,0,2), new THREE.Vector3(12,0,24),
  new THREE.Vector3(8,0,48), new THREE.Vector3(16,0,80), new THREE.Vector3(12,0,105)
];
const riverCurve = new THREE.CatmullRomCurve3(riverPoints);
function makeRibbon(curve,width,material,yOffset=0){
  const verts=[],indices=[],steps=180;
  for(let i=0;i<=steps;i++){
    const t=i/steps,p=curve.getPoint(t),tan=curve.getTangent(t);
    const side=new THREE.Vector3(-tan.z,0,tan.x).normalize();
    for(const sign of [-1,1]){
      const x=p.x+side.x*width*.5*sign,z=p.z+side.z*width*.5*sign;
      verts.push(x,heightAt(x,z)+yOffset,z);
    }
    if(i<steps){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(verts,3));geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,material);mesh.material.side=THREE.DoubleSide;mesh.receiveShadow=true;world.add(mesh);return mesh;
}
makeRibbon(riverCurve,7.5,waterMat,.08);
const bankMat=mat("#d2c18a");
const pathCurve=new THREE.CatmullRomCurve3([
 new THREE.Vector3(-72,0,18),new THREE.Vector3(-43,0,12),new THREE.Vector3(-25,0,8),
 new THREE.Vector3(-13,0,2),new THREE.Vector3(-4,0,-5),new THREE.Vector3(18,0,-13),
 new THREE.Vector3(39,0,-28),new THREE.Vector3(70,0,-38)
]);
const path=addMesh(new THREE.TubeGeometry(pathCurve,120,1.35,7,false),soilMat,0,0,0,world,false);
path.position.y=.07;

// Bridge across the stream.
const bridge=new THREE.Group(); bridge.position.set(6,heightAt(6,1)+.35,1); bridge.rotation.y=-.22; world.add(bridge);
for(let i=0;i<9;i++) addMesh(new THREE.BoxGeometry(1.05,.16,6.2),mat(i%2?"#a87945":"#95643a"),(i-4)*1.05,0,0,bridge);
for(const side of [-1,1]){
  addMesh(new THREE.BoxGeometry(9.6,.22,.2),woodMat,0,.7,side*2.75,bridge);
  for(let i=0;i<5;i++) addMesh(new THREE.BoxGeometry(.18,1,.18),woodMat,(i-2)*2,.35,side*2.75,bridge);
}

// Watermill beside the stream, with a rotating wooden wheel.
const mill=new THREE.Group();mill.position.set(-8,heightAt(-8,-8),-8);mill.rotation.y=.25;world.add(mill);
addMesh(new THREE.BoxGeometry(5,3.3,4),mat("#c99a5d"),0,1.65,0,mill);
addMesh(new THREE.ConeGeometry(3.6,2.2,4),mat("#70462f"),0,4.25,0,mill).rotation.y=Math.PI/4;
for(let x of [-1.35,1.35]) for(let y of [1,2.2]) addMesh(new THREE.BoxGeometry(.12,.75,.12),mat("#f0d49a"),x,y,2.02,mill);
const wheel=new THREE.Group();wheel.position.set(2.65,1.7,1.4);mill.add(wheel);
const wheelRim=addMesh(new THREE.TorusGeometry(1.45,.14,8,16),woodMat,0,0,0,wheel);wheelRim.rotation.y=Math.PI/2;
for(let i=0;i<12;i++){
 const a=i*Math.PI/6;
 const spoke=addMesh(new THREE.BoxGeometry(.13,2.8,.16),mat("#a97843"),0,0,0,wheel);
 spoke.rotation.z=a;spoke.rotation.y=Math.PI/2;
 const paddle=addMesh(new THREE.BoxGeometry(.65,.22,.2),mat("#c18b4f"),Math.cos(a)*1.35,Math.sin(a)*1.35,0,wheel);
}
addMesh(new THREE.CylinderGeometry(.22,.22,.55,10),woodMat,0,0,0,wheel).rotation.z=Math.PI/2;

// A small medieval village on the hill.
function makeHouse(x,z,s=1,roof="#42618a"){
 const g=new THREE.Group();g.position.set(x,heightAt(x,z),z);g.scale.setScalar(s);world.add(g);
 addMesh(new THREE.BoxGeometry(4,2.8,3.5),mat("#d9b77d"),0,1.4,0,g);
 addMesh(new THREE.BoxGeometry(4.15,.18,3.65),woodMat,0,2.75,0,g);
 const r=addMesh(new THREE.ConeGeometry(3.15,2.0,4),mat(roof),0,3.75,0,g);r.rotation.y=Math.PI/4;
 for(const xx of [-1.35,1.35]) for(const yy of [.75,1.8]){
  addMesh(new THREE.BoxGeometry(.62,.72,.08),mat("#533c2c"),xx,yy,1.79,g);
  addMesh(new THREE.BoxGeometry(.48,.58,.1),mat("#8dc5d2"),xx,yy,1.85,g);
 }
 addMesh(new THREE.BoxGeometry(.85,1.5,.12),mat("#70452d"),0,.75,1.83,g);
 return g;
}
makeHouse(-25,-27,1.05);makeHouse(-34,-34,.82,"#75503d");makeHouse(-19,-39,.9,"#4a6389");makeHouse(28,-45,1.15);makeHouse(37,-52,.82,"#79513b");

// Wild flowers and grass tufts add scale and color.
const flowerMats=["#fff1cf","#f6d85b","#e78c9b"].map(c=>mat(c));
for(let i=0;i<480;i++){
 const x=(Math.random()-.5)*150,z=(Math.random()-.5)*150;
 if(Math.abs(x)<11 && Math.abs(z)<15) continue;
 const h=.16+Math.random()*.24;
 const stem=addMesh(new THREE.CylinderGeometry(.018,.025,h,4),grassDark,x,heightAt(x,z)+h/2,z,world,false);
 if(i%3===0)addMesh(new THREE.SphereGeometry(.09,5,5),flowerMats[i%3],x,heightAt(x,z)+h,z,world,false);
}

// Player character: blue cloak, tunic, head, hair and simple articulated limbs.
const player=new THREE.Group();world.add(player);player.position.set(0,heightAt(0,10),10);
const skin=mat("#e8bd91"),blue=mat("#24568b"),blueLight=mat("#397bb5"),dark=mat("#493a32"),gold=mat("#e5bd61");
const torso=addMesh(new THREE.CapsuleGeometry(.38,.72,4,8),blue,0,1.15,0,player);
const head=addMesh(new THREE.SphereGeometry(.29,14,12),skin,0,1.95,0,player);
addMesh(new THREE.SphereGeometry(.3,12,8),dark,0,2.12,-.04,player).scale.set(1,.55,1);
const cape=addMesh(new THREE.ConeGeometry(.62,1.25,4),blueLight,0,1.1,-.42,player);cape.rotation.x=-.18;cape.rotation.z=Math.PI;
addMesh(new THREE.BoxGeometry(.12,.8,.12),gold,0,1.2,.39,player);
const legs=[];
for(const x of [-.2,.2]){
 const leg=addMesh(new THREE.CapsuleGeometry(.13,.55,3,6),dark,x,.42,0,player);legs.push(leg);
 addMesh(new THREE.BoxGeometry(.3,.16,.48),woodMat,x,.12,.12,player);
}
const arms=[];
for(const x of [-.48,.48]) arms.push(addMesh(new THREE.CapsuleGeometry(.12,.48,3,6),blueLight,x,1.22,0,player));
const sword=addMesh(new THREE.BoxGeometry(.09,.85,.12),mat("#d8e2e8"),.62,1.05,.15,player);sword.rotation.z=-.35;
addMesh(new THREE.BoxGeometry(.35,.09,.16),gold,.62,.62,.15,player).rotation.z=-.35;

let mode="iso",tool="select",wood=30,stone=20,food=15,workers=4,buildings=0,drag=null,move={x:0,z:0};
const built=[];
const ui=id=>document.getElementById(id);
function refresh(){ui("wood").textContent=wood;ui("stone").textContent=stone;ui("food").textContent=food;ui("workers").textContent=workers;ui("population").textContent=workers;ui("buildings").textContent=buildings;}
function toast(s){ui("toast").textContent=s;ui("toast").classList.add("show");setTimeout(()=>ui("toast").classList.remove("show"),1800);}
const desc={select:"استكشف الوادي واجمع الموارد القريبة.",camp:"انقر على الأرض لنصب مخيم البداية.",house:"منزل جديد لإيواء السكان.",well:"بئر لتوفير المياه.",lumber:"ورشة لمعالجة الأخشاب."};
const costs={camp:[8,2],house:[12,8],well:[6,10],lumber:[15,5]};
function choose(t){tool=t;document.querySelectorAll(".tool").forEach(b=>b.classList.toggle("active",b.dataset.tool===t));ui("toolDescription").textContent=desc[t];ui("cost").textContent=t==="select"?"استكشف العالم واجمع الموارد.":`التكلفة: ${costs[t][0]} خشب • ${costs[t][1]} حجر`;}
document.querySelectorAll(".tool").forEach(b=>b.onclick=()=>choose(b.dataset.tool));
function build(x,z){
 if(tool==="select")return;
 const c=costs[tool];if(wood<c[0]||stone<c[1])return toast("الموارد غير كافية");
 wood-=c[0];stone-=c[1];const g=new THREE.Group();g.position.set(x,heightAt(x,z),z);world.add(g);
 addMesh(new THREE.CylinderGeometry(1.1,1.25,.25,8),mat("#8c7958"),0,.15,0,g);
 if(tool==="well"){addMesh(new THREE.CylinderGeometry(.65,.72,.65,12,1,true),stoneMat,0,.55,0,g);}
 else{addMesh(new THREE.BoxGeometry(1.5,1.2,1.3),mat("#b69b70"),0,.8,0,g);const r=addMesh(new THREE.ConeGeometry(1.2,.8,4),woodMat,0,1.8,0,g);r.rotation.y=Math.PI/4;}
 built.push(g);buildings++;refresh();toast("تم البناء بنجاح");
}
ui("isoBtn").onclick=()=>{mode="iso";ui("isoBtn").classList.add("selected");ui("thirdBtn").classList.remove("selected");};
ui("thirdBtn").onclick=()=>{mode="third";ui("thirdBtn").classList.add("selected");ui("isoBtn").classList.remove("selected");};
ui("modeToggle").onclick=()=>ui("thirdBtn").click();
ui("gatherBtn").onclick=()=>{
 let n=0;
 for(const r of resources)if(r.amount&&r.mesh.position.distanceTo(player.position)<13){if(r.kind==="wood")wood+=r.amount;else stone+=r.amount;r.amount=0;r.mesh.visible=false;n++;}
 if(!n)toast("اقترب من الأشجار أو الصخور أولاً");else{refresh();toast("جمعت موارد جديدة");}
};
ui("saveBtn").onclick=()=>{localStorage.setItem("kingdoms-save",JSON.stringify({wood,stone,food,workers,player:[player.position.x,player.position.z],built:built.map(g=>[g.position.x,g.position.z])}));toast("حُفظ التقدم على هذا الجهاز");};
try{const s=JSON.parse(localStorage.getItem("kingdoms-save"));if(s){wood=s.wood;stone=s.stone;food=s.food;workers=s.workers;player.position.set(s.player[0],heightAt(s.player[0],s.player[1]),s.player[1]);}}catch{}
choose("select");refresh();

const ray=new THREE.Raycaster(),mouse=new THREE.Vector2(),groundPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,cx:camera.position.x,cz:camera.position.z,moved:false};};
canvas.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>4)drag.moved=true;if(mode==="iso"){camera.position.x=drag.cx-dx*.055;camera.position.z=drag.cz+dy*.055;}};
canvas.onpointerup=e=>{if(!drag)return;if(!drag.moved){mouse.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);ray.setFromCamera(mouse,camera);const pt=new THREE.Vector3();if(ray.ray.intersectPlane(groundPlane,pt))build(pt.x,pt.z);}drag=null;};
const keys={};onkeydown=e=>keys[e.key.toLowerCase()]=true;onkeyup=e=>keys[e.key.toLowerCase()]=false;
const stick=ui("stick");let stickId=null;
stick.onpointerdown=e=>{stickId=e.pointerId;stick.setPointerCapture(e.pointerId);};
stick.onpointermove=e=>{if(stickId!==e.pointerId)return;const r=stick.getBoundingClientRect();move.x=THREE.MathUtils.clamp((e.clientX-r.left-r.width/2)/(r.width/2),-1,1);move.z=THREE.MathUtils.clamp((e.clientY-r.top-r.height/2)/(r.height/2),-1,1);};
stick.onpointerup=()=>{stickId=null;move={x:0,z:0};};
addEventListener("wheel",e=>{if(mode==="iso")camera.position.sub(player.position).multiplyScalar(1+Math.sign(e.deltaY)*.08).add(player.position);},{passive:true});

let walkTime=0;
function loop(){
 requestAnimationFrame(loop);
 const f=(keys.w||keys.arrowup?-1:0)+(keys.s||keys.arrowdown?1:0)+move.z;
 const side=(keys.d||keys.arrowright?1:0)+(keys.a||keys.arrowleft?-1:0)+move.x;
 const moving=Math.abs(f)+Math.abs(side)>.08;
 if(moving){walkTime+=.16;player.position.x+=side*.14;player.position.z+=f*.14;player.position.y=heightAt(player.position.x,player.position.z);player.rotation.y=Math.atan2(side,-f);legs[0].rotation.x=Math.sin(walkTime)*.55;legs[1].rotation.x=-Math.sin(walkTime)*.55;arms[0].rotation.x=-Math.sin(walkTime)*.35;arms[1].rotation.x=Math.sin(walkTime)*.35;}
 wheel.rotation.x+=.012;
 waterMat.color.offsetHSL(0,.00003,Math.sin(performance.now()*.001)*.0003);
 if(mode==="third"){
  const target=new THREE.Vector3(player.position.x+7,player.position.y+6.5,player.position.z+9);
  camera.position.lerp(target,.085);camera.lookAt(player.position.x,player.position.y+1.1,player.position.z);
 }else{camera.lookAt(player.position.x,0,player.position.z-8);}
 renderer.render(scene,camera);
}
camera.lookAt(0,0,-8);loop();
setTimeout(()=>ui("loading").classList.add("hidden"),900);
addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));});
