// Register additive window/preferences/export services before the existing main
// entry creates its BrowserWindows. Media-library and playback IPC stay in main.js.
const { installDesktopUI } = require('./main/desktopUI');
installDesktopUI();
require('./main');
