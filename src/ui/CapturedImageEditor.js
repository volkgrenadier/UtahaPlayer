import React, { useState } from 'react'
import { useNavigate, unstable_usePrompt as usePrompt } from 'react-router-dom'
import { Art, Button } from './atelier/Controls'
import { useLibrary } from './atelier/Library'
import Icon from './atelier/Icon'
import PhotoEditor from '../component/Photo/PhotoEditor/PhotoEditor'
import { useUI } from './UIContext'
export default function CapturedImageEditor() {
  const ui = useUI(),
    navigate = useNavigate(),
    [dirty, setDirty] = useState(false)
  usePrompt({ when: dirty, message: '截图仍有未保存的编辑，离开将放弃修改。是否继续？' })
  const { summary } = useLibrary(),
    film = (summary.libraries?.video || [])[0]
  const exit = () => navigate('/video', { state: ui.capture?.returnTo || {} })
  if (!ui.capture)
    return (
      <div className="bench-page capture-idle">
        <header className="page-heading">
          <div>
            <h1>截帧精修</h1>
            <p>从视频审片室截取的画面可在此进行无损裁剪与批注导出</p>
          </div>
        </header>
        <section className="unloaded-proof">
          <figure className="capture-source">
            <Art item={film} type="video" />
            <figcaption>
              <Icon name="film" />
              {film?.title || '视频审片室'}
            </figcaption>
          </figure>
          <div>
            <h2>尚未载入截帧画面</h2>
            <p>前往审片室在任意时刻点击「截取当前帧」，即可裁切并导出独立副本。</p>
            <Button kind="btn primary" icon="film" onClick={exit}>
              前往审片放映
            </Button>
          </div>
        </section>
      </div>
    )
  return (
    <>
      <PhotoEditor
        selectedImage={ui.capture}
        allowOverwrite={false}
        saveImage={(payload) => window.desktopUI.saveCaptureEdit(payload)}
        onDirtyChange={setDirty}
        onSaved={() => ui.notify('图片副本已保存')}
        onExit={exit}
      />
    </>
  )
}
