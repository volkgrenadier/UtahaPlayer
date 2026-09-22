const { createMainWindowOptions, createTitleBarOptions } = require('./windowOptions');
describe('self-drawn window chrome', () => {
    test.each(['win32','darwin','linux'])('removes native chrome on %s without relaxing isolation', platform => {
        const o=createMainWindowOptions({platform,isPackaged:true,preloadPath:'preload.js'});
        expect(o).toMatchObject({width:1280,minWidth:1024,height:800,minHeight:640,frame:false,titleBarOverlay:false,resizable:true});
        expect(o).not.toHaveProperty('transparent');
        expect(o.webPreferences).toMatchObject({preload:'preload.js',nodeIntegration:false,contextIsolation:true,devTools:false});
        expect(createTitleBarOptions(platform)).toEqual({frame:false,titleBarOverlay:false});
    });
    test('keeps development inspection available', () => {
        expect(createMainWindowOptions({platform:'win32',isPackaged:false,preloadPath:'preload.js'}).webPreferences.devTools).toBe(true);
    });
});
