(() => {
  const demoItems = [
    {id:"demo-1",title:"Открытое кино",type:"Пример каталога",mark:"NX",kind:"movies",demo:true},
    {id:"demo-2",title:"Космическая история",type:"Демонстрационная карточка",mark:"✦",kind:"movies",demo:true},
    {id:"demo-3",title:"Зелёная планета",type:"Демонстрационная карточка",mark:"◈",kind:"series",demo:true},
    {id:"demo-4",title:"Вечерняя подборка",type:"Демонстрационная карточка",mark:"▶",kind:"series",demo:true}
  ];
  const cards=document.getElementById("cards"), tabs=[...document.querySelectorAll(".tab")];
  const sourceDialog=document.getElementById("sourceDialog"), playerDialog=document.getElementById("playerDialog"), video=document.getElementById("videoPlayer");
  const tvToolbar=document.getElementById("tvToolbar"), tvFilters=document.getElementById("tvFilters");
  const TV_COUNTRIES=[
    {id:"all",name:"Все каналы",url:"https://iptv-org.github.io/iptv/index.m3u"},
    {id:"ru",name:"🇷🇺 Россия",url:"https://iptv-org.github.io/iptv/countries/ru.m3u"},
    {id:"at",name:"🇦🇹 Австрия",url:"https://iptv-org.github.io/iptv/countries/at.m3u"},
    {id:"de",name:"🇩🇪 Германия",url:"https://iptv-org.github.io/iptv/countries/de.m3u"},
    {id:"int",name:"🌍 Мир",url:"https://iptv-org.github.io/iptv/countries/int.m3u"}
  ];
  let view="home", sources=load("nxmedia-sources",[]), favorites=load("nxmedia-favorites",[]);
  let tvChannels=[], tvCountry="ru", tvLoaded=false, tvLoading=false, tvError="";
  function load(key,fallback){try{return JSON.parse(localStorage.getItem(key))||fallback}catch{return fallback}}
  function save(){localStorage.setItem("nxmedia-sources",JSON.stringify(sources));localStorage.setItem("nxmedia-favorites",JSON.stringify(favorites))}
  function allItems(){return [...demoItems,...sources]}
  function parseM3U(text,country){
    const lines=text.replace(/^\uFEFF/,"").split(/\r?\n/);const result=[];let meta="";
    for(const raw of lines){const line=raw.trim();if(!line)continue;
      if(line.startsWith("#EXTINF")){meta=line;continue}
      if(line.startsWith("#"))continue;
      if(!/^https?:\/\//i.test(line)){meta="";continue}
      const name=(meta.match(/,(.*)$/)||[])[1]||line;
      const logo=(meta.match(/tvg-logo="([^"]*)"/)||[])[1]||"";
      const group=(meta.match(/group-title="([^"]*)"/)||[])[1]||country;
      if(/\.mpd(?:$|\?)/i.test(line)) {meta="";continue}
      result.push({id:"tv-"+result.length+"-"+name,title:name.trim(),url:line,logo,group,country});
      meta="";
    }
    return result;
  }
  async function loadTV(force=false){
    if(tvLoading||(!force&&tvLoaded&&tvChannels.length))return;
    tvLoading=true;tvError="";render();
    const selected=TV_COUNTRIES.find(x=>x.id===tvCountry)||TV_COUNTRIES[1];
    const urls=tvCountry==="all"?TV_COUNTRIES.slice(1).map(x=>x.url):[selected.url];
    try{
      const batches=await Promise.all(urls.map(async(url,i)=>{
        let response, lastError;
        const attempts=[
          url,
          "https://api.allorigins.win/raw?url="+encodeURIComponent(url),
          "https://corsproxy.io/?url="+encodeURIComponent(url)
        ];
        for(const candidate of attempts){
          try{
            response=await fetch(candidate,{cache:force?"no-store":"default"});
            if(!response.ok)throw new Error("HTTP "+response.status);
            const txt=await response.text();
            if(!txt || (!txt.includes("#EXTM3U") && !txt.includes("#EXTINF")))throw new Error("Получен не M3U плейлист");
            return parseM3U(txt,tvCountry==="all"?TV_COUNTRIES[i+1].name:selected.name);
          }catch(err){lastError=err;}
        }
        throw lastError||new Error("Не удалось загрузить плейлист");
      }));
      const seen=new Set();tvChannels=batches.flat().filter(ch=>{const key=ch.title.toLowerCase()+"|"+ch.url;if(seen.has(key))return false;seen.add(key);return true;});
      tvLoaded=true;if(!tvChannels.length)tvError="В выбранном списке пока нет доступных каналов.";
    }catch(err){tvChannels=[];tvError="Не удалось получить плейлист. Возможно, телевизор блокирует внешний запрос или временно недоступен источник. Нажми «Обновить каналы» позже.";}
    tvLoading=false;render();
  }
  function renderFilters(){
    tvFilters.innerHTML="";
    TV_COUNTRIES.forEach(country=>{
      const b=document.createElement("button");b.className="tv-filter"+(tvCountry===country.id?" active":"");b.textContent=country.name;
      b.addEventListener("click",()=>{tvCountry=country.id;tvLoaded=false;tvChannels=[];loadTV(true)});tvFilters.append(b);
    });
  }
  function render(){
    tabs.forEach(t=>t.classList.toggle("active",t.dataset.view===view));
    const titles={home:["ТВОЯ КОЛЛЕКЦИЯ","Популярное"],movies:["КАТАЛОГ","Фильмы"],series:["КАТАЛОГ","Сериалы"],favorites:["СОХРАНЁННОЕ","Избранное"],tv:["БЕСПЛАТНЫЕ ОТКРЫТЫЕ ПОТОКИ","Телеканалы"]};
    document.getElementById("sectionEyebrow").textContent=titles[view][0];document.getElementById("sectionTitle").textContent=titles[view][1];
    tvToolbar.classList.toggle("hidden",view!=="tv");
    let list=allItems();
    if(view==="movies")list=list.filter(x=>x.kind==="movies");
    if(view==="series")list=list.filter(x=>x.kind==="series");
    if(view==="favorites")list=list.filter(x=>favorites.includes(x.id));
    if(view==="tv"){
      renderFilters();
      list=tvChannels;
      if(tvLoading||(!tvLoaded&&!tvError)){document.getElementById("emptyState").textContent="Загружаем список телеканалов…";list=[];}
      else if(tvError){document.getElementById("emptyState").textContent=tvError;list=[];}
      else document.getElementById("emptyState").textContent="Каналы не найдены.";
    }else document.getElementById("emptyState").textContent="Здесь пока пусто. Добавь источник или выбери другой раздел.";
    cards.innerHTML="";
    list.forEach((item,i)=>{
      const el=document.createElement("button");el.className="card focusable";
      const poster=document.createElement("div");poster.className="poster p"+((i%4)+1);
      if(view==="tv"&&item.logo){const img=document.createElement("img");img.src=item.logo;img.alt="";img.loading="lazy";img.onerror=()=>{img.remove();poster.textContent="📺"};poster.append(img);}
      else poster.textContent=view==="tv"?"📺":(item.mark||"▶");
      const info=document.createElement("div");info.className="card-info";
      const title=document.createElement("p");title.className="card-title";title.textContent=item.title;
      const type=document.createElement("span");type.className="card-type";type.textContent=view==="tv"?(item.group||"Телеканал"):(item.demo?item.type:(item.kind==="series"?"Сериал":"Мой источник"));
      info.append(title,type);el.append(poster,info);
      el.addEventListener("click",()=>view==="tv"?play(item):item.demo?showDemoInfo():play(item));
      el.addEventListener("contextmenu",e=>{if(view!=="tv"){e.preventDefault();toggleFavorite(item.id)}});
      cards.append(el);
    });
    document.getElementById("emptyState").classList.toggle("hidden",list.length>0);
    if(view==="tv"&&(tvLoading||tvError||!list.length))document.getElementById("emptyState").classList.remove("hidden");
    focusFirst();
  }
  function focusFirst(){const first=document.querySelector(".tab.active")||document.querySelector(".card");if(first)first.focus()}
  function showDemoInfo(){alert("Это демонстрационная карточка. Добавь собственную прямую ссылку через «Добавить источник», чтобы проверить воспроизведение.");}
  function toggleFavorite(id){favorites=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];save();render()}
  function play(item){
    if(!item.url){showDemoInfo();return}
    document.getElementById("nxPlayerTitle").textContent=item.title||"NX MEDIA";
    document.getElementById("playerMessage").textContent="← → перемотка · ↑ ↓ громкость · OK пауза · BACK выход";
    video.src=item.url;playerDialog.showModal();video.play().catch(()=>{document.getElementById("playerMessage").textContent="Нажми ▶. Если поток не запускается, он может быть недоступен в твоём регионе или не поддерживаться телевизором.";});
  }
  tabs.forEach(t=>t.addEventListener("click",()=>{view=t.dataset.view;render();if(view==="tv"&&!tvLoaded)loadTV()}));
  document.getElementById("tvRefresh").addEventListener("click",()=>loadTV(true));
  document.getElementById("openSource").addEventListener("click",()=>sourceDialog.showModal());
  document.getElementById("saveSource").addEventListener("click",e=>{
    e.preventDefault();const url=document.getElementById("sourceUrl").value.trim(),name=document.getElementById("sourceName").value.trim()||"Мой источник";
    if(!/^https?:\/\//i.test(url)){alert("Введи корректную ссылку, начинающуюся с http:// или https://");return}
    sources.push({id:"src-"+Date.now(),title:name,type:"Мой источник",mark:"▶",kind:"movies",url});save();sourceDialog.close();
    document.getElementById("sourceUrl").value="";document.getElementById("sourceName").value="";view="home";render();
  });
  document.getElementById("closePlayer").addEventListener("click",()=>{video.pause();video.removeAttribute("src");video.load();playerDialog.close()});
  playerDialog.addEventListener("close",()=>{video.pause();video.removeAttribute("src");video.load()});
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"||e.key==="Backspace"){if(playerDialog.open){document.getElementById("closePlayer").click();e.preventDefault()}return}
    if(playerDialog.open)return;
    if(["ArrowRight","ArrowLeft","ArrowDown","ArrowUp"].includes(e.key)){
      const items=[...document.querySelectorAll(".tabs .tab, .tv-filters .tv-filter, .cards .card, #openSource, #tvRefresh")].filter(x=>x.offsetParent!==null);
      const current=items.indexOf(document.activeElement);if(current<0)return;
      const step=e.key==="ArrowRight"||e.key==="ArrowDown"?1:-1;items[(current+step+items.length)%items.length].focus();e.preventDefault();
    }
  });
  render();
})();