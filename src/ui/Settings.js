import React, { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUI } from './UIContext'
import { COMMANDS, DEFAULTS, validatePreferences, validateShortcuts, keyFromEvent, formatKey } from './schema'
import Icon from './atelier/Icon'
import { Button, KeyButton } from './atelier/Controls'
import { readJSON, saveJSON } from './exports'
const tabs = [
  ['appearance', '外观与窗口'],
  ['playback', '播放与样式'],
  ['shortcuts', '应用快捷键'],
  ['files', '文件与导出']
]
const scopeName = { app: '应用内', playback: '播放', music: '音乐', video: '视频' }
function Row({ title, detail, children }) {
  return (
    <div className="setting-row">
      <div>
        <strong>{title}</strong>
        {detail && <p>{detail}</p>}
      </div>
      <div className="actions">{children}</div>
    </div>
  )
}
export default function Settings() {
  const { preferences: p, patch, notify, ready } = useUI(),
    navigate = useNavigate()
  const [tab, setTab] = useState('appearance'),
    [recording, setRecording] = useState(''),
    [keyError, setKeyError] = useState('')
  const input = useRef(null)
  const change = (delta) => patch(delta).catch(() => {})
  const toggle = (key, label) => (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-label={label}
      aria-checked={p[key]}
      onClick={() => change({ [key]: !p[key] })}
    >
      <i />
    </button>
  )
  const select = (key, label, options) => (
    <select
      aria-label={label}
      value={p[key]}
      onChange={(e) =>
        change({ [key]: typeof DEFAULTS[key] === 'number' ? Number(e.target.value) : e.target.value })
      }
    >
      {options.map(([v, n]) => (
        <option key={v} value={v}>
          {n}
        </option>
      ))}
    </select>
  )
  const record = (e, id) => {
    if (recording !== id) return
    e.preventDefault()
    e.stopPropagation()
    if (e.key === 'Escape') {
      setRecording('')
      setKeyError('')
      return
    }
    const key = e.key === 'Backspace' ? '' : keyFromEvent(e)
    if (!key && e.key !== 'Backspace') return
    try {
      const shortcuts = validateShortcuts({ ...p.shortcuts, [id]: key })
      change({ shortcuts })
      setRecording('')
      setKeyError('')
    } catch (error) {
      setKeyError(error.message)
    }
  }
  const importPreferences = async (e) => {
    try {
      const value = validatePreferences(await readJSON(e.target.files?.[0]))
      await patch(value)
      notify('设置已导入')
    } catch (error) {
      notify(error.message)
    } finally {
      e.target.value = ''
    }
  }
  const themes = [
    ['dark', '夜想丝缎'],
    ['light', '朝雾瓷白'],
    ['system', '跟随系统']
  ]
  const facts = {
    appearance: `${themes.find(([v]) => v === p.theme)?.[1]} / ${p.compact ? '紧凑' : '标准'}行距`,
    playback: `快进 ${p.seekSeconds} 秒 / 步进基准 ${p.stepFps} 帧每秒`,
    shortcuts: `共启用 ${Object.values(p.shortcuts).filter(Boolean).length} 项应用内快捷键`,
    files: `导出格式 ${p.screenshotFormat.toUpperCase()} / 独立副本保护`
  }
  return (
    <>
      <header className="page-heading">
        <div>
          <h1>偏好设置</h1>
          <p>定制窗口行为、界面色彩、播放控制跨度与全局快捷键</p>
        </div>
      </header>
      <div className="settings-layout preferences">
        <nav className="settings-nav" aria-label="设置分类">
          {tabs.map(([id, label]) => (
            <button
              className="settings-rail-btn"
              key={id}
              aria-pressed={tab === id}
              onClick={() => {
                setTab(id)
                setRecording('')
                setKeyError('')
              }}
            >
              <span>{label}</span>
              <Icon name="right" size={14} />
            </button>
          ))}
        </nav>
        <section className="settings-pane">
          <header className="pref-overview">
            <h2>{tabs.find((t) => t[0] === tab)[1]}</h2>
            <p>{facts[tab]}</p>
          </header>
          <fieldset disabled={!ready} className="pref-fields">
            {tab === 'appearance' && (
              <>
                <Row title="界面色彩主题" detail="在深邃的夜想丝缎与清透的朝雾瓷白之间自由切换。">
                  <div className="seg">
                    {themes.map(([v, n]) => (
                      <Button
                        kind=""
                        key={v}
                        aria-pressed={p.theme === v}
                        onClick={() => change({ theme: v })}
                      >
                        {n}
                      </Button>
                    ))}
                  </div>
                </Row>
                <Row title="紧凑书目行距" detail="缩小列表与目录的垂直留白，在单屏浏览更多条目。">
                  {toggle('compact', '紧凑布局')}
                </Row>
                <Row title="减少动态效果" detail="停用黑胶旋转、节拍器摆锤与页面切换动画。">
                  {toggle('reduceMotion', '减少动态效果')}
                </Row>
                <Row title="关闭窗口行为" detail="设置桌面端点击窗口关闭按钮时的默认响应。">
                  {select('closeAction', '关闭按钮行为', [
                    ['close', '直接退出应用'],
                    ['minimize', '最小化驻留后台']
                  ])}
                </Row>
              </>
            )}
            {tab === 'playback' && (
              <>
                <Row title="视频断点续播" detail="重新打开短片时自动回到上次停留的时间码。">
                  {toggle('rememberVideo', '视频断点续播')}
                </Row>
                <Row title="快进与快退跨度" detail="方向键与快进按钮单次跳跃的秒数。">
                  {select(
                    'seekSeconds',
                    '快进跨度',
                    [5, 10, 15, 30, 60].map((n) => [n, `${n} 秒`])
                  )}
                </Row>
                <Row title="未知帧率步进基准" detail="已知帧率短片按素材帧率步进。">
                  {select(
                    'stepFps',
                    '时间步进基准',
                    [15, 24, 25, 30, 50, 60].map((n) => [n, `${n} 帧每秒`])
                  )}
                </Row>
                <Row title="沉浸画布缩放方式">
                  {select('layoutFit', '专注画布适配', [
                    ['adaptive', '自适应铺满窗口'],
                    ['contain', '锁定原始画幅比例']
                  ])}
                </Row>
                <Row
                  title="自定播放器样式"
                  detail={
                    p.layouts.find((x) => x.id === p.activeLayout)?.name || '当前使用默认黑胶与歌词双视图'
                  }
                >
                  <Button kind="text-link" icon="sliders" onClick={() => navigate('/music/style')}>
                    打开样式工坊
                  </Button>
                </Row>
                {p.activeLayout && (
                  <Button onClick={() => change({ activeLayout: '' })}>恢复内置默认视图</Button>
                )}
              </>
            )}
            {tab === 'shortcuts' && (
              <>
                <p className="soft-note">点击键位录入新组合键，按 Esc 取消，按 Backspace 清除绑定。</p>
                {keyError && <p role="alert">{keyError}</p>}
                {COMMANDS.map((c) => (
                  <Row key={c.id} title={c.label} detail={scopeName[c.scope]}>
                    <button
                      className="keycap"
                      data-recording={recording === c.id || undefined}
                      aria-label={'设置快捷键 ' + c.label}
                      onClick={() => {
                        setRecording(c.id)
                        setKeyError('')
                      }}
                      onKeyDown={(e) => record(e, c.id)}
                      onBlur={() => {
                        if (recording === c.id) setRecording('')
                      }}
                    >
                      {recording === c.id ? '请按下组合键…' : formatKey(p.shortcuts[c.id])}
                    </button>
                    <KeyButton
                      icon="undo"
                      label={'重置快捷键 ' + c.label}
                      onClick={() => {
                        try {
                          change({ shortcuts: validateShortcuts({ ...p.shortcuts, [c.id]: c.key }) })
                          setKeyError('')
                        } catch (e) {
                          setKeyError(e.message)
                        }
                      }}
                    />
                  </Row>
                ))}
                <Button onClick={() => change({ shortcuts: DEFAULTS.shortcuts })}>恢复默认快捷键</Button>
              </>
            )}
            {tab === 'files' && (
              <>
                <Row title="截图文件格式">
                  {select('screenshotFormat', '截图格式', [
                    ['png', 'PNG'],
                    ['jpeg', 'JPEG']
                  ])}
                </Row>
                <Row title="默认文件名">
                  {select('filenameMode', '截图文件名', [
                    ['title-time', '标题 + 时间'],
                    ['time', '时间']
                  ])}
                </Row>
                <Row title="导出位置" detail="每次保存时通过系统对话框选择目标位置。">
                  保存时选择
                </Row>
                <Row title="偏好配置备份" detail="导出或恢复主题、播放参数与快捷键设置。">
                  <Button kind="text-link" icon="upload" onClick={() => input.current.click()}>
                    导入配置
                  </Button>
                  <Button
                    kind="btn primary"
                    icon="download"
                    onClick={() =>
                      saveJSON('settings', p, 'Utaha-settings')
                        .then((r) => {
                          if (!r.canceled) notify('设置已导出')
                        })
                        .catch((e) => notify(e.message))
                    }
                  >
                    导出配置
                  </Button>
                  <input
                    ref={input}
                    hidden
                    type="file"
                    accept=".json,application/json"
                    onChange={importPreferences}
                  />
                </Row>
              </>
            )}
          </fieldset>
        </section>
      </div>
    </>
  )
}
