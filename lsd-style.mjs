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
.lsd-teaser-mark span{display:block;font:750 .78rem/1.15 var(--mono),monospace;letter-spacing:.1em;margin-top:.42rem}.lsd-teaser .lsd-action{font-weight:800;white-space:nowrap;color:var(--brick)}
.lsd-breadcrumb{margin:0 0 1rem;font-size:.9rem;color:var(--muted)}
.lsd-masthead{text-align:center;padding:clamp(1.1rem,3vw,2.25rem);background:var(--paper);border:1px solid var(--line);border-top:5px solid var(--brick-fired)}
.lsd-masthead-rule{display:flex;justify-content:space-between;gap:.8rem;padding:0 0 .7rem;margin:0 0 1.3rem;border-bottom:1px solid var(--line);font:750 .72rem/1.3 var(--mono),monospace;color:var(--muted);text-transform:uppercase;letter-spacing:.08em}
.lsd .lsd-masthead h1{font-size:clamp(5.1rem,17vw,12.5rem);line-height:.83;letter-spacing:-.09em;margin:.3rem auto .5rem}
.lsd-masthead h1 span{color:var(--brick);font-style:italic}
.lsd-masthead h2{font-size:clamp(1.65rem,4.5vw,3.3rem)}
.lsd-masthead p:not(.lsd-kicker){max-width:53ch;margin:.7rem auto 1.3rem;font-size:clamp(1rem,2vw,1.18rem);line-height:1.5;color:var(--muted)}
.lsd-bottom-rule{margin:0;padding:.7rem 0 0;border:0;border-top:1px solid var(--line)}
.lsd-contents{margin:clamp(1.4rem,4vw,2.5rem) 0 0}.lsd-contents>h2,.lsd-archive>h2{font-size:clamp(1.7rem,3.6vw,2.7rem);margin:0 0 .85rem}
.lsd-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}
.lsd-card{display:flex;flex-direction:column;align-items:flex-start;gap:.85rem;padding:clamp(1.05rem,2.8vw,1.8rem);border:1px solid var(--line);border-top:3px solid var(--brick-fired);background:var(--paper);min-width:0}
.lsd-card .lsd-kicker{display:flex;gap:.75rem}.lsd-card .lsd-kicker span:first-child{color:var(--muted);font-family:var(--mono),monospace}
.lsd-card h3{font-size:clamp(1.6rem,3.5vw,2.75rem)}.lsd-card h3 a{text-decoration:none}.lsd-card h3 a:hover{text-decoration:underline}
.lsd-card>p{color:var(--muted);max-width:42ch}.lsd-card .lsd-byline{margin-top:auto}.lsd-card .lsd-read{font-weight:850;color:var(--brick)}
.lsd .lsd-byline{display:inline-flex;align-items:center;gap:.7rem;text-decoration:none;max-width:100%}.lsd-byline:hover b{text-decoration:underline}
.lsd-byline img,.lsd-avatar{width:3rem;height:3rem;object-fit:cover;border-radius:50%;background:var(--brick-wash);border:1px solid var(--line);flex:none}
.lsd-avatar{display:grid;place-items:center;font-weight:800;color:var(--brick)}.lsd-byline b,.lsd-byline small{display:block}.lsd-byline small{color:var(--muted)}
.lsd-article{background:var(--paper);border:1px solid var(--line);border-top:4px solid var(--brick-fired);padding:clamp(1.05rem,4vw,3.5rem);margin:0}
.lsd-article-head,.lsd-prose{max-width:44rem;margin:0 auto}
.lsd-article-head{padding-bottom:clamp(1rem,3vw,1.8rem);border-bottom:1px solid var(--line)}
.lsd-article-head h1{font-size:clamp(2.3rem,7vw,5.45rem);margin:.5rem 0 .7rem;overflow-wrap:break-word}
.lsd-article-head .lsd-deck{color:var(--muted);font:520 clamp(1.1rem,2.4vw,1.5rem)/1.38 var(--serif),Georgia,serif;margin:0 0 1.05rem}
.lsd-prose{padding-top:clamp(1.15rem,3vw,2rem);font:450 clamp(1.1rem,2vw,1.31rem)/1.68 var(--serif),Georgia,serif;overflow-wrap:break-word}
.lsd-prose p{margin:0 0 1.08em;white-space:pre-line}.lsd-prose p:first-child:first-letter{float:left;font:750 3.2em/.89 var(--serif),Georgia,serif;padding:.06em .1em 0 0;color:var(--brick)}
.lsd-end{text-align:center;color:var(--brick);margin-top:1.15rem}
.lsd-archive{margin:clamp(1.4rem,4vw,2.5rem) 0}.lsd-archive>.lsd-kicker{margin-bottom:.3rem}.lsd-albums{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr));gap:.8rem}
.lsd-album{background:var(--paper);padding:.55rem;border:1px solid var(--line)}
.lsd-filmstrip{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:.35rem}.lsd-filmstrip img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;background:var(--tint)}
.lsd-album figcaption{padding:.45rem .2rem .15rem;font-size:.9rem;font-weight:700}
.lsd-next{display:flex;justify-content:space-between;gap:.85rem;align-items:center;margin:1.1rem 0 0;border-top:1px solid var(--line);padding-top:1rem;font-weight:750}.lsd-next a:last-child{text-align:right}.lsd-next small{display:block;color:var(--muted)}
.lsd-profile .lsd-kicker{margin-bottom:.35rem}.lsd-profile ul{margin-bottom:0;padding-left:1.1rem}
@media(max-width:620px){.lsd-grid{grid-template-columns:1fr}.lsd-teaser{grid-template-columns:auto 1fr;column-gap:.75rem}.lsd-teaser .lsd-action{grid-column:2;justify-self:start}.lsd-teaser-mark{grid-row:span 2}.lsd-masthead-rule{font-size:.63rem;letter-spacing:.03em}.lsd-next{align-items:flex-start}}
@media(max-width:355px){.lsd-filmstrip:has(img:nth-child(3)){grid-auto-flow:row;grid-template-columns:repeat(2,minmax(0,1fr))}}
`;
