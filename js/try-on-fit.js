(() => {
  function createFit(THREE, { attachOcclusion, updateOcclusion, clearOcclusion }) {
    const W = 1280, H = 720;
    const mix = (a,b,t) => a + (b-a)*t;
    const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
    const point = (x,y) => ({x,y});
    const lerp = (a,b,t) => point(mix(a.x,b.x,t),mix(a.y,b.y,t));
    const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
    const ease = n => {const t=clamp(n,0,1);return t*t*(3-2*t);};
    function smoothPose(points, previous, elapsed) {
      if (!points || [11,12].some(i => points[i].visibility < .48)) return null;
      return points.map((p,i) => {
        const next=point(p.x*W,p.y*H);
        const gain=previous ? 1-Math.exp(-elapsed/(distance(next,previous[i])>10?19:62)) : 1;
        return {...(previous?lerp(previous[i],next,gain):next),visibility:previous ? mix(previous[i].visibility,p.visibility,1-Math.exp(-elapsed/90)) : p.visibility,
          z: previous ? mix(previous[i].z,p.z,gain) : p.z};
      });
    }

    // Source contours are normalized to each product photograph. Each sleeve shares
    // its diagonal shoulder-to-armpit edge with the chest panel.
    const tailoring = {
      'hoodie-royal-blue':[.17,.20,.245,.50,.095,.975],
      'crewneck-grey':[.17,.12,.255,.49,.105,.986],
      'bomber-black':[.16,.16,.225,.53,.087,.989],
      'blazer-navy':[.17,.15,.264,.44,.122,.948],
      'polo-blue':[.15,.15,.229,.455,.12,.50],
      'tee-blue':[.16,.13,.243,.425,.13,.474],
      'windbreaker-black':[.17,.205,.239,.53,.085,.98],
      'raincoat-yellow':[.20,.25,.277,.52,.10,.975],
    };
    function silhouette(image){
      const c=document.createElement('canvas'); c.width=256; c.height=256;
      const ctx=c.getContext('2d'); ctx.drawImage(image,0,0,256,256);
      const data=ctx.getImageData(0,0,256,256).data;
      return (v,right)=>{
        const row=clamp(Math.round(v*255),0,255);
        const alpha=x=>data[4*(row*256+(right?255-x:x))+3];
        let outer=0;
        while(outer<126 && alpha(outer)<90)outer++;
        let inner=outer;
        while(inner<126 && alpha(inner)>=90)inner++;
        return {outer:outer/256,inner:inner/256};
      };
    }
    function prepareGarment(image,item){
      const [shoulder,cap,pit,pitY,cuff,end]=tailoring[item.file.split('.')[0]];
      const short=end<.6, width=image.naturalWidth,height=image.naturalHeight;
      const edge=silhouette(image), vertices=[], uv=[], indices=[];
      function panel(cols,rows,build){
        const offset=vertices.length;
        for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
          const v=build(i/cols,j/rows);vertices.push(v);uv.push(v.u,1-v.v);
          if(i && j){
            const d=offset+j*(cols+1)+i;
            indices.push(d-cols-2,d-1,d,d-cols-2,d,d-cols-1);
          }
        }
      }
      // Track the body edge in the transparent gap below each underarm.
      const seamCache = [new Map(),new Map()];
      function seam(v,right){
        const cache = seamCache[+right];
        if(!cache.has(v)) cache.set(v,findSeam(v,right));
        return cache.get(v);
      }
      function findSeam(v,right){
        if(v<=cap)return shoulder;
        if(v<=pitY)return mix(shoulder,pit,(v-cap)/(pitY-cap));
        if(short)return pit;
        const {inner}=edge(Math.min(v,end-.035),right);
        return inner<.35 ? clamp(inner+.007,pit-.07,pit+.035) : pit;
      }
      function bodyPanel(v0,v1,rows){
        panel(16,rows,(s,t)=>{
          const v=mix(v0,v1,t);
          return {u:mix(seam(v,false),1-seam(v,true),s),v,side:-1};
        });
      }
      bodyPanel(0,cap,4);bodyPanel(cap,pitY,10);bodyPanel(pitY,1,12);
      for(const side of [0,1]){
        panel(10,20,(s,t)=>{
          const outerY=mix(cap,Math.min(1,end+(short?-.035:.013)),t);
          const innerY=mix(pitY,Math.min(1,end+.012),t);
          const outer=t===0?shoulder:Math.min(shoulder,edge(Math.min(outerY,end-.024),side).outer-.009);
          let inner=seam(innerY,side);
          if(short)inner=mix(pit,cuff+.09,t);
          else{
            const boundary=edge(Math.min(innerY,end-.026),side).inner;
            if(t>0 && boundary<.35)inner=boundary+.006;
          }
          const x=mix(outer,inner,s);
          return {u:side?1-x:x,v:mix(outerY,innerY,s),side,s,t,band:Math.max(.025,inner-outer)};
        });
      }
      const geometry=new THREE.BufferGeometry();
      geometry.setIndex(indices);
      geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(vertices.length*3),3).setUsage(THREE.DynamicDrawUsage));
      const texture=new THREE.Texture(image);texture.colorSpace=THREE.SRGBColorSpace;texture.needsUpdate=true;
      const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,transparent:true,depthWrite:false,depthTest:false});
      attachOcclusion(material);
      const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;
      return {mesh,vertices,width,height,shoulder,cap,pit,pitY,short,item,seam,
        dispose(){geometry.dispose();material.dispose();texture.dispose();}};
    }

    let renderer;
    const camera=new THREE.OrthographicCamera(0,W,0,H,.1,10);
    camera.position.z=2;
    const scene=new THREE.Scene();
    function initRenderer(canvas){
      if(!renderer){
        renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:false,powerPreference:'high-performance'});
        renderer.setSize(W,H,false);renderer.setClearColor(0,0);
      }
    }

    function clearGarment(){
      renderer?.clear();
      clearOcclusion();
    }

    function drawGarment(parts,pose,fit,bodyFrame,opacity,mask,now){
      const {sides,span,center,axis:ax,torso,down}=bodyFrame;
      const [[sx,sy],[rx]]=parts.item.shoulders;
      const w=span*1.18/(rx-sx);
      const naturalHeight=w*parts.height/parts.width;
      const h=clamp(torso*1.14/(1-sy),naturalHeight*.84,naturalHeight*1.52);
      const hooded=/^(hoodie|raincoat|windbreaker)-/.test(parts.item.file);
      const mouth=lerp(pose[9],pose[10],.5), nose=pose[0];
      const chin=point(mouth.x,mouth.y+clamp(distance(nose,mouth)*.88,span*.025,span*.115));
      const chinY=(chin.x-center.x)*down.x+(chin.y-center.y)*down.y;
      const visibleChin=Math.min(nose.visibility,pose[9].visibility,pose[10].visibility)>.55;
      const collarLimit=visibleChin ? clamp(chinY+span*.008,-span*.28,span*.23) : -span*.15;
      const collarTop=-sy*h*(hooded?.43:1);
      // Keep the neckline independent of chin tilt. The foreground mask clips
      // the fabric where the real chin sits in front of the collar.
      const hasMask=mask && now-mask.time < 825;
      const neckline=hasMask ? -span*(hooded?.255:.34) : collarLimit;
      const collarShift=clamp(neckline-collarTop,-span*.105,span*.16);
      const neckX=visibleChin?clamp((mouth.x-center.x)*ax.x+(mouth.y-center.y)*ax.y,-span*.14,span*.14):0;
      function body(u,v){
        const flank=u<.5?0:1;
        const vertical=(v-sy)*h*(hooded && v<sy?.43:1);
        const neckWeight=(1-ease((Math.abs(u-.5)-.085)/.15))*clamp(1-v/(sy+.23),0,1);
        // Lift the shoulder fabric to the measured silhouette, tapering to zero at
        // the neck and underarm. Both panels share the same transformed seam.
        const rise=fit?.lift[flank] ?? .15;
        const capHeight=(sy-parts.cap)*h*(hooded?.43:1);
        const lift=clamp((rise+.018)*span-capHeight,0,span*.225);
        const lateral=Math.abs(u-.5);
        const curve=ease((lateral-.055)/.11)*(1-.52*ease((lateral-.175)/.17));
        const amount=curve*(1-ease((v-parts.cap)/(parts.pitY-parts.cap)));
        const innerShoulder=span*.035*ease((lateral-.055)/.05)*(1-ease((lateral-.11)/.07));
        const y=vertical+collarShift*neckWeight-lift*amount-innerShoulder*(1-ease(v/.36));
        const bodyWeight=ease((v-(parts.pitY-.055))/.22);
        const target=fit ? mix(fit.chest[flank],fit.waist[flank],ease((v-.58)/.30))*span*1.08 : span*.52;
        const sourceHalf=(.5-parts.seam(v,flank))*w;
        const fitScale=clamp(target/Math.max(1,sourceHalf),.88,1.29);
        const across=(u-.5)*w*mix(1,fitScale,bodyWeight)+neckX*neckWeight;
        return point(center.x+across*ax.x+y*down.x,center.y+across*ax.y+y*down.y);
      }
      const arms=sides.map((ids,i)=>{
        const flip=u=>i?1-u:u;
        const rootA=body(flip(parts.shoulder),parts.cap),rootB=body(flip(parts.pit),parts.pitY);
        const root=lerp(rootA,rootB,.5);
        const e=pose[ids[1]], wrist=pose[ids[2]];
        const target=parts.short?lerp(pose[ids[0]],e,.76):wrist;
        const confidence=ease((e.visibility-.22)/.42)*(parts.short?1:ease((wrist.visibility-.14)/.41));
        return {rootA,rootB,root,e,target,flip,confidence};
      });
      const positions=parts.mesh.geometry.attributes.position;
      parts.vertices.forEach((v,i)=>{
        let p;
        if(v.side>=0 && arms[v.side].confidence>0){
          const a=arms[v.side], t=v.t;
          // A quadratic bend near the elbow keeps the fabric continuous across flexion.
          let mid,tangent;
          if(parts.short){mid=lerp(a.root,a.target,t);tangent=point(a.target.x-a.root.x,a.target.y-a.root.y);}
          else{
            const lo=lerp(a.root,a.e,.80), hi=lerp(a.e,a.target,.20);
            if(t<.40){mid=lerp(a.root,lo,t/.40);tangent=point(lo.x-a.root.x,lo.y-a.root.y);}
            else if(t>.60){mid=lerp(hi,a.target,(t-.60)/.40);tangent=point(a.target.x-hi.x,a.target.y-hi.y);}
            else{
              const f=(t-.40)/.20,b=lerp(lo,a.e,f),c=lerp(a.e,hi,f);
              mid=lerp(b,c,f);tangent=point(c.x-b.x,c.y-b.y);
            }
          }
          const sign=v.side? -1:1;
          if(Math.hypot(tangent.x,tangent.y)<3)tangent=point(down.x,down.y);
          const length=Math.hypot(tangent.x,tangent.y);
          const normal=point(sign*tangent.y/length,-sign*tangent.x/length);
          const k=ease(t/(parts.short?.48:.34)), sourceHalf=w*v.band*.5;
          const measured=fit?.arms[v.side];
          const estimated=measured ? mix(measured[0],measured[1],ease((t-.34)/.49))*span : sourceHalf;
          // Allow the sleeve to follow a wider silhouette without losing its tapered cuff.
          const half=mix(sourceHalf,clamp(estimated,sourceHalf,sourceHalf*1.42),.78)+span*(.023*(1-t)+.02*Math.sin(Math.PI*t));
          const offset=point(mix((a.rootB.x-a.rootA.x)/2,normal.x*half,k),mix((a.rootB.y-a.rootA.y)/2,normal.y*half,k));
          const rootPoint=body(a.flip(mix(parts.shoulder,parts.pit,v.s)),mix(parts.cap,parts.pitY,v.s));
          const straight=lerp(a.rootA,a.rootB,v.s);
          const overlap=span*.013*Math.sin(Math.PI*ease(t/.43));
          p=point(mid.x+(2*v.s-1)*offset.x+(rootPoint.x-straight.x)*(1-k)+ax.x*sign*overlap,
            mid.y+(2*v.s-1)*offset.y+(rootPoint.y-straight.y)*(1-k)+ax.y*sign*overlap);
          if(a.confidence<1)p=lerp(body(v.u,v.v),p,a.confidence);
        } else p=body(v.u,v.v);
        positions.setXYZ(i,p.x,p.y,0);
      });
      updateOcclusion(mask,pose,span,parts.short,now);
      parts.mesh.material.opacity=opacity;
      positions.needsUpdate=true;scene.add(parts.mesh);renderer.render(scene,camera);scene.remove(parts.mesh);
    }

    return { smoothPose, prepareGarment, initRenderer, clearGarment, drawGarment };
  }

  self.MerchoraTryOn = self.MerchoraTryOn || {};
  self.MerchoraTryOn.createFit = createFit;
})();
