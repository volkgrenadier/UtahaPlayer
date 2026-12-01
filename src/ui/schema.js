// Shared between the main process and renderer. Imported layouts are data, never code.
const NODE_TYPES = ['deck', 'vinyl', 'cover', 'title', 'artist', 'lyrics', 'controls', 'progress', 'volume', 'time', 'text', 'block'];
const COMMANDS = [
    { id: 'play', label: '播放 / 暂停', scope: 'playback', key: 'Space' },
    { id: 'previous', label: '上一首 / 上一个', scope: 'playback', key: 'Alt+ArrowLeft' },
    { id: 'next', label: '下一首 / 下一个', scope: 'playback', key: 'Alt+ArrowRight' },
    { id: 'search', label: '搜索媒体', scope: 'app', key: 'Ctrl+KeyK' },
    { id: 'settings', label: '打开设置', scope: 'app', key: 'Ctrl+Comma' },
    { id: 'focus', label: '专注播放', scope: 'music', key: 'Ctrl+Shift+KeyF' },
    { id: 'back', label: '快退', scope: 'video', key: 'ArrowLeft' },
    { id: 'forward', label: '快进', scope: 'video', key: 'ArrowRight' },
    { id: 'playK', label: '播放 / 暂停（K）', scope: 'video', key: 'KeyK' },
    { id: 'backJ', label: '快退（J）', scope: 'video', key: 'KeyJ' },
    { id: 'forwardL', label: '快进（L）', scope: 'video', key: 'KeyL' },
    { id: 'volumeUp', label: '增大音量', scope: 'video', key: 'ArrowUp' },
    { id: 'volumeDown', label: '减小音量', scope: 'video', key: 'ArrowDown' },
    { id: 'mute', label: '静音', scope: 'video', key: 'KeyM' },
    { id: 'fullscreen', label: '视频全屏', scope: 'video', key: 'KeyF' },
    { id: 'frameBack', label: '向后时间步进', scope: 'video', key: 'Comma' },
    { id: 'frameNext', label: '向前时间步进', scope: 'video', key: 'Period' },
    { id: 'snapshot', label: '截取当前画面', scope: 'video', key: 'Shift+KeyS' },
    { id: 'markIn', label: '设置 A 点', scope: 'video', key: 'KeyI' },
    { id: 'markOut', label: '设置 B 点', scope: 'video', key: 'KeyO' },
    { id: 'loop', label: 'A–B 循环', scope: 'video', key: 'Shift+KeyL' },
    { id: 'bookmark', label: '添加时间标记', scope: 'video', key: 'Ctrl+Shift+KeyM' },
];
const SHORTCUT_DEFAULTS = Object.fromEntries(COMMANDS.map(c => [c.id, c.key]));
const DEFAULTS = {
    version: 1, theme: 'dark', compact: false, reduceMotion: false, closeAction: 'close',
    tempo: 76, metronomeIdle: true, rememberVideo: true, seekSeconds: 10, stepFps: 25, screenshotFormat: 'png',
    filenameMode: 'title-time', layoutFit: 'adaptive', activeLayout: '', layouts: [],
    shortcuts: SHORTCUT_DEFAULTS,
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Number(v)));
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
const idSafe = v => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(v);
const hex = v => typeof v === 'string' && /^#[a-f0-9]{6}$/i.test(v);
const finite = v => typeof v === 'number' && Number.isFinite(v);
const scopesOverlap = (a, b) => a === b || a === 'app' || b === 'app' ||
    (a === 'playback' && ['music', 'video'].includes(b)) || (b === 'playback' && ['music', 'video'].includes(a));
