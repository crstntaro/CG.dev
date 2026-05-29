/* ===========================================================
   sfx.js — chiptune sound effects (Web Audio, no files)
   window.SFX.play(name) · .toggle() · .isOn()
   =========================================================== */
window.SFX = (function(){
  let ctx = null;
  let on = localStorage.getItem('cgdev.sfx') !== '0';   // default ON

  function ac(){
    if(!ctx){ try{ ctx = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ ctx=null; } }
    return ctx;
  }

  // a single square/saw "beep"
  function tone(freq, start, dur, type='square', vol=0.10){
    const c = ac(); if(!c) return;
    const t0 = c.currentTime + start;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  const SEQ = {
    click:  ()=> tone(440, 0, 0.06, 'square', 0.09),
    blip:   ()=> tone(720, 0, 0.045,'square', 0.05),
    confirm:()=> [523,659,784,1047].forEach((f,i)=> tone(f, i*0.06, 0.12,'square',0.10)),  // coin
    deny:   ()=>{ tone(196,0,0.13,'sawtooth',0.11); tone(130,0.12,0.20,'sawtooth',0.11); }, // buzz
    warp:   ()=>{ for(let i=0;i<9;i++) tone(280+i*110, i*0.035, 0.09,'square',0.06); },
    toggle: ()=> tone(880, 0, 0.05,'square', 0.08),
    save:   ()=> [659,988].forEach((f,i)=> tone(f, i*0.07, 0.11,'square',0.09))
  };

  function play(name){
    if(!on) return;
    const c = ac(); if(c && c.state === 'suspended') c.resume();
    (SEQ[name] || SEQ.click)();
  }
  function setOn(v){ on = v; localStorage.setItem('cgdev.sfx', v ? '1' : '0'); }

  return { play, setOn, isOn:()=>on, toggle(){ setOn(!on); return on; } };
})();
