import * as THREE from "three";

export class World {
  constructor(scene) {
    this.scene = scene;
    this.raycaster = new THREE.Raycaster();
    this.ground = null;
    this.trees = [];
    this.buildings = [];
    this.resources = { wood: 30, stone: 20, food: 15 };
    this.createEnvironment();
  }
  material(color, roughness=1){return new THREE.MeshStandardMaterial({color,roughness});}
  createEnvironment(){
    const groundGeo = new THREE.PlaneGeometry(260,260,100,100);
    const pos=groundGeo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i), y=pos.getY(i);
      const hill=Math.sin(x*.035)*2.8+Math.cos(y*.028)*3.2+Math.sin((x+y)*.018)*2;
      pos.setZ(i,hill);
    }
    groundGeo.computeVertexNormals();
    const colors=[];
    for(let i=0;i<pos.count;i++){
      const h=pos.getZ(i); const c=new THREE.Color().setHSL(.27+Math.max(-.02,h*.001),.34,.34+Math.max(0,h)*.008);
      colors.push(c.r,c.g,c.b);
    }
    groundGeo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
    const groundMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
    this.ground=new THREE.Mesh(groundGeo,groundMat);this.ground.rotation.x=-Math.PI/2;this.ground.receiveShadow=true;this.ground.name="ground";this.scene.add(this.ground);
    const water=new THREE.Mesh(new THREE.PlaneGeometry(260,260),new THREE.MeshStandardMaterial({color:0x4eaaa9,roughness:.25,metalness:.1,transparent:true,opacity:.9}));
    water.rotation.x=-Math.PI/2;water.position.set(90,-.15,-70);water.scale.set(.55, .5, 1);water.receiveShadow=true;this.scene.add(water);
    this.makeMountains();this.makeForest();this.makePath();
  }
  makeMountains(){
    const mat=this.material(0x718078);
    for(let i=0;i<22;i++){
      const h=12+Math.random()*20,r=8+Math.random()*12;
      const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,6),mat);
      m.position.set(-105+Math.random()*210,h/2-1,-100+Math.random()*55);
      m.rotation.y=Math.random()*2;m.castShadow=true;m.receiveShadow=true;this.scene.add(m);
      const snow=new THREE.Mesh(new THREE.ConeGeometry(r*.42,h*.32,6),this.material(0xd8dfd9));
      snow.position.set(m.position.x,h*.82,m.position.z);snow.castShadow=true;this.scene.add(snow);
    }
  }
  makeTree(x,z,scale=1){
    const g=new THREE.Group();
    const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.22*scale,.35*scale,2.2*scale,7),this.material(0x765033));
    trunk.position.y=1.1*scale;trunk.castShadow=true;g.add(trunk);
    for(let i=0;i<3;i++){const cone=new THREE.Mesh(new THREE.ConeGeometry((1.45-i*.27)*scale,2.5*scale,7),this.material(i===0?0x28543b:0x356c49));cone.position.y=(2.1+i*.85)*scale;cone.castShadow=true;g.add(cone);}
    g.position.set(x,0,z);g.userData={type:"tree",wood:5};this.scene.add(g);this.trees.push(g);return g;
  }
  makeForest(){
    for(let i=0;i<240;i++){
      const x=-105+Math.random()*210,z=-100+Math.random()*190;
      if(Math.abs(x)<25&&Math.abs(z)<24)continue;
      if(x>48&&z>15)continue;
      this.makeTree(x,z,.75+Math.random()*.55);
    }
    for(let i=0;i<18;i++)this.makeTree(-42+Math.random()*84,-34+Math.random()*68,.8+Math.random()*.35);
  }
  makePath(){
    const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(0,.1,70),new THREE.Vector3(0,.1,42),new THREE.Vector3(4,.1,20),new THREE.Vector3(0,.1,0)]);
    const geo=new THREE.TubeGeometry(curve,50,2.2,8,false);
    const path=new THREE.Mesh(geo,this.material(0xb5a58a));path.receiveShadow=true;this.scene.add(path);
  }
  addBuilding(type,point){
    const group=new THREE.Group();let cost={camp:{wood:8,stone:0},house:{wood:12,stone:5},well:{wood:5,stone:12},lumber:{wood:15,stone:4}}[type];
    if(!cost)return {ok:false,reason:"نوع بناء غير معروف"};
    for(const k in cost)if(this.resources[k]<cost[k])return {ok:false,reason:"الموارد غير كافية"};
    for(const k in cost)this.resources[k]-=cost[k];
    const stone=this.material(0xc6b79b),wood=this.material(0x795033),roof=this.material(0x315d9c),dark=this.material(0x49352b);
    if(type==="well"){
      const base=new THREE.Mesh(new THREE.CylinderGeometry(1.5,1.7,1.1,12),stone);base.position.y=.55;base.castShadow=true;group.add(base);
      const hole=new THREE.Mesh(new THREE.CylinderGeometry(1.05,1.05,.15,16),dark);hole.position.y=1.13;group.add(hole);
      const post1=new THREE.Mesh(new THREE.BoxGeometry(.16,2.2,.16),wood);post1.position.set(-1.1,1.7,0);group.add(post1);
      const post2=post1.clone();post2.position.x=1.1;group.add(post2);
      const beam=new THREE.Mesh(new THREE.BoxGeometry(2.5,.18,.18),wood);beam.position.y=2.7;group.add(beam);
    }else{
      const size=type==="camp"?2.3: type==="lumber"?3.1:2.8;
      const base=new THREE.Mesh(new THREE.BoxGeometry(size,.35,size),stone);base.position.y=.18;base.receiveShadow=true;group.add(base);
      const body=new THREE.Mesh(new THREE.BoxGeometry(size*.88, type==="camp"?1.5:2.2,size*.88),type==="camp"?wood:stone);body.position.y=1.2;body.castShadow=true;group.add(body);
      const roofGeo=new THREE.ConeGeometry(size*.82, type==="camp"?1.2:1.6,4);
      const r=new THREE.Mesh(roofGeo,roof);r.position.y=type==="camp"?2.55:3.05;r.rotation.y=Math.PI/4;r.castShadow=true;group.add(r);
      const door=new THREE.Mesh(new THREE.BoxGeometry(.55,1.25,.09),dark);door.position.set(0,.72,size*.45);group.add(door);
      if(type==="lumber"){
        for(let i=0;i<4;i++){const log=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,2.1,7),wood);log.rotation.z=Math.PI/2;log.position.set(-1.5+i*.4,.35,-2);group.add(log);}
      }
    }
    group.position.set(point.x,0,point.z);group.userData={type,building:true};this.scene.add(group);this.buildings.push(group);
    return {ok:true,cost};
  }
  collectNearby(){
    let collected=0;
    for(const t of [...this.trees]){
      if(t.position.distanceTo(new THREE.Vector3(0,0,0))<32&&collected<3){
        this.scene.remove(t);this.trees=this.trees.filter(x=>x!==t);collected+=t.userData.wood;
      }
    }
    this.resources.wood+=collected;
    this.resources.stone+=2;
    this.resources.food+=1;
    return collected;
  }
  groundPoint(ndc,camera){
    this.raycaster.setFromCamera(ndc,camera);
    const hit=this.raycaster.intersectObject(this.ground);
    if(!hit.length)return null;
    return hit[0].point;
  }
}