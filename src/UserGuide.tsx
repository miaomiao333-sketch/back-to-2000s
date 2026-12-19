import {useEffect,useRef,useState} from 'react'
import {WindowTitle} from './WindowTitle'
import './pixel-font.css'

// The real User Guide: opened by the "?" key on the flip phone's keypad (an event, like Credits, so the keypad needs no plumbing). It is a separate window from Credits and from every other entry point.
// Written from the product as it is today (labels in quotes are the on-screen English labels). Traditional Chinese first, then English; the install steps match the Credits window.
export const OPEN_GUIDE='open-user-guide'

function Chinese(){
 return <section lang="zh-Hant" aria-label="繁體中文">
  <h3 className="guideLang">繁體中文</h3>
  <h3>1. 圖片收藏</h3>
  <p>手機畫面上的每個資料夾，就是一本收藏冊。每頁顯示 3 個資料夾，最後一格「+ New Folder」可以建立新的資料夾。</p>
  <ul>
   <li><b>建立資料夾：</b>選到「+ New Folder」，按 OK，輸入名稱，再按「Create」。</li>
   <li><b>匯入圖片：</b>按手機上的 MENU 鍵，選「Import Photos」，再按「Choose Photos」。可以一次選很多張；每張最多 12 MB，每個資料夾最多放 20 張。圖片只會在你的裝置上處理，不會上傳。</li>
   <li><b>管理收藏：</b>按 MENU，選「Library」。可以新增、重新命名、刪除資料夾，調整照片的順序（↑ ↓），把照片移到別的資料夾（Move photo），或刪除單張照片。完成後按「Done」。</li>
   <li><b>瀏覽圖片：</b>選好資料夾後按 OK，就會用 MP3 播放器瀏覽裡面的照片。</li>
  </ul>
  <h3>2. 手機操作</h3>
  <ul>
   <li>手機闔上時，點一下手機就會打開。</li>
   <li><b>▲ ▶ ▼ ◀ 方向鍵：</b>移動資料夾的選取框（用電腦時也可以按鍵盤的方向鍵）。</li>
   <li><b>OK：</b>進入選取的資料夾；功能選單開啟時，則是確認選項。</li>
   <li><b>數字鍵 1–9：</b>直接選取這一頁對應位置的資料夾。</li>
   <li><b>◂◂ ▸▸：</b>上一頁、下一頁的資料夾。</li>
   <li><b>♡：</b>開啟 Customize 裝飾視窗。</li>
   <li><b>MENU：</b>開啟功能選單（Library、Import Photos、Customize）。用上下方向鍵選擇，按 OK 確認；再按一次 MENU 關閉。</li>
   <li><b>?：</b>開啟這份使用說明。</li>
   <li><b>切換裝置：</b>在資料夾上按 OK，手機會切換成 MP3 播放器；在 MP3 上按 BACK，就會回到手機。</li>
  </ul>
  <h3>3. MP3 播放器</h3>
  <ul>
   <li><b>轉盤：</b>用手指或滑鼠沿著圓形轉盤繞圈，每轉一小段就換一張照片。轉得越快，換得越多張；手指停下來，就停在目前這一張。</li>
   <li><b>左右滑動：</b>在螢幕的照片上向左或向右滑動，也可以換照片。</li>
   <li><b>◀ ▶：</b>上一張、下一張。</li>
   <li><b>OK：</b>放大目前的照片。放大後可以使用 FX（濾鏡）、Adjust（調整構圖）、Save Original，按 × 關閉。</li>
   <li><b>Adjust 構圖調整：</b>決定照片在 MP3 螢幕裡要顯示哪一部分。拖曳照片（或用方向鍵）移動位置，「Center」回到置中，完成後按「Done」。每張照片會各自記住自己的位置。</li>
   <li><b>BACK：</b>回到手機。<b>♡：</b>開啟 Customize。</li>
  </ul>
  <h3>4. 自由裝飾</h3>
  <p>按 ♡（或 MENU →「Customize」）開啟裝飾視窗。上方有四個分頁：</p>
  <ul>
   <li><b>Colors：</b>更換機身配色。可以選現成的配色，也可以分別調整各個部位的顏色。</li>
   <li><b>Stickers：</b>挑選寶石的樣式和顏色，按「+ Add Gem」放到裝置上，再拖曳調整位置、用「Size」調整大小，不要的按「Remove」。「Remove default gems／Restore default gems」可以一次拿掉或恢復原本的寶石。</li>
   <li><b>Charms：</b>選擇吊飾。</li>
   <li><b>Wallpapers：</b>更換背景。勾選「Sync both devices」時，手機和 MP3 會使用同一個背景。</li>
  </ul>
  <p>翻蓋手機可以按上方的「Open phone／Close phone」，分別裝飾外殼和內側。滿意就按「Save」；不想保留按「Cancel」；「Undo」可以回到上一步。</p>
  <h3>5. 復古濾鏡</h3>
  <ul>
   <li><b>預覽並套用：</b>在 MP3 上按 OK 放大照片，再按「FX」，從選單選擇濾鏡：Flip Phone、Pixelate、Kira Kira 或 Purikura（選 Original 就是不套用）。選 Pixelate 時，可以用「Pixel size」滑桿調整像素的粗細。「Exit FX」可以離開濾鏡。</li>
   <li><b>Save Original：</b>儲存原始圖片，不套用任何濾鏡。</li>
   <li><b>Save Filtered Photo：</b>儲存套用濾鏡後的圖片（PNG）。</li>
   <li>圖片會下載到你的裝置。如果瀏覽器無法直接儲存，畫面上會出現「Open exported picture to save it」，點開圖片後再用瀏覽器儲存即可。</li>
  </ul>
  <h3>6. Snapshot</h3>
  <p>畫面角落的「Snapshot」按鈕，可以把你目前的專屬裝置連同背景拍成一張圖片。</p>
  <ul>
   <li>在視窗裡選擇 Photo ratio（9:16、4:5、1:1 或 16:9），再按「Save Snapshot」。</li>
   <li>如果瀏覽器無法直接儲存，會出現「Open snapshot to save it」，點開後再儲存圖片。</li>
  </ul>
  <h3>7. 將網站安裝成 App</h3>
  <p>Back to 2000s 可以直接安裝到手機主畫面，不需要透過 App Store 或 Google Play 下載，也不需要註冊帳號。</p>
  <h4>Android</h4>
  <p>使用 Chrome 開啟網站，點右上角的三點選單，選擇「Install app（安裝應用程式）」、「Install and create shortcut」或「Add to Home screen（加入主畫面）」。實際的選項名稱會因瀏覽器版本而不同。</p>
  <p>安裝成 App 後，在支援的 Android 裝置上，可以享受更沉浸的全螢幕體驗（實際效果會依裝置與系統而不同）。</p>
  <h4>iPhone／iPad</h4>
  <p>使用 Safari 或支援此功能的 Chrome 開啟網站，點「分享」按鈕，選擇「Add to Home Screen（加入主畫面）」。如果找不到這個選項，請改用 Safari。如果有「Open as Web App（作為網頁 App 開啟）」的選項，請將它開啟。</p>
  <h4>從社群平台開啟？</h4>
  <p>如果是從 Instagram、Threads 或其他社群平台開啟網站，而且找不到安裝選項，請改用 Safari 或 Chrome 直接開啟這個網站。</p>
  <p>建議先安裝成 App，再開始建立你的圖片收藏。左下角 Aki 標誌打開的 Credits 視窗裡，也有同樣的安裝說明。</p>
  <h3>8. 資料與隱私</h3>
  <ul>
   <li>圖片和客製化設定都儲存在你的裝置上，不會上傳。</li>
   <li>不同的瀏覽器之間，以及瀏覽器和已安裝的網頁 App 之間，收藏的資料不一定相通。</li>
   <li>清除網站資料可能會讓收藏消失，請自己保留原始圖片。</li>
   <li>安裝成 App 不代表可以離線使用。</li>
  </ul>
 </section>
}

