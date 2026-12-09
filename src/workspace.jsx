import React, {useEffect, useRef, useState} from "react";
import {createRoot} from "react-dom/client";
import {CalendarDays, ClipboardList, DatabaseBackup, LayoutDashboard, ListChecks, Plus, Presentation, Send, Settings2, Target, Upload, ChartNoAxesColumn, Menu} from "lucide-react";
import {
  actionRows, filterActions, madridToday, metrics, parseBackup, privateBackup, publishSelection, tableNames,
  territories, uid, updatedFormat, upsert, validDate,
} from "./core";
import {ActionTable, Brand, Calendar, Dashboard, Empty, Filters, Modal, Viewer} from "./display";
import {ActionEditor, moveAction, newAction, SelectField, TaskEditor, TaskTable, TextArea, TextField} from "./editor";
import {asDate, importAction, presentationFile, readPlanningFile, viewerFile, viewerWorkbook} from "./files";
import {decryptBackup, download, encryptBackup, listBackups, readState, saveState} from "./storage";

const sections=[
  ["Inicio",LayoutDashboard],["Calendario",CalendarDays],["Planificación",ListChecks],["Mis tareas",ClipboardList],
  ["Estrategia",Target],["Resultados",ChartNoAxesColumn],["Presentaciones e informes",Presentation],
  ["Publicar visor",Send],["Importar planificación",Upload],["Copias y datos",DatabaseBackup],["Configuración",Settings2],
];

