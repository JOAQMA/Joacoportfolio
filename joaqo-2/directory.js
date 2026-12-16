// Only directory labels and existing project identities; no video definitions.
import {projectContent} from './config.js';
const file=project=>({label:projectContent[project].title.en,project});
const folder=(key,label,es,children)=>({key,label,es,children});
export const directory=folder('index','INDEX','ÍNDICE',[
  folder('commercial','COMMERCIAL','COMERCIAL',[
    folder('commercial-long','LONG FORM','FORMATO LARGO',[file(1)]),
    folder('commercial-short','SHORT FORM','FORMATO CORTO',[file(3),file(0)])]),
  folder('gaming','GAMING','VIDEOJUEGOS',[
    folder('gaming-long','LONG FORM','FORMATO LARGO',[file(6)])]),
  folder('podcast','PODCAST','PODCAST',[
    folder('podcast-short','SHORT FORM','FORMATO CORTO',[file(5),file(7),file(4)])]),
  folder('film','FILM','CINE',[file(2)])
]);
export const directoryLabel=(node,language)=>node.children
  ?(language==='es'?(node.es||node.label):node.label)
  :(projectContent[node.project].title[language]||projectContent[node.project].title.en);
export function createDirectory(onProject){
  const expanded=new Set();
  function rows(nodes=directory.children,depth=0,parent=null){return nodes.flatMap(node=>[
    {node,depth,parent,expanded:expanded.has(node.key)},
    ...(node.children&&expanded.has(node.key)?rows(node.children,depth+1,node.key):[])
  ]);}
  return {
    get rows(){return rows();},
    activate(node){if(node.children){if(expanded.has(node.key))expanded.delete(node.key);else expanded.add(node.key);}else onProject(node.project);},
    collapse(node){expanded.delete(node.key);},
    expand(node){if(node.children)expanded.add(node.key);}
  };
}
