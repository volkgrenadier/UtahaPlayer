import React, { useEffect, useRef, useState } from 'react'
import { unstable_usePrompt as usePrompt, useLocation, useNavigate } from 'react-router-dom'
import { useUI } from './UIContext'
import { NODE_TYPES, normalizeNode, validateLayout, clamp, isEditable } from './schema'
import { PRESETS, copyLayout, matchPreset, uid } from './layouts'
import { readJSON, saveJSON } from './exports'
import { Button, KeyButton } from './atelier/Controls'
import { artwork } from './atelier/media'
import { useMusicPlayer } from '../context/MusicPlayerContext'
import LayoutPlayer from './LayoutPlayer'
import './PlayerStudio.scss'
const names = {
  deck: '唱片机',
  vinyl: '黑胶',
  cover: '封面',
  title: '歌曲标题',
  artist: '艺术家',
  lyrics: '歌词',
  controls: '播放控制',
  progress: '进度',
  volume: '音量',
  time: '时间',
  text: '文字',
  block: '色块'
}
const clone = (v) => JSON.parse(JSON.stringify(v))
export default function PlayerStudio() {
  const { currentMusic } = useMusicPlayer()
  const coverUrl = new URL(artwork(currentMusic), document.baseURI).href
  const ui = useUI(),
    navigate = useNavigate(),
    location = useLocation(),
    board = useRef(null),
    fileInput = useRef(null),
    drag = useRef(null)
  const initial =
    ui.preferences.layouts.find((l) => l.id === ui.preferences.activeLayout) ||
    copyLayout(PRESETS[location.state?.preset === 'ImmersiveLyrics' ? 1 : 0])
  const [draft, setDraft] = useState(() => clone(initial)),
    [saved, setSaved] = useState(() => JSON.stringify(initial)),
    [selected, setSelected] = useState(initial.nodes[0]?.id || ''),
    [preview, setPreview] = useState(false),
    [grid, setGrid] = useState(true),
    [past, setPast] = useState([]),
    [future, setFuture] = useState([]),
    [saving, setSaving] = useState(false)
  const [inspector, setInspector] = useState('canvas'),
    [newType, setNewType] = useState('vinyl')
  const draftRef = useRef(draft)
  draftRef.current = draft
  const dirty = JSON.stringify(draft) !== saved,
    n = draft.nodes.find((node) => node.id === selected)
  const [applyPending, setApplyPending] = useState(false)
  const loadedPreferences = useRef(false)
  useEffect(() => {
    if (ui.ready && !loadedPreferences.current) {
      loadedPreferences.current = true
      const current = ui.preferences.layouts.find((l) => l.id === ui.preferences.activeLayout)
      if (current && !dirty) {
        const next = clone(current)
        setDraft(next)
        draftRef.current = next
        setSaved(JSON.stringify(next))
      }
    }
  }, [ui.ready, ui.preferences.layouts, ui.preferences.activeLayout, dirty])
  useEffect(() => {
    if (applyPending && !dirty) {
      navigate('/music/focus')
    }
  }, [applyPending, dirty, navigate])
  usePrompt({
    when: ({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname,
    message: '播放器样式尚未保存，离开将丢弃修改。是否继续？'
  })
  useEffect(() => {
    const guard = (e) => {
      if (dirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', guard)
    return () => window.removeEventListener('beforeunload', guard)
  }, [dirty])
  const commit = (next) => {
    const before = draftRef.current
    const clean = validateLayout(typeof next === 'function' ? next(draftRef.current) : next)
    setPast((old) => [...old.slice(-59), before])
    setFuture([])
    draftRef.current = clean
    setDraft(clean)
  }
  const changeNode = (patch) => {
    if (n && !n.locked)
      commit((d) => ({
        ...d,
        nodes: d.nodes.map((x) => (x.id === n.id ? normalizeNode({ ...x, ...patch }) : x))
      }))
  }
  const undo = () => {
    if (!past.length) return
    const last = past[past.length - 1]
    const before = draftRef.current
    setFuture((f) => [before, ...f])
    setPast((p) => p.slice(0, -1))
    setDraft(last)
    draftRef.current = last
  }
  const redo = () => {
    if (!future.length) return
    const first = future[0]
    const before = draftRef.current
    setPast((p) => [...p, before])
    setFuture((f) => f.slice(1))
    setDraft(first)
    draftRef.current = first
  }
  const add = (type) => {
    if (draft.nodes.length >= 40) {
      ui.notify('最多添加 40 个组件')
      return
    }
    const item = normalizeNode({
      id: uid('node'),
      type,
      x: 10,
      y: 10,
      w: type === 'deck' ? 55 : 30,
      h: type === 'deck' ? 65 : type === 'lyrics' ? 50 : 14,
      text: type === 'text' ? '文字' : '',
      color: '#fff6fb'
    })
    commit((d) => ({ ...d, nodes: [...d.nodes, item] }))
    setSelected(item.id)
  }
  const remove = () => {
    if (n && !n.locked) {
      commit((d) => ({ ...d, nodes: d.nodes.filter((x) => x.id !== selected) }))
      setSelected('')
    }
  }
  const begin = (e, node) => {
    if (preview || e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    setSelected(node.id)
    setInspector('layers')
    if (node.locked) return
    const rect = board.current.getBoundingClientRect()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      node,
      snapshot: clone(draftRef.current),
      rect,
      resize: e.target.dataset.handle === 'resize',
      next: draftRef.current
    }
  }
  const move = (e) => {
    const d = drag.current
    if (!d || e.pointerId !== d.pointerId) return
    const dx = ((e.clientX - d.startX) / d.rect.width) * 100,
      dy = ((e.clientY - d.startY) / d.rect.height) * 100,
      snap = (v) => (grid ? Math.round(v) : v)
    const item = normalizeNode({
      ...d.node,
      ...(d.resize
        ? { w: snap(d.node.w + dx), h: snap(d.node.h + dy) }
        : { x: snap(d.node.x + dx), y: snap(d.node.y + dy) })
    })
    d.next = { ...d.snapshot, nodes: d.snapshot.nodes.map((x) => (x.id === item.id ? item : x)) }
    draftRef.current = d.next
    setDraft(d.next)
  }
  const finish = (e) => {
    const d = drag.current
    if (!d || e.pointerId !== d.pointerId) return
    drag.current = null
    if (JSON.stringify(d.next) !== JSON.stringify(d.snapshot)) {
      setPast((p) => [...p.slice(-59), d.snapshot])
      setFuture([])
    }
    e.currentTarget.releasePointerCapture?.(e.pointerId)
  }
  const replace = (layout) => {
    if (dirty && !window.confirm('当前样式尚未保存，是否替换？')) return
    const next = clone(layout)
    setDraft(next)
    draftRef.current = next
    setSaved(JSON.stringify(next))
    setPast([])
    setFuture([])
    setSelected('')
  }
  const persist = async (apply) => {
    if (saving) return
    setSaving(true)
    try {
      const clean = validateLayout(draftRef.current),
        list = ui.preferences.layouts.filter((x) => x.id !== clean.id)
      if (list.length >= 20) throw new Error('最多保存 20 个样式，请先删除不需要的样式')
      await ui.patch({ layouts: [...list, clean], ...(apply ? { activeLayout: clean.id } : {}) })
      setSaved(JSON.stringify(clean))
      ui.notify(apply ? '已应用到专注播放' : '样式已保存')
      if (apply) setApplyPending(true)
    } catch (error) {
      ui.notify(error.message)
    } finally {
      setSaving(false)
    }
  }
  const keyDown = (e) => {
    if (preview || isEditable(e.target)) return
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      e.stopPropagation()
      if (e.shiftKey) redo()
      else undo()
      return
    }
    if (e.key === 'Delete') {
      e.preventDefault()
      remove()
      return
    }
    if (n && !n.locked && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault()
      const step = e.shiftKey ? 5 : 1
      changeNode({
        x: clamp(n.x + (e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0), 0, 100 - n.w),
        y: clamp(n.y + (e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0), 0, 100 - n.h)
      })
    }
  }
  const reorder = (delta) => {
    const index = draft.nodes.findIndex((x) => x.id === selected),
      target = index + delta
    if (index < 0 || target < 0 || target >= draft.nodes.length) return
    const nodes = [...draft.nodes]
    ;[nodes[index], nodes[target]] = [nodes[target], nodes[index]]
    commit({ ...draft, nodes })
  }
  const selectedPreset = matchPreset(draft)
  const flipLayer = (id, key) =>
    commit((d) => ({ ...d, nodes: d.nodes.map((x) => (x.id === id ? { ...x, [key]: !x[key] } : x)) }))
  return (
    <div className="bench-page print-studio" onKeyDown={keyDown}>
      <header className="page-heading">
        <div>
          <h1>样式工坊</h1>
          <p>拖动图层，编排沉浸播放时的画面。</p>
        </div>
        <div className="actions">
          <Button kind="text-link" icon="back" onClick={() => navigate('/music')}>
            返回音乐
          </Button>
          <Button kind="btn primary" icon="check" disabled={saving} onClick={() => persist(true)}>
            保存并应用
          </Button>
        </div>
      </header>
      <div className="studio-layout">
        <section className="studio-main" aria-label="画布编排预览">
          <div
            className="studio-board"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              const type = e.dataTransfer.getData('application/x-utaha-component')
              if (NODE_TYPES.includes(type)) add(type)
            }}
          >
            <LayoutPlayer layout={draft} fit="contain" editing={!preview} grid={grid} boardRef={board}>
              {!preview &&
                draft.nodes
                  .filter((x) => !x.hidden)
                  .map((x) => (
                    <div
                      key={x.id}
                      tabIndex={0}
                      role="button"
                      aria-label={`选择 ${names[x.type]}`}
                      className={`Studio_selection${selected === x.id ? ' selected' : ''}${x.locked ? ' locked' : ''}`}
                      style={{ left: `${x.x}%`, top: `${x.y}%`, width: `${x.w}%`, height: `${x.h}%` }}
                      onFocus={() => {
                        setSelected(x.id)
                        setInspector('layers')
                      }}
                      onPointerDown={(e) => begin(e, x)}
                      onPointerMove={move}
                      onPointerUp={finish}
                      onPointerCancel={finish}
                    >
                      {selected === x.id && (
                        <>
                          <span className="Studio_selectionLabel">{names[x.type]}</span>
                          {!x.locked && <span data-handle="resize" className="Studio_resize" />}
                        </>
                      )}
                    </div>
                  ))}
            </LayoutPlayer>
          </div>
          <div className="studio-bar">
            <div className="actions">
              <span>网格吸附</span>
              <button
                className="switch"
                role="switch"
                aria-label="网格吸附"
                aria-checked={grid}
                onClick={() => setGrid(!grid)}
              >
                <i />
              </button>
              <select
                aria-label="画布长宽比"
                value={draft.ratio}
                onChange={(e) => commit({ ...draft, ratio: e.target.value })}
              >
                <option value="16:9">16 : 9 宽屏画布</option>
                <option value="4:3">4 : 3 经典画布</option>
              </select>
            </div>
            <div className="actions">
              <KeyButton
                icon="eye"
                label="交互预览"
                aria-pressed={preview}
                onClick={() => setPreview(!preview)}
              />
              <KeyButton icon="undo" label="撤销编排" disabled={!past.length} onClick={undo} />
              <KeyButton icon="redo" label="重做编排" disabled={!future.length} onClick={redo} />
            </div>
          </div>
        </section>
        <aside className="studio-inspector" aria-label="属性检查器">
          <div className="seg inspector-tabs">
            {[
              ['canvas', '画布与预设'],
              ['layers', '图层与几何']
            ].map(([k, v]) => (
              <Button kind="" key={k} aria-pressed={inspector === k} onClick={() => setInspector(k)}>
                {v}
              </Button>
            ))}
          </div>
          {inspector === 'canvas' ? (
            <>
              <section className="preset-drawer">
                <h2>构图预设</h2>
                <div className="preset-strip" style={{ '--preset-cover': `url("${coverUrl}")` }}>
                  {PRESETS.map((p) => (
                    <button
                      key={p.id}
                      aria-pressed={selectedPreset?.id === p.id}
                      onClick={() => replace(copyLayout(p))}
                    >
                      <span
                        className="preset-proof"
                        style={{
                          '--proof-bg': p.background,
                          '--preset-ratio': p.ratio === '4:3' ? 4 / 3 : 16 / 9
                        }}
                      >
                        {p.nodes.map((x) => (
                          <i
                            className={'preset-layer preset-' + (x.type === 'vinyl' ? 'disc' : x.type)}
                            key={x.id}
                            style={{ left: `${x.x}%`, top: `${x.y}%`, width: `${x.w}%`, height: `${x.h}%` }}
                          />
                        ))}
                      </span>
                      <span className="preset-caption">
                        <strong>{p.name}</strong>
                        <small>画幅 {p.ratio}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
              <section className="canvas-properties">
                <h2>画布属性</h2>
                <div className="tool-fields">
                  <label>
                    样式命名
                    <input
                      type="text"
                      maxLength={60}
                      value={draft.name}
                      onChange={(e) => commit({ ...draft, name: e.target.value })}
                    />
                  </label>
                  <label>
                    画布底色
                    <input
                      type="color"
                      value={draft.background}
                      onChange={(e) => commit({ ...draft, background: e.target.value })}
                    />
                  </label>
                </div>
              </section>
              <details className="style-library">
                <summary>本地样式{dirty ? ' · 尚未保存' : ''}</summary>
                <div className="actions">
                  <Button onClick={() => persist(false)} disabled={saving}>
                    保存
                  </Button>
                  <Button onClick={() => fileInput.current.click()}>导入 JSON</Button>
                  <Button
                    onClick={() => saveJSON('layout', draft, draft.name).catch((e) => ui.notify(e.message))}
                  >
                    导出 JSON
                  </Button>
                </div>
                <input
                  ref={fileInput}
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={async (e) => {
                    try {
                      replace(copyLayout(validateLayout(await readJSON(e.target.files?.[0]))))
                    } catch (error) {
                      ui.notify(error.message)
                    } finally {
                      e.target.value = ''
                    }
                  }}
                />
                {ui.preferences.layouts.map((p) => (
                  <div key={p.id} className="actions">
                    <Button kind="text-link" onClick={() => replace(p)}>
                      {p.name}
                    </Button>
                    <KeyButton
                      icon="trash"
                      label={'删除样式 ' + p.name}
                      onClick={() => {
                        if (window.confirm(`删除“${p.name}”？`))
                          ui.patch({ layouts: ui.preferences.layouts.filter((x) => x.id !== p.id) }).catch(
                            () => {}
                          )
                      }}
                    />
                  </div>
                ))}
              </details>
            </>
          ) : (
            <>
              {n && (
                <>
                  <fieldset disabled={n.locked} className="node-props">
                    <legend>{names[n.type]}</legend>
                    {[
                      ['x', 'X'],
                      ['y', 'Y'],
                      ['w', '宽度'],
                      ['h', '高度']
                    ].map(([key, label]) => (
                      <label key={key}>
                        {label} %
                        <input
                          type="number"
                          aria-label={`组件${label}`}
                          min={key === 'w' || key === 'h' ? 3 : 0}
                          max={100}
                          step="0.5"
                          value={Math.round(n[key] * 100) / 100}
                          onChange={(e) => changeNode({ [key]: Number(e.target.value) })}
                        />
                      </label>
                    ))}
                    <label>
                      文字大小
                      <input
                        type="number"
                        aria-label="文字大小"
                        min="12"
                        max="96"
                        value={n.fontSize}
                        onChange={(e) => changeNode({ fontSize: Number(e.target.value) })}
                      />
                    </label>
                    <label>
                      颜色
                      <input
                        type="color"
                        aria-label="组件颜色"
                        value={n.color}
                        onChange={(e) => changeNode({ color: e.target.value })}
                      />
                    </label>
                    {n.type === 'block' && (
                      <label>
                        填充
                        <input
                          type="color"
                          aria-label="色块填充"
                          value={n.background}
                          onChange={(e) => changeNode({ background: e.target.value })}
                        />
                      </label>
                    )}
                    {n.type === 'text' && (
                      <label>
                        文字
                        <textarea
                          maxLength={500}
                          aria-label="自定义文字"
                          value={n.text}
                          onChange={(e) => changeNode({ text: e.target.value })}
                        />
                      </label>
                    )}
                    <label>
                      不透明度
                      <input
                        type="range"
                        style={{ '--fill': ((n.opacity - 0.1) / 0.9) * 100 + '%' }}
                        aria-label="组件不透明度"
                        min=".1"
                        max="1"
                        step=".05"
                        value={n.opacity}
                        onChange={(e) => changeNode({ opacity: Number(e.target.value) })}
                      />
                    </label>
                  </fieldset>
                  <div className="actions">
                    <KeyButton icon="trash" label="移除此图层" disabled={n.locked} onClick={remove} />
                    <Button kind="text-link" onClick={() => reorder(1)}>
                      上移
                    </Button>
                    <Button kind="text-link" onClick={() => reorder(-1)}>
                      下移
                    </Button>
                    <Button
                      kind="text-link"
                      disabled={draft.nodes.length >= 40}
                      onClick={() => {
                        const copy = normalizeNode({
                          ...n,
                          id: uid('node'),
                          x: n.x + 2,
                          y: n.y + 2,
                          locked: false
                        })
                        commit((d) => ({ ...d, nodes: [...d.nodes, copy] }))
                        setSelected(copy.id)
                      }}
                    >
                      复制
                    </Button>
                  </div>
                </>
              )}
              <div className="layer-heading">
                <h3>全部图层</h3>
                <small className="unit">共 {draft.nodes.length} 层</small>
              </div>
              <div className="layer-list">
                {draft.nodes.map((x) => (
                  <div key={x.id} className={selected === x.id ? 'selected' : ''}>
                    <Button
                      kind="text-link"
                      icon="layers"
                      aria-pressed={selected === x.id}
                      onClick={() => setSelected(x.id)}
                    >
                      {names[x.type]}
                    </Button>
                    <KeyButton
                      icon="eye"
                      label={'显隐 ' + names[x.type]}
                      aria-pressed={!x.hidden}
                      onClick={() => flipLayer(x.id, 'hidden')}
                    />
                    <KeyButton
                      icon="lock"
                      label={'锁定 ' + names[x.type]}
                      aria-pressed={x.locked}
                      onClick={() => flipLayer(x.id, 'locked')}
                    />
                  </div>
                ))}
              </div>
              <div className="inline-form">
                <select
                  value={newType}
                  aria-label="新增组件类型"
                  onChange={(e) => setNewType(e.target.value)}
                >
                  {NODE_TYPES.map((t) => (
                    <option value={t} key={t}>
                      {names[t]}
                    </option>
                  ))}
                </select>
                <KeyButton icon="plus" label="置入新图层" onClick={() => add(newType)} />
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  )
}
