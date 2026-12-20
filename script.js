(() => {
  const demoItems = [
    {id:"demo-1",title:"Открытое кино",type:"Пример каталога",mark:"NX",kind:"movies",demo:true},
    {id:"demo-2",title:"Космическая история",type:"Демонстрационная карточка",mark:"✦",kind:"movies",demo:true},
    {id:"demo-3",title:"Зелёная планета",type:"Демонстрационная карточка",mark:"◈",kind:"series",demo:true},
    {id:"demo-4",title:"Вечерняя подборка",type:"Демонстрационная карточка",mark:"▶",kind:"series",demo:true}
  ];
  let movieItems=[], movieLoading=false, movieError="";
  const cards=document.getElementById("cards"), tabs=[...document.querySelectorAll(".tab")];
  const sourceDialog=document.getElementById("sourceDialog"), playerDialog=document.getElementById("playerDialog"), video=document.getElementById("videoPlayer");
  const serviceDialog=document.getElementById("serviceDialog"), serviceFrame=document.getElementById("serviceFrame");
  let activeServiceUrl="";
  const tvToolbar=document.getElementById("tvToolbar"), tvFilters=document.getElementById("tvFilters");
  const movieToolbar=document.getElementById("movieToolbar"), movieSearch=document.getElementById("movieSearch");
  const TV_COUNTRIES=[
    {id:"all",name:"⭐ Проверенные каналы",url:"https://DuckKota.github.io/iptv/playlists/best.m3u"},
    {id:"ru",name:"🇷🇺 Россия",url:"https://DuckKota.github.io/iptv/playlists/country/ru.m3u"},
    {id:"int",name:"🌍 Мир",url:"https://DuckKota.github.io/iptv/playlists/best.m3u"}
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
    movieToolbar.classList.toggle("hidden",view!=="movies");
    let list=allItems();
    if(view==="movies"){
      list=movieItems;
      if(movieLoading){document.getElementById("emptyState").textContent="Ищем видео на RUTUBE…";list=[];}
      else if(movieError){document.getElementById("emptyState").textContent=movieError;list=[];}
      else if(!movieItems.length){document.getElementById("emptyState").textContent="Введи название фильма и нажми «Найти»." ;list=[];}
    }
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
      if(item.logo&&(view==="tv"||item.rutubeId)){const img=document.createElement("img");img.src=item.logo;img.alt="";img.loading="lazy";img.onerror=()=>{img.remove();poster.textContent="📺"};poster.append(img);}
      else poster.textContent=view==="tv"?"📺":(item.mark||"▶");
      const info=document.createElement("div");info.className="card-info";
      const title=document.createElement("p");title.className="card-title";title.textContent=item.title;
      const type=document.createElement("span");type.className="card-type";type.textContent=view==="tv"?(item.group||"Телеканал"):(item.external?item.type:(item.demo?item.type:(item.kind==="series"?"Сериал":"Мой источник")));
      info.append(title,type);el.append(poster,info);
      el.addEventListener("click",()=>view==="tv"?play(item):item.rutubeId?openRutube(item):item.external?openService(item):item.demo?showDemoInfo():play(item));
      el.addEventListener("contextmenu",e=>{if(view!=="tv"){e.preventDefault();toggleFavorite(item.id)}});
      cards.append(el);
    });
    document.getElementById("emptyState").classList.toggle("hidden",list.length>0);
    if(view==="tv"&&(tvLoading||tvError||!list.length))document.getElementById("emptyState").classList.remove("hidden");
    focusFirst();
  }
  async function searchMovies(query){
    const q=(query||"").trim();
    if(!q){movieError="Введи название фильма для поиска.";movieItems=[];render();return;}
    movieLoading=true;movieError="Подключаемся к каталогу RUTUBE…";movieItems=[];render();
    const api="https://rutube.ru/api/search/video/?query="+encodeURIComponent(q)+"&page=1&limit=24&format=json";
    const candidates=[
      api,
      "https://api.allorigins.win/raw?url="+encodeURIComponent(api),
      "https://corsproxy.io/?url="+encodeURIComponent(api)
    ];
    let data=null;
    for(let i=0;i<candidates.length;i++){
      movieError=i===0?"Запрашиваем RUTUBE…":("Пробуем резервный способ подключения ("+i+"/2)…");
      render();
      let timer=null;
      try{
        const request=fetch(candidates[i],{cache:"no-store",headers:{"Accept":"application/json, text/plain, */*"}});
        const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("Тайм-аут")),9000);});
        const response=await Promise.race([request,timeout]);
        clearTimeout(timer);
        if(!response.ok)throw new Error("HTTP "+response.status);
        const parsed=await response.json();
        const payload=parsed&&parsed.data&&Array.isArray(parsed.data.results)?parsed.data:parsed;
        if(!payload||!Array.isArray(payload.results))throw new Error("Неизвестный формат ответа");
        data=payload;
        break;
      }catch(err){if(timer)clearTimeout(timer);}
    }
    if(!data){
      movieError="RUTUBE не ответил за отведённое время. Возможно, сеть телевизора или сам сервис блокирует запрос. Попробуй позже.";
      movieLoading=false;render();return;
    }
    const seen=new Set();
    movieItems=(data.results||[]).map(entry=>{
      const v=entry&&entry.object&&typeof entry.object==="object"?entry.object:entry;
      const model=entry&&entry.content_type&&entry.content_type.model;
      if(model&&model!=="video"&&model!=="clip")return null;
      let rawId=v&&(v.video_id||v.id||v.uuid)||entry&&(entry.video_id||entry.id);
      if(!rawId&&v&&typeof v.video_url==="string"){
        const match=v.video_url.match(/(?:video|play\/embed)\/([a-f0-9-]{32,36})/i);
        if(match)rawId=match[1];
      }
      const id=String(rawId||"").replace(/-/g,"").toLowerCase();
      if(!/^[a-f0-9]{32}$/.test(id)||seen.has(id))return null;
      seen.add(id);
      const author=v.author&&typeof v.author==="object"?(v.author.name||v.author.title):"";
      return {id:"rutube-"+id,rutubeId:id,title:v.title||entry.title||"Видео RUTUBE",type:author||"RUTUBE",mark:"▶",kind:"movies",logo:v.thumbnail_url||v.thumbnail||v.picture||entry.thumbnail_url||""};
    }).filter(Boolean);
    movieLoading=false;
    if(!movieItems.length)movieError="RUTUBE ответил, но не вернул подходящих видеороликов по этому запросу.";
    else movieError="";
    render();
  }
  function openRutube(item){
    activeServiceUrl="https://rutube.ru/play/embed/"+item.rutubeId;
    document.getElementById("serviceTitle").textContent=item.title;
    serviceFrame.src=activeServiceUrl;
    serviceDialog.showModal();
  }
  function openService(item){
    activeServiceUrl=item.url;
    document.getElementById("serviceTitle").textContent=item.title;
    serviceFrame.src=item.url;
    serviceDialog.showModal();
  }
  document.getElementById("closeService").addEventListener("click",()=>{
    serviceFrame.src="about:blank";
    serviceDialog.close();
  });
  document.getElementById("openServiceExternal").addEventListener("click",()=>{
    if(activeServiceUrl)window.open(activeServiceUrl,"_blank");
  });
  serviceDialog.addEventListener("close",()=>{serviceFrame.src="about:blank";});
  function focusFirst(){const first=view==="movies"?movieSearch:(document.querySelector(".tab.active")||document.querySelector(".card"));if(first)first.focus()}
  function showDemoInfo(){alert("Это демонстрационная карточка. Добавь собственную прямую ссылку через «Добавить источник», чтобы проверить воспроизведение.");}
  function toggleFavorite(id){favorites=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];save();render()}
  let activeHls=null;
  function playerMessage(text){document.getElementById("playerMessage").textContent=text;}
  function play(item){
    if(!item.url){showDemoInfo();return}
    if(activeHls){try{activeHls.destroy()}catch(e){}activeHls=null;}
    video.pause();video.removeAttribute("src");video.load();
    document.getElementById("nxPlayerTitle").textContent=item.title||"NX MEDIA";
    playerMessage("Подключаем трансляцию…");
    playerDialog.showModal();
    const url=item.url;
    const isHls=/\.m3u8(?:$|[?#])/i.test(url);
    const isDash=/\.mpd(?:$|[?#])/i.test(url);
    if(isDash){playerMessage("Этот поток использует DASH. Плеер LG в этой версии его не поддерживает. Выбери другой канал.");return;}
    function startNative(){
      video.src=url;
      video.load();
      const p=video.play();
      if(p&&p.catch)p.catch(()=>playerMessage("Телевизор отклонил запуск. Нажми ▶ ещё раз или выбери другой канал."));
    }
    if(isHls && video.canPlayType("application/vnd.apple.mpegurl")){
      startNative();
    }else if(isHls && window.MediaSource){
      loadHlsLibrary().then(Hls=>{
        if(!Hls||!Hls.isSupported()){playerMessage("На этом телевизоре нет поддержки HLS через Media Source. Попробуй другой канал.");return;}
        activeHls=new Hls({enableWorker:false});
        activeHls.loadSource(url);activeHls.attachMedia(video);
        activeHls.on(Hls.Events.MANIFEST_PARSED,()=>{const p=video.play();if(p&&p.catch)p.catch(()=>playerMessage("Поток загружен. Нажми ▶ для просмотра."));});
        activeHls.on(Hls.Events.ERROR,(event,data)=>{if(data.fatal)playerMessage("Ошибка HLS-потока. Возможно, канал недоступен в регионе или вещатель ограничил доступ.");});
      }).catch(()=>playerMessage("Не удалось загрузить HLS-модуль. Выбери другой канал."));
    }else{
      startNative();
      if(!isHls)playerMessage("Этот канал не использует HLS. Если видео не начнётся, формат потока может не поддерживаться LG.");
    }
  }
  function loadHlsLibrary(){
    return new Promise((resolve,reject)=>{
      if(window.Hls){resolve(window.Hls);return;}
      const script=document.createElement("script");
      script.src="https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js";
      script.onload=()=>resolve(window.Hls);
      script.onerror=reject;
      document.head.appendChild(script);
    });
  }
  video.addEventListener("error",()=>{
    if(!playerDialog.open)return;
    const code=video.error?video.error.code:0;
    const messages={1:"Воспроизведение остановлено.",2:"Сетевая ошибка при загрузке потока.",3:"Телевизор не смог декодировать видео или аудио этого канала.",4:"Формат потока не поддерживается телевизором или ссылка недоступна."};
    playerMessage(messages[code]||"Не удалось запустить поток. Попробуй другой канал.");
  });
  tabs.forEach(t=>t.addEventListener("click",()=>{view=t.dataset.view;render();if(view==="tv"&&!tvLoaded)loadTV();if(view==="movies"&&!movieItems.length&&!movieLoading)searchMovies("короткометражный фильм")}));
  async function runMovieSearch(query){
    const status=document.getElementById("emptyState");
    status.classList.remove("hidden");
    status.textContent="Запускаем поиск…";
    try{
      await searchMovies(query);
    }catch(err){
      movieLoading=false;
      movieItems=[];
      movieError="Ошибка JavaScript при запуске поиска: "+(err&&err.message?err.message:String(err));
      status.textContent=movieError;
      status.classList.remove("hidden");
      try{render();}catch(renderError){status.textContent=movieError+" (ошибка отображения: "+renderError.message+")";}
    }
  }
  document.getElementById("movieSearchButton").addEventListener("click",()=>runMovieSearch(movieSearch.value));
  document.getElementById("moviePopular").addEventListener("click",()=>{movieSearch.value="короткометражный фильм";runMovieSearch(movieSearch.value)});
  movieSearch.addEventListener("keydown",e=>{if(e.key==="Enter")runMovieSearch(movieSearch.value)});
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
    if(playerDialog.open||serviceDialog.open)return;
    if(["ArrowRight","ArrowLeft","ArrowDown","ArrowUp"].includes(e.key)){
      const items=[...document.querySelectorAll(".tabs .tab, .movie-toolbar input, .movie-toolbar button, .tv-filters .tv-filter, .cards .card, #openSource, #tvRefresh")].filter(x=>x.offsetParent!==null);
      const current=items.indexOf(document.activeElement);if(current<0)return;
      const step=e.key==="ArrowRight"||e.key==="ArrowDown"?1:-1;items[(current+step+items.length)%items.length].focus();e.preventDefault();
    }
  });
  render();
})();