function Workspace() {
  const [tables,setTables]=useState(null);
  const [status,setStatus]=useState("Abriendo IndexedDB…");
  const [error,setError]=useState("");
  const [section,setSection]=useState("Inicio");
  const [menu,setMenu]=useState(false);
  const [action,setAction]=useState(null);
  const [calendarTask,setCalendarTask]=useState(null);
  const [archived,setArchived]=useState(false);
  const [filter,setFilter]=useState({});
  const current=useRef(null);
  const revision=useRef(0);
  const waiting=useRef(null);
  const timer=useRef(null);
  const queue=useRef(Promise.resolve());
  const dirty=useRef(false);
  const failed=useRef(false);
  useEffect(()=>{
    readState().then(state=>{
      current.current=state.tables;
      revision.current=state.revision;
      setTables(state.tables);
      setStatus(state.at?"Guardado en este dispositivo":"Base local preparada");
    }).catch(issue=>setError("No se pudo abrir IndexedDB. Abre Bloom en Edge o Chrome con un perfil habitual. "+(issue?.message??"")));
    const hide=()=>{if(document.visibilityState==="hidden")void flush();};
    const leave=event=>{if(dirty.current){event.preventDefault();event.returnValue="";}};
    document.addEventListener("visibilitychange",hide);
    window.addEventListener("beforeunload",leave);
    return ()=>{document.removeEventListener("visibilitychange",hide);window.removeEventListener("beforeunload",leave);};
  },[]);
  function flush() {
    clearTimeout(timer.current);
    const pending=waiting.current;
    waiting.current=null;
    if (pending) queue.current=queue.current.then(async ()=>{
      if (failed.current) return;
      try {
        const saved=await saveState(pending.tables,revision.current,pending.label);
        revision.current=saved.revision;
        if(current.current===pending.tables) {
          dirty.current=false;
          setStatus("Guardado en este dispositivo");
        }
      } catch(issue) {
        failed.current=true;
        setStatus("Cambios pendientes");
        setError(issue?.message || "No se pudo guardar. Descarga una copia de tu borrador en Copias y datos.");
      }
    });
    return queue.current;
  }
  function apply(update,label) {
    const next=update(current.current);
    if (next===current.current) return;
    current.current=next;
    dirty.current=true;
    setTables(next);
    setStatus(failed.current?"Cambios pendientes":"Guardando…");
    waiting.current={tables:next,label:label || waiting.current?.label};
    if (label) {void flush();return;}
    clearTimeout(timer.current);
    timer.current=setTimeout(()=>void flush(),300);
  }
  function go(next) {setSection(next);setMenu(false);window.scrollTo(0,0);}
  if (!tables) return <main className="loading"><Brand/><p role={error?"alert":undefined}>{error || status}</p></main>;
  const rows=actionRows(tables);
  const mainRows=rows.filter(row=>archived?row.archived:!row.archived);
  const visible=filterActions(mainRows,filter);
  const visibleIds=new Set(visible.map(row=>row.id));
  const initial=rows.find(row=>row.date)?.date || String(tables.settings[0]?.initial_year ?? madridToday().slice(0,4))+"-01-01";
  const startNew=(day=initial,precision="none")=>setAction(newAction(day,precision));
  const open=id=>setAction(tables.actions.find(row=>row.id===id)??null);
  const views=["Inicio","Calendario","Planificación"];
  return <div className="shell">
    <aside className={menu?"sidebar expanded":"sidebar"}><Brand/><nav aria-label="Espacio de trabajo">{sections.map(([label,Icon])=>
      <button key={label} aria-current={section===label?"page":undefined} onClick={()=>go(label)}><Icon size={18}/>{label}</button>)}</nav>
      <footer><span className="avatar">B</span><div><strong>Workspace individual</strong><small>Datos en este navegador</small></div></footer></aside>
    <div className="workspace-main"><header className="topbar"><button className="icon-button mobile-menu" aria-label="Menú" aria-expanded={menu} onClick={()=>setMenu(!menu)}><Menu size={21}/></button>
      <span>Workspace <span aria-hidden="true">/</span> <strong>{section}</strong></span><span className="save-status" role="status">{status}</span>
    </header><main>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="page-heading"><div><h1>{section}</h1>{section==="Inicio"&&<p>Tu espacio de planificación y estrategia de marketing.</p>}</div>
        {views.includes(section)&&<button className="button" onClick={()=>startNew()}><Plus size={17}/> Nueva acción</button>}</div>
      {section==="Inicio" && <div className="hero"><div><h2>Planifica tu marketing en Bloom</h2><p>Consulta tus acciones y abre el calendario de trabajo.</p>
        <button className="button" onClick={()=>go("Calendario")}>Abrir calendario</button></div><div className="flower" aria-hidden="true"/></div>}
      {section==="Inicio" && !rows.length && <section className="panel callout"><h2>Recupera tu planificación</h2>
        <p>Importa el archivo privado de migración o una copia de Bloom para continuar con tus datos.</p>
        <button className="button" onClick={()=>go("Copias y datos")}>Abrir copias y datos</button></section>}
      {section==="Inicio" && <div className="area-cards">{tables.areas.map(area=>{
        const count=mainRows.filter(row=>row.areas.includes(area.name)).length;
        return <button key={area.id} className={"area-card "+(area.color==="lavender"?"lavender":"jade")} onClick={()=>{setFilter({area:area.name});go("Planificación");}}>
          <strong>{area.name}</strong><span>{count} {count===1?"acción":"acciones"}</span></button>;
      })}</div>}
      {views.includes(section)&&<><Filters rows={mainRows} value={filter} onChange={setFilter}/>
        <label className="check archived-toggle"><input type="checkbox" checked={archived} onChange={e=>setArchived(e.target.checked)}/> Ver acciones archivadas</label>
        <label className="check archived-toggle"><input type="checkbox" checked={Boolean(filter.hideRecurring)} onChange={e=>setFilter({...filter,hideRecurring:e.target.checked})}/> Ocultar acciones recurrentes</label>
        {section==="Planificación"?<section className="panel"><h2>Acciones · {visible.length}</h2><ActionTable rows={visible} openAction={open}/></section>:
          <Calendar rows={visible} openAction={open} newAction={startNew} initial={initial}
            filterStart={filter.from} tasks={tables.tasks.filter(task=>!task.action_id||visibleIds.has(task.action_id))} onTask={setCalendarTask} moveAction={archived?undefined:(id,day)=>apply(state=>moveAction(state,id,day))}/>}
      </>}
      {section==="Mis tareas"&&<Tasks tables={tables} apply={apply}/>}
      {section==="Estrategia"&&<Strategy tables={tables} apply={apply} initialYear={Number(initial.slice(0,4))}/>}
      {section==="Resultados"&&<WorkspaceResults tables={tables} rows={rows.filter(row=>!row.archived)} apply={apply}/>}
      {section==="Presentaciones e informes"&&<Presentations tables={tables} rows={rows.filter(row=>!row.archived)} apply={apply}/>}
      {section==="Publicar visor"&&<Publisher rows={rows.filter(row=>!row.archived)} results={tables.local_results} previous={tables.publication_selection[0]} apply={apply}/>}
      {section==="Importar planificación"&&<Importer tables={tables} initialYear={Number(initial.slice(0,4))} apply={apply}/>}
      {section==="Copias y datos"&&<Backups tables={tables} apply={apply} flush={flush}/>}
      {section==="Configuración"&&<Configuration tables={tables} apply={apply}/>}
    </main></div>
    {action && <ActionEditor key={action.id} initial={action} tables={tables} apply={apply} close={()=>{void flush();setAction(null);}} open={setAction}/>}
    {calendarTask&&<TaskEditor key={calendarTask.id} initial={calendarTask} tables={tables} apply={apply} close={()=>{void flush();setCalendarTask(null);}}/>}
  </div>;
}

