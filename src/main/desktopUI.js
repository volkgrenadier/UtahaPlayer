const { app, BrowserWindow, ipcMain, dialog, nativeImage, clipboard } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { fileURLToPath } = require('url');
const { DEFAULTS, validatePreferences, patchPreferences, safeName, validateLayout } = require('../ui/schema');
const { rasterToBuffer, writeFileAtomically } = require('./imageSaveHelpers');

// Separate, versioned UI preferences. The existing media library and music/video
// preferences continue to be owned by main.js; this module never rewrites them.
function installDesktopUI() {
    const windows = new Set();
    let storePromise, captureDirectory, captureDirectoryPromise, captureCount = 0;
    const captureFiles = new Set();
    const activeDialogs = new Set();
    const store = () => {
        if (!storePromise) storePromise = app.whenReady().then(async () => {
            const { default: Store } = await import('electron-store');
            return new Store({ name: 'utaha-ui-v1' });
        });
        return storePromise;
    };
    const preferences = async () => {
        const db = await store();
        try { return validatePreferences(db.get('preferences', DEFAULTS)); }
        catch (_) { return validatePreferences({}); }
    };
    const state = win => ({ maximized: win.isMaximized(), fullscreen: win.isFullScreen(), pinned: win.isAlwaysOnTop(), focused: win.isFocused() });
    const publish = win => { if (!win.isDestroyed() && !win.webContents.isDestroyed()) win.webContents.send('ui-window-state', state(win)); };
    app.on('browser-window-created', (_, win) => {
        windows.add(win);
        win.on('closed', () => windows.delete(win));
        ['maximize','unmaximize','enter-full-screen','leave-full-screen','always-on-top-changed','focus','blur'].forEach(event => win.on(event, () => publish(win)));
        win.webContents.on('will-prevent-unload', event => {
            const result = dialog.showMessageBoxSync(win, {
                type:'question', buttons:['继续编辑','放弃更改'], defaultId:0, cancelId:0,
                title:'未保存的更改', message:'当前编辑尚未保存，确定离开吗？', noLink:true,
            });
            // In Electron, preventDefault here permits the unload that was blocked.
            if (result === 1) event.preventDefault();
        });
    });
    function trustedWindow(event) {
        const win = BrowserWindow.fromWebContents(event.sender);
        if (!win || win.isDestroyed() || !windows.has(win) || event.senderFrame !== event.sender.mainFrame) throw new Error('不允许的窗口来源');
        let url;
        try { url = new URL(event.senderFrame.url); } catch (_) { throw new Error('无效页面来源'); }
        if (url.protocol === 'file:') {
            const relative = path.relative(app.getAppPath(), fileURLToPath(url));
            if (relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('不允许的本地页面');
        } else if (app.isPackaged || url.protocol !== 'http:' || !['localhost','127.0.0.1'].includes(url.hostname) || url.port !== '3000') {
            throw new Error('不允许的页面来源');
        }
        return win;
    }
    const handle = (channel, fn) => ipcMain.handle(channel, async (event, ...args) => fn(trustedWindow(event), ...args));
    handle('ui-get-preferences', () => preferences());
    handle('ui-copy-track-title', (_, title) => {
        if (typeof title !== 'string') throw new TypeError('歌名必须是文本');
        clipboard.writeText(title);
    });
    handle('ui-patch-preferences', async (_, patch) => {
        if (JSON.stringify(patch).length > 524288) throw new Error('设置过大');
        const next = patchPreferences(await preferences(), patch);
        (await store()).set('preferences', next);
        for (const win of windows) if (!win.isDestroyed()) win.webContents.send('ui-preferences-changed', next);
        return next;
    });
    handle('ui-window-state', win => state(win));
    handle('ui-window-action', async (win, action) => {
        switch (action) {
            case 'minimize': win.minimize(); break;
            case 'maximize': if (win.isMaximized()) win.unmaximize(); else win.maximize(); break;
            case 'pin': win.setAlwaysOnTop(!win.isAlwaysOnTop()); break;
            case 'close': {
                const p = await preferences();
                if (p.closeAction === 'minimize') win.minimize(); else setImmediate(() => { if (!win.isDestroyed()) win.close(); });
                break;
            }
            default: throw new Error('不支持的窗口操作');
        }
        return state(win);
    });
    const checkedRaster = (raster, format) => {
        const buffer = rasterToBuffer(raster);
        if (!buffer || buffer.length > 24 * 1024 * 1024) throw new Error('图片数据无效或超过 24 MB');
        const png = buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
        const jpeg = buffer.length > 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
        if ((format === 'png' && !png) || (format === 'jpeg' && !jpeg) || !['png','jpeg'].includes(format)) throw new Error('图片格式与内容不一致');
        const image = nativeImage.createFromBuffer(buffer), size = image.getSize();
        if (image.isEmpty() || size.width * size.height > 64e6 || size.width > 16384 || size.height > 16384) throw new Error('图片尺寸无效或过大');
        return { buffer, size };
    };
    async function saveExport(win, payload, forbiddenPath = '') {
        if (!payload || typeof payload !== 'object') throw new Error('无效导出请求');
        if (activeDialogs.has(win.id)) throw new Error('请先完成当前保存操作');
        let data, extension;
        if (payload.kind === 'image') {
            data = checkedRaster(payload.data, payload.format).buffer;
            extension = payload.format === 'jpeg' ? 'jpg' : 'png';
        } else {
            if (!['settings','layout','marks'].includes(payload.kind)) throw new Error('不支持的导出类型');
            if (typeof payload.json !== 'string' || payload.json.length > 524288) throw new Error('导出数据过大');
            const parsed = JSON.parse(payload.json);
            const clean = payload.kind === 'settings' ? validatePreferences(parsed) : payload.kind === 'layout' ? validateLayout(parsed) : normalizeMarks(parsed);
            data = Buffer.from(JSON.stringify(clean,null,2)); extension = 'json';
        }
        activeDialogs.add(win.id);
        try {
            const result = await dialog.showSaveDialog(win, { title:'保存副本', defaultPath:path.join(app.getPath('pictures'), `${safeName(payload.name)}.${extension}`), filters:[{name:extension.toUpperCase(), extensions:[extension]}], properties:['showOverwriteConfirmation','createDirectory'] });
            if (result.canceled || !result.filePath) return { canceled:true };
            const target = path.extname(result.filePath) ? result.filePath : `${result.filePath}.${extension}`;
            if (!([`.${extension}`, ...(extension==='jpg'?['.jpeg']:[])]).includes(path.extname(target).toLowerCase())) throw new Error('请选择与导出格式一致的扩展名');
            if (forbiddenPath && path.resolve(target) === path.resolve(forbiddenPath)) throw new Error('副本不能覆盖采集源，请选择其他文件名');
            await writeFileAtomically(target, data, { validateFile: async temp => payload.kind === 'image' ? !nativeImage.createFromPath(temp).isEmpty() : true });
            return { canceled:false, path:target };
        } finally { activeDialogs.delete(win.id); }
    }
    handle('ui-save-export', (win, payload) => saveExport(win, payload));
    handle('ui-save-capture-edit', async (win, payload) => {
        if (!payload || payload.mode !== 'copy' || !captureFiles.has(payload.sourcePath)) throw new Error('只能保存本次会话采集图片的副本');
        const result = await saveExport(win, {kind:'image', data:payload.raster, format:payload.format, name:'视频截图-edited'}, payload.sourcePath);
        return result.canceled ? {status:'canceled'} : {status:'saved', mode:'copy', outputPath:result.path};
    });
    handle('ui-create-capture', async (_, data) => {
        if (captureCount >= 100) throw new Error('本次会话采集文件过多，请保存后重新启动');
        const checked = checkedRaster(data, 'png');
        if (!captureDirectoryPromise) captureDirectoryPromise = fs.promises.mkdtemp(path.join(app.getPath('temp'), 'utaha-captures-')).then(value => { captureDirectory = value; return value; });
        await captureDirectoryPromise;
        if (captureCount >= 100) throw new Error('本次会话采集文件已达到上限');
        captureCount++;
        const filename = path.join(captureDirectory, `${crypto.randomUUID()}.png`);
        try { await fs.promises.writeFile(filename, checked.buffer, {flag:'wx'}); captureFiles.add(filename); }
        catch (error) { captureCount--; throw error; }
        return { path:filename, title:'视频截图', width:checked.size.width, height:checked.size.height };
    });
    function markKey(source) {
        if (typeof source !== 'string' || source.length > 4096 || !source) throw new Error('无效视频标识');
        return crypto.createHash('sha256').update(source).digest('hex');
    }
    function normalizeMarks(list) {
        if (!Array.isArray(list) || list.length > 100) throw new Error('单个视频最多保存 100 个标记');
        return list.map(item => {
            if (!item || typeof item.time !== 'number' || !Number.isFinite(item.time) || item.time < 0 || item.time > 864000) throw new Error('标记时间无效');
            return { time:item.time, name:String(item.name || '标记').slice(0,160) };
        });
    }
    handle('ui-get-video-marks', async (_, source) => (await store()).get(`marks.${markKey(source)}`, []));
    handle('ui-save-video-marks', async (_, source, marks) => {
        const clean = normalizeMarks(marks), db = await store(), key = markKey(source);
        const current = db.get('marks', {});
        if (!Object.hasOwn(current,key) && Object.keys(current).length >= 500) throw new Error('标记已达到 500 个视频的存储上限');
        db.set(`marks.${key}`,clean); return clean;
    });
    app.on('will-quit', () => {
        if (captureDirectory) { try { fs.rmSync(captureDirectory, { recursive:true, force:true }); } catch (_) { /* Only app-owned temporary captures; OS temp cleanup can recover. */ } }
    });
}
module.exports = { installDesktopUI };
