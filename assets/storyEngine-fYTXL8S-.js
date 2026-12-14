import{A as at,H as ft,D as Bt,g as z,V as St}from"./index-CpWOk3ih.js";const kt={headingZh:"致一百天的我們",headingVi:"Gửi Mỹ Lan — 100 Ngày Yêu Thương"},ht={titleZh:"100天愛的兌換券",usedLabelZh:"已兌換",usedLabelVi:"Đã sử dụng",nextBtnLabel:"繼續 · Tiếp tục →"},Wt=[{id:"hug",icon:"🤍",zh:"一次無條件的擁抱",vi:"Một cái ôm vô điều kiện"},{id:"milktea",icon:"🧋",zh:"一杯你想喝的奶茶",vi:"Một ly trà sữa em thích"},{id:"date",icon:"✨",zh:"一次你決定的約會",vi:"Một buổi hẹn em quyết định"},{id:"sorry",icon:"🕊️",zh:"吵架後我先道歉",vi:"Giận nhau anh xin lỗi trước"},{id:"meal",icon:"🍲",zh:"一頓我親手做的飯",vi:"Một bữa cơm anh tự nấu"},{id:"trip",icon:"✈️",zh:"一次說走就走的小旅行",vi:"Một chuyến đi bất chợt"}],Mt={titleZh:"下一個100天想和你一起做的事",titleVi:"100 ngày tới muốn cùng em làm"},Dt=[{id:"pingxi",zh:"一起去平溪放天燈",vi:"Cùng thả đèn trời ở Bình Khê"},{id:"taipei101",zh:"一起跨年看101煙火",vi:"Cùng đón giao thừa xem pháo hoa 101"},{id:"beach",zh:"再去一次那片海",vi:"Quay lại bãi biển ấy"},{id:"cook",zh:"一起學做一道菜",vi:"Cùng học nấu một món"},{id:"photoshoot",zh:"拍一張正式的情侶照",vi:"Chụp một bộ ảnh đôi thật đẹp"}];function Ot(f){return new Promise(h=>{const y=new Image;y.crossOrigin="anonymous",y.onload=()=>h(y),y.onerror=()=>h(null),y.src=f})}function $t(f,h,y){const e=16*Math.pow(Math.sin(f),3),w=-(13*Math.cos(f)-5*Math.cos(2*f)-2*Math.cos(3*f)-Math.cos(4*f));return{x:e/16*h,y:w/16*y}}function qt(f,h,y,e,w,V,K="50% 45%"){const H=String(K||"").match(/([\d.]+)%\s+([\d.]+)%/),G=H?Number(H[1])/100:.5,I=H?Number(H[2])/100:.45,E=h.width/Math.max(1,h.height),C=w/Math.max(1,V);let $=h.width,_=h.height,Q=0,J=0;E>C?($=h.height*C,Q=Math.max(0,Math.min(h.width-$,G*h.width-$*.5))):(_=h.width/C,J=Math.max(0,Math.min(h.height-_,I*h.height-_*.5))),f.drawImage(h,Q,J,$,_,y,e,w,V)}async function zt(){const y=document.createElement("canvas");y.width=1080,y.height=1920;const e=y.getContext("2d"),w=e.createLinearGradient(0,0,0,1920);w.addColorStop(0,"#240f14"),w.addColorStop(.45,"#17090c"),w.addColorStop(1,"#0d0406"),e.fillStyle=w,e.fillRect(0,0,1080,1920);const V=e.createRadialGradient(1080/2,1920*.48,40,1080/2,1920*.48,560);V.addColorStop(0,"rgba(244, 182, 194, 0.24)"),V.addColorStop(.55,"rgba(217, 178, 111, 0.12)"),V.addColorStop(1,"rgba(13, 4, 6, 0)"),e.fillStyle=V,e.fillRect(0,0,1080,1920);for(let u=0;u<85;u++){const P=(u*197+43)%1020+30,T=(u*313+71)%1840+40,N=1.2+u%4*.9;e.fillStyle=u%3===0?"rgba(244, 182, 194, 0.48)":"rgba(255, 226, 184, 0.52)",e.beginPath(),e.arc(P,T,N,0,Math.PI*2),e.fill()}e.strokeStyle="rgba(255, 226, 184, 0.34)",e.lineWidth=3,e.strokeRect(42,42,996,1836),e.strokeStyle="rgba(244, 182, 194, 0.18)",e.lineWidth=1.5,e.strokeRect(54,54,972,1812),e.textAlign="center",e.fillStyle="#ffe2b8",e.font="600 66px 'Noto Serif TC', 'PingFang TC', Georgia, serif",e.fillText("我們的記憶",1080/2,195),e.fillStyle="#f4b6c2",e.font="500 28px 'Be Vietnam Pro', sans-serif",e.fillText("100 Ngày Yêu Nhau · Digital Polaroid Keepsake",1080/2,248);const K=await Promise.all(at.map(u=>Ot(u.thumbSrc))),H=new Map(at.map((u,P)=>[u.id,{photo:u,img:K[P]}])),G=1080/2,I=910;e.save(),e.translate(G,I+20),e.beginPath();for(let u=0;u<=120;u++){const P=u/120*Math.PI*2,T=$t(P,420,400);u===0?e.moveTo(T.x,T.y):e.lineTo(T.x,T.y)}e.closePath(),e.shadowColor="rgba(244, 182, 194, 0.85)",e.shadowBlur=42,e.strokeStyle="rgba(244, 182, 194, 0.58)",e.lineWidth=6,e.stroke(),e.restore();const E=at.filter(u=>!u.isHero),C=[{count:34,sx:400,sy:380,size:78},{count:22,sx:270,sy:256,size:78},{count:12,sx:145,sy:138,size:74}];let $=0;C.forEach((u,P)=>{for(let T=0;T<u.count;T++){const N=(T+P*.35)/u.count*Math.PI*2,X=$t(N,u.sx,u.sy),U=E[$*7%E.length];$++;const D=H.get(U.id);if(!(D!=null&&D.img))continue;const S=u.size,B=u.size*1.12,tt=G+X.x-S/2,j=I+X.y-B/2;e.save(),e.translate(tt+S/2,j+B/2),e.rotate(($%5-2)*3.5*Math.PI/180),e.fillStyle="#faf3e8",e.shadowColor="rgba(0,0,0,0.45)",e.shadowBlur=10,e.fillRect(-S/2-3,-B/2-3,S+6,B+10),e.shadowBlur=0,qt(e,D.img,-S/2,-B/2,S,B,U.objectPosition),e.restore()}});const _=H.get(ft.id);_!=null&&_.img&&(e.save(),e.translate(G,I-10),e.fillStyle="#fcf6ee",e.shadowColor="rgba(0,0,0,0.62)",e.shadowBlur=24,e.fillRect(-250/2-12,-215/2-12,274,271),e.shadowBlur=0,qt(e,_.img,-250/2,-215/2,250,215,ft.objectPosition),e.fillStyle="#6d1829",e.font="italic 600 22px 'Cormorant Garamond', Georgia, serif",e.fillText(ft.displayDate||"2026.10.26",0,215/2+24),e.restore()),e.fillStyle="#ffe2b8",e.font="700 84px 'Cormorant Garamond', Georgia, serif",e.fillText("100",1080/2,1525),e.fillStyle="#f4b6c2",e.font="600 38px 'Noto Serif TC', 'Be Vietnam Pro', serif",e.fillText("光達 ❤ 美蘭 · 100天",1080/2,1605),e.fillStyle="rgba(255, 246, 234, 0.9)",e.font="500 30px 'Cormorant Garamond', 'Be Vietnam Pro', serif",e.fillText(Bt.replace(/\s*—\s*/g,"—"),1080/2,1662),e.fillStyle="rgba(255, 226, 184, 0.62)",e.font="500 22px 'Be Vietnam Pro', sans-serif",e.fillText("Chỉ cần cùng em — đâu cũng là nhà",1080/2,1735);const Q=await new Promise(u=>y.toBlob(u,"image/png"));return{dataUrl:y.toDataURL("image/png"),blob:Q,width:1080,height:1920}}const Y=[{id:"day1",index:1,chapterZh:"序章 · 第一天",chapterVi:"Ngày đầu tiên",theme:"theme-noir",transition:"tr-gold-sparkle",durationMs:6500,interactive:!1,dayStart:1,dayEnd:8,preloadIds:["p23"]},{id:"numbers",index:2,chapterZh:"我們的數字",chapterVi:"Những con số của chúng mình",theme:"theme-espresso",transition:"tr-flash-pop",durationMs:9e3,interactive:!1,dayStart:9,dayEnd:15,preloadIds:["p11","p13","p03"],metrics:[{target:100,suffix:"",unitZh:"天",unitVi:"100 ngày bên nhau"},{target:2400,suffix:"",unitZh:"小時",unitVi:"2.400 giờ đồng hành"},{target:144e3,suffix:"",unitZh:"分鐘",unitVi:"144.000 phút dịu dàng"},{target:at.length,suffix:"",unitZh:"張照片",unitVi:`${at.length} khung hình kỷ niệm`},{target:1,suffix:"",unitZh:"支影片",unitVi:"1 thước phim đời thường"},{target:null,textZh:"無數次笑到停不下來",unitZh:"",unitVi:"Vô số lần cười không dừng được"}]},{id:"sep_beach",index:3,chapterZh:"九月 · 海邊與陽光",chapterVi:"Tháng 9 · Biển xanh & Nắng vàng",theme:"theme-sea",transition:"tr-slide-left",durationMs:8500,interactive:!1,dayStart:16,dayEnd:24,preloadIds:["p11","p13","p03","p14","p12"]},{id:"quiz",index:4,chapterZh:"小測驗 · 猜猜看",chapterVi:"Mini Quiz · Đố em nhớ",theme:"theme-sea",transition:"tr-zoom-wave",durationMs:null,interactive:!0,dayStart:25,dayEnd:35,preloadIds:["p12","p17","p18","p20"]},{id:"oct_sunset",index:5,chapterZh:"十月 · 海邊夕陽",chapterVi:"Tháng 10 · Hoàng hôn dịu êm",theme:"theme-sunset",transition:"tr-crossfade-dream",durationMs:11e3,interactive:!1,dayStart:36,dayEnd:47,preloadIds:["p17","p18","p20","p19","p15"]},{id:"half_heart",index:6,chapterZh:"紅色燈塔旁 · 半顆愛心",chapterVi:"Hải đăng đỏ · Ghép nửa trái tim",theme:"theme-sunset",transition:"tr-paper-tear",durationMs:null,interactive:!0,dayStart:47,dayEnd:55,preloadIds:["p26","p10","p05","p06","p08","p09"]},{id:"nov_photobooth",index:7,chapterZh:"十一月的夜 · 人生四格",chapterVi:"Tháng 11 · Dải ảnh Photobooth",theme:"theme-night",transition:"tr-polaroid-flip",durationMs:9e3,interactive:!1,dayStart:56,dayEnd:68,preloadIds:["p05","p06","p08","p09","p04"]},{id:"meal_video",index:8,chapterZh:"一起吃飯的日常",chapterVi:"Những bữa cơm bên nhau",theme:"theme-night",transition:"tr-iris-zoom",durationMs:8e3,interactive:!1,dayStart:69,dayEnd:71,preloadIds:["p21","p22"]},{id:"tamsui_mountain",index:9,chapterZh:"十一月二十 · 淡水河口",chapterVi:"Núi Đạm Thủy · Gió chiều",theme:"theme-night",transition:"tr-curtain-wipe",durationMs:7e3,interactive:!1,dayStart:72,dayEnd:78,preloadIds:["p22","p21","p07","p02"]},{id:"polaroid_rub",index:10,chapterZh:"11.28 · 顯影這張照片",chapterVi:"Rửa tấm ảnh Polaroid",theme:"theme-night",transition:"tr-whiteout-polaroid",durationMs:null,interactive:!0,dayStart:79,dayEnd:94,preloadIds:["p07","p02","p24","p25","p16"]},{id:"climax_100",index:11,chapterZh:"第一百天 · 放天燈",chapterVi:"Cao trào 100 ngày · Thả đèn trời",theme:"theme-climax",transition:"tr-gold-flash",durationMs:null,interactive:!0,dayStart:95,dayEnd:100,preloadIds:["p23","p11","p21","p05","p16"]},{id:"letter_kinetic",index:12,chapterZh:kt.headingZh,chapterVi:kt.headingVi,theme:"theme-wine",transition:"tr-ink-blur",durationMs:22500,interactive:!1,dayStart:100,dayEnd:100,preloadIds:["p23","p11","p21","p05","p16","p18"],beats:[{bgId:"p23",zh:"美蘭：2026年9月9日，我們正式牽起了手。從那天起，平凡的日子都變成了閃閃發亮的回憶。",vi:"Mỹ Lan à, ngày 09.09.2026 mình chính thức nắm tay nhau. Từ hôm đó, những ngày bình thường đều hóa thành ký ức lấp lánh."},{bgId:"p11",zh:"九月的海邊，你坐在沙灘上看著粉紅色的風箏；",vi:"Tháng 9 ở biển, em ngồi trên cát ngắm cánh diều hồng;"},{bgId:"p21",zh:"黃昏的山上，我們一起看著整片淡水河口；",vi:"chiều hoàng hôn trên núi, mình cùng nhìn trọn cửa sông Đạm Thủy;"},{bgId:"p05",zh:"十一月的深夜，我們敷著黃瓜面膜笑到停不下來。",vi:"những đêm tháng 11, hai đứa đắp mặt nạ dưa leo cười không dừng được."},{bgId:"p16",zh:"謝謝你陪我走過這100天。下一個100天、下一個100個月，我都想繼續牽著你的手。",vi:"Cảm ơn em đã ở bên anh suốt 100 ngày qua. 100 ngày tới, 100 tháng tới, anh vẫn muốn nắm tay em như ngày đầu.",signatureZh:"—— 光達",signatureVi:"— Quang Đạt"}]},{id:"love_you",index:13,chapterZh:"我愛你",chapterVi:"Anh yêu em",theme:"theme-wine",transition:"tr-petal-bloom",durationMs:6e3,interactive:!1,dayStart:100,dayEnd:100,preloadIds:["p18"]},{id:"coupons",index:14,chapterZh:"100天愛的兌換券",chapterVi:"Phiếu đổi quà tình yêu",theme:"theme-wine",transition:"tr-ticket-slide",durationMs:null,interactive:!0,dayStart:100,dayEnd:100,preloadIds:[]},{id:"next100",index:15,chapterZh:"下一個100天",chapterVi:"100 ngày tới cùng em",theme:"theme-wine",transition:"tr-notebook-unfold",durationMs:null,interactive:!0,dayStart:100,dayEnd:100,preloadIds:["p16"]},{id:"finale_save",index:16,chapterZh:"我們的第一百天紀念",chapterVi:"Lưu giữ kỷ niệm 100 ngày",theme:"theme-wine",transition:"tr-shutter-pop",durationMs:null,interactive:!0,dayStart:100,dayEnd:100,preloadIds:[]}],Et="memory100_redeemed_coupons_v2",Ct="memory100_next100_checked_v2";function Tt(f,h){try{const y=window.localStorage.getItem(f);return y?JSON.parse(y):h}catch{return h}}function Lt(f,h){try{window.localStorage.setItem(f,JSON.stringify(h))}catch{}}function It(f,h,y=8){for(let e=0;e<y;e++){const w=document.createElement("span");w.className="floating-heart-burst",w.textContent=e%3===0?"✨":"❤",w.style.left=`${f-8}px`,w.style.top=`${h-8}px`,w.style.setProperty("--dx",`${Math.round((Math.random()-.5)*110)}px`),w.style.setProperty("--dy",`${Math.round(-50-Math.random()*65)}px`),document.body.appendChild(w),window.setTimeout(()=>w.remove(),950)}}function Gt(f){const h=["#ffe2b8","#f4b6c2","#7cd4ff","#ffd166","#ffffff"];for(let y=0;y<28;y++){const e=document.createElement("span");e.className="quiz-confetti-dot",e.style.left=`${15+Math.random()*70}%`,e.style.background=h[y%h.length],e.style.setProperty("--cx",`${Math.round((Math.random()-.5)*180)}px`),e.style.setProperty("--cy",`${Math.round(-120-Math.random()*140)}px`),e.style.animationDelay=`${Math.random()*120}ms`,f.appendChild(e),window.setTimeout(()=>e.remove(),1100)}}function jt({stageRoot:f,audio:h,isLiteMode:y=!1,onShowClimaxWebGL:e,onHideClimaxWebGL:w,onEnterDigitalFrame:V}){const K=new Set,H=[],G=[];let I=null,E=0,C=!1,$=!1,_=0,Q=0,J=0,u=0,P=!1,T=null,N=0,X=0,U=0,D=1,S=null;function B(){for(;H.length;)clearTimeout(H.pop());for(;G.length;)clearInterval(G.pop());if(X&&(cancelAnimationFrame(X),X=0),I){try{I()}catch{}I=null}}function tt(n,c){const b=window.setTimeout(n,c);return H.push(b),b}function j(n,c){const b=window.setInterval(n,c);return G.push(b),b}function Pt(n){[n,n+1,n+2].forEach(c=>{const b=Y[c];b!=null&&b.preloadIds&&b.preloadIds.forEach(L=>{const F=z(L);if(!F||K.has(L))return;K.add(L);const it=new Image;it.src=F.fullSrc})})}f.innerHTML=`
    <div class="story-shell theme-noir" id="story-shell">
      <div class="story-bg-glow" aria-hidden="true"></div>
      <div class="story-flash-overlay" id="story-flash-overlay" aria-hidden="true"></div>

      <header class="story-topbar" id="story-topbar">
        <div class="story-progress-bars" id="story-progress-bars">
          ${Y.map((n,c)=>`
            <div class="story-seg" data-seg="${c}">
              <div class="story-seg-fill" id="story-seg-fill-${c}"></div>
            </div>`).join("")}
        </div>
        <div class="story-head-row">
          <div class="story-chapter-pill">
            <span class="story-ch-zh" id="story-ch-zh"></span>
            <span class="story-ch-vi" id="story-ch-vi"></span>
          </div>
          <div class="story-head-actions">
            <span class="story-pause-tag" id="story-pause-tag" hidden>❚❚ Tạm dừng</span>
            <button type="button" class="story-audio-btn" id="story-audio-btn" aria-label="Bật/Tắt nhạc">🔊</button>
          </div>
        </div>
      </header>

      <main class="story-viewport" id="story-viewport"></main>

      <footer class="story-footer" id="story-footer">
        <span class="story-nav-hint" id="story-nav-hint">‹ Quay lại · Giữ tạm dừng · Chạm phải tiếp ›</span>
        <span class="story-day-badge" id="story-day-badge">第 1 天 · Ngày 1</span>
      </footer>
    </div>
  `;const st=f.querySelector("#story-shell"),et=f.querySelector("#story-flash-overlay"),r=f.querySelector("#story-viewport"),vt=f.querySelector("#story-ch-zh"),yt=f.querySelector("#story-ch-vi"),mt=f.querySelector("#story-day-badge"),gt=f.querySelector("#story-pause-tag"),rt=f.querySelector("#story-audio-btn"),bt=f.querySelector("#story-nav-hint"),Vt=Y.map((n,c)=>f.querySelector(`#story-seg-fill-${c}`));function pt(){rt&&(rt.textContent=h.isMuted()?"🔇":"🔊")}rt==null||rt.addEventListener("click",async n=>{n.stopPropagation(),await h.toggle(),pt()}),h.onChange(pt);function ot(n){const c=Math.min(100,Math.max(D,Math.round(n)));D=c,mt&&(mt.textContent=`第 ${c} 天 · Ngày ${c}`)}function nt(n,c=0){Vt.forEach((b,L)=>{b&&(L<n?b.style.transform="scaleX(1)":L===n?b.style.transform=`scaleX(${Math.max(.02,Math.min(1,c)).toFixed(4)})`:b.style.transform="scaleX(0)")})}function ut(n=.85,c=240){et&&(et.style.transition="none",et.style.opacity=String(n),et.offsetWidth,et.style.transition=`opacity ${c}ms ease-out`,et.style.opacity="0")}function dt(n){$!==n&&($=n,st.classList.toggle("is-story-paused",n),gt&&(gt.hidden=!n),h.setDuckGain(n?.5:1,180))}function _t(){const n=c=>!!(c!=null&&c.closest("button, a, input, canvas.scratch-canvas, .interactive-zone, .coupon-ticket, .ticket80, .next100-btn, .lantern-launch-btn"));st.addEventListener("pointerdown",c=>{!C||n(c.target)||(Q=c.clientX,J=c.clientY,u=performance.now(),P=!1,clearTimeout(_),_=window.setTimeout(()=>{P=!0,dt(!0)},320))}),st.addEventListener("pointerup",c=>{if(clearTimeout(_),P){dt(!1),P=!1;return}if(!C||n(c.target))return;const b=performance.now()-u,L=Math.abs(c.clientX-Q),F=Math.abs(c.clientY-J);if(b<360&&L<22&&F<24){const it=window.innerWidth||390;c.clientX<it*.36?wt():O()}}),st.addEventListener("pointercancel",()=>{clearTimeout(_),P&&(dt(!1),P=!1)})}_t();function xt(n){if(!C||T===null){X=0;return}U||(U=n);const c=Math.min(80,Math.max(0,n-U));if(U=n,!$&&document.visibilityState==="visible"){N+=c;const b=Math.min(1,N/T);nt(E,b);const L=Y[E];if(L){const F=L.dayStart+(L.dayEnd-L.dayStart)*b;ot(F)}if(N>=T){O();return}}X=requestAnimationFrame(xt)}function W(n,c="story-cover-img",b=""){return n?`<img class="${c}" src="${n.fullSrc}" alt="${b||n.titleVi}" style="object-position:${n.objectPosition||"50% 45%"};" />`:""}function Nt(n){var c,b,L,F,it;if(n.id==="day1"){const i=z("p23");r.innerHTML=`
        <div class="scr-stage scr-day1 ${n.transition}">
          <div class="day1-noir" id="day1-noir">
            <div class="day1-heart" aria-hidden="true">❤</div>
            <p class="day1-typewriter" id="day1-typewriter"></p>
          </div>
          <div class="day1-photo-wrap" id="day1-photo-wrap" hidden>
            ${W(i,"story-fullbleed-img ken-burns-slow")}
            <div class="story-scrim-bottom"></div>
            <div class="day1-sparkles" aria-hidden="true"></div>
            <div class="story-editorial-cap">
              <span class="story-tag-pill">2026.09.09 → 2026.09.17</span>
              <h2 class="cap-zh-xl">我們在一起的第一天</h2>
              <p class="cap-vi-md">${i.titleVi} · Ngày đầu tiên bên nhau</p>
            </div>
          </div>
        </div>
      `;const t=r.querySelector("#day1-typewriter"),o=r.querySelector("#day1-noir"),s=r.querySelector("#day1-photo-wrap"),a="2026.09.09";let d=0;const l=j(()=>{$||(d++,t&&(t.textContent=a.slice(0,d)),d>=a.length&&clearInterval(l))},150);tt(()=>{o&&o.classList.add("is-fading"),s&&(s.hidden=!1,s.classList.add("is-active")),h.playSfx("spark")},2100);return}if(n.id==="numbers"){r.innerHTML=`
        <div class="scr-stage scr-numbers ${n.transition}">
          <div class="num-card" id="num-card">
            <div class="num-value" id="num-value">100</div>
            <div class="num-unit-zh" id="num-unit-zh">天</div>
            <div class="num-unit-vi" id="num-unit-vi">100 ngày bên nhau</div>
          </div>
        </div>
      `;const i=r.querySelector("#num-card"),t=r.querySelector("#num-value"),o=r.querySelector("#num-unit-zh"),s=r.querySelector("#num-unit-vi"),a=n.metrics;let d=-1;const l=v=>{if(v===d||v>=a.length)return;d=v;const k=a[v];if(v>0&&ut(.35,160),i==null||i.classList.remove("is-popping"),i==null||i.offsetWidth,i==null||i.classList.add("is-popping"),o&&(o.textContent=k.unitZh||""),s&&(s.textContent=k.unitVi||""),k.target===null)t&&(t.className="num-value is-phrase",t.textContent=k.textZh);else{t&&(t.className="num-value");const m=performance.now(),q=M=>{if(d!==v||!C)return;const Z=Math.min(1,(M-m)/680),x=1-Math.pow(1-Z,3),p=Math.round(k.target*x);t&&(t.textContent=p.toLocaleString("en-US")),Z<1&&requestAnimationFrame(q)};requestAnimationFrame(q)}};l(0);const g=j(()=>{const v=Math.min(a.length-1,Math.floor(N/1500));l(v)},120);I=()=>clearInterval(g);return}if(n.id==="sep_beach"){const i=z("p11"),t=z("p13"),o=z("p03");r.innerHTML=`
        <div class="scr-stage scr-sep-beach ${n.transition}">
          <div class="beach-split" id="beach-split">
            <div class="split-half split-top">
              ${W(i,"story-cover-img")}
              <div class="split-label">
                <span>${i.titleZh}</span>
                <small>${i.displayDate} · ${i.titleVi}</small>
              </div>
            </div>
            <div class="split-half split-bot">
              ${W(t,"story-cover-img")}
              <div class="split-label">
                <span>${t.titleZh}</span>
                <small>${t.displayDate} · ${t.titleVi}</small>
              </div>
            </div>
          </div>

          <div class="beach-magazine" id="beach-magazine" hidden>
            ${W(o,"story-fullbleed-img ken-burns-slow")}
            <div class="story-scrim-top"></div>
            <div class="magazine-corner">
              <span class="story-tag-pill">09.25 · BIỂN XANH</span>
              <h2 class="magazine-zh">${o.titleZh}</h2>
              <p class="magazine-vi">${o.displayDate} · ${o.titleVi}</p>
            </div>
          </div>
        </div>
      `,tt(()=>{ut(.45,220);const s=r.querySelector("#beach-split"),a=r.querySelector("#beach-magazine");s&&(s.hidden=!0),a&&(a.hidden=!1)},4200);return}if(n.id==="quiz"){const i=z("p12");r.innerHTML=`
        <div class="scr-stage scr-quiz ${n.transition}">
          <div class="quiz-box interactive-zone" id="quiz-box">
            <span class="story-tag-pill">MINI QUIZ · ĐỐ VUI</span>
            <h2 class="quiz-q-zh">我們第一次一起去海邊是幾月？</h2>
            <p class="quiz-q-vi">Lần đầu mình đi biển là tháng mấy?</p>
            <div class="quiz-options" id="quiz-options">
              <button type="button" class="quiz-btn" data-ans="8">8月 · Tháng 8</button>
              <button type="button" class="quiz-btn" data-ans="9">9月 · Tháng 9</button>
              <button type="button" class="quiz-btn" data-ans="10">10月 · Tháng 10</button>
            </div>
            <p class="quiz-feedback" id="quiz-feedback"></p>
          </div>

          <div class="quiz-reward interactive-zone" id="quiz-reward" hidden>
            <div class="reward-card">
              ${W(i,"reward-photo")}
              <div class="reward-cap">
                <h3>${i.titleZh}</h3>
                <p>${i.displayDate} · ${i.titleVi}</p>
              </div>
            </div>
            <button type="button" class="btn-story-next" id="btn-quiz-next">繼續 · Tiếp tục →</button>
          </div>
        </div>
      `;const t=r.querySelector("#quiz-box"),o=r.querySelector("#quiz-feedback"),s=r.querySelector("#quiz-reward");r.querySelectorAll(".quiz-btn").forEach(a=>{a.addEventListener("click",d=>{d.stopPropagation(),a.dataset.ans==="9"?(h.playSfx("spark"),Gt(r),o&&(o.textContent="對了！就是幸福滿滿的九月 ❤ Đúng rồi!"),tt(()=>{t&&(t.hidden=!0),s&&(s.hidden=!1),nt(E,1)},550)):(a.classList.remove("is-wrong"),a.offsetWidth,a.classList.add("is-wrong"),o&&(o.textContent="再想想～ · Nghĩ lại chút nữa nhé～"))})}),(c=r.querySelector("#btn-quiz-next"))==null||c.addEventListener("click",a=>{a.stopPropagation(),O()});return}if(n.id==="oct_sunset"){const i=[z("p17"),z("p18"),z("p20")].filter(Boolean);r.innerHTML=`
        <div class="scr-stage scr-oct-sunset ${n.transition}">
          <div class="sunset-stack">
            ${i.map((a,d)=>`
              <div class="sunset-slide${d===0?" is-active":""}" data-slide="${d}">
                ${W(a,"story-fullbleed-img ken-burns-slow")}
                <div class="story-scrim-bottom"></div>
                <div class="kinetic-lyric-box">
                  <span class="story-tag-pill">${a.displayDate}</span>
                  <h2 class="lyric-zh">${a.titleZh}</h2>
                  <p class="lyric-vi">${a.titleVi}</p>
                </div>
              </div>`).join("")}
          </div>
        </div>
      `;const t=Array.from(r.querySelectorAll(".sunset-slide"));let o=0;const s=j(()=>{if($)return;const a=Math.min(i.length-1,Math.floor(N/n.durationMs*i.length));a!==o&&(o=a,t.forEach((d,l)=>d.classList.toggle("is-active",l===o)))},150);I=()=>clearInterval(s);return}if(n.id==="half_heart"){const i=z("p26");r.innerHTML=`
        <div class="scr-stage scr-half-heart ${n.transition}">
          ${W(i,"story-fullbleed-img half-heart-bg")}
          <div class="story-scrim-bottom"></div>
          <div class="half-heart-interactive interactive-zone" id="half-heart-tap">
            <svg class="half-heart-svg" id="half-heart-svg" viewBox="0 0 180 170" aria-label="Ghép nửa trái tim">
              <!-- Left half (always softly glowing) -->
              <path
                class="heart-left-half"
                d="M90 148 C48 116 20 86 20 56 C20 31 40 16 61 16 C75 16 84 24 90 34"
                fill="none"
                stroke="#ffe2b8"
                stroke-width="6"
                stroke-linecap="round"
              />
              <!-- Dashed guide for missing right half -->
              <path
                class="heart-right-guide"
                d="M90 34 C96 24 105 16 119 16 C140 16 160 31 160 56 C160 86 132 116 90 148"
                fill="none"
                stroke="rgba(244,182,194,0.45)"
                stroke-width="4"
                stroke-dasharray="6 7"
                stroke-linecap="round"
              />
              <!-- Animated completed right half -->
              <path
                id="heart-right-draw"
                class="heart-right-draw"
                d="M90 34 C96 24 105 16 119 16 C140 16 160 31 160 56 C160 86 132 116 90 148"
                fill="none"
                stroke="#ff8fab"
                stroke-width="6.5"
                stroke-linecap="round"
              />
            </svg>
            <p class="half-heart-prompt" id="half-heart-prompt">輕點完成這顆愛心 · Chạm để ghép nốt nửa trái tim</p>
          </div>
          <div class="story-editorial-cap">
            <h2 class="cap-zh-lg">${i.titleZh}</h2>
            <p class="cap-vi-md">${i.displayDate} · ${i.titleVi}</p>
            <button type="button" class="btn-story-next" id="btn-heart-next" hidden>繼續 · Tiếp tục →</button>
          </div>
        </div>
      `;const t=r.querySelector("#half-heart-tap"),o=r.querySelector(".half-heart-bg"),s=r.querySelector("#half-heart-svg"),a=r.querySelector("#half-heart-prompt"),d=r.querySelector("#btn-heart-next");let l=!1;t==null||t.addEventListener("click",g=>{if(g.stopPropagation(),l)return;l=!0,s==null||s.classList.add("is-completed"),o==null||o.classList.add("is-lit"),h.playSfx("spark");const v=t.getBoundingClientRect();It(g.clientX||v.left+v.width/2,g.clientY||v.top+v.height/2,10),a&&(a.textContent="我們在一起了 ❤ Trái tim đã trọn vẹn!"),d&&(d.hidden=!1),nt(E,1)}),d==null||d.addEventListener("click",g=>{g.stopPropagation(),O()});return}if(n.id==="nov_photobooth"){const i=[z("p05"),z("p06"),z("p08"),z("p09")].filter(Boolean),t=["🥒","😂","✨","🥰"];r.innerHTML=`
        <div class="scr-stage scr-photobooth ${n.transition}">
          <div class="photobooth-strip" id="photobooth-strip">
            <div class="booth-header">人生四格 · 11.10 · 光達 ❤ 美蘭</div>
            <div class="booth-frames">
              ${i.map((l,g)=>`
                <div class="booth-frame" data-bframe="${g}">
                  ${W(l,"story-cover-img")}
                  <span class="booth-sticker">${t[g]}</span>
                  <span class="booth-label">${l.titleVi}</span>
                </div>`).join("")}
            </div>
          </div>
          <div class="booth-footer-cap">
            <h2 class="cap-zh-md">屬於我們的搞怪貼紙日常</h2>
            <p class="cap-vi-sm">Mặt nạ dưa leo · Sticker · Filter mắt to · Kề má má lúm</p>
          </div>
        </div>
      `;const o=Array.from(r.querySelectorAll(".booth-frame"));let s=-1;const a=l=>{l<=s||l>=o.length||(s=l,o[l].classList.add("is-dropped"),ut(.62,170),h.playSfx("shutter"))};a(0);const d=j(()=>{if($)return;const l=Math.min(o.length-1,Math.floor(N/1300));a(l)},150);I=()=>clearInterval(d);return}if(n.id==="meal_video"){r.innerHTML=`
        <div class="scr-stage scr-video-phone ${n.transition}">
          <div class="phone-bezel-frame">
            <div class="phone-notch" aria-hidden="true"></div>
            <video
              id="story-v01-video"
              class="phone-video-el"
              src="${St.src}"
              poster="${St.poster}"
              autoplay
              muted
              playsinline
              webkit-playsinline="true"
              loop
            ></video>
          </div>
          <div class="story-editorial-cap center-cap">
            <span class="story-tag-pill">2026.11.19 · NGÀY 71</span>
            <h2 class="cap-zh-lg">一起吃飯的日常</h2>
            <p class="cap-vi-md">Những bữa cơm bên nhau · Bình yên chẳng cần đi đâu xa</p>
          </div>
        </div>
      `;const i=r.querySelector("#story-v01-video");i&&(i.muted=!0,i.playsInline=!0,i.play().catch(()=>{}));return}if(n.id==="tamsui_mountain"){const i=z("p22"),t="千山萬水不如眼前你溫柔一望";r.innerHTML=`
        <div class="scr-stage scr-mountain ${n.transition}">
          ${W(i,"story-fullbleed-img ken-burns-slow")}
          <div class="story-scrim-bottom"></div>
          <div class="story-scrim-top"></div>
          <div class="mountain-quote-wrap">
            <h2 class="mountain-quote-zh" id="mountain-quote-zh"></h2>
            <p class="mountain-quote-vi">${i.displayDate} · Nhìn nhau thật dịu giữa gió núi Đạm Thủy</p>
          </div>
        </div>
      `;const o=r.querySelector("#mountain-quote-zh"),s=Array.from(t);let a=0;const d=j(()=>{$||(a++,o&&(o.textContent=s.slice(0,a).join("")),a>=s.length&&clearInterval(d))},125);return}if(n.id==="polaroid_rub"){const i=z("p07");r.innerHTML=`
        <div class="scr-stage scr-polaroid-rub ${n.transition}">
          <div class="rub-polaroid-card interactive-zone" id="rub-polaroid-card">
            <div class="rub-photo-frame">
              ${W(i,"story-cover-img")}
              <canvas class="scratch-canvas" id="scratch-canvas" width="280" height="320"></canvas>
            </div>
            <div class="rub-chin">
              <span class="rub-chin-date">${i.displayDate}</span>
              <span class="rub-chin-cap" id="rub-chin-cap">搓一搓或搖晃手機顯影 · Xoa tay hoặc lắc máy để rửa ảnh</span>
            </div>
          </div>
          <div class="rub-actions interactive-zone">
            <button type="button" class="btn-rub-motion" id="btn-enable-shake">📳 Lắc máy · 搖晃顯影</button>
            <button type="button" class="btn-rub-skip" id="btn-rub-skip">跳過 · Bỏ qua</button>
            <button type="button" class="btn-story-next" id="btn-rub-next" hidden>繼續 · Tiếp tục →</button>
          </div>
        </div>
      `;const t=r.querySelector("#scratch-canvas"),o=r.querySelector("#rub-chin-cap"),s=r.querySelector("#btn-enable-shake"),a=r.querySelector("#btn-rub-skip"),d=r.querySelector("#btn-rub-next"),l=t==null?void 0:t.getContext("2d",{willReadFrequently:!0});let g=!1,v=0,k=!1;l&&(l.fillStyle="#f7f0e6",l.fillRect(0,0,t.width,t.height),l.fillStyle="rgba(117, 27, 44, 0.45)",l.font="600 16px 'Be Vietnam Pro', sans-serif",l.textAlign="center",l.fillText("Xoa nhẹ lên ảnh ✨",t.width/2,t.height/2));const m=()=>{g||(g=!0,t&&(t.style.transition="opacity 0.55s ease",t.style.opacity="0"),h.playSfx("spark"),o&&(o.textContent=`${i.titleZh} · ${i.titleVi}`),s&&(s.hidden=!0),a&&(a.hidden=!0),d&&(d.hidden=!1),ot(94),nt(E,1))},q=()=>{if(!l||g)return;const p=l.getImageData(0,0,t.width,t.height).data;let A=0;const R=p.length/4;for(let ct=3;ct<p.length;ct+=16)p[ct]<120&&A++;A/(R/4)>=.36&&m()},M=(p,A)=>{if(!l||!t||g)return;const R=t.getBoundingClientRect(),ct=(p-R.left)/R.width*t.width,Ht=(A-R.top)/R.height*t.height;l.globalCompositeOperation="destination-out",l.beginPath(),l.arc(ct,Ht,28,0,Math.PI*2),l.fill(),q()};t==null||t.addEventListener("pointerdown",p=>{p.stopPropagation(),k=!0,M(p.clientX,p.clientY)}),t==null||t.addEventListener("pointermove",p=>{k&&(p.stopPropagation(),M(p.clientX,p.clientY))}),window.addEventListener("pointerup",()=>{k=!1});const Z=p=>{if(g)return;const A=p.accelerationIncludingGravity||p.acceleration;if(!A)return;Math.hypot(A.x||0,A.y||0,A.z||0)>16&&(v+=.22,t&&(t.style.opacity=String(Math.max(0,1-v))),v>=.85&&m())},x=()=>window.addEventListener("devicemotion",Z,{passive:!0});typeof DeviceMotionEvent<"u"&&typeof DeviceMotionEvent.requestPermission!="function"&&x(),s==null||s.addEventListener("click",async p=>{p.stopPropagation();try{typeof(DeviceMotionEvent==null?void 0:DeviceMotionEvent.requestPermission)=="function"?await DeviceMotionEvent.requestPermission()==="granted"&&x():x(),s.textContent="Đang nghe cảm biến lắc… · 請輕搖手機"}catch{}}),a==null||a.addEventListener("click",p=>{p.stopPropagation(),m()}),d==null||d.addEventListener("click",p=>{p.stopPropagation(),O()}),I=()=>{window.removeEventListener("devicemotion",Z)};return}if(n.id==="climax_100"){const i=!y&&typeof e=="function";r.innerHTML=`
        <div class="scr-stage scr-climax-100 ${n.transition}">
          ${i?'<div class="climax-webgl-spacer" aria-hidden="true"></div>':`<div class="lite-heart-stage" id="lite-heart-stage">
                  <div class="lite-heart-grid">
                    ${at.slice(0,24).map(x=>`<img src="${x.thumbSrc}" alt="" style="object-position:${x.objectPosition||"center"};" />`).join("")}
                  </div>
                </div>`}
          <div class="climax-sky-lantern-layer" id="personal-lantern-layer"></div>
          <div class="climax-center-counter" id="climax-center-counter">
            <svg class="climax-100-svg" width="210" height="84" viewBox="0 0 320 128" aria-label="100">
              <path class="c100-path" d="M 60 44 C 70 36 80 26 86 19 C 83 48 80 78 76 110" fill="none" stroke="#ffe2b8" stroke-width="7.2" stroke-linecap="round" pathLength="100" />
              <path class="c100-path" d="M 152 24 C 122 28 108 62 114 90 C 120 112 148 118 168 102 C 186 86 186 44 166 28 C 158 22 149 25 144 33" fill="none" stroke="#ffe2b8" stroke-width="6.8" stroke-linecap="round" pathLength="100" />
              <path class="c100-path" d="M 238 22 C 208 28 198 64 206 92 C 214 114 244 116 262 98 C 278 80 276 40 254 26 C 246 21 236 25 232 33" fill="none" stroke="#ffe2b8" stroke-width="6.8" stroke-linecap="round" pathLength="100" />
            </svg>
            <div class="climax-num-line" id="climax-num-line">第 95 天 · Ngày 95</div>
            <p class="climax-sub-bilingual">100 天快樂 · Kỷ niệm 100 ngày yêu nhau</p>
          </div>

          <div class="lantern-launcher-dock interactive-zone" id="lantern-launcher-dock">
            <button type="button" class="lantern-launch-btn" id="btn-launch-lantern">
              <span class="lantern-hold-bar" id="lantern-hold-bar"></span>
              <span class="lantern-btn-txt">🏮 Giữ để thả: 放一盞屬於我們的天燈</span>
            </button>
            <button type="button" class="btn-rub-skip" id="btn-climax-next">繼續 · Tiếp tục →</button>
          </div>
        </div>
      `,i&&e();const t=r.querySelector("#climax-num-line"),o=r.querySelector("#lantern-hold-bar"),s=r.querySelector("#btn-launch-lantern"),a=r.querySelector("#btn-climax-next"),d=r.querySelector("#personal-lantern-layer");let l=95;ot(95);const g=j(()=>{var x;l<100&&(l++,t&&(t.textContent=`第 ${l} 天 · Ngày ${l}`),ot(l),l===100&&((x=r.querySelector("#climax-center-counter"))==null||x.classList.add("is-100"),nt(E,1),clearInterval(g)))},480);let v=0,k=0,m=!1;const q=()=>{if(m)return;if(m=!0,h.playSfx("spark"),d){const p=document.createElement("div");p.className="personal-sky-lantern",p.innerHTML="<span>光達 ❤ 美蘭</span>",d.appendChild(p)}const x=s==null?void 0:s.querySelector(".lantern-btn-txt");x&&(x.textContent="✨ Đèn trời 光達 ❤ 美蘭 đã bay lên trời!"),tt(()=>{var p;C&&((p=Y[E])==null?void 0:p.id)==="climax_100"&&O()},3200)},M=x=>{if(!k||m)return;const p=Math.min(1,(x-k)/900);if(o&&(o.style.transform=`scaleX(${p})`),p>=1){k=0,q();return}v=requestAnimationFrame(M)};s==null||s.addEventListener("pointerdown",x=>{x.stopPropagation(),!m&&(k=performance.now(),v=requestAnimationFrame(M))});const Z=()=>{k=0,v&&cancelAnimationFrame(v),!m&&o&&(o.style.transform="scaleX(0)")};s==null||s.addEventListener("pointerup",Z),s==null||s.addEventListener("pointercancel",Z),a==null||a.addEventListener("click",x=>{x.stopPropagation(),O()}),I=()=>{clearInterval(g),v&&cancelAnimationFrame(v),i&&(w==null||w())};return}if(n.id==="letter_kinetic"){const i=n.beats;r.innerHTML=`
        <div class="scr-stage scr-letter-kinetic ${n.transition}">
          <div class="letter-blur-bgs" id="letter-blur-bgs">
            ${i.map((m,q)=>{const M=z(m.bgId);return`<img class="letter-blur-img${q===0?" is-active":""}" data-lbg="${q}" src="${(M==null?void 0:M.fullSrc)||""}" alt="" />`}).join("")}
          </div>
          <div class="letter-dark-scrim" aria-hidden="true"></div>
          <div class="kinetic-letter-stage" id="kinetic-letter-stage">
            <p class="kletter-zh" id="kletter-zh"></p>
            <p class="kletter-vi" id="kletter-vi"></p>
            <div class="kletter-sig" id="kletter-sig" hidden>
              <span class="sig-zh">—— 光達</span>
              <span class="sig-vi">— Quang Đạt</span>
            </div>
          </div>
        </div>
      `;const t=Array.from(r.querySelectorAll(".letter-blur-img")),o=r.querySelector("#kletter-zh"),s=r.querySelector("#kletter-vi"),a=r.querySelector("#kletter-sig"),d=n.durationMs/i.length;let l=-1,g=0;const v=m=>{if(m===l||m>=i.length)return;l=m,clearInterval(g);const q=i[m];t.forEach((A,R)=>A.classList.toggle("is-active",R===m)),o&&(o.textContent=""),s&&(s.textContent=""),a&&(a.hidden=!0);const M=Array.from(q.zh),Z=q.vi.split(" ");let x=0,p=0;g=window.setInterval(()=>{$||(x<M.length?(x=Math.min(M.length,x+2),o&&(o.textContent=M.slice(0,x).join(""))):p<Z.length?(p=Math.min(Z.length,p+2),s&&(s.textContent=Z.slice(0,p).join(" "))):(clearInterval(g),q.signatureZh&&a&&(a.hidden=!1)))},55)};v(0);const k=j(()=>{const m=Math.min(i.length-1,Math.floor(N/d));v(m)},150);I=()=>{clearInterval(g),clearInterval(k)};return}if(n.id==="love_you"){const i=z("p18");r.innerHTML=`
        <div class="scr-stage scr-love-you ${n.transition}">
          ${W(i,"story-fullbleed-img ken-burns-slow")}
          <div class="story-scrim-bottom"></div>
          <div class="love-you-center">
            <svg class="love-you-svg" width="270" height="72" viewBox="0 0 300 72" aria-label="我愛你">
              <text
                class="love-you-stroke"
                x="150"
                y="38"
                text-anchor="middle"
                dominant-baseline="central"
                fill="#ffe2b8"
                stroke="#f4b6c2"
                stroke-width="1.5"
                font-family="'Noto Serif TC', 'PingFang TC', Georgia, serif"
                font-weight="600"
                font-size="52"
                letter-spacing="12"
              >我愛你</text>
            </svg>
            <p class="love-you-vi">Anh yêu em · Mãi bên nhau như ngày đầu</p>
            <div class="love-you-heart" aria-hidden="true">❤</div>
          </div>
        </div>
      `;return}if(n.id==="coupons"){let i=new Set(Tt(Et,[]));r.innerHTML=`
        <div class="scr-stage scr-coupons ${n.transition}">
          <div class="coupons-story-head">
            <h2 class="cap-zh-md">${ht.titleZh}</h2>
            <p class="cap-vi-sm">Vuốt ngang · Giữ 1 giây để xé vé</p>
          </div>

          <div class="coupons-track-80 interactive-zone" id="coupons-track-80">
            ${Wt.map((t,o)=>{const s=`No.${String(o+1).padStart(3,"0")}`,a=i.has(t.id);return`
                <div class="ticket80${a?" is-torn":""}" data-cid="${t.id}">
                  <div class="ticket80-left">
                    <div class="ticket80-top-meta">
                      <span class="ticket80-serial">${s}</span>
                      <span class="ticket80-icon">${t.icon}</span>
                    </div>
                    <h3 class="ticket80-zh">${t.zh}</h3>
                    <p class="ticket80-vi">${t.vi}</p>
                    <span class="ticket80-stamp">${ht.usedLabelZh} · ${ht.usedLabelVi}</span>
                  </div>
                  <div class="ticket80-right">
                    <span class="ticket80-hold-ring"></span>
                    <span class="ticket80-action">${a?"Đã xé ✓":`Giữ 1s
để xé`}</span>
                  </div>
                  <div class="ticket80-hold-fill"></div>
                </div>
              `}).join("")}
          </div>

          <button type="button" class="btn-story-next interactive-zone" id="btn-coupons-story-next">${ht.nextBtnLabel}</button>
        </div>
      `,r.querySelectorAll(".ticket80").forEach(t=>{const o=t.dataset.cid,s=t.querySelector(".ticket80-hold-fill"),a=t.querySelector(".ticket80-action");let d=0,l=0;const g=(m,q)=>{i.has(o)||(i.add(o),t.classList.add("is-torn"),a&&(a.textContent="Đã xé ✓"),s&&(s.style.transform="scaleX(0)"),Lt(Et,Array.from(i)),h.playSfx("tear"),It(m,q,10))},v=m=>{if(!l||i.has(o))return;const q=Math.min(1,(m-l)/950);if(s&&(s.style.transform=`scaleX(${q})`),q>=1){l=0;const M=t.getBoundingClientRect();g(M.left+M.width*.72,M.top+M.height*.5);return}d=requestAnimationFrame(v)};t.addEventListener("pointerdown",m=>{m.stopPropagation(),!i.has(o)&&(l=performance.now(),d=requestAnimationFrame(v))});const k=()=>{l=0,d&&cancelAnimationFrame(d),s&&!i.has(o)&&(s.style.transform="scaleX(0)")};t.addEventListener("pointerup",k),t.addEventListener("pointercancel",k)}),(b=r.querySelector("#btn-coupons-story-next"))==null||b.addEventListener("click",t=>{t.stopPropagation(),O()});return}if(n.id==="next100"){const i=new Set(Tt(Ct,[]));r.innerHTML=`
        <div class="scr-stage scr-next100 ${n.transition}">
          <div class="parchment-notebook-card interactive-zone">
            <header class="interactive-head dark-ink">
              <h2 class="interactive-title-zh">${Mt.titleZh}</h2>
              <p class="interactive-title-vi">${Mt.titleVi}</p>
            </header>
            <ul class="next100-list">
              ${Dt.map((t,o)=>`
                <li class="next100-item${i.has(t.id)?" is-checked":""}" style="animation-delay:${o*140}ms">
                  <button type="button" class="next100-btn" data-nid="${t.id}">
                    <svg class="hand-check-svg" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                      <rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="#8a2a3a" stroke-width="1.8" />
                      <path class="hand-check-mark" d="M6.5 12.5 L10.5 16.5 L18 7.5" fill="none" stroke="#9d2c42" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                    <span class="next100-copy">
                      <span class="next100-zh">${t.zh}</span>
                      <span class="next100-vi">${t.vi}</span>
                    </span>
                  </button>
                </li>`).join("")}
            </ul>
            <p class="next100-closing">第 101 天，見。· Hẹn em ở ngày 101.</p>
            <button type="button" class="btn-letter-continue" id="btn-next100-story-next">繼續 · Tiếp tục →</button>
          </div>
        </div>
      `,r.querySelectorAll(".next100-btn").forEach(t=>{t.addEventListener("click",o=>{o.stopPropagation();const s=t.dataset.nid,a=t.closest("li");i.has(s)?(i.delete(s),a==null||a.classList.remove("is-checked")):(i.add(s),a==null||a.classList.add("is-checked"),h.playSfx("spark")),Lt(Ct,Array.from(i))})}),(L=r.querySelector("#btn-next100-story-next"))==null||L.addEventListener("click",t=>{t.stopPropagation(),O()});return}if(n.id==="finale_save"){r.innerHTML=`
        <div class="scr-stage scr-finale-save ${n.transition}">
          <div class="poster-preview-wrap">
            <img id="poster-preview-img" class="poster-preview-img" alt="Poster 100 ngày kỷ niệm Quang Đạt và Mỹ Lan" />
          </div>
          <div class="finale-actions-dock interactive-zone">
            <button type="button" class="btn-save-poster" id="btn-save-poster">📸 Lưu ảnh kỷ niệm · 保存紀念圖</button>
            <div class="finale-secondary-row">
              <button type="button" class="btn-finale-sec" id="btn-story-replay">↺ 再看一次</button>
              <button type="button" class="btn-finale-sec" id="btn-enter-frame">🖼️ Khung ảnh số</button>
            </div>
          </div>
        </div>
      `;const i=r.querySelector("#poster-preview-img"),t=r.querySelector("#btn-save-poster"),o=async()=>{S||(S=await zt()),i&&(S!=null&&S.dataUrl)&&(i.src=S.dataUrl)};o(),t==null||t.addEventListener("click",async s=>{if(s.stopPropagation(),await o(),!S)return;try{if(navigator.share&&S.blob){const d=new File([S.blob],"memory-100-days-quangdat-mylan.png",{type:"image/png"});if(!navigator.canShare||navigator.canShare({files:[d]})){await navigator.share({files:[d],title:"光達 ❤ 美蘭 · 100天紀念"});return}}}catch{}const a=document.createElement("a");a.href=S.dataUrl,a.download="memory-100-days-quangdat-mylan.png",document.body.appendChild(a),a.click(),a.remove()}),(F=r.querySelector("#btn-story-replay"))==null||F.addEventListener("click",async s=>{s.stopPropagation(),D=1,await h.restartFromBeginning(),lt(0)}),(it=r.querySelector("#btn-enter-frame"))==null||it.addEventListener("click",s=>{s.stopPropagation(),C=!1,B(),V==null||V()})}}function lt(n){if(n<0&&(n=0),n>=Y.length){C=!1,B(),V==null||V();return}B(),E=n;const c=Y[n];Pt(n),st.className=`story-shell ${c.theme}`,vt&&(vt.textContent=c.chapterZh),yt&&(yt.textContent=c.chapterVi),bt&&(bt.textContent=c.interactive?"Tương tác ngay trên màn hình · Chạm phải tiếp ›":"‹ Quay lại · Giữ tạm dừng · Chạm phải tiếp ›"),ot(c.dayStart),T=c.durationMs,N=0,U=performance.now(),nt(n,c.interactive?1:.02),Nt(c),pt(),T!==null&&(X=requestAnimationFrame(xt))}const O=()=>lt(E+1),wt=()=>lt(Math.max(0,E-1));function Zt(n=0){C=!0,D=1,lt(n)}function At(){C=!1,dt(!1),B()}return{start:Zt,stop:At,goToScreen:lt,nextScreen:O,prevScreen:wt,getPoster:async()=>(S||(S=await zt()),S),getState:()=>{var n;return{running:C,currentIdx:E,screenId:(n=Y[E])==null?void 0:n.id,highestDay:D,pausedByHold:$,isLiteMode:y}}}}export{jt as initStoryExperience};
