/* -------------------- Tabs -------------------- */
document.querySelectorAll('.tab').forEach(tab=>{
  tab.addEventListener('click',()=>{
    document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
    tab.classList.add('active');
    document.querySelectorAll('.tab-content').forEach(c=>c.classList.remove('active'));
    document.getElementById(tab.dataset.tab).classList.add('active');
  });
});

/* -------------------- MERGE PDFs -------------------- */
const mergeDrop=document.getElementById('mergeDrop');
const mergeInput=document.getElementById('mergeInput');
const mergePreview=document.getElementById('mergePreview');
const mergeDownload=document.getElementById('mergeDownload');
let mergeFiles=[];

mergeDrop.addEventListener('click',()=>mergeInput.click());
mergeDrop.addEventListener('dragover',e=>{e.preventDefault(); mergeDrop.classList.add('dragover');});
mergeDrop.addEventListener('dragleave',e=>{e.preventDefault(); mergeDrop.classList.remove('dragover');});
mergeDrop.addEventListener('drop',e=>{e.preventDefault(); mergeDrop.classList.remove('dragover'); handleMergeFiles(e.dataTransfer.files);});
mergeInput.addEventListener('change',()=>handleMergeFiles(mergeInput.files));

function handleMergeFiles(files){
  for(let file of files){
    if(!file.type.startsWith('application/pdf')) continue;
    mergeFiles.push(file);
    previewPDF(file,mergePreview,true);
  }
}

// Drag-and-drop reordering
mergePreview.addEventListener('dragstart', e=>{e.dataTransfer.setData('text/plain', e.target.dataset.index);});
mergePreview.addEventListener('dragover', e=>{e.preventDefault();});
mergePreview.addEventListener('drop', e=>{
  e.preventDefault();
  const draggedIndex=parseInt(e.dataTransfer.getData('text/plain'));
  const targetIndex=parseInt(e.target.dataset.index);
  if(draggedIndex===targetIndex) return;
  const temp=mergeFiles[draggedIndex];
  mergeFiles.splice(draggedIndex,1);
  mergeFiles.splice(targetIndex,0,temp);
  updateMergePreview();
});

function updateMergePreview(){mergePreview.innerHTML=''; mergeFiles.forEach((file,i)=>previewPDF(file,mergePreview,true,i));}

async function previewPDF(file, container,isMerge=false,index=0){
  const reader=new FileReader();
  reader.onload=function(e){
    const typedArray=new Uint8Array(e.target.result);
    pdfjsLib.getDocument(typedArray).promise.then(pdf=>{
      pdf.getPage(1).then(page=>{
        const viewport=page.getViewport({scale:0.5});
        const canvas=document.createElement('canvas');
        canvas.width=viewport.width; canvas.height=viewport.height;
        const ctx=canvas.getContext('2d');
        page.render({canvasContext:ctx,viewport:viewport});
        if(isMerge){canvas.draggable=true; canvas.dataset.index=index;}
        container.appendChild(canvas);
      });
    });
  }
  reader.readAsArrayBuffer(file);
}

document.getElementById('mergeBtn').addEventListener('click', async()=>{
  if(mergeFiles.length===0) return alert('Upload PDFs first!');
  const mergedPdf=await PDFLib.PDFDocument.create();
  for(let file of mergeFiles){
    const arrayBuffer=await file.arrayBuffer();
    const pdf=await PDFLib.PDFDocument.load(arrayBuffer);
    const copiedPages=await mergedPdf.copyPages(pdf,pdf.getPageIndices());
    copiedPages.forEach(p=>mergedPdf.addPage(p));
  }
  const pdfBytes=await mergedPdf.save();
  const blob=new Blob([pdfBytes],{type:'application/pdf'});
  mergeDownload.href=URL.createObjectURL(blob);
  mergeDownload.download='merged.pdf';
  mergeDownload.style.display='block';
});

/* -------------------- SPLIT PDFs -------------------- */
const splitDrop=document.getElementById('splitDrop');
const splitInput=document.getElementById('splitInput');
const splitControls=document.getElementById('splitControls');
const splitDownload=document.getElementById('splitDownload');
let splitFiles=[];

splitDrop.addEventListener('click',()=>splitInput.click());
splitDrop.addEventListener('dragover',e=>{e.preventDefault(); splitDrop.classList.add('dragover');});
splitDrop.addEventListener('dragleave',e=>{e.preventDefault(); splitDrop.classList.remove('dragover');});
splitDrop.addEventListener('drop',e=>{e.preventDefault(); splitDrop.classList.remove('dragover'); handleSplitFiles(e.dataTransfer.files);});
splitInput.addEventListener('change',()=>handleSplitFiles(splitInput.files));

function handleSplitFiles(files){
  for(let file of files){
    if(!file.type.startsWith('application/pdf')) continue;
    splitFiles.push(file);
    const div=document.createElement('div');
    div.innerHTML=`<strong>${file.name}</strong><br>From Page: <input type="number" class="fromPage" min="1" value="1"> To Page: <input type="number" class="toPage" min="1" value="0">`;
    splitControls.appendChild(div);
  }
}

document.getElementById('splitBtn').addEventListener('click', async()=>{
  if(splitFiles.length===0) return alert('Upload PDFs first!');
  const zip=new JSZip();
  for(let i=0;i<splitFiles.length;i++){
    const file=splitFiles[i];
    const from=parseInt(splitControls.children[i].querySelector('.fromPage').value)-1 || 0;
    const to=parseInt(splitControls.children[i].querySelector('.toPage').value) || 0;
    const arrayBuffer=await file.arrayBuffer();
    const pdf=await PDFLib.PDFDocument.load(arrayBuffer);
    const totalPages=pdf.getPageCount();
    const splitPdf=await PDFLib.PDFDocument.create();
    for(let j=from;j<to && j<totalPages;j++){
      const [copiedPage]=await splitPdf.copyPages(pdf,[j]);
      splitPdf.addPage(copiedPage);
    }
    const pdfBytes=await splitPdf.save();
    zip.file(file.name.split('.')[0]+'_split.pdf',pdfBytes);
  }
  const content=await zip.generateAsync({type:'blob'});
  splitDownload.href=URL.createObjectURL(content);
  splitDownload.download='split_pdfs.zip';
  splitDownload.style.display='block';
});