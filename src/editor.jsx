import React, {useRef, useState} from "react";
import {Bold, Italic, Underline, List, Archive, Copy, Trash2, Plus, CalendarDays} from "lucide-react";
import {actionRichHtml, richPrefix, sanitizeActionMarkup} from "./action-rich-text";
import {adjustedMonth, dateLabel, fmtDate, madridToday, monthNames, plusDays, statuses, territories, uid, upsert, validDate} from "./core";
import {Empty, Modal} from "./display";

export function TextField({label, value, change, type="text", ...rest}) {
  return <label>{label}<input type={type} value={value ?? ""} onChange={e=>change(e.target.value)} {...rest}/></label>;
}
export function TextArea({label,value,change}) {
  return <label>{label}<textarea value={value ?? ""} onChange={e=>change(e.target.value)}/></label>;
}
export function SelectField({label,value,change,options, empty}) {
  return <label>{label}<select aria-label={label} value={value ?? ""} onChange={e=>change(e.target.value)}>
    {empty && <option value="">{empty}</option>}
    {options.map(option=>Array.isArray(option)?<option key={option[0]} value={option[0]}>{option[1]}</option>:<option key={option}>{option}</option>)}
  </select></label>;
}

function RichField({value, change}) {
  const box=useRef(null);
  const initial=useRef(actionRichHtml(value ?? ""));
  function update() {
    const {html}=sanitizeActionMarkup(box.current.innerHTML);
    change(html ? richPrefix+html : null);
  }
  return <div className="rich-field"><span id="description-label">Descripción privada</span>
    <div className="rich-tools" aria-label="Formato">
      {[[Bold,"bold","Negrita"],[Italic,"italic","Cursiva"],[Underline,"underline","Subrayado"],[List,"insertUnorderedList","Lista"]].map(([Icon,command,label])=>
        <button type="button" className="icon-button" key={command} aria-label={label} title={label} onMouseDown={e=>e.preventDefault()} onClick={()=>{
          box.current.focus();
          document.execCommand(command);
          update();
        }}><Icon size={16}/></button>)}</div>
    <div ref={box} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-labelledby="description-label"
      tabIndex={0} dangerouslySetInnerHTML={{__html:initial.current}} onInput={update}
      onPaste={e=>{ e.preventDefault();document.execCommand("insertText",false,e.clipboardData.getData("text/plain")); }}/>
  </div>;
}

export function newAction(day=madridToday(), precision="none", year=Number(day.slice(0,4))) {
  return {id:uid(), name:"", work_year:year, planning_precision:precision, planned_month:precision==="none"?null:Number(day.slice(5,7)),
    planned_date:precision==="day"?day:null, status:"planned", approved:true, visibility:"private", created_at:new Date().toISOString(), revision:1};
}

const touchAction = row => ({...row,updated_at:new Date().toISOString(),revision:(row.revision??0)+1});

function appendHistory(tables,id,event) {
  return [...tables.planning_events,{id:uid(),action_id:id,event,created_at:new Date().toISOString()}];
}

export function recordAction(tables, row, links, event) {
  const areas = new Set(links.areas);
  const subareas = new Set(links.subareas);
  return {...tables, actions:upsert(tables.actions,touchAction(row)),
    action_areas:[...tables.action_areas.filter(link=>link.action_id!==row.id),...links.areas.map(areaId=>({
      action_id:row.id,area_id:areaId,whole_area:!tables.subareas.some(sub=>sub.area_id===areaId && subareas.has(sub.id)),
    }))],
    action_subareas:[...tables.action_subareas.filter(link=>link.action_id!==row.id),...tables.subareas
      .filter(sub=>subareas.has(sub.id) && areas.has(sub.area_id)).map(sub=>({action_id:row.id,area_id:sub.area_id,subarea_id:sub.id}))],
    planning_events:event?appendHistory(tables,row.id,event):tables.planning_events,
  };
}

export function moveAction(tables,id,day) {
  const row=tables.actions.find(item=>item.id===id);
  if (!row || row.archived_at || !validDate(day)) return tables;
  const old=row.planned_date && Date.parse(row.planned_date);
  const shift=old ? Math.round((Date.parse(day)-old)/86400000) : 0;
  const end=row.planned_end && old ? plusDays(row.planned_end,shift) : null;
  const changed=touchAction({...row, planned_date:day, planned_end:end, planning_precision:"day", work_year:Number(day.slice(0,4)), planned_month:Number(day.slice(5,7))});
  return {...tables,actions:upsert(tables.actions,changed),planning_events:appendHistory(tables,id,"Planificación actualizada")};
}

