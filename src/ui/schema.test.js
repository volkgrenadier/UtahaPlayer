const { DEFAULTS, validatePreferences, patchPreferences, validateLayout, validateShortcuts, keyFromEvent, safeName, scopesOverlap } = require('./schema');
const { PRESETS, copyLayout } = require('./layouts');
describe('versioned UI preferences and layout boundary', () => {
    test('defaults keep the utaha light theme and normal close behavior', () => {
        expect(validatePreferences({})).toEqual(DEFAULTS);
    });
    test.each(['<script>', 'javascript:alert(1)', 'url(https://example.test)'])('rejects non-theme values: %s', theme => {
        expect(() => validatePreferences({ theme })).toThrow();
    });
    test('rejects unknown patch paths and unsupported versions', () => {
        expect(() => patchPreferences(DEFAULTS, { 'music.volume':99 })).toThrow();
        expect(() => validatePreferences({ version:2 })).toThrow();
    });
    test('patch preserves independent preferences', () => {
        expect(patchPreferences({...DEFAULTS, compact:true},{theme:'dark'})).toMatchObject({compact:true, theme:'dark'});
    });
    test('rejects conflicts across overlapping scopes', () => {
        expect(() => validateShortcuts({snapshot:'Space'})).toThrow(/冲突/);
        expect(() => validateShortcuts({snapshot:'Alt+F4'})).toThrow(/保留/);
        expect(scopesOverlap('video','music')).toBe(false);
        expect(scopesOverlap('playback','video')).toBe(true);
    });
    test('supports clearing and remapping rather than appending shortcuts', () => {
        const p=validatePreferences({shortcuts:{snapshot:'',backJ:'Ctrl+KeyJ'}});
        expect(p.shortcuts.snapshot).toBe(''); expect(p.shortcuts.backJ).toBe('Ctrl+KeyJ');
    });
    test('ignores IME composition', () => expect(keyFromEvent({isComposing:true,code:'Space'})).toBe(''));
    test('normalizes modifier order', () => expect(keyFromEvent({code:'KeyS',ctrlKey:true,shiftKey:true})).toBe('Ctrl+Shift+KeyS'));
    test('built-in presets round-trip without executable state', () => {
        for (const preset of PRESETS) expect(validateLayout(JSON.parse(JSON.stringify(preset)))).toEqual(preset);
    });
    test('bounds nodes and discards unrecognized fields', () => {
        const n={...PRESETS[0].nodes[0], x:300,w:40,html:'<script/>',color:'url(x)'};
        const clean=validateLayout({...PRESETS[0],nodes:[n]}).nodes[0];
        expect(clean.x).toBe(60);expect(clean.color).toBe('#fff6fb');expect(clean.html).toBeUndefined();
    });
    test('rejects scripts, invalid numbers and duplicate node ids', () => {
        const preset=PRESETS[0];
        expect(() => validateLayout({...preset,nodes:[{...preset.nodes[0],type:'script'}]})).toThrow();
        expect(() => validateLayout({...preset,nodes:[{...preset.nodes[0],x:Infinity}]})).toThrow();
        expect(() => validateLayout({...preset,nodes:[preset.nodes[0],preset.nodes[0]]})).toThrow();
    });
    test('clears stale active layouts', () => expect(validatePreferences({activeLayout:'missing'}).activeLayout).toBe(''));
    test('copies builtin layouts without changing their ids', () => expect(copyLayout(PRESETS[0]).id).not.toBe(PRESETS[0].id));
    test('sanitizes exported file names', () => expect(safeName('../a:b?.png')).toBe('.._a_b_.png'));
});
