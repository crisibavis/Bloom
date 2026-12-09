import {parseFragment, type DefaultTreeAdapterTypes} from "parse5";
import {z} from "zod";

export const richPrefix = "bloom-rich:v1\n";
const maxMarkup = 120_000;
const elements = new Set(["p","br","div","strong","em","u","s","ul","ol","li","a"]);
const blocked = new Set(["script","style","iframe","object","template","noscript"]);
const aliases:Record<string,string> = {b:"strong",i:"em",strike:"s",del:"s"};
const escape = (text:string) => text.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");

export function richLink(value:string) {
  const clean=value.trim();
  try {
    const url=new URL(clean);
    return ["https:","http:"].includes(url.protocol) && !url.username && !url.password ? clean : null;
  } catch {return null;}
}

export function sanitizeActionMarkup(markup:string) {
  const fragment=parseFragment(markup);
  const output:string[]=[];
  let length=0;
  let nonEmpty=false;

  function visit(node:DefaultTreeAdapterTypes.ChildNode, depth:number) {
    if (depth>64) return;
    if ("value" in node && node.nodeName==="#text") {
      output.push(escape(node.value));
      length+=node.value.length;
      nonEmpty ||= Boolean(node.value.trim());
      return;
    }
    if (!("tagName" in node) || node.namespaceURI!=="http://www.w3.org/1999/xhtml" || blocked.has(node.tagName)) return;
    const name=Object.hasOwn(aliases,node.tagName)?aliases[node.tagName]:node.tagName;
    if (name==="br") {output.push("<br>");length++;return;}
    const href=name==="a"?richLink(node.attrs.find(attr=>attr.name==="href")?.value??""):null;
    const style=node.attrs.find(attr=>attr.name==="style")?.value??"";
    const formatting=name==="span"?[
      /(?:^|;)\s*font-weight\s*:\s*(?:bold|[6-9]00)\s*(?:;|$)/i.test(style)?"strong":"",
      /(?:^|;)\s*font-style\s*:\s*italic\s*(?:;|$)/i.test(style)?"em":"",
      /(?:^|;)\s*text-decoration(?:-line)?\s*:[^;]*\bunderline\b/i.test(style)?"u":"",
      /(?:^|;)\s*text-decoration(?:-line)?\s*:[^;]*\bline-through\b/i.test(style)?"s":"",
    ].filter(Boolean):[];
    const tag=elements.has(name)&&(name!=="a"||href)?name:null;
    if (tag) output.push(href?`<a href="${escape(href)}" rel="noopener noreferrer" target="_blank">`:`<${tag}>`);
    for (const mark of formatting) output.push(`<${mark}>`);
    for (const child of node.childNodes) visit(child,depth+1);
    for (const mark of formatting.reverse()) output.push(`</${mark}>`);
    if (tag) output.push(`</${tag}>`);
  }

  for (const node of fragment.childNodes) visit(node,0);
  return {html:nonEmpty?output.join(""):"",length};
}

export function actionRichHtml(value:string) {
  return value.startsWith(richPrefix)
    ? sanitizeActionMarkup(value.slice(richPrefix.length,richPrefix.length+maxMarkup)).html
    : escape(value).replace(/\r\n?|\n/g,"<br>");
}

export function richActionText(max:number) {
  return z.string().max(maxMarkup).transform((value,ctx)=>{
    if (!value.startsWith(richPrefix)) {
      const plain=value.trim();
      if (plain.length<=max) return plain||null;
    } else {
      const {html,length}=sanitizeActionMarkup(value.slice(richPrefix.length));
      if (length<=max && html.length+richPrefix.length<=maxMarkup) return html?richPrefix+html:null;
    }
    ctx.addIssue({code:"custom",message:`Este campo admite hasta ${max} caracteres de texto.`});
    return z.NEVER;
  }).nullable().default(null);
}
