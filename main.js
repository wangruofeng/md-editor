import MarkdownIt from 'markdown-it'
import {createIcons,Feather,SquarePen,Columns2,Eye,FolderOpen,Download,Copy,Heading1,Heading2,Bold,Italic,Strikethrough,Quote,List,ListOrdered,Code,Link,Image,Table,Minus} from 'lucide'
import {tokenizeMarkdown,getMdSyntaxCssVars} from './mdSourceHighlight'
import sample from './sample.md?raw'

const $ = s => document.querySelector(s)
const input = $('textarea'), preview = $('article'), layer = $('pre'), title = $('#name')
const md = new MarkdownIt({linkify:true,html:false})
const key = 'jianmo-v1'
let draft, saved, timer
try { draft = JSON.parse(localStorage.getItem(key)) } catch {}
input.value = draft?.text ?? sample
title.value = draft?.title ?? '山间手记.md'
for(const [prop,value] of Object.entries(getMdSyntaxCssVars('github'))) layer.style.setProperty(prop,value)

function notify(message){
 clearTimeout(timer)
 $('#status').textContent = message
 timer = setTimeout(showStatus,2200)
}
function showStatus(){
 $('#status').textContent = saved ? '已保存到本机' : '未能保存，请下载备份'
}
function store(){
 try {
  localStorage.setItem(key,JSON.stringify({title:title.value,text:input.value}))
  saved = true
 } catch {saved = false}
 showStatus()
}
function scroll(){
 layer.scrollTop = input.scrollTop
 const ratio = input.scrollTop / Math.max(1,input.scrollHeight-input.clientHeight)
 preview.scrollTop = ratio * (preview.scrollHeight-preview.clientHeight)
}
function render(){
 layer.innerHTML = tokenizeMarkdown(input.value) + '\n'
 preview.innerHTML = md.render(input.value)
 $('#count').textContent = input.value.split('\n').length+' 行　 '+[...input.value.replace(/\s/g,'')].length+' 字符'
 scroll()
 store()
}
input.oninput = render
title.oninput = store
input.onscroll = scroll
const narrow = matchMedia('(max-width: 720px)')
function mode(value){
 document.body.dataset.view = value
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===value))
 scroll()
}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>mode(b.dataset.mode))
narrow.onchange = ()=>mode(narrow.matches?'edit':'both')
mode(narrow.matches?'edit':'both')
render()

const tools = [
 ['heading-1','一级标题','# '],['heading-2','二级标题','## '],
 ['bold','加粗','**','**'],['italic','斜体','*','*'],['strikethrough','删除线','~~','~~'],
 ['quote','引用','> '],['list','无序列表','- '],['list-ordered','有序列表','1. '],
 ['code','行内代码','`','`'],['link','链接','[','](https://)'],['image','图片','![','](https://)'],
 ['table','表格','| 列一 | 列二 |\n| --- | --- |\n| 内容 | 内容 |\n','', ''],
 ['minus','分隔线','\n---\n','','']
]
for(const [icon,label,left,right,placeholder='文字'] of tools){
 const button = document.createElement('button')
 button.title = label
 button.innerHTML = '<i data-lucide="'+icon+'"></i>'
 button.onclick = ()=>{
  if(document.body.dataset.view==='read') mode(narrow.matches?'edit':'both')
  input.focus()
  let start = input.selectionStart, end = input.selectionEnd
  const line = right===undefined
  if(line) start = input.value.lastIndexOf('\n',start-1)+1
  const text = input.value.slice(start,end) || placeholder
  const result = line ? text.split('\n').map((s,i)=>(icon==='list-ordered'?i+1+'. ':left)+s).join('\n') : left+text+right
  input.setSelectionRange(start,end)
  if(!document.execCommand('insertText',false,result)){
   input.setRangeText(result,start,end,'end')
   render()
  }
  input.setSelectionRange(start+left.length,start+result.length-(right?.length||0))
 }
 $('#tools').append(button)
}
createIcons({icons:{Feather,SquarePen,Columns2,Eye,FolderOpen,Download,Copy,Heading1,Heading2,Bold,Italic,Strikethrough,Quote,List,ListOrdered,Code,Link,Image,Table,Minus}})
$('#copy').onclick = async ()=>{
 try {await navigator.clipboard.writeText(input.value); notify('源码已复制')}
 catch {notify('复制失败，请手动复制')}
}
$('#save').onclick = ()=>{
 const a = document.createElement('a')
 a.href = URL.createObjectURL(new Blob([input.value],{type:'text/markdown'}))
 a.download = (title.value.trim().replace(/\.(md|markdown|txt)$/i,'') || '未命名')+'.md'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
const file = $('[type=file]')
$('#open').onclick = ()=>file.click()
file.onchange = async ()=>{
 const item = file.files[0]
 file.value = ''
 if(!item || (input.value && input.value!==sample && !confirm('打开文件会替换当前草稿，是否继续？'))) return
 input.value = await item.text()
 title.value = item.name
 render()
}
document.addEventListener('keydown',e=>{
 if(!(e.ctrlKey||e.metaKey)||e.altKey) return
 const k = e.key.toLowerCase()
 const button = k==='s'? $('#save') : e.target===input && ({b:$('#tools button[title=加粗]'),i:$('#tools button[title=斜体]'),k:$('#tools button[title=链接]')})[k]
 if(button){e.preventDefault();button.click()}
})