function Tasks({tables,apply}) {
  const [query,setQuery]=useState("");
  const [state,setState]=useState("");
  const [task,setTask]=useState(null);
  const shown=tables.tasks.filter(row=>(!query||row.name.toLowerCase().includes(query.toLowerCase()))&&
    (!state||(state==="done"?row.status==="done":row.status!=="done")));
  return <section className="panel"><div className="panel-head"><h2>Mis tareas · {shown.length}</h2><button className="button" onClick={()=>setTask({id:uid(),name:"",phase:"independent",status:"pending"})}><Plus size={16}/> Nueva tarea</button></div>
    <div className="fields"><TextField label="Buscar tarea" value={query} change={setQuery} type="search"/>
      <SelectField label="Ver tareas" value={state} change={setState} options={[["pending","Pendientes"],["done","Completadas"]]} empty="Todas"/></div>
    <TaskTable tasks={shown} onOpen={setTask}/>
    {task&&<TaskEditor key={task.id} initial={task} tables={tables} apply={apply} close={()=>setTask(null)}/>}
  </section>;
}

const strategyTypes={strategies:"Estrategias",objectives:"Objetivos",ideas:"Banco de ideas"};
function Strategy({tables,apply,initialYear}) {
  const [tab,setTab]=useState("strategies");
  const [entry,setEntry]=useState(null);
  return <div className="sections"><nav className="tabs" aria-label="Estrategia">{Object.entries(strategyTypes).map(([key,label])=><button key={key} aria-current={key===tab?"page":undefined} onClick={()=>setTab(key)}>{label}</button>)}</nav>
    <section className="panel"><div className="panel-head"><h2>{strategyTypes[tab]}</h2><button className="button" onClick={()=>setEntry({id:uid(),name:"",work_year:initialYear})}><Plus size={16}/> Añadir registro</button></div>
      {tables[tab].length?<ul className="records">{tables[tab].map(row=><li key={row.id}><button className="text-button" onClick={()=>setEntry(row)}>{row.name}</button><span>{row.work_year}</span></li>)}</ul>:<Empty>No hay registros.</Empty>}</section>
    {entry&&<StrategyEditor key={entry.id} tab={tab} entry={entry} tables={tables} apply={apply} close={()=>setEntry(null)}/>}
  </div>;
}
function StrategyEditor({tab,entry,tables,apply,close}) {
  const [row,setRow]=useState(entry);
  const exists=tables[tab].some(item=>item.id===row.id);
  function save(next) {if(next.name.trim()&&Number.isInteger(next.work_year)) apply(data=>({...data,[tab]:upsert(data[tab],next)}));}
  function update(key,value) {const next={...row,[key]:value};setRow(next);if(exists)save(next);}
  return <Modal title={row.name || "Nuevo registro de estrategia"} close={close}><form onSubmit={e=>{e.preventDefault();save(row);close();}}>
    <div className="fields"><TextField label="Nombre" value={row.name} change={value=>update("name",value)} required/>
      <TextField label="Año" type="number" min={2000} max={2200} value={row.work_year} change={value=>update("work_year",Number(value))}/>
      {tab==="strategies"?<><TextArea label="Contexto" value={row.context} change={value=>update("context",value)}/>
        <TextArea label="Prioridades" value={row.priorities} change={value=>update("priorities",value)}/></>:<TextArea label="Descripción" value={row.description} change={value=>update("description",value)}/>}
      {tab==="objectives"&&<><TextField label="Meta" type="number" value={row.target} change={value=>update("target",value===""?null:Number(value))}/>
        <TextField label="Unidad" value={row.unit} change={value=>update("unit",value)}/></>}
      <TextArea label="Notas privadas" value={row.notes} change={value=>update("notes",value)}/></div>
    <div className="button-row"><button className="button" type="submit">Guardar registro</button>
    {exists&&<button type="button" className="button danger" onClick={()=>{if(confirm("Eliminar este registro")){apply(data=>({...data,[tab]:data[tab].filter(item=>item.id!==row.id)}),"Antes de eliminar estrategia");close();}}}>Eliminar</button>}</div>
  </form></Modal>;
}

