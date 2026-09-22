// Browser-decoded presentation frames, not a claim of original-frame indexing.
import { clamp } from './schema'
export const formatVideoTime = value => {
    const ms=Math.max(0,Math.round((Number(value)||0)*1000)),s=Math.floor(ms/1000)
    return `${String(Math.floor(s/3600)).padStart(2,'0')}:${String(Math.floor(s/60)%60).padStart(2,'0')}:${String(s%60).padStart(2,'0')}.${String(ms%1000).padStart(3,'0')}`
}
export function captureCanvas(video) {
    if(!video||video.readyState<2||!video.videoWidth||!video.videoHeight)throw new Error('视频画面尚未就绪')
    const ratio=Math.min(1,4096/Math.max(video.videoWidth,video.videoHeight),Math.sqrt(16e6/(video.videoWidth*video.videoHeight)))
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(video.videoWidth*ratio));canvas.height=Math.max(1,Math.round(video.videoHeight*ratio))
    const ctx=canvas.getContext('2d');if(!ctx)throw new Error('无法创建画面缓存')
    ctx.drawImage(video,0,0,canvas.width,canvas.height);return canvas
}
export function asBlob(canvas,format='png') {return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('画面编码失败')),format==='jpeg'?'image/jpeg':'image/png',.94))}
export async function imageCanvas(url) {
    const image=new Image();image.src=url
    await image.decode()
    const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;canvas.getContext('2d').drawImage(image,0,0);return canvas
}
function waitFor(element,event,signal,timeout=12000) {
    return new Promise((resolve,reject)=>{
        if(signal?.aborted){reject(new DOMException('已取消','AbortError'));return}
        let timer
        const clean=()=>{window.clearTimeout(timer);element.removeEventListener(event,done);element.removeEventListener('error',error);signal?.removeEventListener('abort',abort)}
        const done=()=>{clean();resolve()},error=()=>{clean();reject(new Error('视频解码失败'))},abort=()=>{clean();reject(new DOMException('已取消','AbortError'))}
        element.addEventListener(event,done,{once:true});element.addEventListener('error',error,{once:true});signal?.addEventListener('abort',abort,{once:true});timer=window.setTimeout(()=>{clean();reject(new Error('视频定位超时'))},timeout)
    })
}
export async function makeContactSheet(source,{start,end,count,signal,onProgress=()=>{}}) {
    if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||![3,6,9,12].includes(count))throw new Error('请选择有效的时间范围和画面数量')
    const sampler=document.createElement('video');sampler.muted=true;sampler.preload='auto';sampler.playsInline=true
    Object.assign(sampler.style,{position:'fixed',left:'-100px',top:'0',width:'1px',height:'1px',opacity:'0',pointerEvents:'none'})
    document.body.appendChild(sampler)
    try{
        const loaded=waitFor(sampler,'loadeddata',signal);sampler.src=source;sampler.load();await loaded
        if(!Number.isFinite(sampler.duration)||end>sampler.duration+.1)throw new Error('抽样范围超出视频时长')
        const columns=count===12?4:3,rows=Math.ceil(count/columns),tileW=480,tileH=Math.round(tileW*sampler.videoHeight/sampler.videoWidth),labelH=34,gap=16
        const cappedH=Math.min(tileH,720),sheet=document.createElement('canvas');sheet.width=columns*tileW+(columns+1)*gap;sheet.height=rows*(cappedH+labelH)+(rows+1)*gap
        const ctx=sheet.getContext('2d');ctx.fillStyle='#211b29';ctx.fillRect(0,0,sheet.width,sheet.height)
        for(let i=0;i<count;i++){
            if(signal?.aborted)throw new DOMException('已取消','AbortError')
            const target=clamp(start+(end-start)*i/(count-1),0,Math.max(0,sampler.duration-.01))
            if(Math.abs(sampler.currentTime-target)>.0005){const sought=waitFor(sampler,'seeked',signal);sampler.currentTime=target;await sought}
            if(sampler.readyState<2)await waitFor(sampler,'loadeddata',signal)
            const x=gap+(i%columns)*(tileW+gap),y=gap+Math.floor(i/columns)*(cappedH+labelH+gap)
            const scale=Math.min(tileW/sampler.videoWidth,cappedH/sampler.videoHeight),w=sampler.videoWidth*scale,h=sampler.videoHeight*scale
            ctx.drawImage(sampler,x+(tileW-w)/2,y+(cappedH-h)/2,w,h)
            ctx.fillStyle='#f8eef6';ctx.font='16px sans-serif';ctx.fillText(formatVideoTime(sampler.currentTime),x+8,y+cappedH+23)
            onProgress(i+1,count)
        }
        return sheet
    }finally{sampler.pause();sampler.removeAttribute('src');sampler.load();sampler.remove()}
}
