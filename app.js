"use strict";
const $ = q => document.querySelector(q);
const paths = {
  layers:"m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  dashboard:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  truck:"M2 17V5h12v12H8m-5 0H2m12-9h4l4 5v4h-2m-5 0h-1M4 17.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M15 17.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0",
  recycle:"m8 7 2.3-4q1.7-2.8 3.4 0L17 9m-4-1 4 1 1-4m.6 7.2 2.5 4.3q1.4 2.5-1.6 2.5H13m3-3-3 3 3 3m-7-3H4q-3 0-1.5-2.5L6 10m-4 1 4-1 1 4",
  chart:"M3 3v18h18M8 16v-5m5 5V5m5 11V8", report:"M14 2H5v20h14V7zm0 0v6h5M9 12h6m-6 4h6",
  menu:"M3 6h18M3 12h18M3 18h18", search:"M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 1 1 15 0M16 16l5 5",
  bell:"M6 9a6 6 0 1 1 12 0c0 7 3 6 3 9H3c0-3 3-2 3-9M10 21q2 2 4 0M12 2v1",
  down:"m6 9 6 6 6-6", plus:"M5 12h14M12 5v14", close:"M6 6l12 12M18 6 6 18",
  arrow:"M4 12h16m-6-6 6 6-6 6", right:"m9 6 6 6-6 6", left:"m15 6-6 6 6 6",
  calendar:"M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18",
  clock:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  percent:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 15l6-6M9 9h.1m5.9 6h.1",
  database:"M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0M4 6v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0",
  edit:"m4 16 13-13q1-1 3 1t1 3L8 20l-5 1zm11-11 4 4",download:"M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5",
  leaf:"M4 17Q0 6 13 5q6 0 8-3 2 20-15 17M3 22l12-12", rise:"M5 17 17 5M6 5h11v11",
  fall:"m5 7 12 12M6 19h11V8",pin:"M12 22S4 14 4 10a8 8 0 1 1 16 0c0 4-8 12-8 12M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  trash:"M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7",
  check:"M4 12l5 5L20 6", swap:"M3 8h17l-5-5M21 16H4l5 5"
};
const icon = (key,size=19)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[key]}"/></svg>`;
const esc = x=>String(x).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const num = n=>n.toLocaleString("en-US",{maximumFractionDigits:2});
const kg = n=>`${num(n)} kg`;
const fmt = (d,year=true)=>new Date(d+"T00:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:year?"numeric":undefined});
const colors = {Organic:"#35e9ae",Plastic:"#44bdff",Paper:"#ffca59",Metal:"#aa81ff",Glass:"#ff80b9"};
const dot = color=>`<span class="dot" style="background:${color}"></span>`;
const names = {dashboard:"Dashboard",collections:"Collections",recycling:"Recycling",analytics:"Analytics",reports:"Reports",environment:"Environment Performance Report"};
const subtitles = {dashboard:"Waste collection and recycling at a glance.",collections:"Manage completed collections and upcoming pickups.",recycling:"Track materials recycled from completed collections.",analytics:"Compare waste generation and recycling across areas.",reports:"Download your records and review environmental performance."};
const pages = Object.keys(names);
const navIcons = ["dashboard","truck","recycle","chart","report","leaf"];
const page = ()=>pages.includes(location.hash.slice(1))?location.hash.slice(1):"dashboard";
const dialog = $("dialog");
let space = localStorage.getItem("greenSpace")==="local"?"local":"demo";
let days=7, state, byID, offset=0, search="", statusFilter="", typeFilter="", chartArea="", timer, requestNo=0;
const api = route=>`${route}?space=${space}&days=${days}`;
const areaNames = ()=>[...new Set(state.rows.map(r=>r.area))].sort();
const period = ()=>days?`${fmt(state.start)} – ${fmt(state.today)}`:"All dates";
const pending = ()=>state.rows.filter(r=>r.status==="Pending");
const inRange = r=>!days || (r.date>=state.start && r.date<=state.today);
const empty = text=>`<p class="empty">${text}</p>`;
const options = (list,selected)=>list.map(x=>`<option ${x===selected?"selected":""}>${esc(x)}</option>`).join("");
const button = (action,text,ico,cls="primary")=>`<button type="button" class="${cls}" data-action="${action}">${ico?icon(ico,17):""}${text}</button>`;
function toast(message){
  $("#toast").textContent=message;
  $("#toast").classList.add("show");
  clearTimeout(timer);
  timer=setTimeout(()=>$("#toast").classList.remove("show"),3500);
}
function popup(title,body){
  dialog.innerHTML=`<div class="heading"><h2 id="dialogTitle">${title}</h2>${button("close",icon("close"),null,"icon")}</div>${body}`;
  dialog.querySelector('[data-action="close"]').setAttribute("aria-label","Close");
  if(!dialog.open) dialog.showModal();
}
async function load(){
  const id=++requestNo;
  try{
    const resp=await fetch(api("api/state"));
    if(resp.status===401) return location.reload();
    const data=await resp.json();
    if(!resp.ok) throw Error(data.error);
    if(id!==requestNo) return;
    state=data;
    byID=Object.fromEntries(state.rows.map(r=>[r.id,r]));
    render();
  } catch(e){
    $("#main").innerHTML=`<section class="card block"><h2>Could not load GreenCity</h2><p>${esc(e.message)}</p>${button("retry","Try again")}</section>`;
    console.error(e);
  }
}
function range(){
  return `<label class="selectBox">${icon("calendar",17)}
    <select id="range" aria-label="Date range">${[7,30,90,0].map(n=>`<option value="${n}" ${days===n?"selected":""}>${n?`Last ${n} days`:"All time"}</option>`).join("")}</select>${icon("down",15)}</label>`;
}
function render(){
  const p=page();
  document.title=names[p]+" · GreenCity";

  const navLink=k=>`<a href="#${k}" ${p===k?'aria-current="page"':""}>${icon(navIcons[pages.indexOf(k)],20)}${names[k]}</a>`;
  $("nav").innerHTML=`<h3>Overview</h3>${["dashboard","analytics","reports","environment"].map(navLink).join("")}
    <h3>Waste management</h3>${["collections","recycling"].map(navLink).join("")}
    <button data-action="alerts">${icon("clock",20)}Pending pickups<b>${pending().length}</b></button>`;
  $("#alerts").classList.toggle("alert",pending().length>0);
  $("#workspaceLabel").textContent=space==="demo"?"Bengaluru · Demo":"My workspace";
  $("#spaceButton").innerHTML=`${icon("database")} ${space==="demo"?"Demo workspace":"My workspace"} ${icon("swap",16)}`;
  const actions = {dashboard:range()+button("add","Add collection","plus"),collections:button("add","Add collection","plus"),recycling:button("log","Log recycling","plus"),analytics:range(),reports:range(),environment:range()};
  $("#main").classList.toggle("environmentPage",p==="environment");
  const subtitle=p==="environment"?`${period()} · ${space==="demo"?"Demo workspace":"My workspace"}`:p==="dashboard"?period():subtitles[p];
  $("#main").innerHTML=`<div class="title"><div><h1>${p==="dashboard"?"Waste overview":names[p]}</h1><p>${subtitle}</p></div><div class="actions">${actions[p]}</div></div>
    ${{dashboard,collections:()=>listing(false),recycling:()=>listing(true),analytics,reports,environment}[p]()}`;
}
function series(rows){
  const dayMS=86400000;
  const end=Date.parse(state.today);
  const start=days?Date.parse(state.start):rows.reduce((min,r)=>Math.min(min,Date.parse(r.date)),end-6*dayMS);
  const duration=Math.round((end-start)/dayMS)+1;
  const width=Math.ceil(duration/30);
  const bins=Array.from({length:Math.ceil(duration/width)},(_,i)=>({
    date:new Date(start+i*width*dayMS).toISOString().slice(0,10),
    end:new Date(Math.min(end,start+((i+1)*width-1)*dayMS)).toISOString().slice(0,10),
    total:0,recycled:0,pending:0,rate:0
  }));
  for(const row of rows){
    if(Date.parse(row.date)>end) continue;
    const bin=bins[Math.floor((Date.parse(row.date)-start)/dayMS/width)];
    if(!bin) continue;
    if(row.status==="Pending") bin.pending++;
    else {bin.total+=row.quantity; bin.recycled+=row.recycled;}
  }
  for(const bin of bins) bin.rate=bin.total?bin.recycled/bin.total*100:0;
  return bins;
}
function curve(values,w,h,max){
  const step=w/(values.length-1);
  const ys=values.map(v=>h-h*v/(max||1));
  let d=`M0 ${ys[0]}`;
  for(let i=1;i<values.length;i++){
    const x=(i-.5)*step;
    d+=` C${x} ${ys[i-1]} ${x} ${ys[i]} ${step*i} ${ys[i]}`;
  }
  return d;
}

function plot(id,values,w,h,max,color,stroke){
  const path=curve(values,w,h,max);
  return `<defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".38"/><stop offset="1" stop-color="${color}" stop-opacity=".01"/></linearGradient></defs>
    <path d="${path} L${w} ${h}H0Z" fill="url(#${id})"/>
    <path class="glow" d="${path}" fill="none" stroke="${color}" stroke-width="${stroke}" vector-effect="non-scaling-stroke" stroke-linecap="round"/>`;
}
function sparkline(key,values,color){
  if(key==="pending"){
    const max=Math.max(1,...values);
    return `<div class="miniBars" aria-hidden="true">${values.map(n=>`<i style="height:${n/max*100}%"></i>`).join("")}</div>`;
  }
  const min=Math.min(...values)*.92;
  const line=plot("spark"+key,values.map(x=>x-min),240,48,Math.max(...values)-min,color,2.3);
  return `<svg class="spark" aria-hidden="true" viewBox="0 -4 240 66" preserveAspectRatio="none">${line}</svg>`;
}
function metrics(){
  const bins=series(state.rows);
  const fields=[
    ["total","Total collected","truck","#3dfab4"],
    ["recycled","Total recycled","recycle","#38e9ff"],
    ["rate","Recycling rate","percent","#ba8aff"],
    ["pending","Pending pickups","clock","#ffae60"]
  ];
  return `<div class="metrics">${fields.map(([key,label,ico,color])=>{
    const value=state.stats[key], prev=state.previous[key];
    const change=key==="rate"?value-prev:prev?(value-prev)/prev*100:value-prev;
    const good=key==="pending"?change<0:change>0;
    const unit=key==="rate"?"%":key==="pending"?"":' <em>kg</em>';
    const badge=change===0?"0":`${change>0?"+":"−"}${num(+Math.abs(change).toFixed(1))}${key==="rate"?" pp":prev?"%":key==="pending"?"":" kg"}`;
    const note=days?`Compared with the previous ${days} days${key==="rate"?" in percentage points":""}`:"All records";
    return `<section class="card metric" style="--accent:${color}">
      <div><span class="tile">${icon(ico,18)}</span>${label}</div>
      <div class="value"><strong class="${num(value).length>7?"long":""}">${num(value)}${unit}</strong>
      ${days?`<b class="${!change?"neutral":good?"positive":"negative"}" title="${note}" aria-label="${badge} ${note}">${badge}</b>`:""}</div>
      ${sparkline(key,bins.map(b=>b[key]),color)}
    </section>`;
  }).join("")}</div>`;
}

function showMaterials(){
  popup("Waste composition",`<p>${period()}</p>${Object.entries(state.stats.materials).map(([k,v])=>`<div class="rank"><span>${dot(colors[k])}${k}</span><b>${kg(v)}</b></div>`).join("")}
    <div class="rank materialTotal">Collected<b>${kg(state.stats.total)}</b></div>`);
}
function trend(){
  const bins=series(state.rows.filter(r=>!chartArea||r.area===chartArea));
  const peak=Math.max(...bins.map(b=>b.total),1);
  const base=10**Math.floor(Math.log10(peak/5));
  const step=[1,1.5,2,2.5,3,4,5,6,8,10].find(x=>x*base>=peak/5)*base;
  const max=5*step;
  const x=i=>i*100/(bins.length-1);
  const grid=Array.from({length:6},(_,i)=>`<div class="gridline" style="bottom:${i*20}%"><span>${num(step*i)}</span></div>`).join("");
  const ticks=bins.map((b,i)=>i===bins.length-1||i===0||i%Math.ceil(bins.length/7)===0&&bins.length-1-i>=bins.length/10?
    `<div class="tick" style="left:${x(i)}%">${fmt(b.date,false)}</div>`:"").join("");
  const lines=[["total","#36f1b4"],["recycled","#b48aff"]].map(([key,c])=>plot(key,bins.map(b=>b[key]),550,200,max,c,3)).join("");
  const tips=bins.map((b,i)=>`<div class="point" tabindex="0" style="left:${x(i)}%;width:${100/(bins.length-1)}%">
    ${["total","recycled"].map((k,j)=>`<i style="bottom:${b[k]*100/max}%;--series:${j?"#b48aff":"#36f1b4"}"></i>`).join("")}
    <div class="tip ${x(i)>55?"flip":""}">${fmt(b.date)}${b.date!==b.end?" – "+fmt(b.end):""}<br>Collected ${kg(b.total)}<br>Recycled ${kg(b.recycled)}</div></div>`).join("");
  return `<div class="heading"><h2>Collection trends</h2><label class="selectBox compact"><select id="chartArea" aria-label="Chart area"><option value="">All areas</option>${options(areaNames(),chartArea)}</select>${icon("down",14)}</label></div>
    <div class="legend">${dot("#36f1b4")}Collected (kg) ${dot("#b48aff")}Recycled (kg)</div>
    <div class="plot">${grid}${ticks}<svg viewBox="0 0 550 200" preserveAspectRatio="none">${lines}</svg>${tips}</div>`;
}
function composition(){
  const {materials,total}=state.stats;
  let offset=0;
  const arcs=Object.entries(materials).map(([type,w])=>{
    if(!w) return "";
    const pct=w*100/total, gap=Math.min(pct*.1,.55);
    const arc=`<circle cx="100" cy="100" r="82" pathLength="100" stroke="${colors[type]}" stroke-dasharray="${pct-gap} 100" stroke-dashoffset="${-offset}" transform="rotate(-90 100 100)"><title>${type} · ${kg(w)}</title></circle>`;
    offset+=pct;
    return arc;
  }).join("");
  return `<section class="card block mix"><div class="heading"><h2>Waste composition</h2><button class="icon detail" aria-label="View weights by material" data-action="materials">${icon("arrow")}</button></div>
    <div class="breakdown"><div class="donut"><svg viewBox="0 0 200 200" fill="none" stroke-width="30">${arcs||'<circle cx="100" cy="100" r="82" stroke="#303b56"/>'}</svg>
    <div><strong>${num(total)}</strong><small>Total kg</small></div></div>
    <div class="key">${Object.entries(materials).map(([k,v])=>`<div title="${kg(v)}">${dot(colors[k])}${k}<b>${total?Math.round(v*1000/total)/10:0}%</b></div>`).join("")}</div></div></section>`;
}
function dashboard(){
  return `${metrics()}<div class="graphs"><section id="trend" class="card block">${trend()}</section>${composition()}</div>
  <section class="card tableCard"><div class="heading"><h2>Recent collections</h2><a class="textBtn" href="#collections">View all ${icon("arrow",16)}</a></div>
  ${recordTable(state.rows.filter(inRange).slice(0,5),false,true)}</section>`;
}

function table(head,body){
  return `<div class="scroll"><table><thead><tr>${head.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div>`;
}
function recordTable(rows,recycling=false,recent=false){
  if(!rows.length) return empty("No matching records.");
  const headers=recycling?["Transaction ID","Collection","Area","Material","Recycled","Date",""]:
    ["Record ID","Area","Waste type","Quantity",...recent?[]:["Recyclable","Recycled"],"Collection date","Status",""];
  return table(headers,rows.map(r=>{
    const c=recycling?byID[r.collection]:r;
    const key=recycling?"transaction":"edit";
    const edit=`<button class="icon" data-action="${key}" data-id="${r.id}" aria-label="Edit ${r.id}">${icon(recent?"right":"edit",16)}</button>`;
    return `<tr data-action="${key}" data-id="${r.id}"><td>${r.id}</td>${recycling?`<td>${c.id}</td>`:""}<td>${esc(c.area)}</td>
      <td>${dot(colors[c.type])}${c.type}</td><td>${kg(r.quantity)}</td>
      ${recent||recycling?"":`<td>${kg(c.recyclable)}</td><td>${kg(c.recycled)}</td>`}
      <td>${fmt(r.date)}</td>${recycling?"":`<td><span class="badge ${c.status}">${dot("currentColor")}${c.status}</span></td>`}<td>${edit}</td></tr>`;
  }).join(""));
}
function matches(r,term){
  const c=r.collection?byID[r.collection]:r;
  return [r.id,c.id,c.area,c.type].some(x=>x.toLowerCase().includes(term.toLowerCase().trim()));
}
function results(recycling){
  const list=(recycling?state.transactions:state.rows).filter(r=>matches(r,search)&&
    (!typeFilter||(recycling?byID[r.collection]:r).type===typeFilter)&&(!statusFilter||r.status===statusFilter));
  const pager=`<div class="pager">${list.length?`${offset+1}–${Math.min(offset+10,list.length)} of ${list.length}`:"0 records"}
    <button class="icon" aria-label="Previous page" data-action="prev" ${offset?"":"disabled"}>${icon("left")}</button>
    <button class="icon" aria-label="Next page" data-action="next" ${offset+10>=list.length?"disabled":""}>${icon("right")}</button></div>`;
  return recordTable(list.slice(offset,offset+10),recycling)+pager;
}
function listing(recycling){
  return `<section class="card tableCard"><div class="filters"><label>${icon("search")}<input id="filter" aria-label="Filter records" value="${esc(search)}" placeholder="Search by ID, area or type"></label>
   <select id="typeFilter" aria-label="Waste type"><option value="">All types</option>${options(state.types,typeFilter)}</select>
   ${recycling?"":`<select id="statusFilter" aria-label="Status"><option value="">All statuses</option>${options(["Pending","Collected"],statusFilter)}</select>`}</div>
   <div id="results">${results(recycling)}</div></section>`;
}
function areaTable(){
  const s=state.stats;
  return `<section class="card tableCard"><div class="heading"><h2>Area performance</h2><a class="textBtn" href="${api("areas.csv")}">${icon("download",16)} Area CSV</a></div>
    ${s.areas.length?table(["Area","Pickups","Pending","Collected","Recyclable","Recycled","Recycling rate"],s.areas.map(a=>`<tr><td>${esc(a.area)}</td><td>${a.pickups}</td><td>${a.pending}</td><td>${kg(a.total)}</td><td>${kg(a.recyclable)}</td><td>${kg(a.recycled)}</td><td>${a.total?`<b class="${a.low?"negative":"positive"}">${a.rate}%${a.low?" · Low":""}</b>`:"—"}</td></tr>`).join("")):empty("No records in this period.")}
    <p class="note">Areas below ${s.threshold}% are marked low. Rates use recycled weight divided by collected weight.</p></section>`;
}
function insights(){
  const s=state.stats;
  const list=s.areas.filter(a=>a.total).slice(0,3);
  return `<div class="graphs insights"><section class="card block"><h2>Top 3 waste-generating areas</h2>
    ${list.map((a,i)=>`<div class="rank">${i+1}. ${esc(a.area)}<b>${kg(a.total)}</b></div><div class="bar"><div style="width:${a.total/list[0].total*100}%"></div></div>`).join("")||empty("No completed pickups.")}</section>
    <section class="card block"><h2>Environmental summary</h2>
    ${[["Average per area",kg(s.average)],["Most frequent waste",s.common.join(", ")||"—"],["Recyclable",kg(s.recyclable)],["Non-recyclable",kg(s.total-s.recyclable)]].map(([k,v])=>`<div class="rank">${k}<b>${v}</b></div>`).join("")}</section></div>`;
}
function analytics(){
  return metrics()+insights()+areaTable()+`<div class="graphs"><section class="card block"><h2>Waste by material</h2>${state.types.map(t=>`<div class="rank"><span>${dot(colors[t])}${t}</span><b>${kg(state.stats.materials[t])}</b></div>`).join("")}</section>${composition()}</div>`;
}

function impactCards(){
  const s=state.stats, i=s.impact;
  const estimate=(value,unit)=>`${value>0&&value<.01?"&lt;0.01":num(value)} <em>${unit}</em>`;
  const items=[
    ["dashboard","Material diversity rate",`${i.diversity}%`,`${i.represented} of ${state.types.length} types collected`,"#4cf4b4"],
    ["recycle","Landfill diversion rate",i.diversion===null?"—":`${i.diversion}%`,s.total?`${kg(s.recycled)} of ${kg(s.total)} diverted`:"No completed pickups","#4ddcff"],
    ["leaf","Estimated CO₂e avoided",estimate(i.co2eKg,"kg"),"Compared with landfilling","#be99ff"],
    ["layers","Landfill space saved",estimate(i.landfillM3,"m³"),`Estimated at ${num(i.density)} kg/m³`,"#ffbd72"]
  ];
  return `<section class="impactSection">
    <div class="heading"><h2>Environmental impact</h2>${page()==="reports"?`<a class="textBtn" href="#environment">Full report ${icon("arrow",16)}</a>`:""}</div>
    <details class="methods"><summary>How these figures are calculated</summary>
      <p>Material diversity counts the categories present in completed pickups out of all ${state.types.length} tracked types. Diversion divides recorded recycled weight by total collected weight. Pending pickups are excluded.</p>
      <p>Estimates assume recovered materials would otherwise have gone to landfill. Organic material is treated as composted. Avoided emissions use US lifecycle estimates for each material. Landfill volume divides recovered kilograms by ${num(i.density)} kg/m³, a design assumption from Jabalpur. Actual local results may vary.</p>
      <p>Sources include <a href="https://www.epa.gov/system/files/documents/2024-01/warm_management_practices_v16_dec.pdf#page=6" target="_blank" rel="noopener noreferrer">US EPA WARM v16, Exhibit 1-1</a> and the <a href="https://www.mppcb.mp.gov.in/pdf/PH_Summ-MC_Jabalpur-Eng.pdf#page=8" target="_blank" rel="noopener noreferrer">Jabalpur landfill design summary</a>.</p>
    </details>
    <div class="impactGrid">${items.map(([ico,label,value,caption,color])=>`<article class="card impactCard" style="--accent:${color}">
      <span class="tile">${icon(ico,20)}</span><h3>${label}</h3><strong>${value}</strong><small>${caption}</small>
    </article>`).join("")}</div></section>`;
}
function environment(){
  const s=state.stats, i=s.impact;
  const bars=state.types.map(k=>{
    const collected=s.materials[k], diverted=i.recovered[k];
    const share=collected?100*diverted/collected:0;
    return `<tr><td>${dot(colors[k])}${k}</td><td>${kg(collected)}</td><td>${kg(diverted)}</td>
      <td><div class="materialShare"><div><i style="width:${share}%;background:${colors[k]}"></i></div>${collected?num(+share.toFixed(1))+"%":"—"}</div></td>
      <td>${kg(i.avoidedByType[k])}</td></tr>`;
  }).join("");
  const total=`<tr class="impactTotal"><td>All materials</td><td>${kg(s.total)}</td><td>${kg(s.recycled)}</td><td>${i.diversion===null?"—":i.diversion+"%"}</td><td>${kg(i.co2eKg)}</td></tr>`;
  return `<section class="card tableCard environmentTable">
    <div class="heading"><div><h2>Recovery by material</h2><p>${s.pickups} completed ${s.pickups===1?"pickup":"pickups"} · ${s.areas.filter(a=>a.pickups).length} areas</p></div>
    ${button("print","Print / Save PDF","report","secondary")}</div>
    ${table(["Material","Collected","Recycled","Diversion","Est. CO₂e avoided"],bars+total)}
    <p class="note">Recycling is attributed to the original collection date. Only recorded recycling contributes to the estimates.</p>
    </section>${impactCards()}`;
}

function reports(){
  const downloads=[["collections.csv","Collections","All pickup records · CSV","truck"],["recycling.json","Recycling","All transactions · JSON","recycle"],["areas.csv","Area report","Selected period · CSV","pin"]];
  return `<div class="downloads">${downloads.map(([path,name,desc,ico])=>`<a class="card" href="${api(path)}"><span class="tile">${icon(ico)}</span><div>${name}<small>${desc}</small></div>${icon("download",18)}</a>`).join("")}</div>
    <div class="heading reportTitle"><div><h2>Environmental performance report</h2><p>${period()} · ${space==="demo"?"Demo workspace":"My workspace"}</p></div>${button("print","Print / Save PDF","report")}</div>
    ${metrics()}${insights()}${areaTable()}<section class="card block"><h2>Waste by material</h2>${state.types.map(t=>`<div class="rank">${t}<b>${kg(state.stats.materials[t])}</b></div>`).join("")}</section>${impactCards()}`;
}
function footer(label){
  return `<p class="error" role="alert"></p><div class="actions">${button("close","Cancel",null,"secondary")}<button class="primary" type="submit">${label}</button></div>`;
}
function collectionForm(id){
  const c=byID[id]||{area:"",type:"Organic",quantity:"",date:state.today,recyclable:"",status:"Collected"};
  popup(id?`Edit collection · ${id}`:"Add collection",`<form data-route="collections">
    <input type="hidden" name="id" value="${id||""}">
    <label>Area name<input required maxlength="60" name="area" list="areas" value="${esc(c.area)}" placeholder="Enter or select an area" autofocus></label>
    <datalist id="areas">${options(areaNames())}</datalist>
    <div class="pair"><label>Waste type<select name="type">${options(state.types,c.type)}</select></label>
    <label>Status<select name="status">${options(["Collected","Pending"],c.status)}</select></label></div>
    <div class="pair"><label>Quantity (kg)<input type="number" min=".01" step=".01" placeholder="0" required name="quantity" value="${c.quantity}"></label>
    <label>Recyclable (kg)<input type="number" min="${c.recycled||0}" step=".01" placeholder="0" required name="recyclable" value="${c.recyclable}"></label></div>
    <label>Collection date<input type="date" required name="date" value="${c.date}"></label>
    ${id&&c.status==="Collected"?`<div class="rank">Recycled so far · ${kg(c.recycled)} ${c.recyclable>c.recycled?`<button class="textBtn" type="button" data-action="log" data-id="${id}">Log recycling ${icon("arrow",15)}</button>`:""}</div>`:""}
    ${footer(id?"Save changes":"Add collection")}</form>`);
}
function recyclingForm(id,pickup){
  const item=state.transactions.find(t=>t.id===id);
  const choices=state.rows.filter(r=>item?r.id===item.collection:r.status==="Collected"&&r.recyclable>r.recycled);
  if(!choices.length){
    popup("Log recycling",`<p>No recyclable material is available. Add a completed collection with a recyclable weight first.</p>${button("add","Add collection","plus")}`);
    return;
  }
  popup(item?`Edit recycling · ${id}`:"Log recycling",`<form data-route="recycling">
    <input type="hidden" name="id" value="${id||""}">
    <label>Collection<select name="collection" id="link">${choices.map(c=>`<option value="${c.id}" ${pickup===c.id?"selected":""}>${c.id} · ${esc(c.area)} · ${c.type} · ${fmt(c.date)}</option>`).join("")}</select></label>
    <p id="available"></p>
    <label>Recycled quantity (kg)<input type="number" min=".01" name="quantity" step=".01" required value="${item?.quantity||""}"></label>
    <label>Recycling date<input type="date" name="date" required value="${item?.date||state.today}" max="${state.today}"></label>
    ${footer(item?"Save changes":"Log recycling")}</form>`);
  $("#link").onchange=()=>{
    const c=byID[$("#link").value];
    const remaining=+(c.recyclable-c.recycled+(item?.quantity||0)).toFixed(2);
    $("#available").textContent=kg(remaining)+" available for this transaction";
    $('input[name="quantity"]').max=remaining;
    $('input[name="date"]').min=c.date;
  };
  $("#link").onchange();
}
function quickResults(term,alerts){
  const found=(alerts?pending():[...state.rows,...state.transactions].filter(r=>matches(r,term))).slice(0,30);
  return found.map(r=>{
    const c=r.collection?byID[r.collection]:r;
    return `<button class="result" data-action="${r.collection?"transaction":"edit"}" data-id="${r.id}"><span>${esc(c.area)} · ${c.type}<small>${r.id} · ${fmt(r.date)} · ${kg(r.quantity)}</small></span>${icon("right",16)}</button>`;
  }).join("")||empty(alerts?"No pending pickups.":"No records found.");
}
function resetFilters(){
  offset=0;
  statusFilter=typeFilter=search=chartArea="";
}
function refreshTable(){
  $("#results").innerHTML=results(page()==="recycling");
}
document.addEventListener("click",async e=>{
  if(e.target.closest("aside a, aside [data-action]:not(.collapse)")) document.body.classList.remove("opened");
  const el=e.target.closest("[data-action]");
  if(!el) return;
  e.preventDefault();
  const {action,id}=el.dataset;
  switch(action){
    case "menu":document.body.classList.toggle(matchMedia("(max-width: 900px)").matches?"opened":"collapsed");break;
    case "materials":showMaterials();break;
    case "retry":load();break;
    case "workspace":
      popup("Admin account",`<p>Signed in as <strong>admin</strong>. Choose a workspace below.</p>${["demo","local"].map(s=>`<button class="result" data-action="switch" data-id="${s}"><span>${s==="demo"?"Demo workspace":"My workspace"}<small>${s==="demo"?"Fictional Bengaluru records":"Your own collection and recycling records"}</small></span>${icon(space===s?"check":"right")}</button>`).join("")}
        <div class="actions accountActions">${button("password","Change password",null,"textBtn")}${button("logout","Sign out",null,"secondary")}</div>`);break;
    case "password":
      popup("Change password",`<form data-route="password" method="post">
        <input type="hidden" autocomplete="username" name="username" value="admin">
        <label>Current password<input name="current" type="password" autocomplete="current-password" required></label>
        <label>New password<input name="password" type="password" autocomplete="new-password" minlength="12" maxlength="256" required></label>
        <label>Confirm new password<input name="confirm" type="password" autocomplete="new-password" required></label>
        <small>Use at least 12 characters. All sessions will be signed out.</small>
        ${footer("Change password")}</form>`);break;
    case "logout":
      try {
        const response=await fetch("/api/logout",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});
        if(!response.ok) throw Error();
        endSession();
      }catch{popup("Sign out failed","<p>Check that GreenCity is running and try again.</p>");}
      break;
    case "switch":
      space=id;
      localStorage.setItem("greenSpace",space);
      resetFilters(); dialog.close();document.body.classList.remove("opened");
      await load();break;
    case "search":
      popup("Search records",`<input id="quick" placeholder="Enter an ID, area or waste type" aria-label="Search records" autofocus><div id="matches">${quickResults("")}</div>`);
      $("#quick").focus();break;
    case "alerts":popup(`Pending pickups (${pending().length})`,`<div id="matches">${quickResults("",true)}</div>${button("pending","View pending collections","truck")}`);break;
    case "pending":
      dialog.close();resetFilters();
      statusFilter="Pending";
      if(page()!=="collections"){location.hash="collections";} else render();
      break;
    case "edit":case "add":collectionForm(id);break;
    case "log":recyclingForm(null,id);break;
    case "transaction":recyclingForm(id);break;
    case "close":dialog.close();break;
    case "prev":case "next":offset+=action==="next"?10:-10;refreshTable();break;
    case "print":window.print();break;
  }
});
document.addEventListener("input",e=>{
  if(e.target.id==="filter"){search=e.target.value;offset=0;refreshTable();}
  if(e.target.id==="quick") $("#matches").innerHTML=quickResults(e.target.value);
});
document.addEventListener("change",e=>{
  const {id,value}=e.target;
  if(id==="range"){days=Number(value);load();}
  if(id==="chartArea"){chartArea=value;$("#trend").innerHTML=trend();}
  if(id==="typeFilter"||id==="statusFilter"){
    if(id==="typeFilter") typeFilter=value;
    else statusFilter=value;
    offset=0;refreshTable();
  }
});
dialog.addEventListener("submit",async e=>{
  e.preventDefault();
  const form=e.target;
  const submit=form.querySelector('[type="submit"]');
  submit.disabled=true;
  try{
    if(form.dataset.route==="password" && form.elements.password.value!==form.elements.confirm.value)
      throw Error("The new passwords do not match.");
    const resp=await fetch(api("api/"+form.dataset.route),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(new FormData(form)))});
    if(resp.status===401) return location.reload();
    const data=await resp.json();
    if(!resp.ok) throw Error(data.error);
    if(form.dataset.route==="password") return endSession();
    dialog.close();
    resetFilters();
    await load();
    toast(data.id+" saved in "+(space==="demo"?"Demo workspace":"My workspace"));
  }catch(err){form.querySelector(".error").textContent=err.message;submit.disabled=false;}
});
window.addEventListener("hashchange",()=>{
  const showPending=page()==="collections"&&statusFilter==="Pending";
  resetFilters();
  if(showPending) statusFilter="Pending";
  document.body.classList.remove("opened");
  if(dialog.open) dialog.close();
  window.scrollTo(0,0);
  if(state) render();
});
document.addEventListener("keydown",e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"&&!dialog.open){e.preventDefault();$(".search").click();}
  if(e.key==="Escape") document.body.classList.remove("opened");
});
document.querySelectorAll("[data-icon]").forEach(el=>el.innerHTML=icon(el.dataset.icon,21));
function endSession(){
  localStorage.setItem("greenLogout",Date.now().toString());
  location.reload();
}
window.addEventListener("storage",event=>{if(event.key==="greenLogout") location.reload();});
async function checkSession(){
  try{
    if((await fetch("/api/session")).status===401) location.reload();
  }catch{/* An offline server will also prevent all reads and writes. */}
}
window.addEventListener("pageshow",event=>{if(event.persisted) checkSession();});
window.addEventListener("focus",checkSession);
setInterval(checkSession,60000);
load();