function WorkspaceResults({tables,rows,apply}) {
  const [filter,setFilter]=useState({});
  const [entry,setEntry]=useState(null);
  const visible=filterActions(rows,filter);
  const results=tables.local_results.map(row=>({...row,action:row.action_id}));
  return <div className="sections"><Filters rows={rows} value={filter} onChange={setFilter}/><Dashboard rows={visible} results={results} filter={filter}/>
    <section className="panel"><div className="panel-head"><h2>Registrar mediciones</h2><button className="button" disabled={!rows.length} onClick={()=>setEntry({id:uid(),action_id:rows[0]?.id,metric:"attendance",date:madridToday(),value:""})}>Nueva medición</button></div>
      {results.length?<ul className="records">{results.map(row=><li key={row.id}><button className="text-button" onClick={()=>setEntry(row)}>{metrics[row.metric]?.[0]} · {row.value}</button><span>{rows.find(action=>action.id===row.action)?.name}</span></li>)}</ul>:<Empty>Todavía no hay mediciones locales.</Empty>}</section>
    {entry&&<ResultEditor entry={entry} rows={rows} tables={tables} apply={apply} close={()=>setEntry(null)}/>}
  </div>;
}
function ResultEditor({entry,rows,tables,apply,close}) {
  const [row,setRow]=useState(entry);
  const exists=tables.local_results.some(item=>item.id===row.id);
  const ceiling=metrics[row.metric]?.[1]==="%"?100:undefined;
  function persist(next) {
    if (next.value==="" || !validDate(next.date) || Number(next.value)<0 || (metrics[next.metric]?.[1]==="%"&&Number(next.value)>100)) return false;
    apply(state=>({...state,local_results:upsert(state.local_results,{...next,value:Number(next.value)})}));
    return true;
  }
  function update(key,value) {const next={...row,[key]:value};setRow(next);if(exists)persist(next);}
  return <Modal title="Medición de resultados" close={close}><form onSubmit={e=>{e.preventDefault();if(persist(row))close();}}>
    <div className="fields"><SelectField label="Acción" value={row.action_id} change={value=>update("action_id",value)} options={rows.map(item=>[item.id,item.name])}/>
      <SelectField label="Indicador" value={row.metric} change={value=>update("metric",value)} options={Object.entries(metrics).map(([key,[label,unit]])=>[key,label+(unit==="%"?" (%)":"")])}/>
      <TextField label="Fecha de medición" type="date" value={row.date} change={value=>update("date",value)} required/>
      <TextField label="Valor" type="number" min={0} max={ceiling} step="any" value={row.value} change={value=>update("value",value)} required/>
      <TextArea label="Notas privadas de la medición" value={row.notes} change={value=>update("notes",value)}/></div>
    <div className="button-row"><button className="button" type="submit">Guardar medición</button>
      {exists&&<button type="button" className="button danger" onClick={()=>{if(confirm("Eliminar esta medición")){apply(state=>({...state,local_results:state.local_results.filter(item=>item.id!==row.id)}));close();}}}>Eliminar</button>}</div></form></Modal>;
}

function Presentations({tables,rows,apply}) {
  const [selected,setSelected]=useState(null);
  const row=selected&&tables.presentations.find(item=>item.id===selected);
  const actionMap=new Map(rows.map(action=>[action.id,action]));
  function update(next) {apply(state=>({...state,presentations:upsert(state.presentations,next)}));}
  function create() {const id=uid();update({id,name:"Nueva presentación",document:{localSlides:[{id:uid(),title:"Plan de marketing",body:"",actionIds:[]}]}});setSelected(id);}
  const slides=row?.document?.localSlides??[];
  function setSlides(next) {if(row)update({...row,document:{...row.document,localSlides:next}});}
  return <div className="sections"><section className="panel"><div className="panel-head"><h2>Biblioteca</h2><button className="button" onClick={create}><Plus size={16}/> Nueva presentación</button></div>
    {tables.presentations.length?<ul className="records">{tables.presentations.map(item=><li key={item.id}><button className="text-button" onClick={()=>setSelected(item.id)}>{item.name}</button></li>)}</ul>:<Empty>No hay presentaciones.</Empty>}</section>
    {row&&<section className="panel"><div className="panel-head"><h2>Editar presentación</h2><button className="button subtle" disabled={!slides.some(slide=>!slide.hidden)} onClick={()=>download("Bloom-Presentacion.html",presentationFile(row.name,slides,actionMap),"text/html")}>Descargar HTML</button></div>
      <TextField label="Título del informe" value={row.name} change={name=>update({...row,name})}/>
      {slides.map((slide,i)=>{const change=values=>setSlides(upsert(slides,{...slide,...values}));return <fieldset key={slide.id}><legend>Diapositiva {i+1}</legend>
        <div className="fields"><TextField label="Título" value={slide.title} change={title=>change({title})}/><TextArea label="Contenido visible" value={slide.body} change={body=>change({body})}/>
          <TextArea label="Notas privadas" value={slide.notes} change={notes=>change({notes})}/>
          <label className="check"><input type="checkbox" checked={Boolean(slide.hidden)} onChange={e=>change({hidden:e.target.checked})}/> Ocultar en la exportación</label></div>
        <details><summary>Vincular acciones</summary>{rows.map(action=><label key={action.id} className="check"><input type="checkbox" checked={(slide.actionIds??[]).includes(action.id)}
          onChange={e=>change({actionIds:e.target.checked?[...(slide.actionIds??[]),action.id]:(slide.actionIds??[]).filter(id=>id!==action.id)})}/>{action.name}</label>)}</details>
        <button className="button danger" onClick={()=>{if(confirm("Eliminar esta diapositiva"))setSlides(slides.filter(value=>value.id!==slide.id));}}>Eliminar diapositiva</button></fieldset>;})}
      <div className="button-row"><button className="button subtle" onClick={()=>setSlides([...slides,{id:uid(),title:"",body:"",actionIds:[]}])}>Añadir diapositiva</button>
        <button className="button danger" onClick={()=>{if(confirm("Eliminar esta presentación")){apply(data=>({...data,presentations:data.presentations.filter(item=>item.id!==row.id)}),"Antes de eliminar presentación");setSelected(null);}}}>Eliminar presentación</button></div>
    </section>}</div>;
}

