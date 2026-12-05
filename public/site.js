const menuBtn=document.querySelector('.menu-btn');
const mobileNav=document.querySelector('.mobile-nav');
if(menuBtn&&mobileNav){
  menuBtn.addEventListener('click',()=>{
    const open=mobileNav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded',open?'true':'false');
  });
  mobileNav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{
    mobileNav.classList.remove('open');
    menuBtn.setAttribute('aria-expanded','false');
  }));
}
function escapeHtml(v){return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function groupScorers(list){
  // One chip per player, e.g. "Briony Varcoe ×2 12’, 40’"
  const map=new Map();
  list.forEach(s=>{
    const name=s.name||'Name Withheld';
    const g=map.get(name)||{name,count:0,minutes:[]};
    g.count++; if(s.minute) g.minutes.push(s.minute);
    map.set(name,g);
  });
  return [...map.values()].sort((a,b)=>(a.name==='Name Withheld')-(b.name==='Name Withheld')||b.count-a.count);
}
function todayKey(){
  // YYYY-MM-DD in UK time
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
}
function isHomeFixture(meta){
  // England Hockey meta looks like "15:00 • Home • Venue". Match the Home/Away
  // segment only, so a venue name containing "home" can never flag a game as home.
  const parts=String(meta||'').split('•').map(p=>p.trim().toLowerCase());
  if(parts.includes('away')) return false;
  return parts.includes('home');
}
const HOME_VENUE='Budehaven Astro Turf Pitch, Stratton Road, Bude EX23 8AW';
function fixtureTime(f){const t=String(f.meta||'').split('•')[0].trim();return /^\d{1,2}:\d{2}$/.test(t)?t:'';}
function nowLondon(){
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour12:false,hour:'2-digit',minute:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
  return (+p.hour%24)*60+ +p.minute;
}
function addDays(key,n){const d=new Date(key+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
// A game is "over" for the upcoming list once today's kick-off was more than 2.5 hours ago.
function isFinished(f,today){
  if(!f.dateKey||f.dateKey>today) return false;
  if(f.dateKey<today) return true;
  const t=fixtureTime(f); if(!t) return false;
  const [h,m]=t.split(':').map(Number);
  return nowLondon()>h*60+m+150;
}
function londonToUtc(dateKey,time){
  const [y,mo,d]=dateKey.split('-').map(Number), [h,mi]=(time||'12:00').split(':').map(Number);
  const guess=Date.UTC(y,mo-1,d,h,mi);
  const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour12:false,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
  const p=Object.fromEntries(fmt.formatToParts(new Date(guess)).map(x=>[x.type,x.value]));
  const wall=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour%24,+p.minute);
  return new Date(guess-(wall-guess));
}
function icsStamp(d){return d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');}
function downloadICS(btn){
  const start=new Date(btn.dataset.start), end=new Date(start.getTime()+90*60000);
  const esc=t=>String(t).replace(/([,;\\])/g,'\\$1').replace(/\n/g,'\\n');
  const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Bude Hockey Club//Fixtures//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT',
    'UID:'+btn.dataset.uid+'@budehockeyclub.co.uk','DTSTAMP:'+icsStamp(new Date()),'DTSTART:'+icsStamp(start),'DTEND:'+icsStamp(end),
    'SUMMARY:'+esc(btn.dataset.title),'LOCATION:'+esc(btn.dataset.loc),'DESCRIPTION:'+esc(btn.dataset.desc),'END:VEVENT','END:VCALENDAR'].join('\r\n');
  const url=URL.createObjectURL(new Blob([ics],{type:'text/calendar;charset=utf-8'}));
  const a=document.createElement('a'); a.href=url; a.download='bude-hockey-fixture.ics'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function mapsLink(q){return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);}
function fixtureCard(f,today){
  const home=isHomeFixture(f.meta), time=fixtureTime(f);
  const venue=home?HOME_VENUE:(f.location||String(f.meta||'').split('•').slice(2).join(',').trim());
  const when=f.dateKey===today?'Today':f.dateKey===addDays(today,1)?'Tomorrow':'';
  const cal=f.dateKey?`<button type="button" class="fx-btn" data-ics data-uid="${escapeHtml(f.dateKey+'-'+(f.fixture||'').replace(/\W+/g,'-'))}" data-start="${londonToUtc(f.dateKey,time).toISOString()}" data-title="${escapeHtml(f.fixture)}" data-loc="${escapeHtml(venue)}" data-desc="${escapeHtml((f.team||'')+' — '+(f.league||'')+(f.source?'\n'+f.source:''))}">📅 Add to calendar</button>`:'';
  const dir=venue?`<a class="fx-btn" href="${mapsLink(venue)}" target="_blank" rel="noopener noreferrer">📍 ${home?'Directions':'Directions to venue'}</a>`:'';
  return `
    <article class="fixture-card ${home?'home-fixture':'away-fixture'}">
      <div class="fixture-top"><div><div class="fixture-team">${escapeHtml(f.team)}</div><div class="fixture-league">${escapeHtml(f.league||'')}</div></div>
        <span class="ha-chip ${home?'ha-home':'ha-away'}">${home?'HOME':'AWAY'}</span></div>
      <div class="fixture-date">${escapeHtml(f.date)}${when?` <span class="fixture-when">${when}</span>`:''}</div>
      <div class="fixture-opponent">${escapeHtml(f.fixture)}</div>
      <div class="fixture-meta">${escapeHtml(f.meta||'')}</div>
      <div class="fixture-actions">${dir}${cal}</div>
      <div class="fixture-source"><a class="link" href="${escapeHtml(f.source||'#')}" target="_blank" rel="noreferrer">England Hockey ↗</a></div>
    </article>`;
}
async function loadFixtures(){
  const grid=document.getElementById('fixtures-grid');
  const resultsGrid=document.getElementById('results-grid');
  if(!grid) return;
  try{
    const res=await fetch('/fixtures.json',{cache:'no-store'});
    if(!res.ok) return;
    const data=await res.json();
    // Never show a game that has already been played as an upcoming fixture,
    // even if the automatic England Hockey update has not run for a while.
    const today=todayKey();
    const upcoming=(Array.isArray(data.fixtures)?data.fixtures:[])
      .filter(f=>!isFinished(f,today))
      .sort((a,b)=>String(a.dateKey||'9').localeCompare(String(b.dateKey||'9'))||fixtureTime(a).localeCompare(fixtureTime(b)));
    if(Array.isArray(data.fixtures)&&data.fixtures.length&&!upcoming.length){
      grid.innerHTML='<article class="fixture-card"><div class="fixture-team">Fixtures updating</div><div class="fixture-opponent">The latest Bude fixtures are being refreshed.</div><div class="fixture-source"><a class="link" href="https://west.englandhockey.co.uk/clubs/bude-hc/fixtures" target="_blank" rel="noreferrer">See all fixtures on England Hockey ↗</a></div></article>';
    }
    if(upcoming.length){
      grid.innerHTML=upcoming.map(f=>fixtureCard(f,today)).join('');
      grid.addEventListener('click',e=>{const b=e.target.closest('[data-ics]'); if(b) downloadICS(b);});
      // "Next home game" line, so supporters can see at a glance when to turn up.
      const nh=upcoming.find(f=>isHomeFixture(f.meta));
      let strip=document.getElementById('next-home');
      if(!strip){strip=document.createElement('div');strip.id='next-home';grid.parentNode.insertBefore(strip,grid);}
      strip.className='next-home'+(nh?'':' is-empty');
      strip.innerHTML=nh?`<span class="next-home-label">Next home game</span><strong>${escapeHtml(nh.date)}${nh.dateKey===today?' · Today':''}${fixtureTime(nh)?' · '+escapeHtml(fixtureTime(nh)):''}</strong><span>${escapeHtml(nh.fixture)} — come and support!</span>`:'';
    }
    if(resultsGrid && Array.isArray(data.results) && data.results.length){
      resultsGrid.innerHTML=data.results.map(r=>{
        const m=String(r.score||'').match(/(\d+)\s*[-–:]\s*(\d+)/);
        const win=m && Number(m[1])>Number(m[2]);
        return `
        <div class="result-card ${win?'win-result':''}">
          <div class="result-topline"><strong>${r.team}</strong>${win?'<span class="win-stars" title="Bude win" aria-label="Bude win">★ ★ ★</span>':''}</div>
          <div class="score">${r.score}</div>
          <div>${r.opponent||''}${r.venue?' • '+r.venue:''}</div>
          ${Array.isArray(r.scorers)&&r.scorers.length?'<div class="goal-scorers"><strong>Goal scorers</strong><div>'+groupScorers(r.scorers).map(s=>'<span class="scorer-chip">'+escapeHtml(s.name)+(s.count>1?' ×'+s.count:'')+(s.minutes.length?' <small>'+s.minutes.map(m=>m+'’').join(', ')+'</small>':'')+'</span>').join('')+'</div></div>':''}
          ${win?'<div class="win-splash" aria-hidden="true"><span>★</span><span>★</span><span>★</span><span>★</span><span>★</span></div>':''}
        </div>`;
      }).join('');
    } else if(resultsGrid){
      resultsGrid.innerHTML='<div class="result-card">Results are being updated from England Hockey.</div>';
    }
  }catch(e){console.warn('Automatic England Hockey data failed',e)}
}
loadFixtures();


let MATCH_DAY_SPONSORS={};

async function loadSponsorshipAvailability(){
  const target=document.getElementById('sponsorship-availability');
  if(!target) return;
  try{
    try{MATCH_DAY_SPONSORS=(await (await fetch('/data/sponsors.json',{cache:'no-cache'})).json()).matchDays||{};}catch(e){console.warn('Match day sponsors unavailable',e);}
    const res=await fetch('/fixtures.json',{cache:'no-store'});
    if(!res.ok) throw new Error('fixtures '+res.status);
    const data=await res.json();
    let days=(Array.isArray(data.sponsorshipDays)?data.sponsorshipDays:[]).filter(d=>!d.dateKey||d.dateKey>todayKey());
    if(!days.length && Array.isArray(data.fixtures)){
      const grouped={};
      data.fixtures.filter(f=>isHomeFixture(f.meta)).forEach(f=>{
        const key=f.date||'Upcoming home game';
        grouped[key]=grouped[key]||{date:key,venue:'Budehaven Astro Turf Pitch',fullMatchDayEligible:false,halfMatchDayEligible:true,matchBallSlots:[]};
        grouped[key].matchBallSlots.push({team:f.team,fixture:f.fixture,time:(f.meta||'').split(' • ')[0],source:f.source});
      });
      days=Object.values(grouped);
    }
    if(!days.length){
      target.innerHTML='<div class="sponsor-empty">No future Bude home fixtures are currently available in the England Hockey feed. Please contact the club for later dates.</div>';
      return;
    }
    target.innerHTML=days.map(day=>{
      const games=Array.isArray(day.matchBallSlots)?day.matchBallSlots:[];
      const full=day.fullMatchDayEligible===true;
      const sponsor=MATCH_DAY_SPONSORS[day.dateKey];
      const subjectBase=encodeURIComponent('Bude Hockey Club sponsorship – '+day.date);
      return `<article class="sponsor-date-card ${sponsor?'sponsored-date':''}">
        <div class="sponsor-date-head">
          <div><div class="eyebrow">Available to sponsor</div><h3>${day.date}</h3><div class="sponsor-venue">${day.venue||'Budehaven Astro Turf Pitch'}</div></div>
          ${sponsor
  ? '<span class="availability-pill sponsored-pill">MATCH DAY SPONSORED</span>'
  : '<span class="availability-pill">AVAILABLE</span>'}
        </div>
        ${sponsor?`<a class="assigned-sponsor" href="${sponsor.url}" target="_blank" rel="noreferrer">
  <div class="assigned-sponsor-logo">${sponsor.logo?`<img src="${sponsor.logo}" alt="${sponsor.name} logo">`:`<span>${sponsor.brand}</span>`}</div>
  <div><small>Match Day Sponsor</small><strong>${sponsor.name}</strong><span>Visit sponsor website ↗</span></div>
</a>`:''}
        <div class="home-games-list">
          ${games.map(g=>`<div class="home-game-row"><div><strong>${g.team}</strong><span>${g.fixture}</span></div><b>${g.time||''}</b></div>`).join('')}
        </div>
        <div class="sponsor-options">
          ${full?(sponsor
  ? `<div class="sponsor-option featured-option sold-option"><strong>Full Match Day</strong><span>SPONSORED</span><small>by ${sponsor.name}</small></div>`
  : `<a class="sponsor-option featured-option" href="mailto:budehockey@gmail.com?subject=${subjectBase}%20-%20Full%20Match%20Day%20%C2%A3360"><strong>Full Match Day</strong><span>£360</span><small>${games.length} home games</small></a>`):''}
          <a class="sponsor-option" href="mailto:budehockey@gmail.com?subject=${subjectBase}%20-%20Half%20Match%20Day%20%C2%A3180"><strong>Half Match Day</strong><span>£180</span><small>Enquire for this date</small></a>
          ${games.map(g=>`<a class="sponsor-option ball-option" href="mailto:budehockey@gmail.com?subject=${encodeURIComponent('Match Ball Sponsor £50 – '+day.date+' – '+g.fixture)}"><strong>Match Ball</strong><span>£50</span><small>${g.team} v ${g.fixture.replace(/^.*? v /,'')}</small></a>`).join('')}
        </div>
      </article>`;
    }).join('');
    const first=days[0], game=first?.matchBallSlots?.[0];
    const md=document.getElementById('sponsor-mock-date');
    const mf=document.getElementById('sponsor-mock-fixture');
    if(md) md.textContent=first?.date||'BUDE HOME MATCH DAY';
    if(mf) mf.textContent=game?.fixture||'BUDE HOCKEY CLUB • HOME FIXTURE';
  }catch(e){
    console.warn('Sponsorship availability failed',e);
    target.innerHTML='<div class="sponsor-empty">Sponsorship dates are being updated from England Hockey.</div>';
  }
}
loadSponsorshipAvailability();