function removeAction(tables,id) {
  const indicatorIds=new Set(tables.action_indicators.filter(row=>row.action_id===id).map(row=>row.id));
  const childNames=["action_areas","action_subareas","action_tags","planning_events","planning_import_rows","action_indicators","action_objectives","measurement_flags","results","local_results","action_references","comments","documents"];
  return {...tables,...Object.fromEntries(childNames.map(name=>[name,tables[name].filter(row=>row.action_id!==id)])),
    actions:tables.actions.filter(row=>row.id!==id), action_relations:tables.action_relations.filter(row=>row.action_id!==id && row.related_id!==id),
    indicator_readings:tables.indicator_readings.filter(row=>!indicatorIds.has(row.indicator_id)),
    tasks:tables.tasks.map(task=>({...task,action_id:task.action_id===id?null:task.action_id,related_action:task.related_action===id?null:task.related_action})),
  };
}

export function ActionEditor({initial, tables, apply, close, open, initialTab}) {
  const existing=tables.actions.some(row=>row.id===initial.id);
  const [form,setForm]=useState(initial);
  const [tab,setTab]=useState(initialTab ?? "Información general");
  const [errors,setErrors]=useState("");
  const [periods,setPeriods]=useState(3);
  const [links,setLinks]=useState({
    areas:tables.action_areas.filter(row=>row.action_id===initial.id).map(row=>row.area_id),
    subareas:tables.action_subareas.filter(row=>row.action_id===initial.id).map(row=>row.subarea_id),
  });
  const active=existing?tables.actions.find(row=>row.id===initial.id) : null;
  function valid(row) {
    if (!row.name.trim()) return "Escribe un nombre.";
    if (!Number.isInteger(row.work_year) || row.work_year<2000 || row.work_year>2200) return "Selecciona un año entre 2000 y 2200.";
    if (row.planning_precision==="day" && !validDate(row.planned_date ?? "")) return "Selecciona una fecha de inicio válida.";
    if (row.planning_precision==="month" && !row.planned_month) return "Selecciona un mes.";
    if (row.planned_end && (!validDate(row.planned_end) || row.planned_end<row.planned_date)) return "La fecha de fin debe ser igual o posterior al inicio.";
    return "";
  }
  function save(row, nextLinks=links, event) {
    const message=valid(row);
    setErrors(message);
    if (message) return false;
    apply(state=>recordAction(state,row,nextLinks,event));
    return true;
  }
  function update(key,value) {
    const next={...form,[key]:value};
    if (key==="planning_precision") {
      if (value==="none") next.planned_month=null;
      if (value!=="day") {next.planned_date=null;next.planned_end=null;}
    }
    if (key==="planned_date" && validDate(value)) {
      next.work_year=Number(value.slice(0,4));
      next.planned_month=Number(value.slice(5,7));
    }
    setForm(next);
    if (existing) save(next);
  }
  function changeLinks(next) {
    setLinks(next);
    if (existing) save(form,next);
  }
  const opts = values=>values.map(row=>[row.id,row.name]);
  const tasks=tables.tasks.filter(row=>row.action_id===form.id);
  const [task,setTask]=useState(null);
  function addSeries() {
    if (form.series_id || !form.planned_date || periods<2 || periods>60) return;
    if (!confirm(`Crear una serie mensual de ${periods} acciones, incluida la actual`)) return;
    const series=uid();
    const length=form.planned_end?Math.round((Date.parse(form.planned_end)-Date.parse(form.planned_date))/86400000):null;
    apply(state=>{
      let working=recordAction(state,{...form,series_id:series,occurrence_date:form.planned_date},links,"Serie mensual creada");
      working={...working,action_series:[...working.action_series,{id:series,rule:{frequency:"monthly",count:periods}}]};
      for (let i=1;i<periods;i++) {
        const date=adjustedMonth(form.planned_date,i);
        working=recordAction(working,{...form,id:uid(),series_id:series,occurrence_date:date,planned_date:date,
          planned_end:length===null?null:plusDays(date,length),work_year:Number(date.slice(0,4)),planned_month:Number(date.slice(5,7)),
          budget_actual:null, execution_date:null, completion_date:null, status:"planned", revision:0},links,"Acción creada en una serie");
      }
      return working;
    });
    setForm({...form,series_id:series});
  }
  return <Modal title={existing ? (form.name || "Editar acción") : "Nueva acción"} close={()=>{ if (!errors || confirm("Cerrar y conservar el último estado válido")) close(); }}>
    {existing && <nav className="tabs" aria-label="Ficha de acción">{["Información general","Tareas","Documentación","Comentarios e historial"].map(label=>
      <button key={label} aria-current={label===tab?"page":undefined} onClick={()=>setTab(label)}>{label}</button>)}</nav>}
    {tab==="Información general" && <form onSubmit={e=>{e.preventDefault();if(save(form,links,existing?undefined:"Acción creada")&&!existing) close();}}>
      <div className="fields">
        <TextField label="Nombre de la acción" value={form.name} change={value=>update("name",value)} required maxLength={200}/>
        <SelectField label="Tipología" value={form.type_id} change={value=>update("type_id",value||null)} options={opts(tables.action_types)} empty="Sin tipología"/>
        <SelectField label="Estado" value={form.status} change={value=>update("status",value)} options={Object.entries(statuses)}/>
        <SelectField label="Territorio" value={form.territory} change={value=>update("territory",value||null)} options={territories} empty="Sin asignar"/>
        <SelectField label="Planificación" value={form.planning_precision} change={value=>update("planning_precision",value)} options={[["none","Sin fecha"],["month","Solo mes"],["day","Fecha concreta"]]}/>
        {form.planning_precision!=="day" && <TextField label="Año de trabajo" type="number" min={2000} max={2200} value={form.work_year} change={value=>update("work_year",Number(value))}/>}
        {form.planning_precision==="month" && <SelectField label="Mes previsto" value={form.planned_month} change={value=>update("planned_month",Number(value)||null)} options={monthNames.map((name,i)=>[i+1,name])} empty="Elige un mes"/>}
        {form.planning_precision==="day" && <><TextField label="Fecha prevista" type="date" value={form.planned_date} change={value=>update("planned_date",value||null)}/>
          <TextField label="Fecha de fin prevista" type="date" value={form.planned_end} change={value=>update("planned_end",value||null)}/></>}
        <TextField label="Fecha de ejecución" type="date" value={form.execution_date} change={value=>update("execution_date",value||null)}/>
        <TextField label="Responsable principal" value={form.lead_name} change={value=>update("lead_name",value)}/>
        <SelectField label="Prioridad" value={form.priority} change={value=>update("priority",value||null)} options={[["low","Baja"],["medium","Media"],["high","Alta"],["urgent","Urgente"]]} empty="Sin prioridad"/>
        <label className="check"><input type="checkbox" checked={Boolean(form.approved)} onChange={e=>update("approved",e.target.checked)}/> Incluir en el plan aprobado</label>
      </div>
      <fieldset><legend>Áreas y subáreas</legend><div className="fields">
        {tables.areas.map(area=><div key={area.id} className={"area-check "+(area.color==="lavender"?"lavender":"jade")}>
          <label className="check"><input type="checkbox" checked={links.areas.includes(area.id)} onChange={e=>changeLinks({...links,
            areas:e.target.checked?[...links.areas,area.id]:links.areas.filter(id=>id!==area.id),
            subareas:e.target.checked?links.subareas:links.subareas.filter(id=>!tables.subareas.some(sub=>sub.id===id && sub.area_id===area.id)),
          })}/> {area.name}</label>
          {links.areas.includes(area.id) && tables.subareas.filter(sub=>sub.area_id===area.id).map(sub=><label key={sub.id} className="check subordinate">
            <input type="checkbox" checked={links.subareas.includes(sub.id)} onChange={e=>changeLinks({...links,
              subareas:e.target.checked?[...links.subareas,sub.id]:links.subareas.filter(id=>id!==sub.id),
            })}/> {sub.name}</label>)}</div>)}
      </div></fieldset>
      <details className="form-section" open><summary>Detalles de la acción</summary><RichField value={form.description} change={value=>update("description",value)}/>
        <div className="fields">{[["Objetivo de la acción","objective"],["Público objetivo","audience"],["Personas involucradas","people"],["Notas internas","common_notes"],["Motivo del bloqueo","blocking_reason"],["Notas de bloqueo","blocking_notes"]].map(([label,key])=>
          <TextArea key={key} label={label} value={form[key]} change={value=>update(key,value)}/>)}</div>
        <div className="fields">{[["Presupuesto previsto (€)","budget_plan"],["Fondos de co-marketing (€)","comarketing_funds"],["Presupuesto real (€)","budget_actual"]].map(([label,key])=>
          <TextField key={key} label={label} type="number" min={0} step="0.01" value={form[key]} change={value=>update(key,value===""?null:Number(value))}/>)}</div>
      </details>
      {errors && <p className="error" role="alert">{errors}</p>}
      <div className="button-row"><button className="button" type="submit">{existing?"Guardar ahora":"Crear acción"}</button>
      {active && <><button type="button" className="button subtle" onClick={()=>{
        const copy={...form,id:uid(),name:form.name+" (copia)",series_id:null,occurrence_date:null,budget_actual:null,completion_date:null,execution_date:null,archived_at:null,status:"planned",revision:0};
        apply(state=>recordAction(state,copy,links,"Acción duplicada"));open(copy);
      }}><Copy size={16}/> Duplicar</button>
      <button type="button" className="button subtle" onClick={()=>{const row={...form,archived_at:active.archived_at?null:new Date().toISOString()};if(save(row,links,active.archived_at?"Acción recuperada":"Acción archivada"))setForm(row);}}><Archive size={16}/> {active.archived_at?"Recuperar":"Archivar"}</button>
      <button type="button" className="button danger" onClick={()=>{if(confirm("Eliminar definitivamente esta acción. Sus tareas quedan como independientes.")){apply(state=>removeAction(state,form.id),"Antes de eliminar una acción");close();}}}><Trash2 size={16}/> Eliminar</button></>}</div>
      {existing && form.planned_date && !form.series_id && <details className="form-section"><summary>Crear serie mensual</summary>
        <TextField label="Número total de ocurrencias" type="number" value={periods} min={2} max={60} change={value=>setPeriods(Number(value))}/>
        <button type="button" className="button subtle" onClick={addSeries}><CalendarDays size={16}/> Crear serie</button>
      </details>}
    </form>}
    {existing && tab==="Tareas" && <><TaskTable tasks={tasks} onOpen={setTask}/>
      <div className="button-row"><button className="button" onClick={()=>setTask({id:uid(),action_id:form.id,status:"pending",phase:"before",name:""})}><Plus size={16}/> Añadir tarea</button>
      {tables.task_templates.length>0 && <button className="button subtle" onClick={()=>{
        const template=tables.task_templates.find(row=>row.type_id===form.type_id && row.active && row.is_default) ?? tables.task_templates.find(row=>row.type_id===form.type_id && row.active);
        if (!template) {alert("No hay una plantilla activa para esta tipología.");return;}
        if (!confirm("Añadir las tareas de la plantilla «"+template.name+"»")) return;
        apply(state=>({...state,tasks:[...state.tasks,...state.task_template_items.filter(row=>row.template_id===template.id).map(row=>({
          ...row,id:uid(),action_id:form.id,status:"pending",pos:row.position,due_date:form.planned_date && Number.isInteger(row.relative_days)?plusDays(row.phase==="after"?(form.planned_end??form.planned_date):form.planned_date,row.relative_days):null,
        }))]}));
      }}>Añadir checklist de la tipología</button>}</div></>}
    {existing && tab==="Documentación" && <ActionLinks id={form.id} tables={tables} apply={apply}/>}
    {existing && tab==="Comentarios e historial" && <ActionNotes id={form.id} tables={tables} apply={apply}/>}
    {task && <TaskEditor key={task.id} initial={task} tables={tables} apply={apply} close={()=>setTask(null)}/>}
  </Modal>;
}

