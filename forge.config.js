const { FusesPlugin } = require('@electron-forge/plugin-fuses');
const { FuseV1Options, FuseVersion } = require('@electron/fuses');
const path = require('node:path');

const nativeIcon = path.join(__dirname, 'public', 'favicon');
const linuxIcon = path.join(__dirname, 'public', 'utaha-icon.png');

module.exports = {
  packagerConfig: {
    icon: nativeIcon,
    // fluent-ffmpeg starts these binaries as native processes.
    asar: { unpack: '**/node_modules/{ffmpeg-static,ffprobe-static}/**' },
    prune: true,
    ignore: [
      /^\/(?:\.agents|\.codex|\.tmp|\.electron-cache|\.npm-cache|coverage|out|docs|README\.assets|UI图|public)(?:\/|$)/,
      /^\/(?:\.npmrc|\.env(?:\..*)?|api\.txt|[^/]+\.md)$/i,
      /^\/node_modules\/\.cache(?:\/|$)/,
      /^\/src\/.*\.(?:test|spec)\.[cm]?jsx?$/,
    ],
  },
  rebuildConfig: {},
  makers: [
    {
      name: '@electron-forge/maker-squirrel',
      config: {
        setupIcon: `${nativeIcon}.ico`,
        iconUrl: 'https://raw.githubusercontent.com/volkgrenadier/UtahaPlayer/utaha/public/favicon.ico',
      },
    },
    {
      name: '@electron-forge/maker-zip',
      platforms: ['darwin'],
    },
    {
      name: '@electron-forge/maker-deb',
      config: { options: { icon: linuxIcon } },
    },
    {
      name: '@electron-forge/maker-rpm',
      config: { options: { icon: linuxIcon } },
    },
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-auto-unpack-natives',
      config: {},
    },
    // Fuses are used to enable/disable various Electron functionality
    // at package time, before code signing the application
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};
