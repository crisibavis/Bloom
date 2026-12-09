import React, {useMemo, useState} from "react";
import {CalendarDays, ChevronLeft, ChevronRight, Filter, Plus, Flower2, ArrowUpRight} from "lucide-react";
import {
  calendarCategories, dateLabel, filterActions, fmtDate, madridToday, metrics, monday, monthGrid, monthLabel, monthNames,
  numberFormat, plusDays, plusMonths, statuses, updatedFormat, weekdays,
} from "./core";

export function Brand({viewer = false}) {
  return <div className="brand"><span className="brand-icon"><Flower2 size={26}/></span><div><strong>Bloom</strong><small>{viewer ? "Visor de marketing" : "Marketing Workspace"}</small></div></div>;
}

export function Empty({children}) { return <p className="empty">{children}</p>; }

export function Filters({rows, value, onChange}) {
  const choices = values => [...new Set(values.filter(Boolean))].sort((a,b) => a.localeCompare(b,"es"));
  const set = key => event => onChange({...value,[key]:event.target.value});
  return <details className="filters" open>
    <summary><Filter size={15}/> Filtros</summary>
    <div className="filter-fields">
      <label>Buscar<input type="search" value={value.search ?? ""} onChange={set("search")} placeholder="Nombre de la acción"/></label>
      <label>Desde<input type="date" value={value.from ?? ""} onChange={set("from")}/></label>
      <label>Hasta<input type="date" value={value.to ?? ""} onChange={set("to")}/></label>
      {[["Área","area",rows.flatMap(row=>row.areas)],["Territorio","territory",rows.map(row=>row.territory)],
        ["Tipología","type",rows.map(row=>row.type)]].map(([label,key,values])=>
        <label key={key}>{label}<select aria-label={label} value={value[key] ?? ""} onChange={set(key)}><option value="">Todas</option>
          {choices(values).map(option=><option key={option}>{option}</option>)}
        </select></label>)}
      <label>Estado<select aria-label="Estado" value={value.status ?? ""} onChange={set("status")}><option value="">Todos</option>
        {Object.entries(statuses).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select></label>
      <button type="button" className="button subtle filter-reset" onClick={()=>onChange({})}>Limpiar</button>
    </div>
    {value.from && value.to && value.from > value.to && <p className="error">La fecha inicial debe ser anterior a la final.</p>}
  </details>;
}

export function ActionTable({rows, openAction}) {
  if (!rows.length) return <Empty>No hay acciones con estos filtros.</Empty>;
  return <div className="table-scroll"><table><thead><tr><th>Acción</th><th>Planificación</th><th>Áreas</th><th>Territorio</th><th>Estado</th></tr></thead>
  <tbody>{rows.map(row=><tr key={row.id}><th scope="row"><button className="text-button" onClick={()=>openAction(row.id)}>{row.name} <ArrowUpRight size={13}/></button>{row.type && <small>{row.type}</small>}</th>
    <td>{dateLabel(row)}</td><td>{row.areas.join(" · ") || "—"}</td><td>{row.territory || "—"}</td>
    <td><span className={"status status-"+row.status}>{statuses[row.status] || "—"}</span></td></tr>)}</tbody></table></div>;
}

export function Calendar({rows, openAction, newAction, initial, filterStart, moveAction, tasks, onTask}) {
  const [offset,setOffset] = useState(0);
  const [mode,setMode] = useState(2);
  const [day,setDay] = useState(null);
  const [chosen,setChosen] = useState(null);
  const [layer,setLayer] = useState({before:false,after:false,independent:false,done:false});
  const today=madridToday();
  const base=filterStart ?? chosen ?? initial ?? today;
  const anchor = mode === 0 ? monday(plusDays(base,offset*7)) : plusMonths(base,offset);
  const pages=useMemo(()=>mode===0
    ? [{start:anchor,label:fmtDate(anchor)+" – "+fmtDate(plusDays(anchor,6)),days:Array.from({length:7},(_,i)=>plusDays(anchor,i))}]
    : Array.from({length:mode},(_,i)=>{const month=plusMonths(anchor,i);return {start:month,label:monthLabel(month),days:monthGrid(month)};}),
  [anchor,mode]);
  const days=useMemo(()=>new Map(pages.flatMap(page=>page.days.filter(Boolean)).map(date=>
    [date,rows.filter(row=>row.date && row.date<=date && (row.end||row.date)>=date)])),[pages,rows]);
  const taskDays=useMemo(()=>{
    const groups=new Map();
    for(const task of tasks??[]) {
      if(!task.due_date||!layer[task.phase]||(!layer.done&&task.status==="done"))continue;
      groups.set(task.due_date,[...(groups.get(task.due_date)??[]),task]);
    }
    return groups;
  },[tasks,layer]);
  const years = [...new Set([Number(anchor.slice(0,4)),Number(today.slice(0,4)),...rows.map(row=>row.year)])].sort((a,b)=>a-b);
  function jump(date) { setChosen(date);setOffset(0); }
  const cap=mode>2?2:4;
  return <section className="panel calendar-panel">
    <div className="panel-head"><div className="with-icon"><span className="tile-icon"><CalendarDays size={18}/></span><div><h2>Calendario de marketing</h2><p>{pages[0].label}{mode>1 && " — "+pages.at(-1).label}</p></div></div>
      <div className="segmented">{[[0,"Semana"],[1,"Mes"],[2,"2 meses"],[4,"4 meses"],[12,"Año"]].map(([count,label])=><button key={count}
        onClick={()=>{jump(anchor);setMode(count);}} aria-pressed={mode===count}>{label}</button>)}</div></div>
    <div className="calendar-nav">
      <button className="icon-button" aria-label="Período anterior" onClick={()=>setOffset(offset-(mode||1))}><ChevronLeft size={18}/></button>
      <button className="button subtle" disabled={Boolean(filterStart)} onClick={()=>jump(today)}>Hoy</button>
      <button className="icon-button" aria-label="Período siguiente" onClick={()=>setOffset(offset+(mode||1))}><ChevronRight size={18}/></button>
      <select aria-label="Mes" disabled={Boolean(filterStart)} value={anchor.slice(5,7)} onChange={e=>jump(anchor.slice(0,5)+e.target.value+"-01")}>
        {monthNames.map((name,i)=><option key={name} value={String(i+1).padStart(2,"0")}>{name}</option>)}</select>
      <select aria-label="Año" disabled={Boolean(filterStart)} value={anchor.slice(0,4)} onChange={e=>jump(e.target.value+anchor.slice(4))}>{years.map(year=><option key={year}>{year}</option>)}</select>
      {newAction && <button className="button subtle" onClick={()=>newAction(anchor,"month")}><Plus size={16}/> Acción del mes</button>}
    </div>
    {tasks&&<details className="form-section"><summary>Capas del calendario</summary><div className="button-row">
      {[["before","Tareas previas"],["after","Tareas posteriores"],["independent","Tareas independientes"],["done","Incluir completadas"]].map(([key,label])=>
        <label className="check" key={key}><input type="checkbox" checked={layer[key]} onChange={e=>setLayer({...layer,[key]:e.target.checked})}/>{label}</label>)}
    </div></details>}
    {rows.some(row=>row.category)&&<ul className="legend" aria-label="Colores por tipología">{Object.entries(calendarCategories).map(([category,label])=><li key={category}><i className={"category-"+category}/>{label}</li>)}</ul>}
    <div className={"months months-"+mode}>{pages.map(page=>{
      const planned=mode===0?[]:rows.filter(row=>!row.date && row.year===Number(page.start.slice(0,4)) && row.month===Number(page.start.slice(5,7)));
      return <section className="month" key={page.start} aria-label={page.label}>
        <h3>{page.label}</h3>
        <div className="month-scroll"><div className="grid">
          {weekdays.map(label=><span className="weekday" key={label}>{label}</span>)}
          {page.days.map((date,index)=> date ? <div className={"calendar-day "+(date===today?"today":"")}
            key={date} data-date={date} onDragOver={moveAction ? event=>event.preventDefault() : undefined}
            onDrop={moveAction ? event=>{event.preventDefault(); const id=event.dataTransfer.getData("application/x-bloom-action"); if (id) moveAction(id,date);} : undefined}>
            <button type="button" aria-label={"Ver día "+fmtDate(date)} className="day-number" onClick={()=>setDay(date)}>{Number(date.slice(8))}</button>
            {(days.get(date) ?? []).slice(0,cap).map(row=><button className={"chip category-"+(row.category || "other")} key={row.id}
              onClick={()=>openAction(row.id)} title={row.name} draggable={Boolean(moveAction)}
              onDragStart={moveAction ? e=>e.dataTransfer.setData("application/x-bloom-action",row.id) : undefined}>{row.name}</button>)}
            {(taskDays.get(date)??[]).slice(0,2).map(task=><button className="chip category-other task-chip" key={task.id}
              onClick={()=>onTask(task)} title={"Tarea: "+task.name}>{task.name}</button>)}
            {((days.get(date)?.length??0)>cap||(taskDays.get(date)?.length??0)>2) && <button className="day-more" onClick={()=>setDay(date)}>Ver más</button>}
          </div>:<div className="calendar-day blank" key={index} aria-hidden="true"/>)}
        </div></div>
        {!!planned.length && <details className="month-pending" open={mode<=2}><summary>Pendientes de fecha · {planned.length}</summary>
          {planned.map(row=><button className={"chip category-"+(row.category||"other")} key={row.id} onClick={()=>openAction(row.id)}>{row.name}</button>)}</details>}
      </section>;
    })}</div>
    {day && <Modal title={fmtDate(day)} close={()=>setDay(null)}>
      <ActionTable rows={days.get(day) ?? []} openAction={id=>{setDay(null);openAction(id);}}/>
      {Boolean(taskDays.get(day)?.length)&&<ul className="records">{taskDays.get(day).map(task=><li key={task.id}>
        <button className="text-button" onClick={()=>{setDay(null);onTask(task);}}>{task.name}</button></li>)}</ul>}
      {newAction && <button className="button" onClick={()=>{newAction(day,"day");setDay(null);}}>Crear acción</button>}
    </Modal>}
  </section>;
}

export function Modal({title, close, children}) {
  const dialog = node=>{ if (node && !node.open) node.showModal(); };
  return <dialog ref={dialog} className="modal" onCancel={e=>{e.preventDefault();close();}} aria-label={title}>
    <header><h2>{title}</h2><button className="icon-button" type="button" aria-label="Cerrar panel" onClick={close}>✕</button></header>
    <div className="modal-body">{children}</div>
  </dialog>;
}

export function Dashboard({rows, results, filter = {}}) {
  const ids = new Map(rows.map(row=>[row.id,row.name]));
  const readings = results.filter(row=>ids.has(row.action) && (!filter.from || row.date>=filter.from) && (!filter.to || row.date<=filter.to));
  const active = rows.filter(row=>row.approved && !row.archived && !["idea","cancelled","unscheduled"].includes(row.status));
  const done = active.filter(row=>row.status==="done").length;
  return <div className="sections">
    <div className="metrics">{[["Acciones",rows.length],["Plan activo",active.length],["Realizadas",done],["Ejecución",active.length?numberFormat.format(done/active.length*100)+" %":"—"]]
      .map(([label,value])=><div className="metric" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    <section className="panel"><h2>Distribución por estado</h2><div className="bars">
      {Object.entries(statuses).filter(([id])=>rows.some(row=>row.status===id)).map(([id,label])=>{
        const count=rows.filter(row=>row.status===id).length;
        return <div key={id}><span>{label}</span><meter min={0} max={rows.length || 1} value={count} aria-label={label}>{count}</meter><strong>{count}</strong></div>;
      })}
      {!rows.length && <Empty>No hay acciones con estos filtros.</Empty>}
    </div></section>
    <section className="panel"><h2>Indicadores</h2>{readings.length ? <div className="table-scroll"><table><thead><tr><th>Indicador</th><th>Acción</th><th>Fecha</th><th>Resultado</th></tr></thead>
      <tbody>{readings.map((row,i)=><tr key={i}><th>{metrics[row.metric]?.[0]}</th><td>{ids.get(row.action)}</td><td>{fmtDate(row.date)}</td><td>{numberFormat.format(row.value)} {metrics[row.metric]?.[1]==="%"?"%":""}</td></tr>)}</tbody></table></div>
      : <Empty>No hay mediciones para esta selección.</Empty>}</section>
  </div>;
}

export function Viewer({snapshot}) {
  const [view,setView] = useState("Calendario");
  const [filter,setFilter] = useState({});
  const [action,setAction] = useState(null);
  const rows = filterActions(snapshot.actions,filter);
  const initial = snapshot.actions.find(row=>row.date)?.date || (snapshot.actions[0] ? snapshot.actions[0].year+"-"+String(snapshot.actions[0].month??1).padStart(2,"0")+"-01" : madridToday());
  const selected = snapshot.actions.find(row=>row.id===action);
  return <div className="viewer"><header className="viewer-header"><Brand viewer/><div className="updated">{snapshot.publishedAt ? <>Última actualización <time dateTime={snapshot.publishedAt}>{updatedFormat.format(new Date(snapshot.publishedAt))} · Madrid</time></>:"Vista previa"}</div></header>
    <main><div className="page-heading"><div><h1>Bloom Visor</h1><p>Calendario, planificación y resultados de marketing.</p></div>
      <span className="status">Solo consulta</span></div>
      <nav className="tabs" aria-label="Secciones del visor">{["Calendario","Planificación","Resultados"].map(label=><button key={label} aria-current={label===view?"page":undefined} onClick={()=>setView(label)}>{label}</button>)}</nav>
      <Filters rows={snapshot.actions} value={filter} onChange={setFilter}/>
      {view==="Calendario" && <Calendar rows={rows} openAction={setAction} initial={initial} filterStart={filter.from}/>}
      {view==="Planificación" && <section className="panel"><h2>Planificación de acciones</h2><ActionTable rows={rows} openAction={setAction}/></section>}
      {view==="Resultados" && <Dashboard rows={rows} results={snapshot.results} filter={filter}/>}
    </main>
    {selected && <Modal title={selected.name} close={()=>setAction(null)}><dl className="facts">
      <div><dt>Planificación</dt><dd>{dateLabel(selected)}</dd></div><div><dt>Estado</dt><dd>{statuses[selected.status]}</dd></div>
      <div><dt>Tipología</dt><dd>{selected.type || "—"}</dd></div><div><dt>Territorio</dt><dd>{selected.territory || "—"}</dd></div>
      <div><dt>Áreas</dt><dd>{selected.areas.join(" · ") || "—"}</dd></div>
    </dl></Modal>}
  </div>;
}
