import React, { useEffect, useRef } from 'react'
export default function CascadingMenu({menu,setMenu,items,width,height,onClose}){
    const host=useRef(null)
    useEffect(()=>{
        if(menu.keyboard)host.current?.querySelector(`[data-level="${menu.path.length}"] button:not(:disabled)`)?.focus()
    },[menu.path.length,menu.keyboard])
    const levels=[items];let list=items
    for(const id of menu.path){const item=list.find(x=>x.id===id);if(!item?.children)break;list=item.children;levels.push(list)}
    let left=Math.max(8,Math.min(menu.x,width-232))
    const positions=levels.map((_,index)=>{if(index)left=left+224+224<=width-8?left+224:Math.max(8,left-224);return left})
    const open=(item,level,keyboard)=>{if(item.children)setMenu({...menu,path:[...menu.path.slice(0,level),item.id],keyboard});else{onClose();item.run?.()}}
    const key=(e,level)=>{
        const buttons=[...e.currentTarget.querySelectorAll(':scope > button:not(:disabled)')],index=buttons.indexOf(document.activeElement),item=levels[level].find(x=>x.id===document.activeElement?.dataset.item)
        if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();e.stopPropagation();const target=e.key==='Home'?0:e.key==='End'?buttons.length-1:(index+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;buttons[target]?.focus()}
        if(e.key==='ArrowRight'&&item?.children){e.preventDefault();e.stopPropagation();open(item,level,true)}
        if(e.key==='ArrowLeft'||e.key==='Escape'){e.preventDefault();e.stopPropagation();if(level===0)onClose();else setMenu({...menu,path:menu.path.slice(0,level-1),keyboard:true})}
        if(e.key==='Tab')onClose()
    }
    return <div className="Video_contextMenus" ref={host} data-video-tools="true">{levels.map((entries,level)=><div role="menu" data-level={level} key={level} aria-label={level?'视频子菜单':'视频操作'} className="Video_contextMenu" style={{left:positions[level],top:Math.max(8,Math.min(menu.y,height-Math.min(entries.length*35+14,height-16))),maxHeight:height-16,zIndex:210+level}} onKeyDown={e=>key(e,level)}>{entries.map(item=><button type="button" role="menuitem" data-item={item.id} key={item.id} disabled={item.disabled} aria-haspopup={item.children?'menu':undefined} aria-expanded={item.children?menu.path[level]===item.id:undefined} onClick={()=>open(item,level,true)} onPointerEnter={()=>{if(item.children)setMenu({...menu,path:[...menu.path.slice(0,level),item.id],keyboard:false});else if(menu.path.length>level)setMenu({...menu,path:menu.path.slice(0,level),keyboard:false})}}><span>{item.label}</span><small>{item.children?'›':item.hint||''}</small></button>)}</div>)}</div>
}
