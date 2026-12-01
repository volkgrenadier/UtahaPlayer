// Squirrel handles shortcuts and quits on installer lifecycle events.
if (!require('electron-squirrel-startup')) {
    const { installDesktopUI } = require('./main/desktopUI');
    installDesktopUI();
    require('./main');
}
