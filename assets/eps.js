/* حلقات فزعة: تقرا media/episodes.json وتعرض اللي نزل، والحلقة الجاية بعدّاد */
(function(){
function init(root,opt){
  opt=opt||{};if(!root||root.__eps)return;root.__eps=1;
  var APP=!!opt.inapp;
  var EN=opt.en!=null?!!opt.en:(document.documentElement.lang||'ar').slice(0,2)==='en';
  var T=EN?{ep:'Episode',next:'Next episode in',soon:'Coming soon',new:'New',seen:'Watched',
      count:function(a,b){return a?'You watched '+a+' of '+b:'Start with episode 1 and watch them in order 🍿'},all:'You watched every episode 👏',
      nextIn:'The next one drops in',get:'Get Fazaa',cont:'Continue watching',start:'Start here',play:'Watch',back:'Back',prev:'Previous',nxt:'Next',close:'Close',share:'Share',
      day:function(d){return d+(d==1?' day ':' days ')},none:'Episode 1 drops in'}
    :{ep:'الحلقة',next:'الحلقة الجاية بعد',soon:'قريباً',new:'جديد',seen:'شفتها',
      count:function(a,b){return a?'شفت '+a+' من '+b:'ابدأ من الحلقة 1 وتابعها بالترتيب 🍿'},all:'شفت كل الحلقات 👏',
      nextIn:'الحلقة الجاية تنزل بعد',get:'نزّل فزعة',cont:'كمّل من هنا',start:'ابدأ من هنا',play:'شغّل',back:'رجوع',prev:'السابقة',nxt:'التالية',close:'إغلاق',share:'شارك',
      day:function(d){return d==1?'يوم و ':d==2?'يومين و ':d+' أيام و '},none:'الحلقة 1 تنزل بعد'};
  var q=location.search.match(/[?&]epsnow=([^&]+)/);
  var off=q?(Date.parse(decodeURIComponent(q[1]))-Date.now()):0;
  function now(){return Date.now()+off}
  var seen={};try{seen=JSON.parse(localStorage.getItem('fz_eps_seen')||'{}')||{}}catch(e){}
  function mark(n){seen[n]=1;try{localStorage.setItem('fz_eps_seen',JSON.stringify(seen))}catch(e){}}
  var row=root.querySelector('.eps-row'),meta=root.querySelector('.eps-meta');
  var all=[],out=[],up=null,timer=null;
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function title(e){return EN?e.en:e.ar}
  function who(e){return EN?e.who_en:e.who_ar}
  function left(ms){
    if(ms<0)ms=0;var s=Math.floor(ms/1000),d=Math.floor(s/86400);s%=86400;
    var h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;
    function p(v){return(v<10?'0':'')+v}
    return (d?T.day(d):'')+'<b dir="ltr">'+p(h)+':'+p(m)+':'+p(x)+'</b>';
  }
  function split(){
    var t=now();out=[];up=null;
    all.forEach(function(e){if(Date.parse(e.at)<=t)out.push(e);else if(!up||e.n<up.n)up=e});
    out.sort(function(a,b){return a.n-b.n});
  }
  var CHEV='<svg class="epl-ch" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(EN?'M9 6l6 6-6 6':'M15 6l-6 6 6 6')+'"/></svg>';
  function pic(e,lock){return '<span class="epl-pic"><img src="/media/eps/'+e.slug+'.jpg?v=2" alt="" loading="lazy">'+(lock?'<i class="epl-lk">🔒</i>':'<i class="epl-play"></i>')+'</span>'}
  function renderList(){
    split();var h='',c=out.filter(function(e){return seen[e.n]}).length,nx=null;
    for(var k=0;k<out.length;k++)if(!seen[out[k].n]){nx=out[k];break}
    var pct=out.length?Math.round(c/out.length*100):0;
    meta.innerHTML=out.length?'<span class="epl-pr"><b>'+(c===out.length?T.all:T.count(c,out.length))+'</b><i><s style="width:'+pct+'%"></s></i></span>':(up?T.none+' '+left(Date.parse(up.at)-now()):'');
    meta.toggleAttribute('data-live',!out.length&&!!up);
    if(nx)h+='<button class="epl-hero" type="button" data-n="'+nx.n+'">'+pic(nx)+'<span class="epl-tx"><small>'+(c?T.cont:T.start)+'</small><b>'+esc(title(nx))+'</b><span class="epl-who">'+T.ep+' '+nx.n+' · '+esc(who(nx))+'</span><span class="epl-go">▶ '+T.play+'</span></span></button>';
    h+='<div class="epl-list">';
    out.forEach(function(e){
      var isNew=!seen[e.n]&&now()-Date.parse(e.at)<172800000;
      h+='<button class="epl" type="button" data-n="'+e.n+'">'+pic(e)+'<span class="epl-tx"><small>'+T.ep+' '+e.n+' · '+esc(who(e))+'</small><b>'+esc(title(e))+'</b>'+
        (isNew?'<span class="epl-st epl-new">'+T.new+'</span>':seen[e.n]?'<span class="epl-st epl-seen">✓ '+T.seen+'</span>':'')+'</span>'+CHEV+'</button>';
    });
    if(up)h+='<div class="epl epl--lock">'+pic(up,1)+'<span class="epl-tx"><small>'+T.ep+' '+up.n+'</small><b>'+T.soon+'</b><span class="epl-cd" data-cd="'+up.at+'">'+left(Date.parse(up.at)-now())+'</span></span></div>';
    h+='</div>';
    row.innerHTML=h;
    if(timer)clearInterval(timer);
    if(up)timer=setInterval(tick,1000);
  }
  function render(){
    if(APP)return renderList();
    split();var h='';
    if(up){
      h+='<div class="ep ep--lock"><div class="ep-pic"><img src="/media/eps/'+up.slug+'.jpg?v=2" alt="" loading="lazy"><span class="ep-lockic">🔒</span>'+
        '<span class="ep-n">'+T.ep+' '+up.n+'</span></div><div class="ep-t">'+T.soon+'</div>'+
        '<div class="ep-cd" data-cd="'+up.at+'">'+left(Date.parse(up.at)-now())+'</div></div>';
    }
    out.slice().reverse().forEach(function(e,i){
      var isNew=!seen[e.n]&&now()-Date.parse(e.at)<172800000;
      h+='<button class="ep" type="button" data-n="'+e.n+'"><div class="ep-pic"><img src="/media/eps/'+e.slug+'.jpg?v=2" alt="" loading="lazy">'+
        '<span class="ep-play"></span><span class="ep-n">'+T.ep+' '+e.n+'</span>'+
        (isNew?'<span class="ep-new">'+T.new+'</span>':seen[e.n]?'<span class="ep-seen">✓ '+T.seen+'</span>':'')+
        '</div><div class="ep-t">'+esc(title(e))+'</div><div class="ep-w">'+esc(who(e))+'</div></button>';
    });
    row.innerHTML=h;
    var c=out.filter(function(e){return seen[e.n]}).length;
    meta.innerHTML=out.length?T.count(c,out.length):(up?T.none+' '+left(Date.parse(up.at)-now()):'');
    meta.toggleAttribute('data-live',!out.length&&!!up);
    if(timer)clearInterval(timer);
    if(up)timer=setInterval(tick,1000);
  }
  function tick(){
    if(!up)return;var ms=Date.parse(up.at)-now();
    if(ms<=0){render();if(box)openAt(cur);return}
    var el=root.querySelector('[data-cd]');if(el)el.innerHTML=left(ms);
    if(meta.hasAttribute('data-live'))meta.innerHTML=T.none+' '+left(ms);
    var e2=box&&box.querySelector('[data-cd2]');if(e2)e2.innerHTML=left(ms);
  }
  /* المشغّل */
  var box=null,cur=0;
  function build(){
    box=document.createElement('div');box.className='epv'+(APP?' epv--app':'');box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
    box.innerHTML='<div class="epv-bars"></div><button class="epv-x" type="button" aria-label="'+T.close+'">✕</button>'+
      '<div class="epv-stage"><video playsinline preload="auto"></video><div class="epv-end"></div></div>'+
      '<div class="epv-cap"><b></b><span></span></div>'+
      '<div class="epv-nav"><button type="button" class="epv-p">'+T.prev+'</button><button type="button" class="epv-s">'+T.share+'</button><button type="button" class="epv-n">'+T.nxt+'</button></div>';
    document.body.appendChild(box);
    var v=box.querySelector('video');
    box.querySelector('.epv-x').onclick=closeV;
    box.querySelector('.epv-p').onclick=function(){if(cur>0)openAt(cur-1)};
    box.querySelector('.epv-n').onclick=function(){openAt(cur+1)};
    box.querySelector('.epv-s').onclick=share;
    v.addEventListener('ended',function(){openAt(cur+1)});
    v.addEventListener('timeupdate',function(){var b=box.querySelectorAll('.epv-bars i')[cur];if(b&&v.duration)b.firstChild.style.width=(v.currentTime/v.duration*100)+'%'});
    v.addEventListener('click',function(){v.paused?v.play():v.pause()});
    document.addEventListener('keydown',function(e){if(!box.classList.contains('on'))return;
      if(e.key==='Escape')closeV();if(e.key==='ArrowLeft')openAt(EN?cur-1:cur+1);if(e.key==='ArrowRight')openAt(EN?cur+1:cur-1)});
  }
  function openAt(i){
    if(!box)build();var v=box.querySelector('video'),end=box.querySelector('.epv-end');
    box.classList.add('on');document.documentElement.style.overflow='hidden';
    var bars='';out.forEach(function(e,k){bars+='<i><s style="width:'+(k<i?100:0)+'%"></s></i>'});
    box.querySelector('.epv-bars').innerHTML=bars;
    if(i>=out.length){
      cur=out.length;v.pause();v.removeAttribute('src');v.load();v.style.visibility='hidden';
      end.innerHTML='<p>'+T.all+'</p>'+(up?'<p class="epv-up">'+T.nextIn+'<br><span data-cd2>'+left(Date.parse(up.at)-now())+'</span></p>':'')+
        (APP?'<a class="epv-get" href="#">'+T.back+'</a>':'<a class="epv-get" href="'+(EN?'/en/#app':'/#app')+'">'+T.get+'</a>');
      end.style.display='flex';box.querySelector('.epv-cap b').textContent='';box.querySelector('.epv-cap span').textContent='';
      box.querySelector('.epv-n').disabled=true;box.querySelector('.epv-p').disabled=!out.length;
      box.querySelector('.epv-end a').onclick=function(ev){if(APP)ev.preventDefault();closeV()};
      return;
    }
    cur=Math.max(0,i);var e=out[cur];end.style.display='none';v.style.visibility='';
    v.poster='/media/eps/'+e.slug+'.jpg?v=2';v.src='/media/'+e.slug+'.mp4?v=2';
    var p=v.play();if(p&&p.catch)p.catch(function(){});
    mark(e.n);
    box.querySelector('.epv-cap b').textContent=T.ep+' '+e.n+' · '+who(e);
    box.querySelector('.epv-cap span').textContent=title(e);
    box.querySelector('.epv-p').disabled=cur===0;box.querySelector('.epv-n').disabled=false;
    if(!APP)try{history.replaceState(null,'','#ep-'+e.n)}catch(x){}
    if(window.goatcounter&&goatcounter.count)try{goatcounter.count({path:'ep-'+e.n,title:'episode',event:true})}catch(x){}
  }
  function closeV(){if(!box)return;var v=box.querySelector('video');v.pause();box.classList.remove('on');
    document.documentElement.style.overflow='';if(!APP)try{history.replaceState(null,'',location.pathname+location.search+'#eps')}catch(x){}render()}
  function share(){var e=out[cur];if(!e)return;var url=location.origin+(EN?'/en/':'/')+'#ep-'+e.n;
    if(navigator.share)navigator.share({title:title(e),url:url}).catch(function(){});
    else if(navigator.clipboard)navigator.clipboard.writeText(url)}
  row.addEventListener('click',function(e){var b=e.target.closest('[data-n]');if(!b)return;
    var n=+b.getAttribute('data-n');for(var k=0;k<out.length;k++)if(out[k].n===n){openAt(k);return}});
  fetch('/media/episodes.json?v='+Math.floor(Date.now()/600000)).then(function(r){return r.json()}).then(function(d){
    all=d||[];render();
    var m=!APP&&location.hash.match(/^#ep-(\d+)$/);
    if(m){for(var k=0;k<out.length;k++)if(out[k].n===+m[1]){root.scrollIntoView();openAt(k);break}}
  }).catch(function(){root.style.display='none'});
  return{unseen:function(){return out.filter(function(e){return !seen[e.n]}).length}};
}
window.FazaaEps=init;
var r=document.getElementById('eps');if(r&&!r.hasAttribute('data-manual'))init(r);
})();
