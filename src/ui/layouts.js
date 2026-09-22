const { validateLayout } = require('./schema');
const node = (id, type, x, y, w, h, extra = {}) => ({ id, type, x, y, w, h, ...extra });
const PRESETS = [
    validateLayout({ version:1, id:'builtin-deck', name:'唱片机', ratio:'16:9', background:'#302637', nodes:[
        node('deck','deck',38,10,58,70), node('title','title',5,28,30,15,{fontSize:40}),
        node('artist','artist',5,45,30,8,{fontSize:18}), node('controls','controls',36,83,30,8),
        node('progress','progress',18,92,64,5), node('volume','volume',78,84,17,6),
    ] }),
    validateLayout({ version:1, id:'builtin-lyrics', name:'沉浸歌词', ratio:'16:9', background:'#211b29', nodes:[
        node('cover','cover',5,16,35,53), node('title','title',5,73,35,8,{fontSize:28}),
        node('artist','artist',5,82,35,6,{fontSize:16}), node('lyrics','lyrics',46,12,48,63,{fontSize:30}),
        node('controls','controls',55,81,31,8), node('progress','progress',47,92,46,5),
    ] }),
    validateLayout({ version:1, id:'builtin-minimal', name:'封面', ratio:'4:3', background:'#281f2b', nodes:[
        node('cover','cover',30,8,40,46), node('title','title',20,57,60,9,{fontSize:32}),
        node('artist','artist',25,68,50,5,{fontSize:17}), node('controls','controls',28,78,44,10),
        node('progress','progress',15,92,70,4),
    ] }),
];
const uid = prefix => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
const copyLayout = layout => validateLayout({ ...layout, id: uid('style'), name: `${layout.name} · 副本` });
module.exports = { PRESETS, uid, copyLayout };
