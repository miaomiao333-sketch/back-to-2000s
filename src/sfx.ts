// Product sound + haptics (final plan): one electronic key beep (Flip Phone keys, MP3 metal keys), one folder-select sound,
// vibration feedback for the MP3 dial, and a hook for the transition sound. No audio files, no libraries: the two sounds are synthesized
// with Web Audio on first use (a user gesture), so nothing is downloaded or run in the background. Settings persist in localStorage.
// Sounds: "Pip" key beep and "Hop" folder sound chosen from the Sound Lab round.

// Sound and vibration are always on (the switches were removed from the dress box). A "mt.sfx.v1" value left by the old switches is deleted once at
// start-up, so nobody stays muted because they once turned a switch off. Unsupported devices simply skip vibration (no sound is substituted).
const settings={sound:true,haptics:true}
// Temporary silence (not a setting): the Pink Webcore Help screen is completely silent, so for its few seconds every sound and vibration is held back; nothing is stored.
let hushed=false
export function hush(on:boolean){hushed=on;if(on){clearTimeout(pendingKey);clearInterval(fade);try{transitionAudio?.pause()}catch{/* ignore */}}}
try{localStorage.removeItem('mt.sfx.v1')}catch{/* storage unavailable */}
export const hapticsSupported=()=>typeof navigator!=='undefined'&&typeof navigator.vibrate==='function'