function English(){
 return <section lang="en" aria-label="English">
  <h3 className="guideLang">English Guide</h3>
  <p className="creditsName"><b>Create your own little retro digital world!</b></p>
  <h3>1. Photo Collection</h3>
  <p>Each folder on the phone screen is a collection. The screen shows 3 folders per page, and the last slot, "+ New Folder," creates a new one.</p>
  <ul>
   <li><b>Create a folder:</b> Select "+ New Folder," press OK, type a name, then tap "Create."</li>
   <li><b>Import photos:</b> Press MENU on the phone, choose "Import Photos," then tap "Choose Photos." You can pick many at once, up to 12 MB each and up to 20 photos per folder. Photos are processed on your device and are never uploaded.</li>
   <li><b>Manage your collection:</b> Press MENU and choose "Library." You can add, rename and delete folders, reorder photos (↑ ↓), move a photo to another folder (Move photo), or delete a single photo. Tap "Done" when you are finished.</li>
   <li><b>Browse:</b> Select a folder and press OK to flip through its photos on the MP3 player.</li>
  </ul>
  <h3>2. Phone Controls</h3>
  <ul>
   <li>While the phone is closed, tap it to open it.</li>
   <li><b>▲ ▶ ▼ ◀ arrow keys:</b> Move the folder selection. On a computer you can use the keyboard arrow keys too.</li>
   <li><b>OK:</b> Open the selected folder. While the menu is showing, it confirms the highlighted choice.</li>
   <li><b>Number keys 1–9:</b> Jump straight to the folder in that position on the current page.</li>
   <li><b>◂◂ ▸▸:</b> Previous page and next page of folders.</li>
   <li><b>♡:</b> Open the Customize window.</li>
   <li><b>MENU:</b> Open the function menu (Library, Import Photos, Customize). Use the up and down arrows to choose, press OK to confirm, and press MENU again to close it.</li>
   <li><b>?:</b> Open this User Guide.</li>
   <li><b>Switching devices:</b> Press OK on a folder and the phone turns into the MP3 player. Press BACK on the MP3 player to return to the phone.</li>
  </ul>
  <h3>3. MP3 Player</h3>
  <ul>
   <li><b>Dial:</b> Run your finger or mouse around the round dial. Each small turn moves to the next photo; the faster you turn, the more photos you pass, and when you stop, it stays on the current one.</li>
   <li><b>Swipe:</b> Swipe left or right across the photo on the screen to change photos.</li>
   <li><b>◀ ▶:</b> Previous and next photo.</li>
   <li><b>OK:</b> Enlarge the current photo. From there you can use FX (filters), Adjust (framing) and Save Original. Tap × to close.</li>
   <li><b>Adjust:</b> Choose which part of the photo shows on the MP3 screen. Drag the photo (or use the arrow keys) to move it, tap "Center" to reset it, then tap "Done." Each photo remembers its own position.</li>
   <li><b>BACK:</b> Return to the phone. <b>♡:</b> Open Customize.</li>
  </ul>
  <h3>4. Customization</h3>
  <p>Press ♡ (or MENU → "Customize") to open the customizing window. It has four tabs:</p>
  <ul>
   <li><b>Colors:</b> Change the body colors. Pick a ready-made scheme, or adjust the color of each part.</li>
   <li><b>Stickers:</b> Choose a gem style and color, tap "+ Add Gem" to place it on the device, then drag it into position, resize it with "Size," or tap "Remove." "Remove default gems / Restore default gems" takes away or brings back the original gems all at once.</li>
   <li><b>Charms:</b> Choose a charm.</li>
   <li><b>Wallpapers:</b> Change the background. With "Sync both devices" ticked, the phone and the MP3 player share the same background.</li>
  </ul>
  <p>On the flip phone, use "Open phone / Close phone" at the top to decorate the outside and the inside separately. Tap "Save" to keep your changes, "Cancel" to drop them, or "Undo" to go back one step.</p>
  <h3>5. Retro Photo FX</h3>
  <ul>
   <li><b>Preview and apply:</b> On the MP3 player, press OK to enlarge a photo, tap "FX," then pick a filter from the list: Flip Phone, Pixelate, Kira Kira or Purikura (Original means no filter). With Pixelate, use the "Pixel size" slider to change how chunky the pixels are. Tap "Exit FX" to leave the filters.</li>
   <li><b>Save Original:</b> Saves the original picture with no filter.</li>
   <li><b>Save Filtered Photo:</b> Saves the picture with the filter applied (PNG).</li>
   <li>Pictures are downloaded to your device. If your browser cannot save directly, "Open exported picture to save it" appears; open the picture and save it from your browser.</li>
  </ul>
  <h3>6. Snapshot</h3>
  <p>The small "Snapshot" button in the corner turns your own device, together with its background, into a picture.</p>
  <ul>
   <li>Choose a Photo ratio (9:16, 4:5, 1:1 or 16:9) in the window, then tap "Save Snapshot."</li>
   <li>If your browser cannot save directly, "Open snapshot to save it" appears; open the picture and save it from there.</li>
  </ul>
  <h3>7. Install as an App</h3>
  <p>You can install Back to 2000s on your phone's Home Screen. There is no need to download it from the App Store or Google Play, and no account is required.</p>
  <h4>Android</h4>
  <p>Open Back to 2000s in Chrome. Tap the three-dot browser menu, then choose "Install app," "Install and create shortcut" or "Add to Home screen." The wording depends on your browser version.</p>
  <p>Once installed, supported Android devices can offer a more immersive, full-screen experience. The result depends on your device and system.</p>
  <h4>iPhone / iPad</h4>
  <p>Open Back to 2000s in Safari, or in Chrome if it supports this. Tap the Share button, then choose "Add to Home Screen." If you do not see it, try Safari. If "Open as Web App" is available, turn it on.</p>
  <h4>Opening from social media?</h4>
  <p>If you opened the website from Instagram, Threads or another social app and cannot find the install option, open the website directly in Safari or Chrome instead.</p>
  <p>We recommend installing the app first, then starting your collection. The same steps are in the Credits window (the Aki logo at the bottom left).</p>
  <h3>8. Your Data &amp; Privacy</h3>
  <ul>
   <li>Your pictures and customization settings are stored on your device and are never uploaded.</li>
   <li>Collections may not carry over between different browsers, or between a browser and an installed web app.</li>
   <li>Clearing the site's data may remove your collection, so keep your original image files.</li>
   <li>Installing the app does not enable offline use.</li>
  </ul>
 </section>
}

function GuideDialog({close}:{close:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
  const back=document.activeElement as HTMLElement|null   // the "?" key: focus returns there when the window closes
  dialog.current?.showModal()
  return ()=>{const to=back&&back!==document.body&&back.isConnected?back:document.querySelector<HTMLElement>('.handset .dialkeys button[aria-label="User Guide"]');to?.focus({preventScroll:true})}
 },[])
 return <dialog ref={dialog} className="creditsDialog guideDialog sheet utility" aria-label="User Guide" onCancel={e=>{e.preventDefault();close()}}>
  <WindowTitle title="User Guide" kind="bow" close={close}/>
  <div className="creditsBody guideBody">
   <p className="creditsName"><b>Welcome to Back to 2000s!</b><br/>打造屬於你的復古數位小世界！</p>
   <Chinese/>
   <English/>
  </div>
  <div className="creditsActions"><button type="button" onClick={close}>OK</button></div>
 </dialog>
}
export function UserGuide(){
 const [open,setOpen]=useState(false)
 useEffect(()=>{const show=()=>setOpen(true);window.addEventListener(OPEN_GUIDE,show);return()=>window.removeEventListener(OPEN_GUIDE,show)},[])
 return open?<GuideDialog close={()=>setOpen(false)}/>:null
}