function Publisher({rows,results,previous,apply}) {
  const [selected,setSelected]=useState(()=>Object.fromEntries(rows.filter(row=>Object.hasOwn(previous?.actions??{},row.id))
    .map(row=>[row.id,previous.actions[row.id]])));
  const [readings,setReadings]=useState(()=>Array.isArray(previous?.results)?previous.results.filter(id=>results.some(row=>row.id===id)):[]);
  const [options,setOptions]=useState(()=>({areas:false,territory:false,type:false,...previous?.options}));
  const [query,setQuery]=useState({});
  const [review,setReview]=useState(null);
  const [confirmed,setConfirmed]=useState(false);
  const [published,setPublished]=useState(null);
  const visible=filterActions(rows,query);
  const candidates=results.filter(item=>Object.hasOwn(selected,item.action_id)&&Object.hasOwn(metrics,item.metric));
  const count=Object.keys(selected).length;
  function editSelection(next) {setSelected(next);setPublished(null);setConfirmed(false);}
  function preview() {
    setPublished(null);
    setConfirmed(false);
    setReview(publishSelection(rows,results,{actions:selected,results:readings,options}));
  }
  function generate() {
    const snapshot={...review,publishedAt:new Date().toISOString()};
    setPublished(snapshot);
    apply(state=>({...state,publication_selection:[{id:"latest",actions:selected,results:readings,options,publishedAt:snapshot.publishedAt}]}));
    setReview(null);
  }
  return <div className="sections">
    <section className="panel callout"><h2>Selecciona lo que vas a compartir</h2>
      <p>La publicación incluye el nombre, las fechas y el estado de cada acción marcada. Bloom recupera la última selección confirmada para facilitar las actualizaciones. Puedes usar un título alternativo. Los presupuestos, fondos, descripciones, comentarios, documentos y notas quedan fuera del visor.</p>
      <div className="button-row">{[["areas","Incluir áreas"],["territory","Incluir territorios"],["type","Incluir tipologías y colores"]].map(([key,label])=><label key={key} className="check">
        <input type="checkbox" checked={options[key]} onChange={e=>{setOptions({...options,[key]:e.target.checked});setPublished(null);}}/>{label}</label>)}</div>
    </section>
    <Filters rows={rows} value={query} onChange={setQuery}/>
    <section className="panel"><div className="panel-head"><h2>Acciones seleccionadas · {count}</h2>
      <button className="button subtle" disabled={!count} onClick={()=>{editSelection({});setReadings([]);}}>Deseleccionar todo</button></div>
      {visible.length?<ul className="publication-list">{visible.map(row=>{
        const isSelected=Object.hasOwn(selected,row.id);
        return <li key={row.id}><label className="check"><input type="checkbox" checked={isSelected} onChange={e=>{
          const next={...selected};
          if(e.target.checked)next[row.id]="";else {delete next[row.id];setReadings(readings.filter(id=>!results.some(item=>item.id===id&&item.action_id===row.id)));}
          editSelection(next);
        }}/>{row.name}</label>{isSelected&&<TextField label="Título que verá la audiencia" value={selected[row.id]} placeholder={row.name} change={value=>editSelection({...selected,[row.id]:value})} maxLength={200}/>}</li>;
      })}</ul>:<Empty>No hay acciones con estos filtros.</Empty>}</section>
    {candidates.length>0&&<section className="panel"><h2>Mediciones que quieres incluir</h2><ul className="publication-list">{candidates.map(row=><li key={row.id}>
      <label className="check"><input type="checkbox" checked={readings.includes(row.id)} onChange={e=>{setReadings(e.target.checked?[...readings,row.id]:readings.filter(id=>id!==row.id));setPublished(null);}}/>
        {metrics[row.metric][0]} · {row.value} · {rows.find(action=>action.id===row.action_id)?.name}</label></li>)}</ul></section>}
    <div className="button-row"><button className="button" disabled={!count} onClick={preview}>Previsualizar visor</button></div>
    {published&&<section className="panel"><h2>Descarga la versión para publicar</h2>
      <p>{published.actions.length} acciones · {published.results.length} mediciones · {updatedFormat.format(new Date(published.publishedAt))} (Madrid)</p>
      <div className="button-row"><button className="button" onClick={()=>download("index.html",viewerFile(published),"text/html")}>Descargar visor HTML</button>
        <button className="button subtle" onClick={()=>download("Bloom-Visor.xlsx",viewerWorkbook(published),"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")}>Descargar Excel para SharePoint</button></div>
      <p>Para conservar la URL, reemplaza el archivo anterior conservando su nombre y ubicación. Comparte únicamente la versión generada.</p></section>}
    {review&&<Modal title="Previsualizar visor" close={()=>setReview(null)}>
      <div className="preview"><Viewer snapshot={review}/></div>
      <div className="review-footer"><label className="check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>
        He revisado los nombres, metadatos y resultados visibles y puedo compartirlos con la audiencia elegida.</label>
      <button className="button" disabled={!confirmed} onClick={generate}>Generar versión de consulta</button></div>
    </Modal>}
  </div>;
}

