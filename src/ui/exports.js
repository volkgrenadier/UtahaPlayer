import { safeName } from './schema'
export async function saveJSON(kind, value, name) {
    if (!window.desktopUI?.saveExport) throw new Error('保存需要桌面文件接口')
    return window.desktopUI.saveExport({kind,json:JSON.stringify(value),name:safeName(name)})
}
export async function saveImage(canvas, format, name) {
    if (!window.desktopUI?.saveExport) throw new Error('保存需要桌面文件接口')
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('无法编码画面')),format==='jpeg'?'image/jpeg':'image/png',.94))
    return window.desktopUI.saveExport({kind:'image',format,name:safeName(name),data:await blob.arrayBuffer()})
}
export async function readJSON(file) {
    if (!file || file.size > 524288) throw new Error('JSON 文件不能超过 512 KB')
    try { return JSON.parse(await file.text()) } catch (_) { throw new Error('JSON 文件格式错误') }
}