const keyValid = v => typeof v === 'string' && (v === '' || /^(?:Ctrl\+)?(?:Meta\+)?(?:Alt\+)?(?:Shift\+)?(?:Key[A-Z]|Digit[0-9]|Arrow(?:Left|Right|Up|Down)|Space|Comma|Period|BracketLeft|BracketRight|Minus|Equal|Semicolon|Slash|Backslash|Quote|F(?:[1-9]|1[0-2]))$/.test(v));
function validateShortcuts(input) {
    if (!plain(input)) throw new TypeError('快捷键必须是对象');
    const result = { ...SHORTCUT_DEFAULTS };
    for (const [id, key] of Object.entries(input)) {
        if (!Object.hasOwn(result, id) || !keyValid(key)) throw new TypeError('包含不支持的快捷键');
        if (['Alt+F4', 'Meta+KeyQ', 'Ctrl+KeyR', 'Ctrl+Shift+KeyR', 'F5', 'F12'].includes(key)) throw new TypeError('该组合键为系统保留');
        result[id] = key;
    }
    for (let a = 0; a < COMMANDS.length; a++) for (let b = a + 1; b < COMMANDS.length; b++) {
        const x = COMMANDS[a], y = COMMANDS[b];
        if (result[x.id] && result[x.id] === result[y.id] && scopesOverlap(x.scope, y.scope)) {
            throw new TypeError(`快捷键冲突：${x.label} / ${y.label}`);
        }
    }
    return result;
}
function normalizeNode(node) {
    if (!plain(node) || !idSafe(node.id) || !NODE_TYPES.includes(node.type)) throw new TypeError('不支持的播放器组件');
    if (![node.x, node.y, node.w, node.h].every(finite)) throw new TypeError('组件位置或尺寸无效');
    const w = clamp(node.w, 3, 100), h = clamp(node.h, 3, 100);
    return {
        id: node.id, type: node.type, x: clamp(node.x, 0, 100 - w), y: clamp(node.y, 0, 100 - h), w, h,
        text: typeof node.text === 'string' ? node.text.slice(0, 500) : '',
        color: hex(node.color) ? node.color : '#fff6fb', background: hex(node.background) ? node.background : '#281f2b',
        fontSize: finite(node.fontSize) ? clamp(node.fontSize, 12, 96) : 28,
        opacity: finite(node.opacity) ? clamp(node.opacity, .1, 1) : 1,
        locked: node.locked === true, hidden: node.hidden === true,
    };
}
function validateLayout(input) {
    if (!plain(input) || input.version !== 1 || !idSafe(input.id)) throw new TypeError('播放器样式版本或标识无效');
    if (!Array.isArray(input.nodes) || input.nodes.length > 40) throw new TypeError('样式最多包含 40 个组件');
    const nodes = input.nodes.map(normalizeNode);
    if (new Set(nodes.map(n => n.id)).size !== nodes.length) throw new TypeError('组件标识不能重复');
    return { version: 1, id: input.id, name: String(input.name || '未命名样式').slice(0, 60),
        ratio: input.ratio === '4:3' ? '4:3' : '16:9', background: hex(input.background) ? input.background : '#281f2b', nodes };
}
function validatePreferences(input) {
    if (!plain(input)) throw new TypeError('设置文件格式错误');
    if (input.version !== undefined && input.version !== 1) throw new TypeError('设置版本不受支持');
    const p = { ...DEFAULTS };
    const choices = { tempo:[66,76,108], theme: ['light','dark','system'], closeAction: ['close','minimize'], screenshotFormat: ['png','jpeg'], filenameMode: ['title-time','time'], layoutFit: ['adaptive','contain'] };
    for (const [key, values] of Object.entries(choices)) if (key in input) {
        if (!values.includes(input[key])) throw new TypeError(`无效设置：${key}`);
        p[key] = input[key];
    }
    for (const key of ['compact','reduceMotion','rememberVideo','metronomeIdle']) if (key in input) {
        if (typeof input[key] !== 'boolean') throw new TypeError(`无效设置：${key}`);
        p[key] = input[key];
    }
    for (const [key, lo, hi] of [['seekSeconds',1,60],['stepFps',1,120]]) if (key in input) {
        if (!finite(input[key]) || input[key] < lo || input[key] > hi) throw new TypeError(`无效设置：${key}`);
        p[key] = input[key];
    }
    if ('shortcuts' in input) p.shortcuts = validateShortcuts(input.shortcuts);
    if ('layouts' in input) {
        if (!Array.isArray(input.layouts) || input.layouts.length > 20) throw new TypeError('最多保存 20 个样式');
        p.layouts = input.layouts.map(validateLayout);
        if (new Set(p.layouts.map(x => x.id)).size !== p.layouts.length) throw new TypeError('样式标识不能重复');
    }
    p.activeLayout = typeof input.activeLayout === 'string' && p.layouts.some(x => x.id === input.activeLayout) ? input.activeLayout : '';
    return p;
}
function patchPreferences(current, patch) {
    if (!plain(patch) || Object.keys(patch).some(k => !Object.hasOwn(DEFAULTS, k))) throw new TypeError('设置包含未知字段');
    return validatePreferences({ ...current, ...patch });
}
function keyFromEvent(e) {
    if (e.isComposing || e.getModifierState?.('AltGraph') || ['ControlLeft','ControlRight','ShiftLeft','ShiftRight','AltLeft','AltRight','MetaLeft','MetaRight'].includes(e.code)) return '';
    return `${e.ctrlKey ? 'Ctrl+' : ''}${e.metaKey ? 'Meta+' : ''}${e.altKey ? 'Alt+' : ''}${e.shiftKey ? 'Shift+' : ''}${e.code || ''}`;
}
function isEditable(target) { return Boolean(target?.closest?.('input,textarea,select,[contenteditable="true"],[role="textbox"]')); }
function formatKey(key) { return key.replace(/Key/g,'').replace(/Digit/g,'').replace('Space','空格').replace('Comma',',').replace('Period','.').replace('ArrowLeft','←').replace('ArrowRight','→').replace('ArrowUp','↑').replace('ArrowDown','↓').replace(/\+/g,' + ') || '未设置'; }
// Control characters are invalid in native export filenames.
// eslint-disable-next-line no-control-regex
function safeName(name) { return String(name || 'Utaha').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/g,'').slice(0,100) || 'Utaha'; }
module.exports = { DEFAULTS, COMMANDS, SHORTCUT_DEFAULTS, NODE_TYPES, clamp, validatePreferences, patchPreferences, validateShortcuts, validateLayout, normalizeNode, keyFromEvent, formatKey, isEditable, scopesOverlap, safeName };
