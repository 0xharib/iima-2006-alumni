export const lsdCSS = `
.lsd,.lsd-teaser,.lsd-profile{color:var(--ink)}
.lsd{max-width:72rem;margin:0 auto;padding:0 clamp(.25rem,2vw,1.5rem) 2.5rem}
.lsd :is(h1,h2,h3,p,figure),.lsd-teaser :is(h2,p){margin:0}
.lsd :is(h1,h2,h3),.lsd-teaser h2{font-family:var(--serif),Georgia,serif;line-height:1.04;letter-spacing:-.035em;color:inherit}
.lsd a,.lsd-teaser a,.lsd-profile a{color:inherit;text-underline-offset:.22em}
.lsd a:focus-visible,.lsd-teaser a:focus-visible,.lsd-profile a:focus-visible{outline:2px solid var(--brick-fired);outline-offset:4px}
.lsd .lsd-kicker,.lsd-teaser .lsd-kicker,.lsd-profile .lsd-kicker{font:800 .75rem/1.35 var(--sans),sans-serif;text-transform:uppercase;letter-spacing:.16em;color:var(--brick)}
.lsd-teaser{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:clamp(.85rem,2.5vw,1.75rem);padding:clamp(1rem,2.7vw,1.6rem);margin:1rem 0 1.35rem;background:var(--tint);border:1px solid var(--line);border-left:4px solid var(--brick-fired);border-radius:var(--r)}
.lsd-teaser h2{font-size:clamp(1.4rem,3.1vw,2.35rem);margin:.22rem 0 .35rem}.lsd-teaser p:not(.lsd-kicker){color:var(--muted)}
.lsd-teaser-mark{font:850 clamp(1.7rem,4vw,2.65rem)/.86 var(--serif),Georgia,serif;letter-spacing:-.09em;color:var(--brick);border-right:1px solid var(--line);padding-right:clamp(.7rem,2vw,1.3rem)}
.lsd-teaser-mark svg{display:block;width:clamp(2.7rem,7vw,4.65rem);height:auto;overflow:visible;stroke-linecap:round;stroke-linejoin:round}
.lsd-ink-scroll{fill:var(--paper);stroke:var(--brick);stroke-width:2.6}.lsd-ink-lines{fill:none;stroke:var(--muted);stroke-width:2.25}
.lsd-ink-quill{fill:var(--ochre);stroke:var(--brick);stroke-width:2.25}.lsd-ink-shaft{fill:none;stroke:var(--ink);stroke-width:1.6}.lsd-teaser .lsd-action{font-weight:800;white-space:nowrap;color:var(--brick)}
.lsd-breadcrumb{margin:0 0 1rem;font-size:.9rem;color:var(--muted)}
/* A print-style issue header, followed by the cover story and the rest of the issue. */
.lsd-issue-nav{display:flex;align-items:center;justify-content:space-between;gap:.75rem}
.lsd-issue-nav a:last-child{font-weight:750;color:var(--brick)}
.lsd-masthead{padding:clamp(1rem,3.4vw,2.55rem);background:var(--paper);border-block:3px solid var(--ink)}
.lsd-masthead-rule{display:flex;justify-content:space-between;gap:.65rem;padding:0 0 .75rem;border-bottom:1px solid var(--line);font:750 .72rem/1.3 var(--mono),monospace;color:var(--muted);text-transform:uppercase;letter-spacing:.09em}
.lsd-masthead-inner{display:grid;grid-template-columns:auto 1fr;align-items:end;gap:clamp(.95rem,5vw,4.55rem);padding:.8rem 0 .25rem}
.lsd .lsd-masthead h1{font-size:clamp(5rem,16vw,11.8rem);line-height:.84;letter-spacing:-.10em;text-indent:-.065em}
.lsd-masthead h1 span{color:var(--brick);font-style:italic}
.lsd-masthead h2{font-size:clamp(1.35rem,3.9vw,3.2rem);margin:.3rem 0}
.lsd-masthead .lsd-masthead-note{font:480 clamp(.95rem,1.5vw,1.13rem)/1.45 var(--serif),Georgia,serif;color:var(--muted)}
.lsd-contents{margin:clamp(1.4rem,3.6vw,2.75rem) 0 0}
.lsd-archive>h2,.lsd-section-hd>h2{font-size:clamp(1.65rem,3.6vw,2.6rem)}
.lsd-archive>h2{margin:0 0 .85rem}
.lsd-section-hd{display:flex;justify-content:space-between;align-items:baseline;gap:.55rem;border-bottom:1px solid var(--line);padding:0 0 .55rem;margin-bottom:.8rem}
.lsd-section-hd>span{font:750 .72rem/1.3 var(--mono),monospace;letter-spacing:.08em;white-space:nowrap;color:var(--muted)}
.lsd-story{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);background:var(--paper);min-width:0;border:1px solid var(--line)}
.lsd-story-copy{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:.82rem;padding:clamp(1.1rem,3vw,2.6rem);min-width:0}
.lsd-cover-figure{position:relative;min-height:100%;overflow:hidden;background:var(--tint)}
.lsd-cover-figure img{display:block;width:100%;height:100%;position:absolute;inset:0;object-fit:cover}
.lsd-cover-figure figcaption{position:absolute;inset:auto .68rem .68rem .68rem;width:fit-content;max-width:calc(100% - 1.36rem);color:#fff;background:#211e1be8;padding:.36rem .65rem;font:650 .75rem/1.3 var(--sans),sans-serif}
.lsd-cover-figure figcaption span{padding:0 .12rem}
.lsd-cover-fallback{position:relative;display:grid;grid-template-columns:auto auto auto;justify-content:center;align-content:center;align-items:center;gap:.1em;min-height:10rem;padding:1rem;color:var(--brick);background:repeating-linear-gradient(135deg,var(--tint),var(--tint) 10px,var(--brick-wash) 10px,var(--brick-wash) 11px);font:800 clamp(2.8rem,7vw,5rem)/1 var(--serif),Georgia,serif;letter-spacing:-.08em}
.lsd-cover-fallback i{font-size:.7em}
.lsd-cover-readers{position:absolute;z-index:1;top:.68rem;left:.68rem;max-width:calc(100% - 1.36rem);padding:.35rem .62rem;border-radius:2rem;color:#fff;background:#211e1bed;font:800 .78rem/1.25 var(--sans),sans-serif;letter-spacing:.015em}
.lsd-story-featured .lsd-cover-figure{min-height:clamp(18rem,36vw,30rem)}
.lsd-story-copy .lsd-kicker b{margin:0 .2em;color:var(--muted)}
.lsd-story h3{font-size:clamp(1.65rem,3.75vw,3.9rem);overflow-wrap:anywhere}
.lsd-story h3 a{text-decoration:none}.lsd-story h3 a:hover{text-decoration:underline}
.lsd-story .lsd-standfirst{color:var(--muted);max-width:43ch;font:470 clamp(1.04rem,1.75vw,1.21rem)/1.5 var(--serif),Georgia,serif}
.lsd-story .lsd-read{display:inline-flex;align-items:center;gap:.45rem;font-weight:850;color:var(--brick);margin-top:.08rem}
.lsd-feature-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;margin-top:1rem}
.lsd-story-brief{grid-template-columns:minmax(0,.7fr) minmax(0,1fr)}
.lsd-story-brief:only-child{grid-column:1/-1;grid-template-columns:minmax(0,.75fr) minmax(0,1fr)}
.lsd-story-brief h3{font-size:clamp(1.5rem,2.55vw,2.9rem)}
.lsd-story-brief .lsd-story-copy{padding:clamp(.95rem,2.2vw,1.65rem)}
.lsd-story-brief .lsd-cover-figure{min-height:12rem}
.lsd-story-brief:not(:only-child) .lsd-cover-figure figcaption{display:none}
.lsd-contribute{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:1rem;margin-top:clamp(1.35rem,4vw,2.8rem);padding:clamp(1.15rem,3.4vw,2.25rem);border-block:1px solid var(--line);background:var(--tint)}
.lsd-contribute h2{font-size:clamp(1.6rem,3.4vw,2.6rem);margin:.3rem 0 .45rem}
.lsd-contribute p:not(.lsd-kicker){color:var(--muted);max-width:53ch}
.lsd-contribute-actions{display:flex;flex-direction:column;align-items:flex-start;gap:.65rem}
.lsd .lsd-submit-link{display:inline-flex;align-items:center;gap:.5rem;padding:.6rem .9rem;font-weight:800;color:var(--on-brick);background:var(--brick);text-decoration:none;border-radius:var(--r-sm);white-space:nowrap}
.lsd .lsd-review-link{font-size:.89rem;font-weight:750;color:var(--brick)}
.lsd .lsd-byline{display:inline-flex;align-items:center;gap:.7rem;text-decoration:none;max-width:100%}.lsd-byline:hover b{text-decoration:underline}
.lsd-byline img,.lsd-avatar{width:3rem;height:3rem;object-fit:cover;border-radius:50%;background:var(--brick-wash);border:1px solid var(--line);flex:none}
.lsd-avatar{display:grid;place-items:center;font-weight:800;color:var(--brick)}.lsd-byline b,.lsd-byline small{display:block}.lsd-byline small{color:var(--muted)}
.lsd-reading{max-width:67rem}.lsd-article{background:var(--paper);border:1px solid var(--line);border-top:3px solid var(--ink);padding:clamp(1.05rem,4vw,3.5rem);margin:0}
.lsd-article-head,.lsd-prose{max-width:44rem;margin:0 auto}
.lsd-article-head{padding-bottom:clamp(1rem,3vw,1.8rem);border-bottom:1px solid var(--line)}
.lsd-article-meta{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.85rem 1.2rem;margin-top:1.15rem}
.lsd-story-stats{display:flex;flex-wrap:wrap;gap:.25rem .6rem;color:var(--muted);font:650 .85rem/1.35 var(--sans),sans-serif}.lsd-reader-count{border-left:1px solid var(--line);padding-left:.6rem}
.lsd-article-head h1{font-size:clamp(2.3rem,7vw,5.45rem);margin:.5rem 0 .7rem;overflow-wrap:break-word}
.lsd-article-head .lsd-deck{color:var(--muted);font:520 clamp(1.1rem,2.4vw,1.5rem)/1.38 var(--serif),Georgia,serif;margin:0 0 1.05rem}
.lsd-prose{padding-top:clamp(1.15rem,3vw,2rem);font:450 clamp(1.1rem,2vw,1.31rem)/1.68 var(--serif),Georgia,serif;overflow-wrap:break-word}
.lsd-prose p{margin:0 0 1.08em;white-space:pre-line}.lsd-story-prose>p:first-child::first-letter{float:left;font:750 3.2em/.89 var(--serif),Georgia,serif;padding:.06em .1em 0 0;color:var(--brick)}
.lsd-end{text-align:center;color:var(--brick);margin-top:1.15rem}
.lsd-archive{margin:clamp(1.4rem,4vw,2.5rem) 0}.lsd-archive>.lsd-kicker{margin-bottom:.3rem}.lsd-albums{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr));gap:.8rem}
.lsd-album{background:var(--paper);padding:.55rem;border:1px solid var(--line)}
.lsd-filmstrip{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:.35rem}.lsd-filmstrip img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;background:var(--tint)}
.lsd-album figcaption{padding:.45rem .2rem .15rem;font-size:.9rem;font-weight:700}
.lsd-next{display:flex;justify-content:space-between;gap:.85rem;align-items:center;margin:1.1rem 0 0;border-top:1px solid var(--line);padding-top:1rem;font-weight:750}.lsd-next a:last-child{text-align:right}.lsd-next small{display:block;color:var(--muted)}
.lsd-profile .lsd-kicker{margin-bottom:.35rem}.lsd-profile ul{margin-bottom:0;padding-left:1.1rem}
.lsd-editor .lsd-editor-author{margin-top:.5rem;color:var(--muted)}
.lsd-editor .lsd-form,.lsd-editor .lsd-submissions{max-width:44rem;margin:1.25rem auto 0}
.lsd-editor .lsd-form{display:grid;gap:.8rem}
.lsd-editor .lsd-writing-rule{padding:.6rem .85rem;border-left:3px solid var(--brick);background:var(--tint)}
.lsd-editor .lsd-form label{display:grid;gap:.32rem;font-weight:700}
.lsd-editor .lsd-form :is(input:not([type=checkbox]),textarea,select){display:block;width:100%;min-width:0;max-width:100%;box-sizing:border-box;padding:.58rem .68rem;color:var(--ink);background:var(--tile);border:1px solid var(--concrete);border-radius:var(--r-sm);font:inherit;font-weight:450}
.lsd-delete{border-top:1px solid var(--line);margin-top:1.6rem;padding:.9rem 0}
.lsd-delete summary{cursor:pointer;color:var(--brick);font:750 .9rem var(--sans)}
.lsd-editor .lsd-delete p{margin:.55rem 0;font:inherit}
.lsd .lsd-editors-button{background:var(--paper);color:var(--brick);border-color:var(--brick)}
.lsd-offline-controls{display:flex;align-items:center;flex-wrap:wrap;gap:.6rem}
.lsd-pending-list{padding-top:.9rem;border-top:1px solid var(--line)}
.lsd-pending-list h2{margin-bottom:.45rem}
.lsd-pending-label{color:var(--brick);font-weight:700}
.lsd-offline-action{display:inline-block;margin:.4rem 0 1rem}
.lsd-offline-author{display:grid;gap:.45rem}
.lsd-editor .lsd-offline-author [hidden]{display:none}
.lsd-editor .lsd-offline-author select{display:block;width:100%;padding:.58rem .68rem;border:1px solid var(--concrete);border-radius:var(--r-sm);background:var(--tile);color:var(--ink);font:inherit}
.lsd-editor .lsd-form textarea{min-height:10rem;resize:vertical}
.lsd-editor .lsd-form label:has(input[type=checkbox]){display:flex;align-items:flex-start;gap:.6rem;font-weight:500}.lsd-editor .lsd-form input[type=checkbox]{margin-top:.2rem;flex:none;accent-color:var(--brick)}
.lsd-editor .lsd-form button{justify-self:start;padding:.52rem .84rem}
.lsd-editor .lsd-submissions{list-style:none;padding:0}.lsd-editor .lsd-submissions li{padding:.74rem 0;border-bottom:1px solid var(--line)}
.lsd-editor .lsd-submissions small{display:block;margin-top:.25rem;color:var(--muted)}
.lsd-editor .lsd-cover-picker{min-width:0;margin:0;padding:.75rem;border:1px solid var(--line);border-radius:var(--r-sm)}
.lsd-cover-picker [hidden],.lsd-editor .lsd-cover-picker[hidden],.lsd-editor .lsd-cover-picker input[type=hidden]{display:none}
.lsd-cover-picker legend{padding:0 .28rem;font-weight:750}
.lsd-cover-picker legend span{font-weight:500;color:var(--muted)}
.lsd-editor .lsd-cover-picker p{font:550 .9rem/1.4 var(--sans);color:var(--muted);margin:0 0 .5rem}
.lsd-cover-picker [data-cover-status]:empty,.lsd-cover-results:empty{display:none}
.lsd-cover-tools{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end;gap:.4rem;margin-bottom:.65rem}
.lsd-cover-tools label{font-size:.88rem}
.lsd-cover-results{list-style:none;padding:0;margin:.5rem 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,8rem),1fr));gap:.45rem}
.lsd-editor .lsd-cover-results li button{padding:.25rem;width:100%;height:100%;color:var(--ink);background:var(--tile);border:1px solid var(--line);border-radius:var(--r-sm);text-align:left;display:flex;flex-direction:column;gap:.22rem}
.lsd-cover-results button:hover,.lsd-cover-results button:focus-visible{border-color:var(--brick)}
.lsd-cover-results img{display:block;aspect-ratio:4/3;width:100%;object-fit:cover;background:var(--tint)}
.lsd-cover-results small{font:620 .75rem/1.3 var(--sans);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.lsd-cover-selected,.lsd-cover-selected span{display:flex;align-items:center;gap:.5rem;min-width:0}
.lsd-cover-selected{justify-content:space-between;flex-wrap:wrap;border:1px solid var(--line);padding:.4rem;background:var(--tint);margin-bottom:.5rem;font:630 .85rem/1.3 var(--sans)}
.lsd-cover-selected img{width:3.5rem;height:2.65rem;object-fit:cover}
.lsd-reviewed-cover img{display:block;width:100%;max-width:29rem;max-height:18rem;object-fit:contain;object-position:left}
.lsd-reviewed-cover figcaption{font:650 .8rem/1.3 var(--sans);color:var(--muted);margin:.25rem 0 .7rem}
@media(max-width:340px){.lsd-cover-tools{grid-template-columns:1fr}}

.lsd-contribute .lsd-contribute-rule{margin-top:.72rem;color:var(--ink)}
.lsd-contribute-rule strong{color:var(--brick)}
.lsd-article-nav{display:flex;align-items:center;justify-content:space-between;gap:.75rem}
.lsd .lsd-edit-link{color:var(--brick);font-weight:750;white-space:nowrap}
.lsd-teaser .lsd-masthead-note{font:480 clamp(.95rem,1.5vw,1.13rem)/1.45 var(--serif),Georgia,serif}
.lsd-linked-memories .memory-collage{columns:2;margin-top:1rem}
@media(max-width:620px){.lsd-linked-memories .memory-collage{columns:1}}
@media(max-width:920px){.lsd-feature-list{grid-template-columns:1fr}}
@media(max-width:620px){.lsd-story-featured,.lsd-story-brief,.lsd-story-brief:only-child,.lsd-contribute{grid-template-columns:1fr}.lsd-story-featured .lsd-cover-figure,.lsd-story-brief .lsd-cover-figure{min-height:0;aspect-ratio:4/3}.lsd-masthead-inner{gap:.85rem}.lsd-teaser{grid-template-columns:auto 1fr;column-gap:.75rem}.lsd-teaser .lsd-action{grid-column:2;justify-self:start}.lsd-teaser-mark{grid-row:span 2}.lsd-masthead-rule{font-size:.63rem;letter-spacing:.03em}.lsd-next{align-items:flex-start}}
@media(max-width:390px){.lsd-masthead-inner{grid-template-columns:1fr;align-items:start}}
@media(max-width:355px){.lsd-filmstrip:has(img:nth-child(3)){grid-auto-flow:row;grid-template-columns:repeat(2,minmax(0,1fr))}}
  .lsd-cover-browser>summary{cursor:pointer;font-weight:750;color:var(--brick);margin:.45rem 0}
  .lsd-cover-browser>summary:focus-visible{outline:2px solid var(--brick-fired);outline-offset:3px}
  .lsd-cover-picker [data-cover-status]:empty{display:none}
.lsd-editor .lsd-memory-picker fieldset{min-width:0;margin:0;padding:.9rem;border:1px solid var(--line);border-radius:var(--r-sm)}
.lsd-editor .lsd-memory-picker [hidden]{display:none}
.lsd-memory-picker legend{padding:0 .28rem;font-weight:750}
.lsd-memory-picker legend span{font-weight:500;color:var(--muted)}
.lsd-editor .lsd-memory-picker p{font:550 .9rem/1.4 var(--sans);color:var(--muted);margin:0 0 .5rem}
.lsd-editor .lsd-memory-picker [data-memory-status]:empty,.lsd-memory-list:empty{display:none}
.lsd-memory-picker .lsd-memory-tools{margin:.85rem 0 .65rem;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.45rem;align-items:end}
.lsd-memory-tools label{font-size:.88rem}
.lsd-editor .lsd-memory-picker .lsd-memory-list{list-style:none;padding:0;margin:0}
.lsd-memory-list li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:.6rem;align-items:center;padding:.4rem 0;border-bottom:1px solid var(--line)}
.lsd-memory-album-photos{grid-column:1/-1;padding:.3rem .1rem}
.lsd-memory-album-photos summary{cursor:pointer;color:var(--brick);font:700 .9rem var(--sans)}
.lsd-memory-album-photos ul{padding-left:.5rem!important}
.lsd-memory-list small{display:block;color:var(--muted);font:620 .74rem/1.3 var(--sans)}
.lsd-memory-list a{display:block;overflow-wrap:anywhere;font:680 .88rem/1.3 var(--sans)}
.lsd-memory-list .lsd-memory-thumb{width:3.4rem;height:2.55rem;object-fit:cover;border:1px solid var(--line);border-radius:var(--r-sm)}
.lsd-memory-thumb-empty{display:grid;place-items:center;color:var(--brick);background:var(--tint)}
.lsd-editor .lsd-memory-picker .lsd-memory-list button{padding:.32rem .5rem;font-size:.77rem}
.lsd-memory-list button[aria-disabled=true]{opacity:.64}
.lsd-memory-picker [data-memory-more]{margin-top:.55rem}
@media(max-width:340px){.lsd-memory-picker .lsd-memory-tools{grid-template-columns:1fr}.lsd-memory-list li{gap:.3rem}.lsd-memory-list .lsd-memory-thumb{width:2.5rem;height:1.85rem}}
`;
