const { execFile } = require('node:child_process');

// Downmix once per selected recording. Only the 120 display bins cross IPC.
function createWaveformReader(ffmpeg) {
    let task;
    return (track) => {
        task?.kill();
        if (!track?.path || !ffmpeg) return null;

        return new Promise((resolve) => {
            const decoder = execFile(ffmpeg, [
                '-nostdin', '-loglevel', 'error', '-threads', '1',
                '-protocol_whitelist', 'file,pipe', '-i', track.path,
                '-map', '0:a:0', '-ac', '1', '-ar', '2000', '-f', 's16le', 'pipe:1',
            ], {
                windowsHide: true, encoding: 'buffer', timeout: 15000, maxBuffer: 8 * 1024 * 1024,
            }, (error, pcm) => {
                if (task !== decoder) return resolve(null);
                task = null;
                if (error || pcm.length < 240) return resolve(null);
                const samples = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2);
                const levels = Array.from({ length: 120 }, (_, i) => {
                    const start = Math.floor(i * samples.length / 120);
                    const end = Math.floor((i + 1) * samples.length / 120);
                    let power = 0;
                    for (let j = start; j < end; j++) power += samples[j] ** 2;
                    return Math.sqrt(power / (end - start));
                });
                const peak = Math.max(...levels);
                resolve(peak ? levels.map(level => level / peak) : null);
            });
            task = decoder;
        });
    };
}

module.exports = { createWaveformReader };