function Backups({tables,apply,flush}) {
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [versions,setVersions]=useState([]);
  const [input,setInput]=useState(null);
  const [candidate,setCandidate]=useState(null);
  const [pass,setPass]=useState("");
  const [restorePass,setRestorePass]=useState("");
  const [busy,setBusy]=useState(false);
  async function refresh() {try {await flush();setVersions(await listBackups());} catch(issue){setError(issue.message);}}
  useEffect(()=>{void refresh();},[]);
  async function exportCopy(encrypted) {
    setError("");setMessage("");
    setBusy(true);
    try {
      const current=privateBackup(tables);
      const backup=encrypted?await encryptBackup(current,pass):current;
      download("Bloom-Copia-PRIVADA-"+madridToday()+(encrypted?"-cifrada":"")+".json",JSON.stringify(backup,null,encrypted?0:2),"application/json");
      setPass("");
      setMessage(encrypted?"Copia cifrada descargada. Conserva su contraseña por separado.":"Copia privada descargada.");
    } catch(issue){setError(issue.message);} finally {setBusy(false);}
  }
  async function inspect(file) {
    setError("");setMessage("");setCandidate(null);setInput(null);
    try {
      if(file.size>35_000_000) throw new Error("La copia supera los 35 MB admitidos.");
      const raw=JSON.parse(await file.text());
      if(raw.format==="bloom-backup-encrypted"){setInput(raw);return;}
      setCandidate(parseBackup(raw));
    } catch(issue){setError(issue.message);}
  }
  async function openEncrypted() {
    setBusy(true);setError("");
    try {setCandidate(parseBackup(await decryptBackup(input,restorePass)));setInput(null);setRestorePass("");}
    catch(issue){setError(issue.message);}finally{setBusy(false);}
  }
  async function restore() {
    if(!candidate)return;
    if(tables.actions.length && !confirm("Sustituir los datos actuales por la copia seleccionada. Se conservará una instantánea local del estado anterior."))return;
    apply(()=>candidate,"Antes de importar o restaurar");
    setCandidate(null);
    setMessage("Copia incorporada. Comprueba el estado de guardado y abre Planificación.");
    await refresh();
  }
  return <div className="sections">
    <section className="panel"><h2>Importar copia privada o migración</h2>
      <p>Selecciona el JSON de migración que recibiste o una copia local. Se conservarán los identificadores, las fechas y las relaciones de los registros.</p>
      <label>Archivo JSON<input type="file" accept=".json,application/json" onChange={e=>{const file=e.target.files[0];if(file)void inspect(file);e.target.value="";}}/></label>
      {input&&<form onSubmit={e=>{e.preventDefault();void openEncrypted();}}><TextField label="Contraseña de la copia que quieres restaurar" type="password" value={restorePass} change={setRestorePass}/><button className="button" disabled={busy}>Abrir copia cifrada</button></form>}
      {candidate&&<div className="callout"><strong>Copia lista para importar</strong><p>{candidate.actions.length} acciones · {candidate.tasks.length} tareas · {candidate.action_types.length} tipologías</p>
        <button className="button" onClick={()=>void restore()}>Importar copia</button></div>}
    </section>
    <section className="panel"><h2>Descargar copia</h2><p>Guarda la copia en una ubicación privada. IndexedDB y sus instantáneas solo están en este navegador.</p>
      <TextField label="Contraseña para la copia cifrada" type="password" value={pass} change={setPass} autoComplete="new-password" placeholder="Al menos 14 caracteres"/>
      <div className="button-row"><button className="button" disabled={busy||pass.length<14} onClick={()=>void exportCopy(true)}>Descargar copia cifrada</button>
        <button className="button subtle" disabled={busy} onClick={()=>void exportCopy(false)}>Descargar JSON privado sin cifrar</button></div>
      {navigator.storage?.persist&&<button className="text-button" onClick={async()=>{try {const granted=await navigator.storage.persist();setMessage(granted?"El navegador concedió almacenamiento persistente.":"El navegador mantiene el almacenamiento en modo habitual.");}catch{setMessage("El navegador no permite solicitar almacenamiento persistente desde esta ubicación.");}}}>Solicitar almacenamiento persistente</button>}
    </section>
    <section className="panel"><div className="panel-head"><h2>Copias automáticas locales</h2><button className="button subtle" onClick={()=>void refresh()}>Actualizar lista</button></div>
      <p>Bloom conserva hasta 12 estados anteriores. Las copias locales se pierden si se borran los datos del navegador.</p>
      {versions.length?<ul className="records">{versions.map(backup=><li key={backup.id}><span>{updatedFormat.format(new Date(backup.createdAt))} · {backup.label}</span>
        <button className="button subtle" onClick={()=>{setCandidate(parseBackup(backup));window.scrollTo(0,0);}}>Revisar esta copia</button></li>)}</ul>:<Empty>Aún no hay copias anteriores.</Empty>}</section>
    {message&&<p role="status" className="notice">{message}</p>}{error&&<p role="alert" className="error">{error}</p>}
  </div>;
}