function ActionLinks({id,tables,apply}) {
  const [name,setName]=useState("");
  const [url,setUrl]=useState("");
  const docs=tables.documents.filter(row=>row.action_id===id);
  const safeLink=raw=>{try {const link=new URL(raw);return ["https:","http:"].includes(link.protocol) && !link.username && !link.password ? link.href : null;} catch{return null;}};
  return <section><h3>Documentación privada</h3>
    <ul className="records">{docs.map(row=><li key={row.id}><strong>{row.name}</strong>{safeLink(row.url) && <a href={safeLink(row.url)} target="_blank" rel="noreferrer">Abrir enlace</a>}
      <button className="button danger" onClick={()=>{if(confirm("Quitar este enlace"))apply(state=>({...state,documents:state.documents.filter(item=>item.id!==row.id)}));}}>Quitar</button></li>)}</ul>
    <form onSubmit={e=>{e.preventDefault();const link=safeLink(url);if(!link){alert("Usa una dirección HTTP o HTTPS.");return;}apply(state=>({...state,documents:[...state.documents,{id:uid(),action_id:id,name,url:link}]}));setName("");setUrl("");}}>
      <div className="fields"><TextField label="Nombre del enlace" value={name} change={setName} required/><TextField type="url" label="URL" value={url} change={setUrl} required/></div>
      <button className="button" type="submit">Añadir enlace</button>
    </form></section>;
}

