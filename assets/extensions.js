(() => {
  const cloudArea=$('#cloud-area'), satArea=$('#sat-area'), axis=$('#axis');
  const angle=$('.turn input'), overhead=$('.topview'), canvas=$('.cloud canvas');
  const ctx=canvas.getContext('2d'), clouds=new Map(), requested=new Set();
  const frames=all('.timeline button'), modes=all('[data-mode]');
  const query=new URLSearchParams(location.search);
  const local=(value,places=0)=>value.toLocaleString(fr?'fr-FR':'en-GB',{maximumFractionDigits:places});
  function pick(select,id){
    if([...select.options].some(o=>o.value===id))select.value=id;
  }
  pick(cloudArea,query.get('roi'));
  pick(satArea,query.get('sat')||query.get('roi'));
  pick(axis,query.get('axis'));
  let mode=modes.some(b=>b.dataset.mode===query.get('view'))?query.get('view'):'rgb';
  let step=6, top=false, pending=false, zoom=1, panX=0, panY=0;
  let output,depth,screen;
  function saveLocation(){
    if(location.protocol==='file:')return;
    const url=new URL(location.href);
    url.searchParams.set('roi',cloudArea.value);
    url.searchParams.set('sat',satArea.value);
    url.searchParams.set('view',mode);
    if(mode==='habitat')url.searchParams.set('axis',axis.value);
    else url.searchParams.delete('axis');
    history.replaceState(null,'',url);
  }

  // Pack display colours once. The class swatches come from MALiBU3D palettes.json.
  const word=(r,g,b)=>0xff000000|(b<<16)|(g<<8)|r;
  const swatches={};
  for(const legend of all('[data-legend]')){
    swatches[legend.dataset.legend]=[...legend.querySelectorAll('[data-code] i')].map(i=>{
      const rgb=i.style.backgroundColor.match(/\d+/g).map(Number);
      return word(...rgb);
    });
  }
  const ramp=[[68,52,131],[41,123,146],[34,171,137],[163,218,66],[255,223,64]];
  const heights=Array.from({length:256},(_,i)=>{
    if(i===255)return word(196,196,196);
    const x=i/254*4, j=Math.min(3,Math.floor(x));
    return word(...ramp[j].map((c,k)=>Math.round(c+(ramp[j+1][k]-c)*(x-j))));
  });
  const grey=Array.from({length:256},(_,i)=>{
    const g=Math.min(255,Math.round(28+227*Math.sqrt(i/26)));
    return word(g,g,g);
  });
  const key=()=>mode==='habitat'?axis.value:mode;
  function recolour(data){
    const type=key();
    if(data.last===type)return;
    data.last=type;
    const {bytes,colours}=data;
    const seen=new Set();
    for(let i=0,k=0;i<bytes.length;i+=12,k++){
      let color,code;
      switch(type){
        case 'rgb':color=word(bytes[i+5],bytes[i+6],bytes[i+7]);break;
        case 'roads':{
          const g=(bytes[i+5]+bytes[i+6]+bytes[i+7])/5|0;
          color=word(g,g+13,g+19);break;
        }
        case 'strength':color=grey[bytes[i+9]];break;
        case 'height':color=heights[bytes[i+8]];break;
        case 'segment':code=bytes[i+10]&15;break;
        case 'forest':code=bytes[i+10]>>4;break;
        case 'habitat':code=bytes[i+11]%5;break;
        case 'moisture':code=Math.floor(bytes[i+11]/5)%4;break;
        case 'soil':code=Math.floor(bytes[i+11]/20)%3;break;
        case 'climate':code=Math.floor(bytes[i+11]/60);break;
      }
      if(code!==undefined){color=swatches[type][code];seen.add(code);}
      colours[k]=color;
    }
    data.seen=seen;
  }
  function parts(){
    const pair=clouds.get(cloudArea.value);
    return pair ? pair.slice(0,zoom>=1.6?2:1).filter(Boolean) : [];
  }
  function showKey(){
    const type=key(), seen=new Set();
    for(const part of parts()){
      recolour(part);
      part.seen.forEach(n=>seen.add(n));
    }
    for(const legend of all('[data-legend]')){
      legend.hidden=legend.dataset.legend!==type;
      if(!legend.hidden)for(const item of legend.querySelectorAll('[data-code]')){
        item.hidden=!seen.has(Number(item.dataset.code));
      }
    }
  }
  function resize(){
    const rect=canvas.getBoundingClientRect();
    const dpr=Math.min(2,Math.max(1.25,devicePixelRatio),1550/rect.width,1100/rect.height);
    const w=Math.round(rect.width*dpr), h=Math.round(rect.height*dpr);
    if(!w||!h||output&&canvas.width===w&&canvas.height===h)return;
    canvas.width=w;canvas.height=h;
    output=ctx.createImageData(w,h);
    screen=new Uint32Array(output.data.buffer);
    depth=new Float32Array(w*h);
    schedule();
  }
  // The graph uses the cloud's projection, including its ground heights and camera.
  function roads(paths,project){
    const points=[];
    ctx.beginPath();
    for(const path of paths){
      path.forEach((v,i)=>{
        const p=project(...v);
        if(!i)ctx.moveTo(...p);else ctx.lineTo(...p);
        if(!i||i===path.length-1)points.push(p);
      });
    }
    const scale=canvas.width/canvas.clientWidth;
    ctx.lineJoin='round';ctx.lineCap='round';
    ctx.strokeStyle='#182a2d';ctx.lineWidth=4.2*scale;ctx.stroke();
    ctx.strokeStyle='#ffe486';ctx.lineWidth=2.2*scale;ctx.stroke();
    ctx.beginPath();
    for(const [x,y] of points){
      ctx.moveTo(x+3.1*scale,y);
      ctx.arc(x,y,3.1*scale,0,Math.PI*2);
    }
    ctx.lineWidth=scale;ctx.strokeStyle='#3b2719';ctx.stroke();
    ctx.fillStyle='#ff8755';ctx.fill();
  }
  function draw(){
    pending=false;
    if(!output)return;
    const {width:w,height:h}=canvas, data=parts();
    if(!data.length){ctx.clearRect(0,0,w,h);return;}
    const theta=top?0:angle.value*Math.PI/180;
    const cos=Math.cos(theta), sin=Math.sin(theta);
    const scale=zoom*(top?Math.min(w,h)/565:Math.min(w/765,h/550));
    const pitch=top?1:.56, tilt=Math.sqrt(1-pitch*pitch);
    const cx=w/2+panX*w,cy=h/2+panY*h+(top?0:h*.025);
    const radius=Math.max(1,Math.min(5,Math.round(scale*(data.length>1 ? .66 : .97))));
    screen.fill(0);depth.fill(-Infinity);
    for(const part of data){
      recolour(part);
      const {xyz,colours}=part;
      for(let i=0,k=0;i<xyz.length;i+=3,k++){
        const x=xyz[i], y=xyz[i+1], z=xyz[i+2];
        const front=x*sin+y*cos;
        const u=Math.round(cx+scale*(x*cos-y*sin)), v=Math.round(cy-scale*(front*pitch+z*tilt));
        if(u<radius||v<radius||u>=w-radius||v>=h-radius)continue;
        const d=z*pitch-front*tilt, color=colours[k];
        for(let j=-radius;j<=radius;j++){
          const base=(v+j)*w+u;
          const extent=radius-(radius>1&&Math.abs(j)===radius?1:0);
          for(let offset=base-extent;offset<=base+extent;offset++){
            if(depth[offset]>d)continue;
            depth[offset]=d;screen[offset]=color;
          }
        }
      }
    }
    ctx.putImageData(output,0,0);
    if(mode==='roads'&&data[0].paths.length){
      roads(data[0].paths,(x,y,z)=>[cx+scale*(x*cos-y*sin),cy-scale*((x*sin+y*cos)*pitch+z*tilt)]);
    }
  }
  function schedule(){
    if(!pending){pending=true;requestAnimationFrame(draw);}
  }
  function info(){
    const meta=cloudArea.selectedOptions[0].dataset;
    const count=parts().reduce((n,p)=>n+p.colours.length,0);
    $('.cloud-info').textContent=count?local(count)+(fr?' points chargés':' points loaded'):(fr?'Chargement…':'Loading…');
    $('.cloud-meta').textContent='Gironde · '+meta.count+' points · '+meta.date;
  }
  window.flairCloud=(id,detail,span,text,paths)=>{
    const raw=atob(text), bytes=new Uint8Array(raw.length), xyz=new Float32Array(raw.length/4);
    for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
    for(let i=0,k=0;i<bytes.length;i+=12,k+=3){
      xyz[k]=(bytes[i]+256*bytes[i+1])*512/65535-256;
      xyz[k+1]=(bytes[i+2]+256*bytes[i+3])*512/65535-256;
      xyz[k+2]=bytes[i+4]*span/255;
    }
    if(!clouds.has(id))clouds.set(id,[]);
    clouds.get(id)[detail]={xyz,bytes,paths,colours:new Uint32Array(raw.length/12)};
    if(id===cloudArea.value){info();showKey();schedule();}
  };
  function loadCloud(detail=0){
    const id=cloudArea.value, file=id+(detail?'-detail':'');
    if(requested.has(file))return;
    requested.add(file);
    const script=document.createElement('script');
    script.src='../assets/regions/'+file+'.js';
    script.onerror=()=>{
      requested.delete(file);
      if(id===cloudArea.value)$('.cloud-info').textContent=fr?'Aperçu indisponible':'Preview unavailable';
    };
    document.head.append(script);
  }
  function updateMode(){
    modes.forEach(b=>b.setAttribute('aria-pressed',mode===b.dataset.mode));
    $('.eco').hidden=mode!=='habitat';
    showKey();schedule();
  }
  function changeCloud(){
    $('#lidar-archive').href='https://huggingface.co/datasets/LouisGeist/MALiBU3D/blob/main/'+cloudArea.selectedOptions[0].dataset.archive;
    reset();info();loadCloud();updateMode();
  }
  modes.forEach(b=>b.onclick=()=>{mode=b.dataset.mode;updateMode();saveLocation();});
  axis.onchange=()=>{updateMode();saveLocation();};
  cloudArea.onchange=()=>{changeCloud();saveLocation();};

  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  function camera(){
    const limit=(zoom-1)/2;
    panX=clamp(panX,-limit,limit);panY=clamp(panY,-limit,limit);
    const move=zoom>1;
    angle.disabled=top;
    $('.turn output').textContent=(top?0:angle.value)+'°';
    $('.magnification').textContent=local(zoom,1)+'×';
    $('[data-zoom="out"]').disabled=zoom<=1;
    $('[data-zoom="in"]').disabled=zoom>=6;
    overhead.setAttribute('aria-pressed',top);
    overhead.textContent=top?(fr?'Vue oblique':'Oblique view'):(fr?'Vue du dessus':'Top view');
    $('#drag-hint').textContent=move?(fr?'Glisser pour déplacer':'Drag to pan'):
      top?(fr?'Zoomez pour vous déplacer':'Zoom in to pan'):(fr?'Glisser pour tourner':'Drag to rotate');
    canvas.style.cursor=move||!top?'grab':'default';
    schedule();
  }
  function reset(){
    top=false;angle.value=-25;zoom=1;panX=panY=0;
    camera();info();showKey();
  }
  function magnify(target,x=.5,y=.5){
    const previous=zoom;
    zoom=clamp(target,1,6);
    if(zoom<1.01)zoom=1;
    panX=(x-.5)-(x-.5-panX)*zoom/previous;
    panY=(y-(top ? .5 : .525))-(y-(top ? .5 : .525)-panY)*zoom/previous;
    if(zoom>=1.6)loadCloud(1);
    if((previous>=1.6)!==(zoom>=1.6)){info();showKey();}
    camera();
  }
  $('[data-zoom="in"]').onclick=()=>magnify(zoom*1.5);
  $('[data-zoom="out"]').onclick=()=>magnify(zoom/1.5);
  $('[data-zoom="reset"]').onclick=reset;
  overhead.onclick=()=>{top=!top;camera();};
  angle.oninput=camera;
  const point=e=>{
    const rect=canvas.getBoundingClientRect();
    return [(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height];
  };
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey||!e.deltaY)return;
    const target=zoom*Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-180,180)*.0026);
    if(zoom===clamp(target,1,6))return;
    e.preventDefault();
    magnify(target,...point(e));
  },{passive:false});
  canvas.onkeydown=e=>{
    const shift=.055*zoom;
    switch(e.key){
      case '+':case '=':magnify(zoom*1.5);break;
      case '-':magnify(zoom/1.5);break;
      case '0':case 'Home':reset();break;
      case 'ArrowLeft':panX+=shift;break;
      case 'ArrowRight':panX-=shift;break;
      case 'ArrowUp':panY+=shift;break;
      case 'ArrowDown':panY-=shift;break;
      default:return;
    }
    e.preventDefault();camera();
  };
  const fingers=new Map();
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,point(e));
  };
  canvas.onpointermove=e=>{
    if(!fingers.has(e.pointerId))return;
    const [ox,oy]=fingers.get(e.pointerId), [x,y]=point(e);
    fingers.set(e.pointerId,[x,y]);
    if(fingers.size===2){
      const [a,b]=[...fingers.entries()].find(([id])=>id!==e.pointerId)[1];
      const distance=(u,v)=>Math.hypot((u-a)*canvas.clientWidth,(v-b)*canvas.clientHeight);
      const old=distance(ox,oy);
      if(old>3)magnify(zoom*distance(x,y)/old,(ox+a)/2,(oy+b)/2);
      panX+=(x-ox)/2;panY+=(y-oy)/2;
    }else if(zoom>1){
      panX+=x-ox;panY+=y-oy;
    }else if(!top){
      angle.value=((Number(angle.value)+360*(x-ox)+540)%360)-180;
    }
    camera();
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>fingers.delete(e.pointerId);
  const dialog=$('#large-cloud'), view=$('.cloud-view'), slot=$('#cloud-slot'), expand=$('.enlarge');
  const label=expand.title;
  expand.onclick=()=>{
    if(dialog.open){dialog.close();return;}
    slot.style.height=slot.offsetHeight+'px';
    dialog.append(view);
    expand.title=fr?'Réduire la vue':'Collapse view';
    expand.setAttribute('aria-label',expand.title);
    dialog.showModal();
    resize();
  };
  dialog.onclose=()=>{
    slot.append(view);slot.style.height='';
    expand.title=label;expand.setAttribute('aria-label',label);
    resize();expand.focus({preventScroll:true});
  };
  dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
  new ResizeObserver(resize).observe(canvas);

  function showFrame(i){
    step=i;
    frames.forEach((b,j)=>b.setAttribute('aria-pressed',j===step));
    $('.frame').style.setProperty('--step',step);
    const text='D033-2018 · '+(fr?'Synthèse ':'Composite ')+String(step+1).padStart(2,'0')+' / 12';
    $('.stamp').textContent=text;
    $('.frame').setAttribute('aria-label',satArea.value+' · '+text);
  }
  function changeSatellite(){
    $('.sat-view').style.setProperty('--series','url("../assets/regions/'+satArea.value+'.png")');
    showFrame(step);
  }
  satArea.onchange=()=>{changeSatellite();saveLocation();};
  frames.forEach((btn,i)=>btn.onclick=()=>showFrame(i));
  resize();changeCloud();changeSatellite();
})();