const importerFields=[["name","Nombre de la acción"],["date","Fecha prevista"],["area","Área"],["type","Tipología"],["territory","Territorio"],["description","Descripción privada"]];
function Importer({tables,initialYear,apply}) {
  const [book,setBook]=useState(null);
  const [index,setIndex]=useState(0);
  const [mapping,setMapping]=useState({});
  const [preview,setPreview]=useState(null);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const sheet=book?.[index];
  function pick(bookRows,sheetIndex) {
    const columns=bookRows[sheetIndex]?.rows[0]??[];
    setIndex(sheetIndex);setPreview(null);
    setMapping(Object.fromEntries(importerFields.map(([key,label])=>{
      const idx=columns.findIndex(value=>String(value??"").trim().toLowerCase()===label.toLowerCase());
      return [key,idx<0?(key==="name"?"0":""):String(idx)];
    })));
  }
  async function read(file) {
    setError("");setMessage("");setBook(null);setPreview(null);
    try {const value=await readPlanningFile(file);if(!value.length)throw new Error("El archivo está vacío.");setBook(value);pick(value,0);}
    catch(issue){setError(issue.message);}
  }
  function check() {
    const existing=new Set(tables.actions.map(row=>row.name.trim().toLowerCase()+"|"+(row.planned_date??"")));
    const rows=sheet.rows.slice(1,501).filter(values=>values.some(value=>String(value??"").trim())).map((values,i)=>{
      const row=Object.fromEntries(importerFields.map(([key])=>[key,mapping[key]===""?"":String(values[Number(mapping[key])]??"").trim()]));
      const date=asDate(row.date);
      const key=row.name.toLowerCase()+"|"+(date??"");
      const issue=!row.name?"Falta el nombre":row.date&&!date?"Fecha inválida":row.territory&&!territories.includes(row.territory)?"Territorio no reconocido":
        row.area&&!tables.areas.some(area=>area.name.toLowerCase()===row.area.toLowerCase())?"Área no reconocida":
        row.type&&!tables.action_types.some(type=>type.name.toLowerCase()===row.type.toLowerCase())?"Tipología no reconocida":
        existing.has(key)?"Duplicada":"";
      if(!issue)existing.add(key);
      return {...row,date,issue,row:i+2};
    });
    setPreview(rows);
  }
  function commit() {
    const valid=preview.filter(row=>!row.issue);
    if(!valid.length)return;
    const batch=uid();
    const additions=valid.map(row=>({row,id:uid()}));
    apply(state=>{
      let target=state;
      for(const entry of additions)target=importAction(target,entry.row,initialYear,entry.id);
      return {...target,planning_imports:[...target.planning_imports,{id:batch,filename:"Importación local",created_at:new Date().toISOString()}],
        planning_import_rows:[...target.planning_import_rows,...additions.map(({id})=>({batch_id:batch,action_id:id,revision:target.actions.find(row=>row.id===id).revision}))]};
    },"Antes de importar planificación");
    setPreview(null);setBook(null);setMessage("Acciones importadas: "+valid.length+".");
  }
  return <section className="panel"><h2>Importar Excel o CSV</h2>
    <p>Asocia las columnas y revisa la vista previa. Se omiten duplicados por nombre y fecha. Se admiten hasta 500 registros por hoja.</p>
    <label>Archivo de planificación<input type="file" accept=".xlsx,.csv" onChange={e=>{const file=e.target.files[0];if(file)void read(file);e.target.value="";}}/></label>
    {book&&<><SelectField label="Hoja" value={index} change={value=>pick(book,Number(value))} options={book.map((item,i)=>[i,item.name])}/>
      <div className="fields">{importerFields.map(([key,label])=><SelectField key={key} label={label} value={mapping[key]} change={value=>{setMapping({...mapping,[key]:value});setPreview(null);}}
        options={(sheet.rows[0]??[]).map((value,i)=>[i,value||"Columna "+(i+1)]).filter(Boolean)} empty={key==="name"?undefined:"Omitir"}/>)}</div>
      <button className="button" onClick={check} disabled={!sheet.rows[0]?.length}>Previsualizar importación</button></>}
    {preview&&<><div className="table-scroll"><table><thead><tr><th>Fila</th><th>Acción</th><th>Fecha</th><th>Validación</th></tr></thead><tbody>
      {preview.map(row=><tr key={row.row}><td>{row.row}</td><th>{row.name}</th><td>{row.date || "—"}</td><td>{row.issue || "Lista para importar"}</td></tr>)}</tbody></table></div>
      <button className="button" disabled={!preview.some(row=>!row.issue)} onClick={commit}>Confirmar importación</button></>}
    {error&&<p className="error" role="alert">{error}</p>}{message&&<p className="notice" role="status">{message}</p>}
    <details className="form-section"><summary>Lotes de importación local</summary>
      <ul className="records">{tables.planning_imports.filter(row=>row.filename==="Importación local").map(batch=><li key={batch.id}>
        <span>{updatedFormat.format(new Date(batch.created_at))}{batch.reverted_at?" · Revertido":""}</span>
        {!batch.reverted_at&&<button className="button danger" onClick={()=>{if(!confirm("Archivar las acciones del lote que no se hayan editado"))return;
          apply(state=>{const byId=new Map(state.planning_import_rows.filter(row=>row.batch_id===batch.id).map(row=>[row.action_id,row.revision]));const now=new Date().toISOString();
            return {...state,actions:state.actions.map(row=>byId.get(row.id)===row.revision?{...row,archived_at:now}:row),
              planning_imports:upsert(state.planning_imports,{...batch,reverted_at:now})};
          },"Antes de revertir importación");
        }}>Revertir lote</button>}</li>)}</ul>
    </details>
  </section>;
}