function ActionNotes({id,tables,apply}) {
  const [body,setBody]=useState("");
  return <section><h3>Comentarios privados</h3><ul className="records">{tables.comments.filter(row=>row.action_id===id).map(row=><li key={row.id}>{row.body}</li>)}</ul>
    <form onSubmit={e=>{e.preventDefault();if(!body.trim())return;apply(state=>({...state,comments:[...state.comments,{id:uid(),action_id:id,body,created_at:new Date().toISOString()}]}));setBody("");}}>
      <TextArea label="Nuevo comentario" value={body} change={setBody}/><button className="button" type="submit">Añadir comentario</button></form>
    <h3>Historial de la acción</h3><ul className="records">{tables.planning_events.filter(row=>row.action_id===id).slice().reverse().map(row=>
      <li key={row.id}><time>{row.created_at ? fmtDate(row.created_at.slice(0,10)) : ""}</time>{typeof row.event==="string"?row.event:JSON.stringify(row.event)}</li>)}</ul>
  </section>;
}

const taskStatuses={pending:"Pendiente",active:"En curso",waiting:"Pendiente de otra persona",validation:"Pendiente de validación",blocked:"Bloqueada",done:"Completada"};
const phases={before:"Preparación",after:"Seguimiento posterior",independent:"Independiente"};