// ---- sound -------------------------------------------------------------------------------------------------------------------
let ctx:AudioContext|null=null,out:AudioNode|null=null,pendingKey=0,voices=0
function context(){
  if(ctx)return ctx
  const AC=window.AudioContext??(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext
  if(!AC)return null
  ctx=new AC({latencyHint:'interactive'})
  const vol=ctx.createGain(),lp=ctx.createBiquadFilter(),comp=ctx.createDynamicsCompressor()   // gentle high-cut + limiter: no harsh highs, no pile-up when keys are mashed
  vol.gain.value=.85;lp.type='lowpass';lp.frequency.value=9500;lp.Q.value=.5
  comp.threshold.value=-16;comp.knee.value=8;comp.ratio.value=10;comp.attack.value=.002;comp.release.value=.09
  vol.connect(lp);lp.connect(comp);comp.connect(ctx.destination);out=vol
  return ctx
}
/** Run once the context is really running (the very first press creates it suspended; scheduling earlier could land in the past and be silent). */
function whenRunning(run:(c:AudioContext)=>void){
  const c=context();if(!c)return
  if(c.state==='running')run(c);else void c.resume().then(()=>run(c)).catch(()=>{/* blocked by the browser: stay silent */})
}
const FLOOR=.0001
function tone(c:AudioContext,type:OscillatorType,f:number,t:number,dur:number,peak:number,hold:number,lp:number){
  if(voices>24||!out)return
  const osc=c.createOscillator(),g=c.createGain(),f1=c.createBiquadFilter(),att=.0012,dec=Math.max(.004,dur-att-hold)
  osc.type=type;osc.frequency.value=f;f1.type='lowpass';f1.frequency.value=lp
  g.gain.setValueAtTime(FLOOR,t);g.gain.exponentialRampToValueAtTime(peak,t+att);g.gain.setValueAtTime(peak,t+att+hold)   // click-free: tiny attack, hold, exponential decay, exact zero
  g.gain.exponentialRampToValueAtTime(FLOOR,t+att+hold+dec);g.gain.setValueAtTime(0,t+att+hold+dec+.002)
  osc.connect(f1);f1.connect(g);g.connect(out);voices++;osc.onended=()=>{voices--;osc.disconnect()}
  osc.start(t);osc.stop(t+dur+.02)
}
const penta=[0,2,4,7,9,12,14,16,19,21,24,26],order='123456789*0#'
const pitch=(label:string)=>784*Math.pow(2,penta[Math.max(0,order.indexOf(label))]/12)

/** Map any key element (phone keypad or MP3 key) to a keypad label, so every key has its own fixed pitch of the same beep. */
export function pitchOf(el:Element):string{
  const label=el.getAttribute('aria-label')??'',text=(el.textContent??'').trim()
  const named:Record<string,string>={'Up':'2','Right':'6','Down':'8','Left':'4','Previous page':'1','Next page':'3','Open Customize':'7','Menu':'9','User Guide':'#','Previous photo':'4','Next photo':'6'}
  if(named[label])return named[label]
  if(text.startsWith('OK'))return '5'
  if(text.startsWith('BACK'))return '2'
  const c=text[0]==='＊'?'*':text[0]==='＃'?'#':text[0]
  return order.includes(c)?c:'5'
}
export const sfx={
  /** Electronic key beep ("Pip": square wave, 58 ms). Deferred by one task so a folder-select sound in the same press can replace it (never both). */
  key(label:string){
    if(!settings.sound||hushed)return
    clearTimeout(pendingKey)
    pendingKey=window.setTimeout(()=>whenRunning(c=>tone(c,'square',pitch(label),c.currentTime+.005,.058,.16,.018,5200)),0)
  },
  /** Folder-select sound ("Hop": two quick rising notes). Cancels the key beep of the same press. */
  folder(){
    if(!settings.sound||hushed)return
    clearTimeout(pendingKey)
    whenRunning(c=>{const t=c.currentTime+.005;tone(c,'square',1568,t,.045,.14,.012,5600);tone(c,'square',2093,t+.05,.07,.14,.022,5600)})
  },
  /** Transition sound ("Kira Kira", OtoLogic): src/audio/kira-kira.(mp3|ogg|wav). The file is a few seconds long, so only its first ~480 ms is heard:
   *  it fades out from 330 ms to end with the 440 ms animation (never lengthens it). No file => nothing plays (no substitute sound). */
  transition(){
    if(!settings.sound||hushed||!transitionUrl)return
    try{
      const a=transitionAudio??=new Audio(transitionUrl);a.preload='auto'
      clearInterval(fade);a.pause();a.currentTime=0;a.volume=.9
      void a.play().catch(()=>{})
      window.setTimeout(()=>{let v=.9;clearInterval(fade);fade=window.setInterval(()=>{v-=.9/5;if(v<=.02){clearInterval(fade);a.pause();a.currentTime=0;a.volume=.9}else a.volume=v},30)},330)
    }catch{/* ignore */}
  },
}
const found=Object.values(import.meta.glob<string>('./audio/kira-kira.{mp3,ogg,wav}',{eager:true,query:'?url',import:'default'}))
const transitionUrl:string|undefined=found[0]
let transitionAudio:HTMLAudioElement|undefined,fade=0
// preload the file once the page is idle, so the first transition starts in sync
if(transitionUrl&&typeof window!=='undefined')window.addEventListener('load',()=>{const idle=(window as unknown as {requestIdleCallback?:(f:()=>void,o?:{timeout:number})=>void}).requestIdleCallback;(idle?idle:(f:()=>void)=>setTimeout(f,1500))(()=>{transitionAudio??=new Audio(transitionUrl);transitionAudio.preload='auto';transitionAudio.load()},{timeout:4000})})

// ---- vibration (MP3 dial / swipe) --------------------------------------------------------------------------------------------
// Measured: on every actual picture change (dial step or LCD swipe) navigator.vibrate IS called once. A 6 ms pulse is below what phone vibration
// motors can render (they need ~10-20 ms to spin up), so it was ineffective on real hardware; the pulse is now PULSE ms. Pulses start at most
// every MIN_GAP ms, so fast spinning is dense but always has a pause between pulses (never one continuous buzz).
const PULSE=18,MIN_GAP=80
let lastBuzz=0,idle=0
export const haptic={
  /** One short, light buzz per actual picture change. */
  tick(){
    if(!settings.haptics||hushed||!hapticsSupported())return
    const now=performance.now();if(now-lastBuzz<MIN_GAP)return
    lastBuzz=now;navigator.vibrate(PULSE)
    clearTimeout(idle);idle=window.setTimeout(haptic.stop,PULSE+120)   // safety net: no pending vibration once the rotation has stopped
  },
  /** Stop when rotation ends. A pulse that is still playing is left to finish (it is only PULSE ms), so the last tick is not cut short.
   *  Unsupported devices: nothing happens, and no sound is substituted. */
  stop(){clearTimeout(idle);if(hapticsSupported()&&performance.now()-lastBuzz>PULSE+6)navigator.vibrate(0)},
}
