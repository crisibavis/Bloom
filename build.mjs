import {mkdir, readFile, writeFile} from "node:fs/promises";
import {build} from "esbuild";

const cssData = async (file,mime) => "data:"+mime+";base64,"+(await readFile(new URL("assets/"+file,import.meta.url))).toString("base64");
let css = (await readFile(new URL("src/styles.css",import.meta.url),"utf8"))
  .replace("__DM_WOFF__",await cssData("dm-sans.woff2","font/woff2"))
  .replace("__MANROPE_WOFF__",await cssData("manrope.woff2","font/woff2"));
css = ":root{--flower:url("+await cssData("bloom-flower.webp","image/webp")+")}\n"+css;
const common={bundle:true,minify:true,write:false,platform:"browser",target:"es2022",legalComments:"none",
  logLevel:"warning",jsx:"automatic",supported:{"inline-script":true},define:{"process.env.NODE_ENV":'"production"'}};
const compiledViewer=await build({...common,entryPoints:["src/viewer.jsx"]});
const viewer=compiledViewer.outputFiles[0].text;
const compiledWorkspace=await build({...common,entryPoints:["src/workspace.jsx"],define:{...common.define,
  __BLOOM_VIEWER_JS__:JSON.stringify(viewer),__BLOOM_CSS__:JSON.stringify(css),
}});
const favicon=await cssData("bloom.svg","image/svg+xml");
const html=`<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; form-action 'none'; base-uri 'none'">
<title>Bloom Workspace</title><link rel="icon" href="${favicon}"><style>${css}</style></head>
<body><div id="app"></div><script>${compiledWorkspace.outputFiles[0].text}</script></body></html>`;
await mkdir(new URL("./dist/",import.meta.url),{recursive:true});
await writeFile(new URL("./dist/Bloom-Workspace.html",import.meta.url),html);
console.log("dist/Bloom-Workspace.html");
