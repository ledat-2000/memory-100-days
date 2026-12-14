import{A as at,H as lt,D as Vt,L as Y,a as gt,g as $,V as bt}from"./index-Cj6vygeN.js";const st={titleZh:"100天愛的兌換券",titleVi:"Phiếu đổi quà tình yêu",usedLabelZh:"已兌換",usedLabelVi:"Đã sử dụng"},At=[{id:"hug",icon:"🤍",zh:"一次無條件的擁抱",vi:"Một cái ôm vô điều kiện"},{id:"milktea",icon:"🧋",zh:"一杯你想喝的奶茶",vi:"Một ly trà sữa em thích"},{id:"date",icon:"✨",zh:"一次你決定的約會",vi:"Một buổi hẹn em quyết định"},{id:"sorry",icon:"🕊️",zh:"吵架後我先道歉",vi:"Giận nhau anh xin lỗi trước"},{id:"meal",icon:"🍲",zh:"一頓我親手做的飯",vi:"Một bữa cơm anh tự nấu"},{id:"trip",icon:"✈️",zh:"一次說走就走的小旅行",vi:"Một chuyến đi bất chợt"}],St={titleZh:"下一個100天想和你一起做的事",titleVi:"100 ngày tới muốn cùng em làm"},Bt=[{id:"pingxi",zh:"一起去平溪放天燈",vi:"Cùng thả đèn trời ở Bình Khê"},{id:"taipei101",zh:"一起跨年看101煙火",vi:"Cùng đón giao thừa xem pháo hoa 101"},{id:"beach",zh:"再去一次那片海",vi:"Quay lại bãi biển ấy"},{id:"cook",zh:"一起學做一道菜",vi:"Cùng học nấu một món"},{id:"photoshoot",zh:"拍一張正式的情侶照",vi:"Chụp một bộ ảnh đôi thật đẹp"}];function Zt(h){return new Promise(s=>{const u=new Image;u.crossOrigin="anonymous",u.onload=()=>s(u),u.onerror=()=>s(null),u.src=h})}function wt(h,s,u){const t=16*Math.pow(Math.sin(h),3),b=-(13*Math.cos(h)-5*Math.cos(2*h)-2*Math.cos(3*h)-Math.cos(4*h));return{x:t/16*s,y:b/16*u}}function kt(h,s,u,t,b,A,U="50% 45%"){const z=String(U||"").match(/([\d.]+)%\s+([\d.]+)%/),_=z?Number(z[1])/100:.5,B=z?Number(z[2])/100:.45,x=s.width/Math.max(1,s.height),C=b/Math.max(1,A);let H=s.width,P=s.height,Z=0,O=0;x>C?(H=s.height*C,Z=Math.max(0,Math.min(s.width-H,_*s.width-H*.5))):(P=s.width/C,O=Math.max(0,Math.min(s.height-P,B*s.height-P*.5))),h.drawImage(s,Z,O,H,P,u,t,b,A)}async function xt(){const u=document.createElement("canvas");u.width=1080,u.height=1920;const t=u.getContext("2d"),b=t.createLinearGradient(0,0,0,1920);b.addColorStop(0,"#240f14"),b.addColorStop(.45,"#17090c"),b.addColorStop(1,"#0d0406"),t.fillStyle=b,t.fillRect(0,0,1080,1920);const A=t.createRadialGradient(1080/2,1920*.48,40,1080/2,1920*.48,560);A.addColorStop(0,"rgba(244, 182, 194, 0.24)"),A.addColorStop(.55,"rgba(217, 178, 111, 0.12)"),A.addColorStop(1,"rgba(13, 4, 6, 0)"),t.fillStyle=A,t.fillRect(0,0,1080,1920);for(let l=0;l<85;l++){const I=(l*197+43)%1020+30,M=(l*313+71)%1840+40,W=1.2+l%4*.9;t.fillStyle=l%3===0?"rgba(244, 182, 194, 0.48)":"rgba(255, 226, 184, 0.52)",t.beginPath(),t.arc(I,M,W,0,Math.PI*2),t.fill()}t.strokeStyle="rgba(255, 226, 184, 0.34)",t.lineWidth=3,t.strokeRect(42,42,996,1836),t.strokeStyle="rgba(244, 182, 194, 0.18)",t.lineWidth=1.5,t.strokeRect(54,54,972,1812),t.textAlign="center",t.fillStyle="#ffe2b8",t.font="600 66px 'Noto Serif TC', 'PingFang TC', Georgia, serif",t.fillText("我們的記憶",1080/2,195),t.fillStyle="#f4b6c2",t.font="500 28px 'Be Vietnam Pro', sans-serif",t.fillText("100 Ngày Yêu Nhau · Digital Polaroid Keepsake",1080/2,248);const U=await Promise.all(at.map(l=>Zt(l.thumbSrc))),z=new Map(at.map((l,I)=>[l.id,{photo:l,img:U[I]}])),_=1080/2,B=910;t.save(),t.translate(_,B+20),t.beginPath();for(let l=0;l<=120;l++){const I=l/120*Math.PI*2,M=wt(I,420,400);l===0?t.moveTo(M.x,M.y):t.lineTo(M.x,M.y)}t.closePath(),t.shadowColor="rgba(244, 182, 194, 0.85)",t.shadowBlur=42,t.strokeStyle="rgba(244, 182, 194, 0.58)",t.lineWidth=6,t.stroke(),t.restore();const x=at.filter(l=>!l.isHero),C=[{count:34,sx:400,sy:380,size:78},{count:22,sx:270,sy:256,size:78},{count:12,sx:145,sy:138,size:74}];let H=0;C.forEach((l,I)=>{for(let M=0;M<l.count;M++){const W=(M+I*.35)/l.count*Math.PI*2,E=wt(W,l.sx,l.sy),K=x[H*7%x.length];H++;const N=z.get(K.id);if(!(N!=null&&N.img))continue;const q=l.size,R=l.size*1.12,Q=_+E.x-q/2,G=B+E.y-R/2;t.save(),t.translate(Q+q/2,G+R/2),t.rotate((H%5-2)*3.5*Math.PI/180),t.fillStyle="#faf3e8",t.shadowColor="rgba(0,0,0,0.45)",t.shadowBlur=10,t.fillRect(-q/2-3,-R/2-3,q+6,R+10),t.shadowBlur=0,kt(t,N.img,-q/2,-R/2,q,R,K.objectPosition),t.restore()}});const P=z.get(lt.id);P!=null&&P.img&&(t.save(),t.translate(_,B-10),t.fillStyle="#fcf6ee",t.shadowColor="rgba(0,0,0,0.62)",t.shadowBlur=24,t.fillRect(-250/2-12,-215/2-12,274,271),t.shadowBlur=0,kt(t,P.img,-250/2,-215/2,250,215,lt.objectPosition),t.fillStyle="#6d1829",t.font="italic 600 22px 'Cormorant Garamond', Georgia, serif",t.fillText(lt.displayDate||"2026.10.26",0,215/2+24),t.restore()),t.fillStyle="#ffe2b8",t.font="700 84px 'Cormorant Garamond', Georgia, serif",t.fillText("100",1080/2,1525),t.fillStyle="#f4b6c2",t.font="600 38px 'Noto Serif TC', 'Be Vietnam Pro', serif",t.fillText("光達 ❤ 美蘭 · 100天",1080/2,1605),t.fillStyle="rgba(255, 246, 234, 0.9)",t.font="500 30px 'Cormorant Garamond', 'Be Vietnam Pro', serif",t.fillText(Vt.replace(/\s*—\s*/g,"—"),1080/2,1662),t.fillStyle="rgba(255, 226, 184, 0.62)",t.font="500 22px 'Be Vietnam Pro', sans-serif",t.fillText("Chỉ cần cùng em — đâu cũng là nhà",1080/2,1735);const Z=await new Promise(l=>u.toBlob(l,"image/png"));return{dataUrl:u.toDataURL("image/png"),blob:Z,width:1080,height:1920}}const $t=["tr-ink-blur","tr-crossfade-dream","tr-slide-left"],ct=Y.map((h,s)=>{var u;return{id:`letter_${s+1}`,kind:"letter_sentence",sentenceIndex:s,totalSentences:Y.length,sentence:h,index:9+s,chapterZh:gt.headingZh,chapterVi:`${gt.headingVi} (${s+1}/${Y.length})`,theme:"theme-wine",transition:$t[s%$t.length],durationMs:null,dayStart:100,dayEnd:100,preloadIds:[h.bgId,((u=Y[s+1])==null?void 0:u.bgId)||"p18"].filter(Boolean)}}),V=[{id:"day1",index:1,chapterZh:"序章 · 第一天",chapterVi:"Ngày đầu tiên",theme:"theme-noir",transition:"tr-gold-sparkle",durationMs:6500,dayStart:1,dayEnd:12,preloadIds:["p23","p11","p13"]},{id:"sep_beach",index:2,chapterZh:"九月 · 海邊與風箏",chapterVi:"Tháng 9 · Biển xanh & Cánh diều",theme:"theme-sea",transition:"tr-slide-left",durationMs:7e3,dayStart:13,dayEnd:20,preloadIds:["p11","p13","p12"]},{id:"sep_hug",index:3,chapterZh:"九月 · 擁抱海風",chapterVi:"Tháng 9 · Ôm nhau trước biển",theme:"theme-sea",transition:"tr-zoom-wave",durationMs:6500,dayStart:21,dayEnd:32,preloadIds:["p12","p17","p18","p20","p26"]},{id:"oct_sunset",index:4,chapterZh:"十月 · 夕陽與半顆愛心",chapterVi:"Tháng 10 · Hoàng hôn & Trái tim hải đăng",theme:"theme-sunset",transition:"tr-crossfade-dream",durationMs:14e3,dayStart:33,dayEnd:55,preloadIds:["p17","p18","p20","p26","p05","p06"]},{id:"nov_photobooth",index:5,chapterZh:"十一月的夜 · 人生四格",chapterVi:"Tháng 11 · Dải ảnh Photobooth",theme:"theme-night",transition:"tr-polaroid-flip",durationMs:7e3,dayStart:56,dayEnd:67,preloadIds:["p05","p06","p08","p09"]},{id:"meal_video",index:6,chapterZh:"一起吃飯的日常",chapterVi:"Những bữa cơm bên nhau",theme:"theme-night",transition:"tr-iris-zoom",durationMs:6500,dayStart:68,dayEnd:71,preloadIds:["p22","p07"]},{id:"tamsui_mountain",index:7,chapterZh:"十一月 · 淡水與你",chapterVi:"Đạm Thủy & Tấm ảnh 11.28",theme:"theme-night",transition:"tr-curtain-wipe",durationMs:7500,dayStart:72,dayEnd:94,preloadIds:["p22","p07","p23","p16"]},{id:"climax_100",index:8,chapterZh:"第一百天 · 放天燈",chapterVi:"Cao trào 100 ngày · Thả đèn trời",theme:"theme-climax",transition:"tr-gold-flash",durationMs:7e3,dayStart:95,dayEnd:100,preloadIds:[Y[0].bgId,Y[1].bgId]},...ct,{id:"love_you",index:9+ct.length,chapterZh:"我愛你",chapterVi:"Anh yêu em",theme:"theme-wine",transition:"tr-gold-sparkle",durationMs:6e3,dayStart:100,dayEnd:100,preloadIds:["p18","p16"]},{id:"finale_save",index:10+ct.length,chapterZh:"我們的第一百天紀念",chapterVi:"Lưu giữ kỷ niệm 100 ngày",theme:"theme-wine",transition:"tr-shutter-pop",durationMs:null,dayStart:100,dayEnd:100,preloadIds:[]}],Mt="memory100_redeemed_coupons_v2",Et="memory100_next100_checked_v2";function Tt(h,s){try{const u=window.localStorage.getItem(h);return u?JSON.parse(u):s}catch{return s}}function Ct(h,s){try{window.localStorage.setItem(h,JSON.stringify(s))}catch{}}function Dt(h,s,u=8){for(let t=0;t<u;t++){const b=document.createElement("span");b.className="floating-heart-burst",b.textContent=t%3===0?"✨":"❤",b.style.left=`${h-8}px`,b.style.top=`${s-8}px`,b.style.setProperty("--dx",`${Math.round((Math.random()-.5)*110)}px`),b.style.setProperty("--dy",`${Math.round(-50-Math.random()*65)}px`),document.body.appendChild(b),window.setTimeout(()=>b.remove(),950)}}function Wt({stageRoot:h,audio:s,isLiteMode:u=!1,onShowClimaxWebGL:t,onHideClimaxWebGL:b}){const A=new Set,U=[],z=[];let _=null,B=null,x=0,C=!1,H=0,P=0,Z=0,O=null,l=0,I=0,M=0,W=1,E=null;function K(){for(;U.length;)clearTimeout(U.pop());for(;z.length;)clearInterval(z.pop());if(I&&(cancelAnimationFrame(I),I=0),B=null,_){try{_()}catch{}_=null}}function N(e,i){const v=window.setTimeout(e,i);return U.push(v),v}function q(e,i){const v=window.setInterval(e,i);return z.push(v),v}function R(e){[e,e+1,e+2].forEach(i=>{const v=V[i];v!=null&&v.preloadIds&&v.preloadIds.forEach(T=>{const j=$(T);if(!j||A.has(T))return;A.add(T);const a=new Image;a.src=j.fullSrc})})}h.innerHTML=`
    <div class="story-shell theme-noir" id="story-shell">
      <div class="story-bg-glow" aria-hidden="true"></div>
      <div class="story-flash-overlay" id="story-flash-overlay" aria-hidden="true"></div>

      <header class="story-topbar" id="story-topbar">
        <div
          class="story-progress-bars"
          id="story-progress-bars"
          style="grid-template-columns: repeat(${V.length}, 1fr);"
        >
          ${V.map((e,i)=>`
            <div class="story-seg" data-seg="${i}">
              <div class="story-seg-fill" id="story-seg-fill-${i}"></div>
            </div>`).join("")}
        </div>
        <div class="story-head-row">
          <div class="story-chapter-pill">
            <span class="story-ch-zh" id="story-ch-zh"></span>
            <span class="story-ch-vi" id="story-ch-vi"></span>
          </div>
          <div class="story-head-actions">
            <button type="button" class="story-audio-btn" id="story-audio-btn" aria-label="Bật/Tắt nhạc">🔊</button>
          </div>
        </div>
      </header>

      <main class="story-viewport" id="story-viewport"></main>

      <footer class="story-footer" id="story-footer">
        <span class="story-day-badge" id="story-day-badge">第 1 天 · Ngày 1</span>
      </footer>
    </div>
  `;const Q=h.querySelector("#story-shell"),G=h.querySelector("#story-flash-overlay"),o=h.querySelector("#story-viewport"),dt=h.querySelector("#story-ch-zh"),ht=h.querySelector("#story-ch-vi"),pt=h.querySelector("#story-day-badge"),J=h.querySelector("#story-audio-btn"),It=V.map((e,i)=>h.querySelector(`#story-seg-fill-${i}`));function nt(){J&&(J.textContent=s.isMuted()?"🔇":"🔊")}J==null||J.addEventListener("click",async e=>{e.stopPropagation(),await s.toggle(),nt()}),s.onChange(nt);function et(e){const i=Math.min(100,Math.max(W,Math.round(e)));W=i,pt&&(pt.textContent=`第 ${i} 天 · Ngày ${i}`)}function X(e,i=0){It.forEach((v,T)=>{v&&(T<e?v.style.transform="scaleX(1)":T===e?v.style.transform=`scaleX(${Math.max(.02,Math.min(1,i)).toFixed(4)})`:v.style.transform="scaleX(0)")})}function ut(e=.72,i=220){G&&(G.style.transition="none",G.style.opacity=String(e),G.offsetWidth,G.style.transition=`opacity ${i}ms ease-out`,G.style.opacity="0")}function Lt(){const e=i=>!!(i!=null&&i.closest("button, a, input, .interactive-zone, .finale-sheet-backdrop, .finale-sheet-panel"));Q.addEventListener("pointerdown",i=>{if(!C||e(i.target)){Z=0;return}H=i.clientX,P=i.clientY,Z=performance.now()}),Q.addEventListener("pointerup",i=>{if(!C||!Z||e(i.target))return;const v=performance.now()-Z;Z=0;const T=Math.abs(i.clientX-H),j=Math.abs(i.clientY-P);if(v<450&&T<28&&j<28){const a=window.innerWidth||390;if(i.clientX<a*.36)ft();else{if(B&&B())return;it()}}})}Lt();function vt(e){if(!C||O===null){I=0;return}M||(M=e);const i=Math.min(80,Math.max(0,e-M));if(M=e,document.visibilityState==="visible"){l+=i;const v=Math.min(1,l/O);X(x,v);const T=V[x];if(T){const j=T.dayStart+(T.dayEnd-T.dayStart)*v;et(j)}if(l>=O){it();return}}I=requestAnimationFrame(vt)}function F(e,i="story-cover-img",v=""){return e?`<img class="${i}" src="${e.fullSrc}" alt="${v||e.titleVi}" style="object-position:${e.objectPosition||"50% 45%"};" />`:""}function _t(e){var i,v,T,j;if(e.id==="day1"){const a=$("p23");o.innerHTML=`
        <div class="scr-stage scr-day1 ${e.transition}">
          <div class="day1-noir" id="day1-noir">
            <div class="day1-heart" aria-hidden="true">❤</div>
            <p class="day1-typewriter" id="day1-typewriter"></p>
          </div>
          <div class="day1-photo-wrap" id="day1-photo-wrap" hidden>
            ${F(a,"story-fullbleed-img ken-burns-slow")}
            <div class="story-scrim-bottom"></div>
            <div class="day1-sparkles" aria-hidden="true"></div>
            <div class="story-editorial-cap">
              <span class="story-tag-pill">2026.09.09 → 2026.09.17</span>
              <h2 class="cap-zh-xl">我們在一起的第一天</h2>
              <p class="cap-vi-md">${a.titleVi} · Ngày đầu tiên bên nhau</p>
            </div>
          </div>
          <div class="day1-tap-hint" id="day1-tap-hint">點右邊下一頁 · Chạm bên phải để sang trang ›</div>
        </div>
      `;const f=o.querySelector("#day1-typewriter"),g=o.querySelector("#day1-noir"),c=o.querySelector("#day1-photo-wrap"),p=o.querySelector("#day1-tap-hint"),y="2026.09.09";let d=0;const S=q(()=>{d++,f&&(f.textContent=y.slice(0,d)),d>=y.length&&clearInterval(S)},115);N(()=>{g&&g.classList.add("is-fading"),c&&(c.hidden=!1,c.classList.add("is-active")),s.playSfx("spark")},1500),N(()=>{p&&p.classList.add("is-fading-out"),N(()=>{p&&(p.hidden=!0)},400)},3e3);return}if(e.id==="sep_beach"){const a=$("p11"),f=$("p13");o.innerHTML=`
        <div class="scr-stage scr-sep-beach ${e.transition}">
          <div class="beach-split">
            <div class="split-half split-top">
              ${F(a,"story-cover-img")}
              <div class="split-label">
                <span>${a.titleZh}</span>
                <small>${a.displayDate} · ${a.titleVi}</small>
              </div>
            </div>
            <div class="split-half split-bot">
              ${F(f,"story-cover-img")}
              <div class="split-label">
                <span>${f.titleZh}</span>
                <small>${f.displayDate} · ${f.titleVi}</small>
              </div>
            </div>
          </div>
        </div>
      `;return}if(e.id==="sep_hug"){const a=$("p12");o.innerHTML=`
        <div class="scr-stage scr-sep-hug ${e.transition}">
          ${F(a,"story-fullbleed-img ken-burns-slow")}
          <div class="story-scrim-bottom"></div>
          <div class="story-editorial-cap">
            <span class="story-tag-pill">${a.displayDate}</span>
            <h2 class="cap-zh-xl">${a.titleZh}</h2>
            <p class="cap-vi-md">${a.titleVi}</p>
          </div>
        </div>
      `;return}if(e.id==="oct_sunset"){const a=$("p17"),f=$("p18"),g=$("p20"),c=$("p26"),p=[{photo:a,isLighthouseHeart:!1},{photo:f,isLighthouseHeart:!1},{photo:g,isLighthouseHeart:!1},{photo:c,isLighthouseHeart:!0}].filter(n=>n.photo);o.innerHTML=`
        <div class="scr-stage scr-oct-sunset ${e.transition}">
          <div class="sunset-stack">
            ${p.map(({photo:n,isLighthouseHeart:r},w)=>`
              <div class="sunset-slide${w===0?" is-active":""}" data-slide="${w}">
                ${F(n,`story-fullbleed-img ken-burns-slow${r?" half-heart-bg is-auto-lit":""}`)}
                <div class="story-scrim-bottom"></div>
                ${r?`
                  <div class="auto-heart-overlay" id="auto-heart-overlay">
                    <svg class="half-heart-svg" id="auto-heart-svg" viewBox="0 0 180 170" aria-hidden="true">
                      <path
                        class="heart-left-half"
                        d="M90 148 C48 116 20 86 20 56 C20 31 40 16 61 16 C75 16 84 24 90 34"
                        fill="none"
                        stroke="#ffe2b8"
                        stroke-width="6"
                        stroke-linecap="round"
                      />
                      <path
                        class="heart-right-draw"
                        d="M90 34 C96 24 105 16 119 16 C140 16 160 31 160 56 C160 86 132 116 90 148"
                        fill="none"
                        stroke="#ff8fab"
                        stroke-width="6.5"
                        stroke-linecap="round"
                      />
                    </svg>
                  </div>`:""}
                <div class="kinetic-lyric-box">
                  <span class="story-tag-pill">${n.displayDate}</span>
                  <h2 class="lyric-zh">${n.titleZh}</h2>
                  <p class="lyric-vi">${n.titleVi}</p>
                </div>
              </div>`).join("")}
          </div>
        </div>
      `;const y=Array.from(o.querySelectorAll(".sunset-slide")),d=o.querySelector("#auto-heart-svg");let S=0;const m=q(()=>{var r;const n=Math.min(p.length-1,Math.floor(l/e.durationMs*p.length));n!==S&&(S=n,y.forEach((w,L)=>w.classList.toggle("is-active",L===S)),(r=p[S])!=null&&r.isLighthouseHeart&&d&&N(()=>d.classList.add("is-completed"),450))},150);_=()=>clearInterval(m);return}if(e.id==="nov_photobooth"){const a=[$("p05"),$("p06"),$("p08"),$("p09")].filter(Boolean),f=["🥒","😂","✨","🥰"];o.innerHTML=`
        <div class="scr-stage scr-photobooth ${e.transition}">
          <div class="photobooth-strip" id="photobooth-strip">
            <div class="booth-header">人生四格 · 11.10 · 光達 ❤ 美蘭</div>
            <div class="booth-frames">
              ${a.map((d,S)=>`
                <div class="booth-frame" data-bframe="${S}">
                  ${F(d,"story-cover-img")}
                  <span class="booth-sticker">${f[S]}</span>
                  <span class="booth-label">${d.titleVi}</span>
                </div>`).join("")}
            </div>
          </div>
          <div class="booth-footer-cap">
            <h2 class="cap-zh-md">屬於我們的搞怪貼紙日常</h2>
            <p class="cap-vi-sm">Mặt nạ dưa leo · Sticker · Filter mắt to · Kề má má lúm</p>
          </div>
        </div>
      `;const g=Array.from(o.querySelectorAll(".booth-frame"));let c=-1;const p=d=>{d<=c||d>=g.length||(c=d,g[d].classList.add("is-dropped"),ut(.55,160),s.playSfx("shutter"))};p(0);const y=q(()=>{const d=Math.min(g.length-1,Math.floor(l/950));p(d)},120);_=()=>clearInterval(y);return}if(e.id==="meal_video"){o.innerHTML=`
        <div class="scr-stage scr-video-phone ${e.transition}">
          <div class="phone-bezel-frame">
            <div class="phone-notch" aria-hidden="true"></div>
            <video
              id="story-v01-video"
              class="phone-video-el"
              src="${bt.src}"
              poster="${bt.poster}"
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
      `;const a=o.querySelector("#story-v01-video");a&&(a.muted=!0,a.playsInline=!0,a.play().catch(()=>{}));return}if(e.id==="tamsui_mountain"){const a=$("p22"),f=$("p07"),g="千山萬水不如眼前你溫柔一望";o.innerHTML=`
        <div class="scr-stage scr-mountain ${e.transition}">
          <div class="mountain-phase" id="mountain-phase">
            ${F(a,"story-fullbleed-img ken-burns-slow")}
            <div class="story-scrim-top"></div>
            <div class="mountain-quote-wrap">
              <h2 class="mountain-quote-zh" id="mountain-quote-zh"></h2>
              <p class="mountain-quote-vi">${a.displayDate} · Nhìn nhau thật dịu giữa gió núi Đạm Thủy</p>
            </div>
          </div>

          <div class="developed-polaroid-phase" id="developed-polaroid-phase" hidden>
            <div class="rub-polaroid-card is-auto-developed">
              <div class="rub-photo-frame">
                ${F(f,"story-cover-img")}
              </div>
              <div class="rub-chin">
                <span class="rub-chin-date">${f.displayDate}</span>
                <span class="rub-chin-cap">${f.titleZh} · ${f.titleVi}</span>
              </div>
            </div>
          </div>
        </div>
      `;const c=o.querySelector("#mountain-quote-zh"),p=o.querySelector("#mountain-phase"),y=o.querySelector("#developed-polaroid-phase"),d=Array.from(g);let S=0;const m=q(()=>{S++,c&&(c.textContent=d.slice(0,S).join("")),S>=d.length&&clearInterval(m)},75);let n=!1;const r=q(()=>{!n&&l>=4e3&&(n=!0,p&&p.classList.add("is-fading-out"),y&&(y.hidden=!1),ut(.32,220))},120);_=()=>{clearInterval(m),clearInterval(r)};return}if(e.id==="climax_100"){const a=!u&&typeof t=="function";o.innerHTML=`
        <div class="scr-stage scr-climax-100 ${e.transition}">
          ${a?'<div class="climax-webgl-spacer" aria-hidden="true"></div>':`<div class="lite-heart-stage" id="lite-heart-stage">
                  <div class="lite-heart-grid">
                    ${at.slice(0,24).map(y=>`<img src="${y.thumbSrc}" alt="" style="object-position:${y.objectPosition||"center"};" />`).join("")}
                  </div>
                </div>`}
          <div class="climax-sky-lantern-layer" id="personal-lantern-layer"></div>
          <div class="climax-center-counter" id="climax-center-counter">
            <svg class="climax-100-svg" width="180" height="72" viewBox="0 0 320 128" aria-label="100">
              <path class="c100-path" d="M 60 44 C 70 36 80 26 86 19 C 83 48 80 78 76 110" fill="none" stroke="#ffe2b8" stroke-width="7.2" stroke-linecap="round" pathLength="100" />
              <path class="c100-path" d="M 152 24 C 122 28 108 62 114 90 C 120 112 148 118 168 102 C 186 86 186 44 166 28 C 158 22 149 25 144 33" fill="none" stroke="#ffe2b8" stroke-width="6.8" stroke-linecap="round" pathLength="100" />
              <path class="c100-path" d="M 238 22 C 208 28 198 64 206 92 C 214 114 244 116 262 98 C 278 80 276 40 254 26 C 246 21 236 25 232 33" fill="none" stroke="#ffe2b8" stroke-width="6.8" stroke-linecap="round" pathLength="100" />
            </svg>
            <div class="climax-num-line" id="climax-num-line">第 95 天 · Ngày 95</div>
            <p class="climax-sub-bilingual">100 天快樂 · Kỷ niệm 100 ngày yêu nhau</p>
          </div>
        </div>
      `,a&&t();const f=o.querySelector("#climax-num-line"),g=o.querySelector("#personal-lantern-layer");let c=95;et(95);const p=q(()=>{var y;c<100&&(c++,f&&(f.textContent=`第 ${c} 天 · Ngày ${c}`),et(c),c===100&&((y=o.querySelector("#climax-center-counter"))==null||y.classList.add("is-100"),clearInterval(p)))},280);N(()=>{var y;if(!(!C||((y=V[x])==null?void 0:y.id)!=="climax_100")&&(s.playSfx("spark"),g)){const d=document.createElement("div");d.className="personal-sky-lantern",d.innerHTML="<span>光達 ❤ 美蘭</span>",g.appendChild(d)}},2e3),_=()=>{clearInterval(p),a&&(b==null||b())};return}if(e.kind==="letter_sentence"){const{sentence:a,sentenceIndex:f,totalSentences:g}=e,c=$(a.bgId),p=Array.from(a.zh),y=Math.min(12e3,3e3+300*p.length);o.innerHTML=`
        <div class="scr-stage scr-letter-kinetic ${e.transition}" data-letter-phase="typing">
          <div class="letter-blur-bgs">
            <img class="letter-blur-img is-active" src="${(c==null?void 0:c.fullSrc)||""}" alt="" />
          </div>
          <div class="letter-dark-scrim" aria-hidden="true"></div>
          <div class="kinetic-letter-stage" id="kinetic-letter-stage">
            <span class="letter-step-pill">${f+1} / ${g}</span>
            <p class="kletter-zh-slow" id="kletter-zh-slow"></p>
            <p class="kletter-vi-slow" id="kletter-vi-slow">${a.vi}</p>
          </div>
        </div>
      `;const d=o.querySelector(".scr-letter-kinetic"),S=o.querySelector("#kletter-zh-slow"),m=o.querySelector("#kletter-vi-slow");let n="typing",r=0,w=0,L=0,k=0,D=0;const yt=()=>{if(n==="holding"||n==="done")return;n="holding",d&&(d.dataset.letterPhase="holding"),k=performance.now();const ot=rt=>{if(!C||n!=="holding")return;if(document.visibilityState!=="visible"){k=rt-Math.min(y,rt-k),D=requestAnimationFrame(ot);return}const mt=rt-k,Nt=Math.min(1,mt/y);if(X(x,.55+.45*Nt),mt>=y){n="done",it();return}D=requestAnimationFrame(ot)};D=requestAnimationFrame(ot)},zt=()=>{n==="fading_vi"||n==="holding"||n==="done"||(n="fading_vi",d&&(d.dataset.letterPhase="fading_vi"),X(x,.52),m&&m.classList.add("is-visible"),L=window.setTimeout(()=>{yt()},800))},Ht=()=>{clearInterval(w),clearTimeout(L),S&&(S.textContent=a.zh),m&&(m.style.transition="none",m.classList.add("is-visible")),X(x,.55),yt()};B=()=>n==="typing"||n==="fading_vi"?(Ht(),!0):!1,w=window.setInterval(()=>{if(!C){clearInterval(w);return}r++,S&&(S.textContent=p.slice(0,r).join("")),X(x,.04+.45*(r/p.length)),r>=p.length&&(clearInterval(w),zt())},110),_=()=>{clearInterval(w),clearTimeout(L),D&&cancelAnimationFrame(D)};return}if(e.id==="love_you"){const a=$("p18");o.innerHTML=`
        <div class="scr-stage scr-love-you ${e.transition}">
          ${F(a,"story-fullbleed-img ken-burns-slow")}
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
      `;return}if(e.id==="finale_save"){o.innerHTML=`
        <div class="scr-stage scr-finale-save ${e.transition}">
          <div class="finale-love-banner">
            <span class="finale-love-zh">我愛你</span>
            <span class="finale-love-vi">Quang Đạt ❤ Mỹ Lan · 100 ngày kỷ niệm</span>
          </div>

          <div class="poster-preview-wrap">
            <img id="poster-preview-img" class="poster-preview-img" alt="Poster 100 ngày kỷ niệm Quang Đạt và Mỹ Lan" />
          </div>

          <div class="finale-actions-dock interactive-zone">
            <button type="button" class="btn-save-poster" id="btn-save-poster">📸 Lưu ảnh kỷ niệm · 保存紀念圖</button>
            <div class="finale-secondary-row">
              <button type="button" class="btn-finale-sec" id="btn-story-replay">↺ 再看一次</button>
              <button type="button" class="btn-finale-sec" id="btn-open-coupons">🎟 兌換券 · Phiếu đổi quà</button>
              <button type="button" class="btn-finale-sec" id="btn-open-next100">📝 下一個100天 · 100 ngày tới</button>
            </div>
          </div>

          <!-- Optional Slide-Up Sheet Backdrop & Drawer -->
          <div class="finale-sheet-backdrop interactive-zone" id="finale-sheet-backdrop" hidden></div>
          <div class="finale-sheet-panel interactive-zone" id="finale-sheet-panel" hidden>
            <div class="sheet-drag-pill" aria-hidden="true"></div>
            <button type="button" class="sheet-close-btn" id="btn-close-sheet" aria-label="Đóng">✕</button>
            <div class="sheet-body" id="finale-sheet-body"></div>
          </div>
        </div>
      `;const a=o.querySelector("#poster-preview-img"),f=o.querySelector("#btn-save-poster"),g=o.querySelector("#finale-sheet-backdrop"),c=o.querySelector("#finale-sheet-panel"),p=o.querySelector("#finale-sheet-body"),y=async()=>{E||(E=await xt()),a&&(E!=null&&E.dataUrl)&&(a.src=E.dataUrl)};y();const d=()=>{c==null||c.classList.remove("is-open"),N(()=>{g&&(g.hidden=!0),c&&(c.hidden=!0)},260)},S=m=>{if(!(!p||!c||!g)){if(g.hidden=!1,c.hidden=!1,c.offsetWidth,c.classList.add("is-open"),m==="coupons"){const n=new Set(Tt(Mt,[]));p.innerHTML=`
            <div class="sheet-head">
              <h3>${st.titleZh}</h3>
              <p>${st.titleVi} · Chạm vào vé để xé dùng</p>
            </div>
            <div class="coupons-track-80 sheet-coupons-track" id="coupons-track-80">
              ${At.map((r,w)=>{const L=`No.${String(w+1).padStart(3,"0")}`,k=n.has(r.id);return`
                  <button type="button" class="ticket80${k?" is-torn":""}" data-cid="${r.id}">
                    <div class="ticket80-left">
                      <div class="ticket80-top-meta">
                        <span class="ticket80-serial">${L}</span>
                        <span class="ticket80-icon">${r.icon}</span>
                      </div>
                      <h3 class="ticket80-zh">${r.zh}</h3>
                      <p class="ticket80-vi">${r.vi}</p>
                      <span class="ticket80-stamp">${st.usedLabelZh} · ${st.usedLabelVi}</span>
                    </div>
                    <div class="ticket80-right">
                      <span class="ticket80-action">${k?"Đã xé ✓":`Chạm
để xé`}</span>
                    </div>
                  </button>`}).join("")}
            </div>
          `,p.querySelectorAll(".ticket80").forEach(r=>{r.addEventListener("click",w=>{w.stopPropagation();const L=r.dataset.cid,k=r.querySelector(".ticket80-action");if(n.has(L))n.delete(L),r.classList.remove("is-torn"),k&&(k.textContent=`Chạm
để xé`);else{n.add(L),r.classList.add("is-torn"),k&&(k.textContent="Đã xé ✓"),s.playSfx("tear");const D=r.getBoundingClientRect();Dt(w.clientX||D.left+D.width*.72,w.clientY||D.top+D.height*.5,10)}Ct(Mt,Array.from(n))})})}else if(m==="next100"){const n=new Set(Tt(Et,[]));p.innerHTML=`
            <div class="sheet-head">
              <h3>${St.titleZh}</h3>
              <p>${St.titleVi}</p>
            </div>
            <ul class="next100-list sheet-next100-list">
              ${Bt.map((r,w)=>`
                <li class="next100-item${n.has(r.id)?" is-checked":""}" style="animation-delay:${w*80}ms">
                  <button type="button" class="next100-btn" data-nid="${r.id}">
                    <svg class="hand-check-svg" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                      <rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="#8a2a3a" stroke-width="1.8" />
                      <path class="hand-check-mark" d="M6.5 12.5 L10.5 16.5 L18 7.5" fill="none" stroke="#9d2c42" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                    <span class="next100-copy">
                      <span class="next100-zh">${r.zh}</span>
                      <span class="next100-vi">${r.vi}</span>
                    </span>
                  </button>
                </li>`).join("")}
            </ul>
            <p class="next100-closing">第 101 天，見。· Hẹn em ở ngày 101.</p>
          `,p.querySelectorAll(".next100-btn").forEach(r=>{r.addEventListener("click",w=>{w.stopPropagation();const L=r.dataset.nid,k=r.closest("li");n.has(L)?(n.delete(L),k==null||k.classList.remove("is-checked")):(n.add(L),k==null||k.classList.add("is-checked"),s.playSfx("spark")),Ct(Et,Array.from(n))})})}}};(i=o.querySelector("#btn-open-coupons"))==null||i.addEventListener("click",m=>{m.stopPropagation(),S("coupons")}),(v=o.querySelector("#btn-open-next100"))==null||v.addEventListener("click",m=>{m.stopPropagation(),S("next100")}),(T=o.querySelector("#btn-close-sheet"))==null||T.addEventListener("click",m=>{m.stopPropagation(),d()}),g==null||g.addEventListener("click",m=>{m.stopPropagation(),d()}),f==null||f.addEventListener("click",async m=>{if(m.stopPropagation(),await y(),!E)return;try{if(navigator.share&&E.blob){const r=new File([E.blob],"memory-100-days-quangdat-mylan.png",{type:"image/png"});if(!navigator.canShare||navigator.canShare({files:[r]})){await navigator.share({files:[r],title:"光達 ❤ 美蘭 · 100天紀念"});return}}}catch{}const n=document.createElement("a");n.href=E.dataUrl,n.download="memory-100-days-quangdat-mylan.png",document.body.appendChild(n),n.click(),n.remove()}),(j=o.querySelector("#btn-story-replay"))==null||j.addEventListener("click",async m=>{m.stopPropagation(),W=1,await s.restartFromBeginning(),tt(0)})}}function tt(e){e<0&&(e=0),e>=V.length&&(e=V.length-1),K(),x=e;const i=V[e];R(e),Q.className=`story-shell ${i.theme}`,dt&&(dt.textContent=i.chapterZh),ht&&(ht.textContent=i.chapterVi),i.kind==="letter_sentence"?s.setDuckGain(.7,450):s.setDuckGain(1,450),et(i.dayStart),O=i.durationMs,l=0,M=performance.now(),X(e,i.kind==="letter_sentence"?.04:i.durationMs===null?1:.02),_t(i),nt(),O!==null&&(I=requestAnimationFrame(vt))}const it=()=>tt(x+1),ft=()=>tt(Math.max(0,x-1));function qt(e=0){C=!0,W=1,tt(e)}function Pt(){C=!1,K()}return{start:qt,stop:Pt,goToScreen:tt,nextScreen:it,prevScreen:ft,getPoster:async()=>(E||(E=await xt()),E),getState:()=>{var e;return{running:C,currentIdx:x,totalScreens:V.length,screenId:(e=V[x])==null?void 0:e.id,highestDay:W,isLiteMode:u}}}}export{Wt as initStoryExperience};
