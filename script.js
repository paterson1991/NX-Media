(() => {
  const demoItems = [
    {id:"demo-1",title:"Открытое кино",type:"Пример каталога",mark:"NX",kind:"movies",demo:true},
    {id:"demo-2",title:"Космическая история",type:"Демонстрационная карточка",mark:"✦",kind:"movies",demo:true},
    {id:"demo-3",title:"Зелёная планета",type:"Демонстрационная карточка",mark:"◈",kind:"series",demo:true},
    {id:"demo-4",title:"Вечерняя подборка",type:"Демонстрационная карточка",mark:"▶",kind:"series",demo:true}
  ];
  const cards = document.getElementById("cards");
  const tabs = [...document.querySelectorAll(".tab")];
  const sourceDialog = document.getElementById("sourceDialog");
  const playerDialog = document.getElementById("playerDialog");
  const video = document.getElementById("videoPlayer");
  let view = "home";
  let sources = load("nxmedia-sources", []);
  let favorites = load("nxmedia-favorites", []);

  function load(key, fallback){ try{return JSON.parse(localStorage.getItem(key)) || fallback}catch{return fallback} }
  function save(){localStorage.setItem("nxmedia-sources",JSON.stringify(sources));localStorage.setItem("nxmedia-favorites",JSON.stringify(favorites))}
  function allItems(){return [...demoItems,...sources]}
  function render(){
    tabs.forEach(t=>t.classList.toggle("active",t.dataset.view===view));
    const titles={home:["ТВОЯ КОЛЛЕКЦИЯ","Популярное"],movies:["КАТАЛОГ","Фильмы"],series:["КАТАЛОГ","Сериалы"],favorites:["СОХРАНЁННОЕ","Избранное"]};
    document.getElementById("sectionEyebrow").textContent=titles[view][0];
    document.getElementById("sectionTitle").textContent=titles[view][1];
    let list=allItems();
    if(view==="movies")list=list.filter(x=>x.kind==="movies");
    if(view==="series")list=list.filter(x=>x.kind==="series");
    if(view==="favorites")list=list.filter(x=>favorites.includes(x.id));
    cards.innerHTML="";
    list.forEach((item,i)=>{
      const el=document.createElement("button");el.className="card focusable";
      const poster=document.createElement("div");poster.className="poster p"+((i%4)+1);poster.textContent=item.mark||"▶";
      const info=document.createElement("div");info.className="card-info";
      const title=document.createElement("p");title.className="card-title";title.textContent=item.title;
      const type=document.createElement("span");type.className="card-type";type.textContent=item.demo?item.type:(item.kind==="series"?"Сериал":"Мой источник");
      info.append(title,type);el.append(poster,info);
      el.addEventListener("click",()=>item.demo?showDemoInfo():play(item));
      el.addEventListener("contextmenu",e=>{e.preventDefault();toggleFavorite(item.id)});
      cards.append(el);
    });
    document.getElementById("emptyState").classList.toggle("hidden",list.length>0);
    focusFirst();
  }
  function focusFirst(){const first=document.querySelector(".tab.active")||document.querySelector(".card");if(first)first.focus()}
  function showDemoInfo(){alert("Это демонстрационная карточка. Добавь собственную прямую ссылку через «Добавить источник», чтобы проверить воспроизведение.");}
  function toggleFavorite(id){favorites=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];save();render()}
  function play(item){
    if(!item.url){showDemoInfo();return}
    video.src=item.url;playerDialog.showModal();video.play().catch(()=>{});
  }
  tabs.forEach(t=>t.addEventListener("click",()=>{view=t.dataset.view;render()}));
  document.getElementById("openSource").addEventListener("click",()=>sourceDialog.showModal());
  document.getElementById("saveSource").addEventListener("click",e=>{
    e.preventDefault();
    const url=document.getElementById("sourceUrl").value.trim();
    const name=document.getElementById("sourceName").value.trim()||"Мой источник";
    if(!/^https?:\/\//i.test(url)){alert("Введи корректную ссылку, начинающуюся с http:// или https://");return}
    sources.push({id:"src-"+Date.now(),title:name,type:"Мой источник",mark:"▶",kind:"movies",url});
    save();sourceDialog.close();document.getElementById("sourceUrl").value="";document.getElementById("sourceName").value="";view="home";render();
  });
  document.getElementById("closePlayer").addEventListener("click",()=>{video.pause();video.removeAttribute("src");video.load();playerDialog.close()});
  playerDialog.addEventListener("close",()=>{video.pause();video.removeAttribute("src");video.load()});
  // Basic keyboard navigation for TV remotes and desktop testing.
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"||e.key==="Backspace"){if(playerDialog.open){document.getElementById("closePlayer").click();e.preventDefault()}return}
    if(["ArrowRight","ArrowLeft","ArrowDown","ArrowUp"].includes(e.key)){
      const items=[...document.querySelectorAll(".tabs .tab, .cards .card, #openSource")].filter(x=>x.offsetParent!==null);
      const current=items.indexOf(document.activeElement);if(current<0)return;
      const step=e.key==="ArrowRight"||e.key==="ArrowDown"?1:-1;
      items[(current+step+items.length)%items.length].focus();e.preventDefault();
    }
  });
  render();
})();