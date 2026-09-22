import React, { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUI } from './UIContext'
import { COMMANDS, DEFAULTS, validatePreferences, validateShortcuts, keyFromEvent, formatKey } from './schema'
import { readJSON, saveJSON } from './exports'
const tabs=[['appearance','外观与窗口'],['shortcuts','快捷键'],['playback','播放与样式'],['files','文件与导出']]
const scopeName={app:'应用内',playback:'播放',music:'音乐',video:'视频'}
function Row({title,detail,children}){return <div className="Ui_settingRow"><div><strong>{title}</strong>{detail&&<p>{detail}</p>}</div><div className="Ui_settingControl">{children}</div></div>}
export default function Settings(){
    const {preferences:p,patch,notify,ready}=useUI(), navigate=useNavigate()
    const [tab,setTab]=useState('appearance'),[recording,setRecording]=useState(''),[keyError,setKeyError]=useState('')
    const input=useRef(null)
    const change=delta=>patch(delta).catch(()=>{})
    const toggle=(key,label)=><button type="button" role="switch" className="Ui_switch" aria-label={label} aria-checked={p[key]} onClick={()=>change({[key]:!p[key]})}><span /></button>
    const select=(key,label,options)=><select aria-label={label} value={p[key]} onChange={e=>change({[key]:typeof DEFAULTS[key]==='number'?Number(e.target.value):e.target.value})}>{options.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select>
    const record=(e,id)=>{
        if(recording!==id)return
        e.preventDefault();e.stopPropagation()
        if(e.key==='Escape'){setRecording('');setKeyError('');return}
        const key=e.key==='Backspace'?'':keyFromEvent(e)
        if(!key&&e.key!=='Backspace')return
        try{const shortcuts=validateShortcuts({...p.shortcuts,[id]:key});change({shortcuts});setRecording('');setKeyError('')}
        catch(error){setKeyError(error.message)}
    }
    const importPreferences=async e=>{
        try{const value=validatePreferences(await readJSON(e.target.files?.[0]));await patch(value);notify('设置已导入')}
        catch(error){notify(error.message)}finally{e.target.value=''}
    }
    return <main className="Ui_settings">
        <header className="Ui_pageHeader"><h1>设置</h1><button type="button" className="Ui_button" onClick={()=>saveJSON('settings',p,'Utaha-settings').then(result=>{if(!result.canceled)notify('设置已导出')}).catch(error=>notify(error.message))}>导出设置</button></header>
        <div className="Ui_settingsLayout"><nav aria-label="设置分类">{tabs.map(([id,label])=><button type="button" key={id} aria-current={tab===id?'page':undefined} onClick={()=>{setTab(id);setRecording('')}}>{label}</button>)}</nav>
        <section className="Ui_settingsPane" aria-label={tabs.find(t=>t[0]===tab)[1]}><fieldset disabled={!ready}>
            {tab==='appearance'&&<><h2>外观</h2><div className="Ui_themeChoices">{[['light','纸白'],['dark','夜墨'],['system','跟随系统']].map(([value,name])=><button type="button" key={value} className={`Ui_themeChoice ${value}`} aria-pressed={p.theme===value} onClick={()=>change({theme:value})}><span /><strong>{name}</strong></button>)}</div>
                <div className="Ui_settingGroup"><Row title="紧凑布局">{toggle('compact','紧凑布局')}</Row><Row title="减少动态效果" detail="关闭唱片旋转、弹性与装饰动画。">{toggle('reduceMotion','减少动态效果')}</Row><Row title="关闭按钮" detail="最小化不会退出应用或丢弃未保存的编辑。">{select('closeAction','关闭按钮行为',[['close','关闭窗口'],['minimize','最小化']])}</Row></div></>}
            {tab==='shortcuts'&&<><h2>快捷键</h2><p className="Ui_muted">点击按键录入；Esc 取消，Backspace 清除。文字输入与菜单操作优先。</p>{keyError&&<p role="alert" className="Ui_error">{keyError}</p>}<div className="Ui_shortcuts">{COMMANDS.map(c=><div key={c.id}><span>{c.label}</span><small>{scopeName[c.scope]}</small><button type="button" className="Ui_key" data-recording={recording===c.id?'true':undefined} aria-label={`设置快捷键：${c.label}`} onClick={()=>{setRecording(c.id);setKeyError('')}} onKeyDown={e=>record(e,c.id)} onBlur={()=>{if(recording===c.id)setRecording('')}}>{recording===c.id?'请按下组合键…':formatKey(p.shortcuts[c.id])}</button><button type="button" className="Ui_iconButton" aria-label={`重置快捷键：${c.label}`} onClick={()=>{try{change({shortcuts:validateShortcuts({...p.shortcuts,[c.id]:c.key})});setKeyError('')}catch(error){setKeyError(error.message)}}}>↺</button></div>)}</div><button type="button" className="Ui_button" onClick={()=>change({shortcuts:DEFAULTS.shortcuts})}>恢复默认快捷键</button><p className="Ui_muted">快捷键仅在应用内生效，不注册系统全局热键。</p></>}
            {tab==='playback'&&<><h2>播放</h2><div className="Ui_settingGroup"><Row title="视频续播" detail="关闭后，下次切换视频从开头播放。">{toggle('rememberVideo','记住视频播放位置')}</Row><Row title="快速跳转步长">{select('seekSeconds','快速跳转步长',[[5,'5 秒'],[10,'10 秒'],[15,'15 秒'],[30,'30 秒'],[60,'60 秒']])}</Row><Row title="时间步进基准" detail="按 1 / FPS 移动时间，不代表精确原始帧号。">{select('stepFps','时间步进基准',[[24,'24 FPS'],[25,'25 FPS'],[30,'30 FPS'],[50,'50 FPS'],[60,'60 FPS']])}</Row></div><h2>播放器样式</h2><div className="Ui_settingGroup"><Row title="专注播放布局" detail="媒体保持比例；自适应布局充分利用窗口。">{select('layoutFit','布局适配',[['adaptive','自适应窗口'],['contain','保留画布比例']])}</Row><Row title="自定义样式" detail={`${p.layouts.length} 个已保存样式`}><button type="button" className="Ui_button" onClick={()=>navigate('/music/style')}>编辑播放器样式</button></Row><Row title="恢复内置播放器"><button type="button" className="Ui_button" onClick={()=>change({activeLayout:''})}>使用内置样式</button></Row></div></>}
            {tab==='files'&&<><h2>文件与导出</h2><div className="Ui_settingGroup"><Row title="截图格式">{select('screenshotFormat','截图格式',[['png','PNG'],['jpeg','JPEG']])}</Row><Row title="默认文件名">{select('filenameMode','截图文件名',[['title-time','标题 + 时间'],['time','时间']])}</Row><Row title="导出位置" detail="每次保存通过系统对话框选择，不覆盖源媒体。"><span className="Ui_muted">保存时选择</span></Row></div><button type="button" className="Ui_button" onClick={()=>input.current.click()}>导入设置 JSON</button><input ref={input} hidden type="file" accept=".json,application/json" onChange={importPreferences} /><p className="Ui_muted">设置与样式存储在本机；导入时校验版本、字段和快捷键冲突。</p></>}
        </fieldset></section></div>
    </main>
}
