const { validateLayout } = require('./schema');
const node = (id, type, x, y, w, h, extra = {}) => ({ id, type, x, y, w, h, ...extra });
const PRESETS = [
    validateLayout({version:1,id:'builtin-deck',name:'夜想丝缎',ratio:'16:9',background:'#15111d',nodes:[
        node('disc','vinyl',47,8,46,74),node('title','title',6,28,39,18,{fontSize:42}),node('artist','artist',7,48,34,9,{fontSize:18}),node('controls','controls',10,72,30,15),node('progress','progress',49,88,42,6)
    ]}),
    validateLayout({version:1,id:'builtin-lyrics',name:'霞诗子手稿',ratio:'16:9',background:'#1d1624',nodes:[
        node('cover','cover',6,12,35,55),node('title','title',6,71,36,13,{fontSize:34}),node('lyrics','lyrics',47,15,46,50),node('controls','controls',54,72,33,14),node('progress','progress',49,89,43,5)
    ]}),
    validateLayout({version:1,id:'builtin-minimal',name:'绯色书签',ratio:'4:3',background:'#261420',nodes:[
        node('cover','cover',31,7,38,47),node('title','title',22,56,56,13,{fontSize:34}),node('artist','artist',25,70,50,8,{fontSize:18}),node('controls','controls',29,81,42,14)
    ]}),
];
const matchPreset = layout => PRESETS.find(p => p.ratio === layout.ratio && p.nodes.length === layout.nodes.length && p.nodes.every((n,i) => ['type','x','y','w','h','hidden'].every(k=>n[k]===layout.nodes[i][k])));
const uid = prefix => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
const copyLayout = layout => validateLayout({ ...layout, id: uid('style'), name: `${layout.name} · 副本` });
module.exports = { PRESETS, matchPreset, uid, copyLayout };
