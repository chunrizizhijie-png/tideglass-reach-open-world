// Deterministic, dependency-free bridge from authoritative ES sources to a classic script.
// Desktop Chrome disallows static ES module imports on file://; classic relative scripts work.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..","game");
const toID=p=>path.relative(root,p).split(path.sep).join("/");
const modules=new Map(), visiting=new Set();
function lookup(importer,spec){
  if(!/^\.\.?\//.test(spec))throw new Error("Only relative, local game modules allowed: "+spec);
  const resolved=path.resolve(path.dirname(importer),spec);
  if(!resolved.startsWith(root+path.sep))throw new Error("Import outside game/: "+spec);
  return resolved;
}
function bindNames(list, reverse=false){
  return list.split(",").map(n=>n.trim()).filter(Boolean).map(n=>{
    if(!/^\w+(?:\s+as\s+\w+)?$/.test(n))throw new Error("Unsupported import/export name: "+n);
    let [a,b]=n.split(/\s+as\s+/);return b?(reverse?b+": "+a:a+": "+b):a;
  }).join(", ");
}
function compile(full){
  const id=toID(full);if(modules.has(id))return id;if(visiting.has(id))throw new Error("Circular imports at "+id);
  visiting.add(id);
  let text=fs.readFileSync(full,"utf8").replace(/^\uFEFF/,"").replace(/\r\n/g,"\n"), names=[], direct=[], seq=0;
  const dependency=(spec)=>JSON.stringify(compile(lookup(full,spec)));
  text=text.replace(/^([ \t]*)import\s+\{([^}]+)\}\s*from\s*["']([^"']+)["'];?/gm,(_,ws,ls,s)=>ws+"const { "+bindNames(ls)+" } = modules["+dependency(s)+"];");
  text=text.replace(/^([ \t]*)import\s+\*\s+as\s+(\w+)\s+from\s*["']([^"']+)["'];?/gm,(_,ws,n,s)=>ws+"const "+n+" = modules["+dependency(s)+"];");
  text=text.replace(/^([ \t]*)import\s+(\w+)\s+from\s*["']([^"']+)["'];?/gm,(_,ws,n,s)=>ws+"const "+n+" = modules["+dependency(s)+"].default;");
  text=text.replace(/^([ \t]*)import\s*["']([^"']+)["'];?/gm,(_,ws,s)=>ws+"void modules["+dependency(s)+"];");
  text=text.replace(/^([ \t]*)export\s+((?:async\s+)?function|class|const|let|var)\s+(\w+)/gm,(_,ws,kind,n)=>{names.push(n);return ws+kind+" "+n;});
  text=text.replace(/^([ \t]*)export\s*\{([^}]+)\}\s*;/gm,(_,ws,ls)=>{direct.push(bindNames(ls,true));return ws;});
  text=text.replace(/^([ \t]*)export\s+default\s+/gm,(_,ws)=>{const n="__tgDefault"+(seq++);direct.push("default: "+n);return ws+"const "+n+" = ";});
  if(/^\s*(?:import\s+[\w{*"']|export\s+)/m.test(text)||/\bimport\s*\(/.test(text))throw new Error("Unsupported module syntax in "+id+"; extend the generator, do not edit the output.");
  modules.set(id,"modules["+JSON.stringify(id)+"] = (()=>{\n"+text.trimEnd()+"\nreturn {"+[...names,...direct].join(", ")+"};\n})();");
  visiting.delete(id);return id;
}
compile(path.join(root,"src","main.js"));
const readableBundle="// GENERATED from game/src/main.js by tools/build-file-entry.mjs; do not hand edit.\n(()=>{\n\"use strict\";\nconst modules=Object.create(null);\n"+[...modules.values()].join("\n")+"\n})();\n";
/* Conservative offline minification of the generated copy only. Preserve every
 * nonblank line break (ASI), quotes/regex/template contents, and authoritative
 * module sources. For future multiline literals or block comments, fail safe
 * and teach this compactor rather than altering authored semantics. */
function compactGenerated(text) {
  const lines=text.split("\n");
  let out=[];
  for(const rawLine of lines) {
    // Strip single-line block comments (whole-line section banners and
    // trailing notes); authored sources use no /* inside string literals.
    const line = rawLine.replace(/\/\*[^*]*\*\//g, "");
    if(line.trimStart().startsWith("//") || !line.trim()) continue;
    if([...line].filter(ch=>ch.charCodeAt(0)===96).length%2 || /\\$/.test(line) || line.includes("/*")) {
      throw new Error("Generated compact entry requires single-line literals/comments. Extend compactGenerated safely.");
    }
    out.push(line.trim());
  }
  return "// GENERATED compact classic entry; authoritative game/src modules are retained.\n"+out.join("\n")+"\n";
}
const bundle=compactGenerated(readableBundle);
const out=path.join(root,"file-entry.min.js");
if(process.argv.includes("--check")){
  if(!fs.existsSync(out)||fs.readFileSync(out,"utf8").replace(/\r\n/g,"\n")!==bundle){console.error("Stale game/file-entry.min.js; run node tools/build-file-entry.mjs");process.exitCode=1;}
  else console.log("file-entry: up to date ("+modules.size+" modules)");
}else{fs.writeFileSync(out,bundle);console.log("Wrote game/file-entry.min.js from "+modules.size+" local modules");}
