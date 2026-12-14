import{T as i,a as O,S as A,f as V,V as _,H as D,g as C}from"./index-Bv2gPqv8.js";const I={8:"p23",16:"p14",40:"p15",47:"p18",62:"p09",68:"p04",72:"p22",80:"p07"};function N(n,{onFrameChange:g}={}){if(!n)return{setProgress(){},setClimax(){},setVisible(){},getFrame100Rect:()=>null,destroy(){}};const v=n.querySelector("#film-day-zh"),L=n.querySelector("#film-day-vi"),x=n.querySelector("#film-viewport"),h=n.querySelector("#film-track"),o=new Array(i+1),r=[];let M=-1;const $=document.createDocumentFragment();for(let t=0;t<=i;t++){const l=O(A,t),s=V(l),e=document.createElement("div");if(e.className="film-cell",e.dataset.k=String(t),e.dataset.date=s,t===0)e.classList.add("film-cell-special"),e.innerHTML=`
        <div class="film-frame-box film-start-box">
          <span class="film-start-heart" aria-hidden="true">❤</span>
          <span class="film-start-zh">第一天</span>
          <span class="film-start-vi">Ngày đầu · ${s}</span>
        </div>
      `;else if(t===71){e.classList.add("film-cell-photo","film-cell-video"),e.innerHTML=`
        <div class="film-frame-box">
          <img alt="Ngày ${t} (${s})" data-src="${_.poster}" decoding="async" />
          <span class="film-video-play" aria-hidden="true">▶</span>
          <span class="film-date-tag">${s}</span>
        </div>
      `;const a=e.querySelector("img");r.push({k:t,img:a})}else if(t===i){e.classList.add("film-cell-photo","film-cell-hero100"),e.innerHTML=`
        <div class="film-frame-box">
          <img alt="Ngày 100 (${s})" data-src="${D.thumbSrc}" decoding="async" style="object-position:${D.objectPosition||"center"};" />
          <span class="film-hero-num foil-100">100</span>
          <span class="film-date-tag">${s}</span>
        </div>
      `;const a=e.querySelector("img");r.push({k:t,img:a})}else if(I[t]){const a=C(I[t]);e.classList.add("film-cell-photo"),e.innerHTML=`
        <div class="film-frame-box">
          <img alt="${a.titleVi} (${s})" data-src="${a.thumbSrc}" decoding="async" style="object-position:${a.objectPosition||"center"};" />
          <span class="film-date-tag">${s}</span>
        </div>
      `;const c=e.querySelector("img");r.push({k:t,img:c})}else e.classList.add("film-cell-blank"),e.innerHTML=`
        <div class="film-frame-box">
          <span class="film-blank-k">${t}</span>
          <span class="film-blank-date">${s}</span>
        </div>
      `;o[t]=e,$.appendChild(e)}h.innerHTML="",h.appendChild($);let S=66,b=195;function d(){if(!x)return;b=x.clientWidth*.5;const t=o[0],l=o[1];if(t&&l){const s=l.offsetLeft-t.offsetLeft;s>10&&(S=s)}}function T(t){const l=Math.min(i,Math.ceil(t)+28);if(!(l<=M)){for(let s=0;s<r.length;s++){const e=r[s];e.k<=l&&!e.loaded&&(e.loaded=!0,e.img.src=e.img.dataset.src)}M=l}}d();let f=null,y=-1,m=!1,H=n.querySelector("#film-compact-fill");function k(t,l=!1){const s=Math.max(0,Math.min(i,t)),e=b-(s+.5)*S;h.style.transform=`translate3d(${e.toFixed(2)}px, 0, 0)`,H&&(H.style.transform=`scaleX(${Math.max(.01,s/i).toFixed(4)})`),n.classList.toggle("is-expanded",!!(l||m));const a=Math.round(s),c=s>=98.37?i:Math.min(i-1,Math.max(1,Math.floor(s+.001)+1));c!==y&&(y=c,v&&(v.textContent=`第 ${c} 天`),L&&(L.textContent=`Ngày ${c}`),g==null||g(c,s)),T(s);const p=o[a],u=(a===0||a===i||(p==null?void 0:p.classList.contains("film-cell-photo")))&&Math.abs(s-a)<=.65?p:null;u!==f&&(f&&f.classList.remove("is-active-frame"),u&&u.classList.add("is-active-frame"),f=u)}function P(t){m=!!t,n.classList.toggle("is-climax",m),m&&k(i)}function q(t){n.classList.toggle("is-hidden",!t),t&&T(Math.max(0,y))}function w(){var t;return((t=o[i])==null?void 0:t.getBoundingClientRect())||null}return window.addEventListener("resize",d,{passive:!0}),{setProgress:k,setClimax:P,setVisible:q,measure:d,getFrame100Rect:w,destroy(){window.removeEventListener("resize",d)}}}export{N as initFilmstrip};
