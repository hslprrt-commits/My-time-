(() => {
"use strict";
const $ = id => document.getElementById(id);
const STORE = "infinite_timer_2_data";
const DEFAULT_START = Date.parse("2026-12-06T00:00:00Z");
const state = {
  timers: [], capsules: [], zones: ["Asia/Baghdad","Europe/London","America/New_York"],
  laps: [], swRunning: false, swStart: 0, swElapsed: 0,
  pomo: {phase:"focus",remaining:1500,endsAt:null,running:false,focus:25,rest:5,session:1},
  sound:false, main:{mode:"up",speed:1,start:DEFAULT_START}, stats:{focusSessions:0,focusSeconds:0,laps:0,activity:{}}
};
let deferredInstall = null, toastTimer = null, audio = null;
const fmt = n => String(n).padStart(2,"0");
const safeParse = (s,fallback) => {try{return JSON.parse(s)||fallback}catch{return fallback}};
function load(){
  const d=safeParse(localStorage.getItem(STORE),{});
  Object.assign(state,d);
  state.timers=Array.isArray(state.timers)?state.timers:[];
  state.capsules=Array.isArray(state.capsules)?state.capsules:[];
  state.zones=Array.isArray(state.zones)?state.zones:["Asia/Baghdad"];
  state.laps=Array.isArray(state.laps)?state.laps:[];
  state.stats=state.stats||{focusSessions:0,focusSeconds:0,laps:0,activity:{}};
  state.main=state.main||{mode:"up",speed:1,start:DEFAULT_START};
  state.pomo=state.pomo||{phase:"focus",remaining:1500,endsAt:null,running:false,focus:25,rest:5,session:1};
}
function save(){try{localStorage.setItem(STORE,JSON.stringify(state))}catch(e){toast("تعذر حفظ البيانات. مساحة التخزين قد تكون ممتلئة.")}}
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2600)}
function dateInput(ms){const d=new Date(ms);return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)}
function parseDate(v){return new Date(v).getTime()}
function duration(ms){let s=Math.max(0,Math.floor(ms/1000));const d=Math.floor(s/86400);s%=86400;const h=Math.floor(s/3600);s%=3600;const m=Math.floor(s/60);s%=60;return {d,h,m,s,total:d?`${d}ي ${fmt(h)}:${fmt(m)}:${fmt(s)}`:`${fmt(h)}:${fmt(m)}:${fmt(s)}`}}
function dateText(ms){return new Date(ms).toLocaleString("ar-IQ",{dateStyle:"medium",timeStyle:"short"})}
function sound(){if(!state.sound)return;try{audio ||= new (window.AudioContext||window.webkitAudioContext)();if(audio.state==="suspended")audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=720;g.gain.setValueAtTime(.05,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.35);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.35)}catch{}}
function notify(title,body){if("Notification"in window&&Notification.permission==="granted"){try{new Notification(title,{body,icon:"./icon.svg"})}catch{}}sound()}
function showView(name){document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+name));document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t.dataset.tab===name));if(name==="analytics")renderAnalytics();if(name==="dashboard")renderDashboard();if(name==="world")renderWorld()}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.tab)));
document.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.goto)));
function mainUpdate(){
  const now=Date.now(), elapsed=Math.max(0,(now-state.main.start)/1000);
  const total=state.main.mode==="up"?Math.floor(elapsed*Number(state.main.speed||1)):Math.ceil(Math.max(0,(state.main.start-now)/1000));
  const t=duration(total*1000);
  $("mainCounter").textContent=total.toLocaleString("en-US");
  $("mainDays").textContent=t.d.toLocaleString("en-US");$("mainHours").textContent=fmt(t.h);$("mainMinutes").textContent=fmt(t.m);$("mainSeconds").textContent=fmt(t.s);
  $("mainCaption").textContent=state.main.mode==="up"?"العداد الرئيسي · منذ "+dateText(state.main.start):"الوقت المتبقي حتى "+dateText(state.main.start);
  if(state.main.mode==="down"&&total===0&&state.main.start<=now&&!state.main.done){state.main.done=true;notify("انتهى العداد الرئيسي","وصل العداد التنازلي إلى الصفر.");save()}
}
function renderTimers(){
  const root=$("timerList");root.innerHTML="";
  if(!state.timers.length){root.className="timer-grid empty";root.textContent="لا توجد عدادات. أنشئ أول عداد لك.";return}
  root.className="timer-grid";
  state.timers.forEach(t=>{
    const now=Date.now(), remaining=t.type==="down"?Math.max(0,t.target-now):Math.max(0,now-t.target);
    const d=duration(remaining), finished=t.type==="down"&&t.target<=now;
    const card=document.createElement("article");card.className="panel timer-card";
    const h=document.createElement("h3");h.textContent=t.name;
    const val=document.createElement("div");val.className="timer-value";val.textContent=d.total;
    const meta=document.createElement("div");meta.className="timer-meta";meta.textContent=(t.type==="down"?"موعد الهدف: ":"بدأ في: ")+dateText(t.target)+(finished?" · انتهى":"");
    const actions=document.createElement("div");actions.className="timer-actions";
    const share=document.createElement("button");share.className="secondary-btn";share.textContent="مشاركة";share.onclick=()=>shareData({title:t.name,text:`${t.name}: ${d.total}`});
    const del=document.createElement("button");del.className="danger-btn";del.textContent="حذف";del.onclick=()=>{state.timers=state.timers.filter(x=>x.id!==t.id);save();renderTimers();renderDashboard()};
    actions.append(share,del);card.append(h,val,meta,actions);root.append(card);
    if(finished&&!t.notified){t.notified=true;notify("انتهى المؤقت",t.name);save()}
  });
}
$("timerForm").addEventListener("submit",e=>{
  e.preventDefault();const name=$("timerName").value.trim(),target=parseDate($("timerDate").value);
  if(!name||!Number.isFinite(target)){toast("أدخل الاسم والتاريخ بشكل صحيح.");return}
  state.timers.unshift({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),name,type:$("timerType").value,target,notified:false});
  save();e.target.reset();renderTimers();renderDashboard();toast("تم إنشاء العداد.");
});
function renderDashboard(){
  $("metricTimers").textContent=state.timers.length;
  $("metricFocus").textContent=state.stats.focusSessions||0;
  $("metricLaps").textContent=state.stats.laps||0;
  $("metricFocusTime").textContent=Math.round((state.stats.focusSeconds||0)/60)+" د";
  $("todayLabel").textContent=new Date().toLocaleDateString("ar-IQ",{dateStyle:"full"});
  const root=$("dashboardTimers");root.innerHTML="";
  if(!state.timers.length){root.className="stack empty";root.textContent="لا توجد عدادات إضافية بعد.";return}
  root.className="stack";
  state.timers.slice(0,4).forEach(t=>{const d=duration(t.type==="down"?Math.max(0,t.target-Date.now()):Math.max(0,Date.now()-t.target));const row=document.createElement("div");row.className="lap-row";const a=document.createElement("span");a.textContent=t.name;const b=document.createElement("b");b.textContent=d.total;row.append(a,b);root.append(row)});
}
function renderAnalytics(){
  $("analyticsSessions").textContent=state.stats.focusSessions||0;
  $("analyticsMinutes").textContent=Math.round((state.stats.focusSeconds||0)/60);
  $("analyticsLaps").textContent=state.stats.laps||0;
  $("analyticsCapsules").textContent=state.capsules.length;
  const root=$("activityChart");root.innerHTML="";
  const vals=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const key=d.toISOString().slice(0,10);vals.push({key,label:d.toLocaleDateString("ar-IQ",{weekday:"short"}),v:state.stats.activity?.[key]||0})}
  const max=Math.max(1,...vals.map(x=>x.v));
  vals.forEach(x=>{const item=document.createElement("div");item.className="bar-item";const n=document.createElement("b");n.textContent=x.v;const bar=document.createElement("div");bar.className="bar";bar.style.height=(x.v/max*75+3)+"%";const label=document.createElement("small");label.textContent=x.label;item.append(n,bar,label);root.append(item)});
}
function swElapsed(){return state.swElapsed+(state.swRunning?Date.now()-state.swStart:0)}
function renderSW(){const ms=swElapsed(),minutes=Math.floor(ms/60000),seconds=Math.floor(ms/1000)%60,cent=Math.floor(ms%1000/10);$("stopwatchDisplay").textContent=`${fmt(minutes)}:${fmt(seconds)}.${fmt(cent)}`;$("lapCount").textContent=state.laps.length;$("lapList").innerHTML="";if(!state.laps.length){$("lapList").textContent="لا توجد جولات مسجلة.";return}state.laps.slice().reverse().forEach((lap,i)=>{const row=document.createElement("div");row.className="lap-row";const a=document.createElement("span");a.textContent="الجولة "+(state.laps.length-i);const b=document.createElement("b");b.textContent=lap;row.append(a,b);$("lapList").append(row)})}
$("swStart").onclick=()=>{if(state.swRunning){state.swElapsed+=Date.now()-state.swStart;state.swRunning=false;$("swStart").textContent="استئناف"}else{state.swStart=Date.now();state.swRunning=true;$("swStart").textContent="إيقاف"}renderSW()};
$("swLap").onclick=()=>{if(!state.swRunning)return;const ms=swElapsed();state.laps.push(`${fmt(Math.floor(ms/60000))}:${fmt(Math.floor(ms/1000)%60)}.${fmt(Math.floor(ms%1000/10))}`);state.stats.laps=(state.stats.laps||0)+1;save();renderSW();renderDashboard()};
$("swReset").onclick=()=>{state.swRunning=false;state.swElapsed=0;state.swStart=0;state.laps=[];$("swStart").textContent="بدء";save();renderSW();renderDashboard()};
function pomoRemaining(){return state.pomo.running?Math.max(0,state.pomo.endsAt-Date.now()):state.pomo.remaining*1000}
function renderPomo(){const p=state.pomo,ms=pomoRemaining(),s=Math.ceil(ms/1000),m=Math.floor(s/60),r=s%60;$("pomoDisplay").textContent=`${fmt(m)}:${fmt(r)}`;$("pomoPhase").textContent=p.phase==="focus"?"وقت التركيز":"وقت الاستراحة";$("pomoSub").textContent="جلسة "+p.session;const full=(p.phase==="focus"?p.focus:p.rest)*60000;$("pomoDisplay").parentElement.parentElement.style.setProperty("--progress",`${Math.max(0,Math.min(100,(1-ms/full)*100))}%`)}
function completePomo(){const p=state.pomo;if(p.phase==="focus"){state.stats.focusSessions=(state.stats.focusSessions||0)+1;state.stats.focusSeconds=(state.stats.focusSeconds||0)+p.focus*60;const k=new Date().toISOString().slice(0,10);state.stats.activity[k]=(state.stats.activity[k]||0)+p.focus; p.phase="break";p.remaining=p.rest*60;p.session++}else{p.phase="focus";p.remaining=p.focus*60}p.running=false;p.endsAt=null;save();notify(p.phase==="break"?"اكتملت جلسة التركيز":"انتهت الاستراحة",p.phase==="break"?"خذ استراحة قصيرة.":"حان وقت التركيز.");renderPomo();renderDashboard()}
$("pomoStart").onclick=()=>{const p=state.pomo;if(p.running){p.remaining=Math.ceil(pomoRemaining()/1000);p.running=false;p.endsAt=null;$("pomoStart").textContent="استئناف"}else{p.endsAt=Date.now()+p.remaining*1000;p.running=true;$("pomoStart").textContent="إيقاف"}save();renderPomo()};
$("pomoReset").onclick=()=>{const p=state.pomo;p.running=false;p.endsAt=null;p.remaining=(p.phase==="focus"?p.focus:p.rest)*60; $("pomoStart").textContent="ابدأ";save();renderPomo()};
$("pomoSkip").onclick=()=>{const p=state.pomo;p.running=false;p.endsAt=null;if(p.phase==="focus"){p.phase="break";p.remaining=p.rest*60}else{p.phase="focus";p.remaining=p.focus*60}save();renderPomo()};
$("savePomo").onclick=()=>{const f=Math.max(1,Math.min(180,Number($("focusMinutes").value)||25)),b=Math.max(1,Math.min(60,Number($("breakMinutes").value)||5));state.pomo.focus=f;state.pomo.rest=b;if(!state.pomo.running)state.pomo.remaining=(state.pomo.phase==="focus"?f:b)*60;save();renderPomo();toast("تم حفظ إعدادات التركيز.")};
function renderWorld(){const root=$("worldList");root.innerHTML="";state.zones.forEach(zone=>{const card=document.createElement("article");card.className="panel timer-card";const title=document.createElement("h3");title.textContent=zone.replaceAll("_"," ");const time=document.createElement("div");time.className="world-time";try{time.textContent=new Intl.DateTimeFormat("en-GB",{timeZone:zone,hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date())}catch{time.textContent="--:--:--"}const date=document.createElement("div");date.className="timer-meta";date.textContent=new Intl.DateTimeFormat("ar-IQ",{timeZone:zone,dateStyle:"full"}).format(new Date());const del=document.createElement("button");del.className="danger-btn";del.textContent="إزالة";del.onclick=()=>{state.zones=state.zones.filter(z=>z!==zone);save();renderWorld()};card.append(title,time,date,del);root.append(card)})}
$("addZone").onclick=()=>{const z=$("zoneSelect").value;if(!state.zones.includes(z)){state.zones.push(z);save();renderWorld()}else toast("هذه الساعة موجودة بالفعل.")};
$("capsuleForm").addEventListener("submit",e=>{e.preventDefault();const target=parseDate($("capsuleDate").value);if(!Number.isFinite(target)||target<=Date.now()){toast("اختر تاريخاً مستقبلياً.");return}state.capsules.push({id:Date.now(),title:$("capsuleTitle").value.trim(),message:$("capsuleMessage").value.trim(),target,opened:false});save();e.target.reset();renderCapsules();renderAnalytics();toast("تم حفظ الكبسولة على جهازك.")});
function renderCapsules(){const root=$("capsuleList");root.innerHTML="";if(!state.capsules.length){root.className="stack empty";root.textContent="لا توجد كبسولات زمنية.";return}root.className="stack";state.capsules.forEach(c=>{const card=document.createElement("article");card.className="panel content-card";const title=document.createElement("h3");title.textContent=c.title;const meta=document.createElement("p");meta.className="hint";meta.textContent="موعد الفتح: "+dateText(c.target);const body=document.createElement("p");body.className="capsule-message";const ready=Date.now()>=c.target;body.textContent=ready?c.message:"محتوى الرسالة مقفل حتى موعد الفتح.";const del=document.createElement("button");del.className="danger-btn";del.textContent="حذف";del.onclick=()=>{state.capsules=state.capsules.filter(x=>x.id!==c.id);save();renderCapsules();renderAnalytics()};card.append(title,meta,body,del);root.append(card);if(ready&&!c.opened){c.opened=true;save();notify("حان موعد كبسولتك الزمنية",c.title)}})}
function shareData(data){const url=location.href;if(navigator.share){navigator.share({...data,url}).catch(()=>{})}else if(navigator.clipboard){navigator.clipboard.writeText(url).then(()=>toast("تم نسخ الرابط."),()=>toast("تعذر نسخ الرابط."))}else toast("المشاركة غير مدعومة في هذا المتصفح.")}
function getShareURL(){const u=new URL(location.href);u.searchParams.set("theme",document.body.dataset.theme);u.searchParams.set("mode",state.main.mode);u.searchParams.set("speed",state.main.speed);u.searchParams.set("start",state.main.start);return u.toString()}
$("shareBtn").onclick=()=>shareData({title:"INFINITE TIMER",text:"العداد الزمني الخاص بي"});$("copyBtn").onclick=()=>{const u=getShareURL();if(navigator.clipboard)navigator.clipboard.writeText(u).then(()=>toast("تم نسخ رابط إعدادات العداد."),()=>toast("تعذر النسخ."));else toast("ميزة النسخ تحتاج اتصال HTTPS.")};
$("applyMain").onclick=()=>{const mode=$("mainMode").value,speed=Number($("mainSpeed").value),date=$("mainDate").value?parseDate($("mainDate").value):DEFAULT_START;if(!Number.isFinite(date)){toast("تاريخ غير صالح.");return}state.main={mode,speed,start:date,done:false};save();mainUpdate();toast("تم تطبيق إعدادات العداد.")};
$("themeSelect").onchange=()=>{document.body.dataset.theme=$("themeSelect").value;save()};
$("soundBtn").onclick=()=>{state.sound=!state.sound;$("soundBtn").textContent=state.sound?"🔊 الصوت يعمل":"🔇 الصوت مغلق";save();if(state.sound)sound()};
$("settingsSound").onclick=()=>$("soundBtn").click();
$("fullscreenBtn").onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch{toast("ملء الشاشة غير متاح.")}};
$("notifyBtn").onclick=async()=>{if(!("Notification"in window)){toast("المتصفح لا يدعم الإشعارات.");return}const p=await Notification.requestPermission();toast(p==="granted"?"تم تفعيل الإشعارات.":"لم يتم السماح بالإشعارات.")};
$("clearData").onclick=()=>{if(confirm("سيتم حذف العدادات والكبسولات والإحصائيات والإعدادات المحلية. هل أنت متأكد؟")){localStorage.removeItem(STORE);location.reload()}};
$("exportBtn").onclick=()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"}),a=document.createElement("a"),url=URL.createObjectURL(blob);a.href=url;a.download="infinite-timer-backup.json";a.click();URL.revokeObjectURL(url)};
function loadURL(){const p=new URLSearchParams(location.search);const theme=p.get("theme"),mode=p.get("mode"),speed=p.get("speed"),start=Number(p.get("start"));if(["purple","cyan","green","red"].includes(theme)){document.body.dataset.theme=theme;$("themeSelect").value=theme}if(["up","down"].includes(mode))state.main.mode=mode;if([1,10,100,1000].includes(Number(speed)))state.main.speed=Number(speed);if(Number.isFinite(start)&&start>0)state.main.start=start;$("mainMode").value=state.main.mode;$("mainSpeed").value=String(state.main.speed);$("mainDate").value=dateInput(state.main.start)}
document.addEventListener("keydown",e=>{if(["INPUT","TEXTAREA","SELECT"].includes(document.activeElement.tagName))return;if(e.code==="Space"){e.preventDefault();$("swStart").click()}if(e.key.toLowerCase()==="f")$("fullscreenBtn").click();const tabs=["dashboard","timers","stopwatch","pomodoro","world","capsule","analytics"];if(/^[1-7]$/.test(e.key))showView(tabs[Number(e.key)-1])});
function tick(){mainUpdate();renderTimers();renderSW();if(state.pomo.running&&pomoRemaining()<=0)completePomo();else renderPomo();renderWorld();renderCapsules()}
function init(){
  load();loadURL();
  $("themeSelect").value=document.body.dataset.theme;
  $("soundBtn").textContent=state.sound?"🔊 الصوت يعمل":"🔇 الصوت مغلق";
  $("focusMinutes").value=state.pomo.focus;$("breakMinutes").value=state.pomo.rest;
  $("pomoStart").textContent=state.pomo.running?"إيقاف":"ابدأ";
  renderDashboard();renderTimers();renderSW();renderPomo();renderWorld();renderCapsules();renderAnalytics();
  $("connectionState").textContent=navigator.onLine?"● متصل":"● دون اتصال";
  window.addEventListener("online",()=>{$("connectionState").textContent="● متصل"});
  window.addEventListener("offline",()=>{$("connectionState").textContent="● دون اتصال"});
  if("serviceWorker"in navigator&&location.protocol!=="file:")navigator.serviceWorker.register("./sw.js").then(()=>$("pwaState").textContent="مسجل للعمل دون اتصال").catch(()=>{$("pwaState").textContent="تعذر تسجيل Service Worker"});
  setInterval(tick,250);
  setInterval(save,15000);
  window.addEventListener("beforeunload",save);
}
let installPrompt=null;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;$("installBtn").hidden=false});
$("installBtn").onclick=async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$("installBtn").hidden=true};
init();
})();