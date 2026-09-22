function createTitleBarOptions() {
    return { frame: false, titleBarOverlay: false };
}
function createMainWindowOptions({ platform, isPackaged, preloadPath }) {
    return {
        width:1280, minWidth:1024, height:800, minHeight:640, show:false,
        title:'Utaha Player', backgroundColor:'#f4eff4',
        ...createTitleBarOptions(platform),
        // Keep an opaque, resizable native surface. A transparent BrowserWindow
        // would compromise normal window resizing on supported platforms.
        resizable:true, hasShadow:true,
        webPreferences:{ preload:preloadPath, nodeIntegration:false, contextIsolation:true,
            webSecurity:false, devTools:!isPackaged },
    };
}
module.exports = { createMainWindowOptions, createTitleBarOptions };
