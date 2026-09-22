import React, { useState } from 'react'
import { useNavigate, unstable_usePrompt as usePrompt } from 'react-router-dom'
import PhotoEditor from '../component/Photo/PhotoEditor/PhotoEditor'
import { useUI } from './UIContext'
export default function CapturedImageEditor(){
    const ui=useUI(),navigate=useNavigate(),[dirty,setDirty]=useState(false)
    usePrompt({when:dirty,message:'截图仍有未保存的编辑，离开将放弃修改。是否继续？'})
    const exit=()=>navigate('/video',{state:ui.capture?.returnTo||{}})
    if(!ui.capture)return <main className="Ui_settings"><h1>未选择截图</h1><button type="button" className="Ui_button" onClick={exit}>返回视频</button></main>
    return <div className="Ui_captureEditor"><PhotoEditor selectedImage={ui.capture} allowOverwrite={false} saveImage={payload=>window.desktopUI.saveCaptureEdit(payload)} onDirtyChange={setDirty} onSaved={()=>ui.notify('图片副本已保存')} onExit={exit}/></div>
}
