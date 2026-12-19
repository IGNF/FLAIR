(() => {
  const tiles=all('[data-tile]'), layers=all('.lab select:not(.patch)'), viewer=$('.reveal');
  const range=$('.reveal input'), images=all('.reveal img').reverse();
  const query=new URLSearchParams(location.search);
  const patches=$('.patch'), markers=all('.map-pin');
  for(const d of francePaths){
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d',d);
    $('.boundaries').append(path);
  }
  function show(index){
    patches.selectedIndex=(index+markers.length)%markers.length;
    update();
  }
  markers.forEach((btn,i)=>btn.onclick=()=>show(i));
  all('.atlas-picker button').forEach((btn,i)=>btn.onclick=()=>show(patches.selectedIndex+(i?1:-1)));
  patches.selectedIndex=tiles.findIndex(tile=>tile.value===query.get('tile'));
  if(patches.selectedIndex<0)patches.selectedIndex=0;
  const layer=query.get('layer');
  if(['ir.webp','height.webp'].includes(layer))layers[0].value=layer;
  function update(){
    const tile=tiles[patches.selectedIndex].dataset;
    markers.forEach((btn,i)=>btn.setAttribute('aria-pressed',i===patches.selectedIndex));
    layers.forEach((select,i)=>{
      const option=select.selectedOptions[0];
      const image=images[i];
      const name=tile.tile+'-'+select.value;
      image.src=flairTileSources[name] || 'assets/tiles/'+name;
      image.classList.toggle('pixels',/^(asc|desc|s2|spot|cosia|lpis)\./.test(select.value));
      image.alt=option.text+' · '+tile.id;
      select.nextElementSibling.textContent=option.dataset.desc;
    });
    $('.tile-id').textContent=tile.id+' · '+(fr?'102,4 × 102,4 m':'102.4 × 102.4 m');
    $('.swatches').hidden=!layers.some(s=>s.value==='cosia.png');
    all('.swatches li').forEach(li=>li.hidden=!tile.keys.split(',').includes(li.dataset.id));
    $('.crop-label').textContent=layers.some(s=>s.value==='lpis.png') ? (fr?'RPG · ':'LPIS · ')+tile.crop : '';
    position();
  }
  patches.onchange=update;
  const swap=()=>{
    [layers[0].value,layers[1].value]=[layers[1].value,layers[0].value];
    previous=layers.map(s=>s.value);
    update();
  };
  $('.invert').onclick=swap;
  let previous=layers.map(s=>s.value);
  layers.forEach((select,i)=>select.onchange=()=>{
    if(select.value===layers[1-i].value)layers[1-i].value=previous[i];
    update();
    previous=layers.map(s=>s.value);
  });
  function position(){
    viewer.style.setProperty('--pos',range.value+'%');
    range.setAttribute('aria-valuetext',range.value+' % '+layers[0].selectedOptions[0].text+' / '+(100-range.value)+' % '+layers[1].selectedOptions[0].text);
  }
  range.oninput=position;
  update();
})();
