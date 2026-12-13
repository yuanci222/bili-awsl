// ==UserScript==
// @name         bili-awsl
// @namespace    vite-plugin-monkey
// @version      1.0.7
// @author       yuanci222
// @description  Auto AWSLing for Bilibili
// @match        https://*.bilibili.com/*
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM_addValueChangeListener
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// ==/UserScript==

(function () {
  'use strict';

  const s={player:"#bilibili-player",playerContainer:".bpx-player-container",playerWrap:"#playerWrap",controlRight:".bpx-player-control-bottom-right",dmRoot:".bpx-player-dm-root",rightColumn:".video-pod-above-modules",wideModeButton:".bpx-player-ctrl-wide",wideModeButtonActivated:"bpx-state-entered",barrageInput:".bpx-player-dm-input",barrageSendButton:".bpx-player-dm-btn-send",barrageSendingArea:".bpx-player-sending-area",adBlockTip:".adblock-tips",avatar:".header-entry-mini",leftEntry:".left-entry",downloadClientTrigger:".download-client-trigger"},c=(t,e)=>t.querySelector(e),tt=(t,e)=>t.querySelectorAll(e),Mt=(t,e)=>{const n={};for(const o in e){const r=c(t,e[o]);if(r==null)return null;n[o]=r;}return n},q=(t,e,n)=>(t.addEventListener(e,n,!1),t),St=(t,e)=>{for(const n in e)t.style.setProperty(n,e[n]);return t},i=(t,e=[],n)=>{const o=document.createElement(t);return e&&y(o,{class:Tt(e)}),n!=null&&n.attrs&&y(o,n.attrs),n!=null&&n.style&&St(o,n.style),n!=null&&n.html&&_t(o,n.html),o},G=(t,e)=>{const n=new MutationObserver(e);return n.observe(t,{childList:!0,subtree:!0}),n},Tt=t=>t.join(" "),y=(t,e)=>{for(const n in e){const o=e[n];o==null?t.removeAttribute(n):t.setAttribute(n,o);}return t},_t=(t,e)=>(t.innerHTML=e,t),E=(t,e)=>{const n=e();return t.append(n),n};var R=(()=>typeof GM<"u"?GM:void 0)(),At=(()=>typeof GM_addValueChangeListener<"u"?GM_addValueChangeListener:void 0)(),Pt=(()=>typeof GM_registerMenuCommand<"u"?GM_registerMenuCommand:void 0)(),Wt=(()=>typeof GM_unregisterMenuCommand<"u"?GM_unregisterMenuCommand:void 0)();const $t=["autoWide","fastBarrage","hideAdBlockTip","cinemaEntry"],zt={autoWide:"自动宽屏",fastBarrage:"快捷弹幕",hideAdBlockTip:"隐藏广告拦截提示",cinemaEntry:"追剧入口"},I="awsl;草",X="toggles",dt="words",ct={autoWide:!0,fastBarrage:!0,hideAdBlockTip:!0,cinemaEntry:!0};let b={...ct},ut=!1;const pt=new Set,H=()=>{pt.forEach(t=>t());},ft=t=>{const e=typeof t=="object"&&t!==null?t:{};return {autoWide:e.autoWide!==!1,fastBarrage:e.fastBarrage!==!1,hideAdBlockTip:e.hideAdBlockTip!==!1,cinemaEntry:e.cinemaEntry!==!1}},A=t=>{pt.add(t);},P=()=>ut,v=t=>b[t],Gt=t=>{b=ft(t),H();},Rt=async()=>{try{const t=await R.getValue(X,{});b=ft(t);}catch(t){console.error("[bili-awsl] failed to load settings",t),b={...ct};}ut=!0,H();},Ht=async(t,e)=>{b={...b,[t]:e},H();try{await R.setValue(X,b);}catch(n){console.error("[bili-awsl] failed to save settings",n);}},Z=async()=>{try{const t=await R.getValue(dt,I);return typeof t=="string"&&t.trim()!==""?t:I}catch(t){return console.error("[bili-awsl] failed to read words",t),I}},mt=async t=>{try{await R.setValue(dt,t);}catch(e){console.error("[bili-awsl] failed to save words",e);}H();};At(X,(t,e,n,o)=>{o!==!1&&Gt(n);});const et=new WeakSet,gt=()=>{if(!P()||!v("autoWide"))return;const t=c(document,s.player);if(!t||et.has(t))return;const e=c(t,s.wideModeButton);e&&(et.add(t),e.className.includes(s.wideModeButtonActivated)||e.click());};G(document.body,gt);A(gt);const nt="awsl-word-editor-style",Dt=()=>{if(document.getElementById(nt))return;const t=i("style",[],{attrs:{id:nt}});t.textContent=`
.awsl-word-editor-backdrop{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.38);box-sizing:border-box}
.awsl-word-editor{width:min(480px,100%);padding:20px;border-radius:12px;background:#fff;color:#222;box-shadow:0 8px 32px rgba(0,0,0,.24);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;box-sizing:border-box}
.awsl-word-editor-title{margin:0 0 8px;font-size:16px;font-weight:600}
.awsl-word-editor-hint{margin:0 0 10px;color:#555;white-space:pre-line}
.awsl-word-editor-input{display:block;width:100%;min-height:120px;max-height:50vh;resize:vertical;padding:10px;border:1px solid #888;border-radius:8px;font:14px/1.5 inherit;box-sizing:border-box;color:#222;background:#fff}
.awsl-word-editor-input:focus{outline:2px solid #6659a8;outline-offset:1px}
.awsl-word-editor-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
.awsl-word-editor-button{border:0;border-radius:999px;padding:8px 18px;font:inherit;cursor:pointer}
.awsl-word-editor-cancel{background:#eee;color:#333}.awsl-word-editor-confirm{background:#6659a8;color:#fff}
`,document.head.append(t);},wt=t=>new Promise(e=>{Dt();const n=i("div",["awsl-word-editor-backdrop"],{attrs:{role:"presentation"}}),o=i("section",["awsl-word-editor"],{attrs:{role:"dialog","aria-modal":"true","aria-labelledby":"awsl-word-editor-title"}}),r=i("h2",["awsl-word-editor-title"],{attrs:{id:"awsl-word-editor-title"},html:"自定义弹幕短语"}),l=i("p",["awsl-word-editor-hint"],{html:`输入多个短语，以 ; 分隔
Enter multiple phrases, separated by ";"`}),d=i("textarea",["awsl-word-editor-input"],{attrs:{"aria-label":"自定义弹幕短语",rows:"5",spellcheck:"false"}});d.value=t;const f=i("div",["awsl-word-editor-actions"]),u=i("button",["awsl-word-editor-button","awsl-word-editor-cancel"],{attrs:{type:"button"},html:"取消"}),k=i("button",["awsl-word-editor-button","awsl-word-editor-confirm"],{attrs:{type:"button"},html:"确定"});f.append(u,k),o.append(r,l,d,f),n.append(o),document.body.append(n);let V=!1;const g=p=>{V||(V=!0,document.removeEventListener("keydown",Q,!0),n.remove(),e(p));},Q=p=>{p.key==="Escape"?(p.preventDefault(),g(null)):(p.metaKey||p.ctrlKey)&&p.key==="Enter"&&(p.preventDefault(),g(d.value));};u.addEventListener("click",()=>g(null)),k.addEventListener("click",()=>g(d.value)),n.addEventListener("click",p=>{p.target===n&&g(null);}),document.addEventListener("keydown",Q,!0),d.focus(),d.select();}),J="awsl-fast-barrage",$="awsl-fast-barrage-overlay",D="awsl-fast-barrage-open",z="awsl-fast-barrage-trigger",F="awsl-fast-barrage-fullscreen",ot="awsl-fast-barrage-style",bt={height:"28px","line-height":"28px","border-radius":"9999px",border:"none","font-size":"13px",padding:"0 12px","box-sizing":"border-box",transition:"all .3s",display:"inline-flex","-ms-flex-align":"center","align-items":"center",cursor:"pointer",color:"#ffffff"};let N=!1,j,W=!1,a=null,T=null,_=null,L;const yt=()=>c(document,s.player),O=()=>c(document,s.playerContainer),ht=()=>c(document,s.playerWrap),B=()=>c(document,`.${J}`),Y=t=>{const e=c(document,s.rightColumn);if(e){if(t>0){"awslBaseMargin"in e.dataset||(e.dataset.awslBaseMargin=e.style.marginTop),e.style.marginTop=`${t}px`;return}"awslBaseMargin"in e.dataset&&(e.style.marginTop=e.dataset.awslBaseMargin??"",delete e.dataset.awslBaseMargin);}},Ot=()=>{if(document.getElementById(ot))return;const t=document.createElement("style");t.id=ot,t.textContent=`
.awsl-fast-barrage-active .bpx-player-video-wrap {
  border-width: 0 !important;
}

.${z} {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 24px;
  height: 24px;
  margin: 0 8px 0 0;
  padding: 0;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: rgba(255, 255, 255, .9);
  box-sizing: border-box;
  cursor: pointer;
  transition: background .2s;
}

.${z}:hover {
  background: rgba(255, 255, 255, .12);
}

.${z} svg {
  display: block;
}

.${$} {
  display: none !important;
  position: absolute !important;
  left: 12px;
  right: 12px;
  bottom: 0;
  z-index: 72;
  box-sizing: border-box;
  background: transparent !important;
  padding: 8px 12px !important;
  border-radius: 8px;
  max-height: 40vh;
  overflow-y: auto;
  pointer-events: none;
}

.${$}.${D} {
  display: flex !important;
  pointer-events: auto;
}

.${$} > * {
  pointer-events: auto;
}

/* 面板出现时占位：整条控件层上移，进度条跟着往上顶 */
.awsl-fast-barrage-panel-open .bpx-player-control-wrap {
  top: auto !important;
  bottom: var(--awsl-control-lift, 0px) !important;
}

`,document.head.append(t);},U=()=>{a==null||a.remove(),a=null;},vt=()=>{L!==void 0&&(window.clearTimeout(L),L=void 0);},Vt=t=>{const e=B();if(!e)return !1;const n=e.getBoundingClientRect(),o=a==null?void 0:a.getBoundingClientRect(),r=Math.min(n.left,(o==null?void 0:o.left)??n.left),l=Math.max(n.right,(o==null?void 0:o.right)??n.right),d=Math.min(n.top,(o==null?void 0:o.top)??n.top),f=Math.max(n.bottom,(o==null?void 0:o.bottom)??n.bottom);return t.clientX>=r&&t.clientX<=l&&t.clientY>=d&&t.clientY<=f},h=()=>{var e;W=!1,(e=B())==null||e.classList.remove(D),vt();const t=O();t&&(t.classList.contains("awsl-fast-barrage-panel-open")&&t.classList.remove("awsl-fast-barrage-panel-open"),t.style.removeProperty("--awsl-control-lift")),T&&(document.removeEventListener("pointerdown",T,!0),T=null),_&&(document.removeEventListener("pointermove",_,!0),_=null);},It=()=>{const t=B();t&&(W=!0,t.classList.add(D),T=e=>{const n=e.target;n&&(t.contains(n)||a!=null&&a.contains(n)||h());},document.addEventListener("pointerdown",T,!0),_=e=>{if(Vt(e)){vt();return}L===void 0&&(L=window.setTimeout(()=>{L=void 0,h();},350));},document.addEventListener("pointermove",_,!0),w());},Ft=()=>{if(W){h();return}It();},Nt=()=>{const t=c(document,s.dmRoot)??c(document,s.controlRight);t&&(a&&a.isConnected&&a.parentElement===t||(a==null||a.remove(),a=i("button",[z],{attrs:{type:"button",title:"快捷弹幕","aria-label":"快捷弹幕"}}),a.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z"/></svg>',q(a,"click",e=>{e.stopPropagation(),Ft();}),t.insertBefore(a,t.firstChild)));},jt=t=>{const e=B();if(!e||!W){t.classList.contains("awsl-fast-barrage-panel-open")&&t.classList.remove("awsl-fast-barrage-panel-open"),t.style.removeProperty("--awsl-control-lift");return}const o=`${Math.round(e.getBoundingClientRect().height)+8}px`;t.style.getPropertyValue("--awsl-control-lift")!==o&&t.style.setProperty("--awsl-control-lift",o),t.classList.contains("awsl-fast-barrage-panel-open")||t.classList.add("awsl-fast-barrage-panel-open");},xt=t=>{const e=[t],n=ht();n&&!e.includes(n)&&e.push(n);const o=t.parentElement;o&&(o.id==="playerWrap"||typeof o.className=="string"&&/player/i.test(o.className))&&!e.includes(o)&&e.push(o);const r=t.closest(".plp-player");return r&&!e.includes(r)&&e.push(r),e},Yt=t=>{for(const e of xt(t))e.style.removeProperty("height");},rt=(t,e)=>{for(const n of xt(t))n.style.height=`${e}px`;},Kt=t=>{const e=ht()??t.closest(".plp-player")??t.parentElement??t;return Math.round(e.getBoundingClientRect().height)},Ut=()=>{const t=yt();if(!t)return;const e=B(),n=O();if(n&&n.classList.toggle("awsl-fast-barrage-active",!!e),Yt(t),!e){h(),U(),n&&n.classList.contains(F)&&n.classList.remove(F),Y(0);return}const o=(n==null?void 0:n.getAttribute("data-screen"))??"normal",r=o==="full"||o==="web";if(e.classList.toggle($,r),n==null||n.classList.toggle(F,r),r){Y(0),Nt(),e.classList.toggle(D,W),n&&jt(n);return}h(),U();const l=Kt(t),d=Math.round(e.getBoundingClientRect().height);if(d<=0)return;rt(t,l+d);let f=0;const u=t.querySelector("video");if(u&&u.videoWidth>0&&u.videoHeight>0&&u.videoWidth/u.videoHeight>1.7){const k=u.getBoundingClientRect(),g=k.width/(u.videoWidth/u.videoHeight)-k.height;g>.5&&(f=Math.ceil(g+.5));}f>0&&rt(t,l+d+f),Y(o==="wide"?d+f:0);},w=()=>{j===void 0&&(j=window.setTimeout(()=>{j=void 0,Ut();},0));};let m=null,C=null,at=null,K=0,M=null,st=null;const qt=t=>{typeof ResizeObserver>"u"||(m==null||m.disconnect(),m=new ResizeObserver(()=>w()),m.observe(t));},Xt=t=>{typeof ResizeObserver>"u"||at===t||(C==null||C.disconnect(),at=t,K=Math.round(t.getBoundingClientRect().width),C=new ResizeObserver(()=>{const e=Math.round(t.getBoundingClientRect().width);e!==K&&(K=e,w());}),C.observe(t));},Zt=t=>{st!==t&&(M==null||M.disconnect(),st=t,M=new MutationObserver(()=>w()),M.observe(t,{attributes:!0,attributeFilter:["class","data-screen"]}));},Et=()=>{h(),U(),m==null||m.disconnect(),m=null,tt(document,`.${J}`).forEach(t=>t.remove()),tt(document,`${s.barrageSendingArea}[awsl="yes"]`).forEach(t=>{y(t,{awsl:null});}),w();},Lt=async()=>{if(!P()||!v("fastBarrage")||N)return;const t=yt();if(!t)return;const e=c(document,`${s.barrageSendingArea}:not([awsl="yes"])`);if(e){N=!0;try{const n=(await Z()).split(";").filter(r=>!!r);if(Qt(e,n)){y(e,{awsl:"yes"}),Ot();const r=O();r&&Zt(r),Xt(t);const l=B();l&&qt(l),w();}}catch(n){console.error("[bili-awsl] failed to inject barrage buttons",n);}finally{N=!1;}}},Jt=async()=>{Et(),await Lt();};G(document.body,()=>{var e;Lt();const t=(e=O())==null?void 0:e.getAttribute("data-screen");(t==="full"||t==="web")&&!(a!=null&&a.isConnected)&&w();});A(()=>{if(!P()||!v("fastBarrage")){Et();return}Jt();});window.addEventListener("resize",w);const Qt=(t,e)=>{const n=Mt(t,{textarea:s.barrageInput,submit:s.barrageSendButton});if(!n)return !1;const o=E(t,()=>i("div",[J],{style:{display:"flex","flex-wrap":"wrap","align-items":"center",gap:"12px",padding:"12px",background:"#ffffff"}}));E(o,()=>ee());for(const r of e){const l=E(o,()=>te(r));q(l,"click",()=>{n.textarea.value=r+n.textarea.value,n.textarea.dispatchEvent(new Event("input")),setTimeout(()=>{n.submit.click();},200),h();});}return !0},te=t=>{const e=i("button",["bui-button-blue"],{style:{...bt,background:"var(--bpx-fn-color,#00a1d6)"}});return E(e,()=>i("span",["woo-button-content"],{html:t})),e},ee=()=>{const t=i("button",[],{style:{...bt,background:"var(--brand_pink, #FF6699)"}});return E(t,()=>i("span",["woo-button-content"],{html:"自定义/Customize"})),q(t,"click",async()=>{const e=await Z(),n=await wt(e);n!==null&&await mt(n);}),t},Bt=()=>{if(!P()||!v("hideAdBlockTip"))return;const t=c(document,s.adBlockTip);t&&t.remove();};G(document.body,Bt);A(Bt);let x=null,S=null;const ne=t=>{const e=t.lastElementChild;e!=null&&e.querySelector(s.downloadClientTrigger)&&(x=e,x.style.setProperty("display","none"));},oe=()=>{x==null||x.style.removeProperty("display"),x=null;},re=()=>{S==null||S.remove(),S=null;const t=c(document,`${s.leftEntry}[awsl="yes"]`);t&&y(t,{awsl:null});},ae=()=>{const t=c(document,`${s.leftEntry}:not([awsl="yes"])`);if(!t)return;ne(t);const e=c(document,s.avatar);if(!e||e.tagName.toUpperCase()!=="A")return;const o=e.href.split("/").pop();if(!o)return;const r=i("li",["v-popover-wrap"]);E(r,()=>{const l=i("a",["default-entry"]);y(l,{href:`https://space.bilibili.com/${o}/cinema`,target:"_blank"});const d=document.documentElement.lang;return l.innerText=d==="zh-CN"?"追剧":"Cinema",l}),t.appendChild(r),S=r,y(t,{awsl:"yes"});},kt=()=>{if(P()){if(v("cinemaEntry")){ae();return}re(),oe();}};G(document.body,kt);A(kt);const Ct=[],se=()=>{for(const t of Ct.splice(0))Wt(t);},it=(t,e)=>{const n=Pt(t,e);Ct.push(n??t);},ie=t=>`${zt[t]}：${v(t)?"开":"关"}`,le=async()=>{const t=await Z(),e=await wt(t);e!==null&&await mt(e);},lt=()=>{se();for(const t of $t)it(ie(t),()=>{Ht(t,!v(t));});it("自定义弹幕短语…",()=>{le();});},de=()=>{A(()=>{setTimeout(lt,0);}),lt();},ce=async()=>{await Rt(),de();};ce();

})();