function Configuration({tables,apply}) {
  const [table,setTable]=useState("action_types");
  const [editor,setEditor]=useState(false);
  const [json,setJson]=useState("");
  const [error,setError]=useState("");
  const labels={actions:"Acciones",tasks:"Tareas",areas:"Áreas",subareas:"Subáreas",action_types:"Tipologías",kpis:"Catálogo de KPIs",
    task_templates:"Plantillas de checklists",task_template_items:"Elementos de plantillas",settings:"Configuración regional",action_series:"Series",
    action_indicators:"Indicadores de acciones",indicator_readings:"Mediciones migradas",presentations:"Presentaciones",slides:"Diapositivas"};
  return <div className="sections"><section className="panel"><h2>Catálogos</h2>
    <div className="fields">{[["areas","Áreas"],["action_types","Tipologías"]].map(([key,label])=><div key={key}><h3>{label}</h3>
      <ul className="records">{tables[key].map(row=><li key={row.id}><TextField label={key==="areas"?"Nombre del área":"Nombre de tipología"} value={row.name} change={name=>{
        if(name.trim())apply(data=>({...data,[key]:upsert(data[key],{...row,name})}));
      }}/></li>)}</ul>
      <button className="button subtle" onClick={()=>apply(data=>({...data,[key]:[...data[key],{id:uid(),name:key==="areas"?"Nueva área":"Nueva tipología",active:true}]}))}>Añadir {key==="areas"?"área":"tipología"}</button></div>)}</div>
  </section><section className="panel"><h2>Datos avanzados</h2><p>Edita campos y relaciones migrados que no tengan un formulario propio. Conserva los identificadores cuando modifiques un registro existente.</p>
    <SelectField label="Tabla de datos" value={table} change={value=>{setTable(value);setEditor(false);setError("");}} options={tableNames.map(key=>[key,labels[key]??key])}/>
    <p>{tables[table].length} registros</p><button className="button subtle" onClick={()=>{setJson(JSON.stringify(tables[table],null,2));setEditor(true);setError("");}}>Editar tabla</button>
    {editor&&<form onSubmit={e=>{e.preventDefault();try {const next=parseBackup(privateBackup({...tables,[table]:JSON.parse(json)}));apply(()=>next,"Antes de editar una tabla");setEditor(false);setError("");}catch(issue){setError(issue.message);}}}>
      <label>Registros de la tabla (JSON)<textarea className="code" value={json} onChange={e=>setJson(e.target.value)}/></label>
      <div className="button-row"><button className="button" type="submit">Guardar tabla</button><button type="button" className="button subtle" onClick={()=>setEditor(false)}>Cancelar</button></div>
    </form>}{error&&<p className="error" role="alert">{error}</p>}</section></div>;
}

createRoot(document.getElementById("app")).render(<Workspace/>);
