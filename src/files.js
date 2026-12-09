import {strFromU8, strToU8, unzipSync, zipSync} from "fflate";
import {parse} from "csv-parse/browser/esm/sync";
import {dateLabel, metrics, monthGrid, monthLabel, monthStart, plusMonths, statuses, updatedFormat, validDate, weekdays} from "./core";
import {newAction, recordAction} from "./editor";

export const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const safeEmbedded = value => JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, character => "\\u"+character.charCodeAt(0).toString(16).padStart(4,"0"));

export function viewerFile(snapshot) {
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; form-action 'none'; base-uri 'none'">
<meta name="robots" content="noindex, nofollow"><title>Bloom Visor</title><style>${__BLOOM_CSS__}</style></head>
<body><div id="app"></div><script type="application/json" id="bloom-snapshot">${safeEmbedded(snapshot)}</script><script>${__BLOOM_VIEWER_JS__}</script></body></html>`;
}

const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const mainNS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const officeNS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const packageNS = "http://schemas.openxmlformats.org/package/2006";
function cell(value, address, heading) {
  const format=heading===1?' s="1"':heading===2?' s="2"':"";
  if (typeof value === "number") return `<c r="${address}"${format}><v>${value}</v></c>`;
  return `<c r="${address}" t="inlineStr"${format}><is><t xml:space="preserve">${escapeHTML(String(value??"").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,""))}</t></is></c>`;
}
function sheet(rows, widths, autoFilter, calendar = false) {
  const colName=i=>String.fromCharCode(65+i);
  const items=rows.map((row,index)=>`<row r="${index+1}">${row.map((value,column)=>cell(value,colName(column)+(index+1),index===0||calendar&&row.length===1?1:calendar?2:0)).join("")}</row>`).join("");
  return xml+`<worksheet xmlns="${mainNS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${
    widths.map((width,i)=>`<col min="${i+1}" max="${i+1}" width="${width}" customWidth="1"/>`).join("")}</cols><sheetData>${items}</sheetData>${
    autoFilter?`<autoFilter ref="A1:${colName(rows[0].length-1)}${Math.max(1,rows.length)}"/>`:""}</worksheet>`;
}

export function viewerWorkbook(snapshot) {
  const actionNames = new Map(snapshot.actions.map(row=>[row.id,row.name]));
  const names=["Calendario","Planificación","Indicadores","Resumen"];
  const plans=[["Acción","Fecha prevista","Fecha fin","Año","Mes","Áreas","Territorio","Tipología","Estado"],
    ...snapshot.actions.map(row=>[row.name,row.date ?? "",row.end ?? "",row.year,row.month ?? "",row.areas.join(" · "),row.territory ?? "",row.type,statuses[row.status]])];
  const readings=[["Indicador","Acción","Fecha","Resultado","Unidad"],...snapshot.results.map(row=>[metrics[row.metric][0],actionNames.get(row.action),row.date,row.value,metrics[row.metric][1]])];
  const active=snapshot.actions.filter(row=>row.approved && !["idea","cancelled","unscheduled"].includes(row.status));
  const summary=[["Bloom Visor","Última actualización (Madrid)"],["Publicación",updatedFormat.format(new Date(snapshot.publishedAt))],
    ["Acciones compartidas",snapshot.actions.length],["Plan activo",active.length],["Realizadas",active.filter(row=>row.status==="done").length],
    ...Object.entries(statuses).map(([key,label])=>[label,snapshot.actions.filter(row=>row.status===key).length])];
  const calendarMonths=new Set();
  for (const row of snapshot.actions) {
    if (row.date) {
      for (let month=monthStart(row.date);month<=monthStart(row.end??row.date);month=plusMonths(month,1)) calendarMonths.add(month);
    } else if (row.month) calendarMonths.add(row.year+"-"+String(row.month).padStart(2,"0")+"-01");
  }
  const calendar=[[...weekdays]];
  for (const month of [...calendarMonths].sort()) {
    calendar.push([monthLabel(month)]);
    const grid=monthGrid(month);
    for(let i=0;i<grid.length;i+=7) calendar.push(grid.slice(i,i+7).map(day=>{
      if(!day)return "";
      const names=snapshot.actions.filter(row=>row.date&&row.date<=day&&(row.end??row.date)>=day).map(row=>row.name);
      return [Number(day.slice(8)),...names].join("\n").slice(0,32000);
    }));
    const pending=snapshot.actions.filter(row=>!row.date&&row.month&&month.startsWith(row.year+"-"+String(row.month).padStart(2,"0")));
    for(const row of pending)calendar.push(["Pendiente de fecha",row.name]);
  }
  if(!calendarMonths.size) calendar.push(["No hay acciones con fecha."]);
  const sheets=[sheet(calendar,[27,27,27,27,27,27,27],false,true),sheet(plans,[50,19,19,13,13,35,20,30,26],true),
    sheet(readings,[30,48,18,18,15],true),sheet(summary,[33,39],false)];
  const members={
    "[Content_Types].xml":xml+`<Types xmlns="${packageNS}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${names.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels":xml+`<Relationships xmlns="${packageNS}/relationships"><Relationship Id="rId1" Type="${officeNS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml":xml+`<workbook xmlns="${mainNS}" xmlns:r="${officeNS}"><bookViews><workbookView/></bookViews><sheets>${names.map((name,i)=>`<sheet name="${name}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels":xml+`<Relationships xmlns="${packageNS}/relationships">${names.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${officeNS}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("")}<Relationship Id="rId5" Type="${officeNS}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml":xml+`<styleSheet xmlns="${mainNS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF225B48"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  };
  sheets.forEach((value,i)=>{members[`xl/worksheets/sheet${i+1}.xml`]=value;});
  return zipSync(Object.fromEntries(Object.entries(members).map(([name,value])=>[name,strToU8(value)])));
}

export function presentationFile(name, slides, rowNames) {
  const visible=slides.filter(slide=>!slide.hidden);
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHTML(name)}</title><style>${__BLOOM_CSS__}</style></head>
<body><main class="report"><header class="viewer-header"><strong>Bloom · Marketing Workspace</strong></header><h1>${escapeHTML(name)}</h1>
<nav class="tabs">${visible.map((slide,i)=>`<a href="#slide-${i+1}">${escapeHTML(slide.title || "Diapositiva "+(i+1))}</a>`).join("")}</nav>
${visible.map((slide,i)=>`<article class="panel report-slide" id="slide-${i+1}"><h2>${escapeHTML(slide.title)}</h2><p>${escapeHTML(slide.body)}</p>${
  (slide.actionIds??[]).filter(id=>rowNames.has(id)).map(id=>{const action=rowNames.get(id);return `<p><strong>${escapeHTML(action.name)}</strong> · ${escapeHTML(dateLabel(action))}</p>`;}).join("")
}</article>`).join("")}</main></body></html>`;
}

function xmlDocument(zip,path) {
  if (!zip[path]) throw new Error("No se encontró la hoja de cálculo.");
  const text=strFromU8(zip[path]);
  if (/<!DOCTYPE/i.test(text)) throw new Error("El archivo contiene XML no admitido.");
  const document=new DOMParser().parseFromString(text,"application/xml");
  if (document.querySelector("parsererror")) throw new Error("La hoja contiene XML no válido.");
  return document;
}
function columnIndex(reference) {
  return [...reference.match(/^[A-Z]+/)?.[0] ?? ""].reduce((total,letter)=>total*26+letter.charCodeAt(0)-64,0)-1;
}
function readXlsx(bytes) {
  let total=0;
  const zip=unzipSync(bytes,{filter:entry=>{
    if (!/^xl\/(sharedStrings\.xml|workbook\.xml|_rels\/workbook\.xml\.rels|worksheets\/[A-Za-z0-9._-]+\.xml)$/.test(entry.name)) return false;
    total+=entry.originalSize;
    if (total>8_000_000) throw new Error("La hoja supera el límite de importación.");
    return true;
  }});
  const sheets=[...xmlDocument(zip,"xl/workbook.xml").getElementsByTagNameNS("*","sheet")];
  const links=[...xmlDocument(zip,"xl/_rels/workbook.xml.rels").getElementsByTagNameNS("*","Relationship")];
  const strings=zip["xl/sharedStrings.xml"] ? [...xmlDocument(zip,"xl/sharedStrings.xml").getElementsByTagNameNS("*","si")]
    .map(node=>[...node.getElementsByTagNameNS("*","t")].map(text=>text.textContent).join("")):[];
  return sheets.map(sheet=>{
    const ref=sheet.getAttributeNS(officeNS,"id") ?? sheet.getAttribute("r:id");
    const path=links.find(link=>link.getAttribute("Id")===ref)?.getAttribute("Target");
    if (!path) throw new Error("No se pudo identificar una hoja.");
    const doc=xmlDocument(zip,path.startsWith("/")?path.slice(1):"xl/"+path);
    const rows=[...doc.getElementsByTagNameNS("*","row")].slice(0,502).map(node=>{
      const row=[];
      for (const cell of node.getElementsByTagNameNS("*","c")) {
        const col=columnIndex(cell.getAttribute("r")??"");
        if (col<0 || col>=100 || cell.getElementsByTagNameNS("*","f").length) continue;
        const raw=cell.getElementsByTagNameNS("*","v")[0]?.textContent ?? "";
        const type=cell.getAttribute("t");
        row[col]=type==="s"?strings[Number(raw)]??"":type==="inlineStr"?[...cell.getElementsByTagNameNS("*","t")].map(text=>text.textContent).join(""):raw;
      }
      return row;
    });
    return {name:sheet.getAttribute("name"),rows};
  });
}
export async function readPlanningFile(file) {
  if (file.size>2_000_000) throw new Error("Selecciona un archivo de hasta 2 MB.");
  if (/\.xlsx$/i.test(file.name)) return readXlsx(new Uint8Array(await file.arrayBuffer()));
  if (!/\.csv$/i.test(file.name)) throw new Error("Selecciona un archivo CSV o XLSX.");
  const text=await file.text();
  const firstLine=text.split(/\r?\n/,1)[0];
  const delimiter=firstLine.includes(";")?";":",";
  return [{name:"CSV",rows:parse(text,{bom:true,skip_empty_lines:true,relax_column_count:true,delimiter,to:502,max_record_size:50000})}];
}

export function asDate(value) {
  const text=String(value??"").trim();
  if (validDate(text)) return text;
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(text)) {
    const [day,month,year]=text.split("/");
    const iso=year+"-"+month.padStart(2,"0")+"-"+day.padStart(2,"0");
    return validDate(iso)?iso:null;
  }
  if (/^\d{4,5}$/.test(text)) {
    const iso=new Date(Date.UTC(1899,11,30)+Number(text)*86400000).toISOString().slice(0,10);
    return validDate(iso)?iso:null;
  }
  return null;
}

export function importAction(tables,source,year,actionId) {
  const row=newAction(source.date || year+"-01-01",source.date?"day":"none",source.date?Number(source.date.slice(0,4)):year);
  if (actionId) row.id=actionId;
  const type=tables.action_types.find(item=>item.name.toLocaleLowerCase("es")===source.type.toLocaleLowerCase("es"));
  const area=tables.areas.find(item=>item.name.toLocaleLowerCase("es")===source.area.toLocaleLowerCase("es"));
  return recordAction(tables,{...row,name:source.name,territory:source.territory||null,type_id:type?.id??null,
    description:source.description||null},{areas:area?[area.id]:[],subareas:[]},"Acción importada");
}
