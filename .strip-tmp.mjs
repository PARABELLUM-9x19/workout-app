import { moveFrame } from '/home/user/workout-app/js/stickman.js';
import { chromium } from 'playwright';
const ids = ['march','armCircle','bandDislocate','chestOpen','pullApart','catCow','legSwing','squat','goodMorning','bandHip','wgs'];
const T = {march:1.8,armCircle:2.4,bandDislocate:4.8,chestOpen:2.2,pullApart:3,catCow:4.4,legSwing:1.8,squat:4.6,goodMorning:3.5,bandHip:2,wgs:3.4};
let h = '<body style="background:#111;color:#aaa;margin:0;font:12px sans-serif">';
for (const id of ids) { h += `<div style="display:flex;gap:2px">`; for (let k=0;k<6;k++){ const f=moveFrame(id,T[id]*k/6); h+=`<div><svg viewBox="0 0 300 215" width="180">${f.svg}</svg><br>${id} ${f.label}</div>`;} h+='</div>'; }
const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1100,height:2900}});
await p.setContent(h); await p.screenshot({path:'/tmp/qa/strip.png', fullPage:true}); await b.close();