export function TaskTable({tasks,onOpen}) {
  if (!tasks.length) return <Empty>No hay tareas.</Empty>;
  return <div className="table-scroll"><table><thead><tr><th>Tarea</th><th>Fecha límite</th><th>Fase</th><th>Estado</th></tr></thead>
  <tbody>{tasks.map(row=><tr key={row.id}><th><button className="text-button" onClick={()=>onOpen(row)}>{row.name}</button></th>
    <td>{row.due_date?fmtDate(row.due_date):"—"}</td><td>{phases[row.phase]??row.phase}</td><td>{taskStatuses[row.status]??row.status}</td></tr>)}</tbody></table></div>;
}

export function TaskEditor({initial,tables,apply,close}) {
  const [row,setRow]=useState(initial);
  const existing=tables.tasks.some(task=>task.id===initial.id);
  function persist(next) {
    if (!next.name.trim()) return false;
    apply(state=>({...state,tasks:upsert(state.tasks,{...next,revision:(next.revision??0)+1})}));
    return true;
  }
  function set(key,value) {
    const next={...row,[key]:value};
    if (key==="status") next.completed_at=value==="done"?(row.completed_at??new Date().toISOString()):null;
    if (key==="action_id"&&!value) next.phase="independent";
    setRow(next);
    if (existing) persist(next);
  }
  return <Modal title={existing?row.name:"Nueva tarea"} close={close}><form onSubmit={e=>{e.preventDefault();if(persist(row))close();}}>
    <div className="fields"><TextField label="Nombre de la tarea" value={row.name} change={value=>set("name",value)} required/>
      <SelectField label="Acción vinculada" value={row.action_id} change={value=>set("action_id",value||null)}
        options={tables.actions.map(action=>[action.id,action.name])} empty="Independiente"/>
      <SelectField label="Estado de tarea" value={row.status} change={value=>set("status",value)} options={Object.entries(taskStatuses)}/>
      <SelectField label="Fase" value={row.phase} change={value=>set("phase",value)} options={Object.entries(phases)}/>
      <TextField label="Fecha límite" type="date" value={row.due_date} change={value=>set("due_date",value||null)}/>
      <TextField label="Responsable" value={row.assignee_name} change={value=>set("assignee_name",value)}/>
      <TextField label="Minutos estimados" type="number" min={0} value={row.estimated_minutes} change={value=>set("estimated_minutes",value===""?null:Number(value))}/>
      <TextField label="Minutos dedicados" type="number" min={0} value={row.elapsed_minutes} change={value=>set("elapsed_minutes",value===""?null:Number(value))}/>
      <TextArea label="Descripción de la tarea" value={row.description} change={value=>set("description",value)}/>
      <TextArea label="Motivo del bloqueo" value={row.blocking_reason} change={value=>set("blocking_reason",value)}/></div>
    <div className="button-row"><button className="button" type="submit">{existing?"Guardar ahora":"Crear tarea"}</button>
    {existing&&<button type="button" className="button danger" onClick={()=>{if(confirm("Eliminar esta tarea")){apply(state=>({...state,tasks:state.tasks.filter(item=>item.id!==row.id),
      task_dependencies:state.task_dependencies.filter(link=>link.task_id!==row.id&&link.dependency_id!==row.id)}),"Antes de eliminar una tarea");close();}}}>Eliminar</button>}</div>
  </form></Modal>;
}

export function ActionHeading({row}) {
  return <>{row.name} <small>{dateLabel(row)}</small></>;
}
