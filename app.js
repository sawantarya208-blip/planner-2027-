


'use strict';
const $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), day=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'), today=day(), money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2}), uid=()=>crypto.randomUUID(), blank=()=>({goals:[],planner:[],habits:[],vision:[],year:[],academic:[],career:[],transactions:[],savings:[],wishlist:[],wellness:{},detox:{},journal:{},wins:[],audit:{},budgets:{},limits:{},updated:0});
const PROJECT_START='2027-01-01';
const projectDate=()=>today<PROJECT_START?PROJECT_START:today;
const fromProjectStart=d=>typeof d==='string'&&d>=PROJECT_START;
const projectMonth=m=>typeof m==='string'&&m>=PROJECT_START.slice(0,7);
let state=blank(), date=projectDate(),page='home', session=null, syncQueue=Promise.resolve(), db=null, activeUser=null, gateMode='login', recovering=false, dirty=false, revision=0, savedRevision=0, loadingUser=null;
// No anonymous records are automatically loaded or shared across accounts.
const groups=[['Overview',[['home','⌂','Dashboard'],['goals','◎','Daily goals'],['planner','▦','Day-wise planner'],['habits','✓','Habit tracker']]],['My future',[['vision','✧','Vision board'],['year','⚑','2027 goals'],['academic','▤','Academics'],['career','◇','Career & skills']]],['My life',[['budget','₹','Budget & finance'],['wellness','♡','Health & wellness'],['detox','◷','Digital detox'],['journal','✎','Daily reflection'],['wins','☆','Small wins']]],['Growth',[['audit','◈','Monthly life audit'],['analytics','▥','Progress analytics']]]], flat=groups.flatMap(g=>g[1]);
const areas=['Academics & college','Career & internships','Money & financial habits','Physical health & energy','Mental & emotional well-being','Confidence & personal growth','Family & friendships','Discipline & consistency'];
const categories=['Food','Travel','College','Shopping','Health','Entertainment','Other'];
const specs={
goals:{title:'Daily goals',desc:'Make room for what matters most today.',sing:'goal',fields:[['title','Goal','text',1],['priority','Priority','select',['Top priority','Normal']],['notes','Notes','textarea']]},
planner:{title:'Day-wise planner',desc:'Plan your time, one day at a time.',sing:'event',fields:[['title','Event or task','text',1],['time','Start time','time',1],['end','End time','time'],['category','Category','select',['Study','College','Personal','Career','Appointment','Other']],['notes','Notes','textarea']]},
habits:{title:'Habit tracker',desc:'Build consistency, not perfection.',sing:'habit',fields:[['title','Habit name','text',1],['notes','Why it matters','textarea']]},
vision:{title:'Vision board',desc:'A space for the future you are creating.',sing:'vision',fields:[['title','Dream or affirmation','text',1],['category','Area','select',['Academics','Career','Money','Wellness','Relationships','Personal growth','Travel','Other']],['notes','Description or affirmation','textarea'],['image','Photo (optional, up to 3 MB)','file']]},
year:{title:'2027 goals',desc:'Turn your big dreams into achievable milestones.',sing:'goal',fields:[['title','Goal','text',1],['category','Time frame','select',['Yearly','Quarterly','Monthly']],['deadline','Target date','date'],['progress','Progress (%)','number',0,100],['notes','Milestones / next steps','textarea']]},
academic:{title:'Academic tracker',desc:'Stay on top of your semester and study goals.',sing:'academic item',fields:[['title','Subject or task','text',1],['category','Type','select',['Subject / syllabus','Assignment','Exam','Study session','Attendance','Marks']],['deadline','Date','date'],['progress','Progress (%)','number',0,100],['notes','Details (topics, hours, attendance or marks)','textarea']]},
career:{title:'Career & skill tracker',desc:'Record the skills and opportunities you are working towards.',sing:'career item',fields:[['title','Opportunity or skill','text',1],['category','Type','select',['Internship','Application','Coding','Course','Certificate','Project','Skill']],['deadline','Deadline','date'],['status','Status','select',['Not started','In progress','Applied','Completed','Rejected']],['notes','Notes / link','textarea']]},
transactions:{title:'Transactions',sing:'transaction',fields:[['title','Description','text',1],['type','Type','select',['Expense','Income']],['amount','Amount (₹)','number',0.01],['category','Category','select',categories],['need','Need or want','select',['Need','Want','Not applicable']],['date','Date','date',1]]},
savings:{sing:'savings goal',fields:[['title','Savings goal','text',1],['target','Target (₹)','number',0.01],['saved','Saved so far (₹)','number',0],['deadline','Target date','date']]},
wishlist:{sing:'wishlist item',fields:[['title','Item','text',1],['amount','Estimated cost (₹)','number',0],['notes','Notes','textarea']]},
wins:{title:'Small wins & achievements',desc:'Celebrate the little things that add up.',sing:'win',fields:[['title','What are you proud of?','text',1],['date','Date','date',1],['notes','What made it meaningful?','textarea']]}
};
function toast(msg){$('#toast').textContent=msg;$('#toast').style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>$('#toast').style.display='none',3200)}
function save(){if(!activeUser||!session)return;state.updated=Date.now();dirty=true;revision++;$('#saveStatus').textContent='● Saving to cloud…';queueCloud();}
function nav(){ $('#nav').innerHTML=groups.map(([g,items])=>'<div class="navgroup">'+g+'</div>'+items.map(([id,ic,name])=>'<button data-page="'+id+'" class="'+(page===id?'active':'')+'"><span class="navicon">'+ic+'</span>'+name+'</button>').join('')).join('');$('#crumb').textContent=flat.find(x=>x[0]===page)?.[2]||'Settings';$('#date').min=PROJECT_START;$('#date').value=date}
function go(p){page=p;nav();render();$('#sidebar').classList.remove('open');window.scrollTo(0,0)}
function per(n,d){return d?Math.round(100*n/d):0}function track(p){return '<div class="track"><i style="width:'+Math.max(0,Math.min(100,p))+'%"></i></div>'}function stat(l,v,p,h,icon=''){return '<div class="stat"><div class="stat-label">'+l+'<span>'+icon+'</span></div><strong>'+v+'</strong>'+(p==null?'':track(p))+'<small>'+h+'</small></div>'}
function head(title,desc,action=''){return '<div class="pagehead"><div><h1>'+title+'</h1><p class="subtitle">'+desc+'</p></div>'+action+'</div>'}
function add(k,label){return '<button class="primary" data-add="'+k+'">+ '+(label||'Add '+specs[k].sing)+'</button>'}
function edit(k,id){return '<button class="iconbtn" data-edit="'+k+':'+id+'" aria-label="Edit">✎</button><button class="iconbtn" data-delete="'+k+':'+id+'" aria-label="Delete">×</button>'}
function card(title,inner,action=''){return '<section class="card"><div class="cardhead"><h2>'+title+'</h2>'+action+'</div>'+inner+'</section>'}
function link(p,l='View all'){return '<button class="secondary" data-page="'+p+'">'+l+'</button>'}
function empty(t){return '<div class="empty">'+t+'</div>'}
const selected=k=>state[k].filter(x=>x.date===date), month=()=>date.slice(0,7), tx=()=>state.transactions.filter(x=>x.date?.startsWith(month())), sum=(a,f)=>a.reduce((s,x)=>s+Number(f(x)||0),0), fmtDate=d=>new Date(d+'T12:00:00').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
function row(k,x,check=false){let details=[x.time?(x.time+(x.end?'–'+x.end:'')):null,x.category,x.priority,x.deadline?'Due '+x.deadline:null,x.status,x.notes].filter(Boolean).map(esc).join(' · ');return '<div class="listrow '+(x.done?'done':'')+'">'+(check?'<input class="check" type="checkbox" aria-label="Complete '+esc(x.title)+'" data-toggle="'+k+':'+x.id+'" '+(x.done?'checked':'')+'>':'')+'<div class="rowbody"><strong>'+esc(x.title)+'</strong>'+(details?'<small>'+details+'</small>':'')+(x.progress!==undefined?track(Number(x.progress))+'<small>'+Number(x.progress||0)+'% complete</small>':'')+'</div>'+edit(k,x.id)+'</div>'}
function habitRow(h,d=date){return '<div class="listrow '+(h.days?.[d]?'done':'')+'"><input type="checkbox" class="check" data-habit="'+h.id+':'+d+'" '+(h.days?.[d]?'checked':'')+' aria-label="Complete '+esc(h.title)+'"><div class="rowbody"><strong>'+esc(h.title)+'</strong><small>'+streak(h,d)+' day streak</small></div>'+edit('habits',h.id)+'</div>'}
function streak(h,d){let count=0,dt=new Date(d+'T12:00:00');while(day(dt)>=PROJECT_START&&h.days?.[day(dt)]){count++;dt.setDate(dt.getDate()-1)}return count}
function lastDays(n,end=date){let dt=new Date(end+'T12:00:00');return Array.from({length:n},(_,i)=>{let d=new Date(dt);d.setDate(d.getDate()-n+1+i);return day(d)}).filter(fromProjectStart)}
function bars(days){return '<div class="bargrid">'+days.map(d=>{let g=state.goals.filter(x=>x.date===d),h=state.habits, total=g.length+h.length, n=g.filter(x=>x.done).length+h.filter(x=>x.days?.[d]).length,p=per(n,total);return '<div class="barcol"><span>'+p+'%</span><div class="barwell"><i style="height:'+p+'%"></i></div><span>'+new Date(d+'T12:00').toLocaleDateString('en-IN',{weekday:'short'})+'</span></div>'}).join('')+'</div>'}
function upcoming(){let a=['year','academic','career'].flatMap(k=>state[k].filter(x=>x.deadline&&x.deadline>=date&&!x.done&&x.status!=='Completed'&&Number(x.progress||0)<100).map(x=>({...x,k}))).sort((a,b)=>a.deadline.localeCompare(b.deadline)).slice(0,5);return card('Upcoming deadlines',a.length?a.map(x=>row(x.k,x)).join(''):empty('No upcoming deadlines. Add dates to academic, career or yearly goals.'))}
function dashboard(){let g=selected('goals'),n=g.filter(x=>x.done).length,h=state.habits,hc=h.filter(x=>x.days?.[date]).length,spent=sum(tx().filter(x=>x.type==='Expense'),x=>x.amount),budget=Number(state.budgets[month()]||0),yp=state.year.filter(x=>!x.deadline||fromProjectStart(x.deadline)).length?Math.round(sum(state.year.filter(x=>!x.deadline||fromProjectStart(x.deadline)),x=>x.progress)/state.year.filter(x=>!x.deadline||fromProjectStart(x.deadline)).length):0,p=selected('planner').sort((a,b)=>a.time.localeCompare(b.time));return '<section class="hero"><div><p class="eyebrow">'+esc(fmtDate(date))+'</p><h1>Hello, '+esc((session?.user?.email||'there').split('@')[0].split(/[._-]/)[0]) +'. <span style="color:#68825d">✳</span></h1><p class="subtitle">A little progress every day. Make today a day your future self will thank you for.</p>'+add('goals','Plan my day')+'</div><div class="hero-art" aria-hidden="true">❋</div></section><div class="stats">'+stat('Daily goals',n+'/'+g.length,per(n,g.length),'Tasks completed','◎')+stat('Habits',hc+'/'+h.length,per(hc,h.length),'Daily consistency','✓')+stat('Budget remaining',budget?money(budget-spent):'Not set',budget?per(budget-spent,budget):null,budget?money(spent)+' spent':'Set a monthly budget','₹')+stat('2027 goals',yp+'%',yp,state.year.filter(x=>!x.deadline||fromProjectStart(x.deadline)).length+' goals in progress','⚑')+'</div><div class="columns">'+card("Today's priorities",g.length?g.slice().sort((a,b)=>(a.priority==='Top priority'?-1:1)-(b.priority==='Top priority'?-1:1)).slice(0,5).map(x=>row('goals',x,true)).join(''):empty('No goals yet. Add your first small step.'),link('goals'))+card('Today’s habits',h.length?h.slice(0,5).map(x=>habitRow(x)).join(''):empty('Create a habit you want to practice.'),link('habits'))+'</div><div class="columns">'+card('Weekly consistency',bars(lastDays(7)),link('analytics'))+card('Today’s schedule',p.length?p.slice(0,4).map(x=>row('planner',x,true)).join(''):empty('Your day is open. Make time for the things that matter.'),link('planner'))+'</div><div class="columns"><section class="card quote"><div class="eyebrow">A gentle reminder</div><h2>“You don’t need a perfect day to make meaningful progress.”</h2></section>'+card('Evening reflection',state.journal[date]?.proud?'<p class="subtitle">'+esc(state.journal[date].proud)+'</p>':empty('What is one thing you are proud of today?'),link('journal','Reflect'))+'</div>'+upcoming()}
function monthCalendar(){let [y,m]=date.split('-').map(Number),first=new Date(y,m-1,1).getDay(),days=new Date(y,m,0).getDate();return '<div class="split" style="justify-content:space-between;margin-bottom:10px"><button class="secondary" data-month="-1" '+(y===2027&&m===1?'disabled':'')+'>‹</button><h3>'+new Date(y,m-1,1).toLocaleDateString('en-IN',{month:'long',year:'numeric'})+'</h3><button class="secondary" data-month="1">›</button></div><div class="calendar">'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(x=>'<div class="weekday">'+x+'</div>').join('')+'<div></div>'.repeat(first)+Array.from({length:days},(_,i)=>{let d=day(new Date(y,m-1,i+1)),n=state.planner.filter(x=>x.date===d).length;return '<button class="calday '+(d===date?'active':'')+'" data-date="'+d+'">'+(i+1)+(n?'<small>'+n+' planned</small>':'')+'</button>'}).join('')+'</div>'}
function basics(k){let s=specs[k],a=['goals','planner'].includes(k)?selected(k):state[k].filter(x=>k==='wins'?fromProjectStart(x.date):!x.deadline||fromProjectStart(x.deadline));if(k==='goals')return head(s.title,s.desc,add(k))+'<div class="stats">'+stat('Completed',a.filter(x=>x.done).length,null,'Today')+stat('Remaining',a.filter(x=>!x.done).length,null,'Today')+stat('Top priorities',a.filter(x=>x.priority==='Top priority').length,null,'Today')+stat('Completion',per(a.filter(x=>x.done).length,a.length)+'%',per(a.filter(x=>x.done).length,a.length),fmtDate(date))+'</div>'+card('Goals for '+fmtDate(date),a.length?a.map(x=>row(k,x,true)).join(''):empty('Start with one achievable goal.'));if(k==='planner')return head(s.title,s.desc,add(k))+'<div class="columns">'+card('Calendar',monthCalendar())+card(fmtDate(date),a.length?a.sort((x,y)=>x.time.localeCompare(y.time)).map(x=>row(k,x,true)).join(''):empty('No events planned for this date.'))+'</div>'+card('This week',lastDays(7,day(new Date(new Date(date+'T12:00').getTime()+6*864e5))).map(d=>'<div class="listrow"><div class="rowbody"><strong>'+esc(fmtDate(d))+'</strong><small>'+state.planner.filter(x=>x.date===d).length+' events</small></div><button class="secondary" data-date="'+d+'">Open</button></div>').join(''));return head(s.title,s.desc,add(k))+card('Your '+s.title.toLowerCase(),a.length?a.map(x=>row(k,x,['career','academic','wins'].includes(k))).join(''):empty('Add an entry to get started.'))}
// Custom habit tracking dates are saved in the account's existing cloud data.
function validHabitDate(d){
  if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;
  const parsed=new Date(d+'T12:00:00');
  return !isNaN(parsed)&&day(parsed)===d;
}
function habitRangeDays(start,end){
  if(!validHabitDate(start)||!validHabitDate(end)||!fromProjectStart(start)||start>end)return [];
  const ds=[],current=new Date(start+'T12:00:00');
  while(day(current)<=end&&ds.length<367){ds.push(day(current));current.setDate(current.getDate()+1)}
  return ds;
}
function habits(){
  const h=state.habits;
  let start=state.habitRange?.start||'2027-01-01',end=state.habitRange?.end||'2027-01-31';
  let ds=habitRangeDays(start,end);
  if(!ds.length||ds.length>366){start='2027-01-01';end='2027-01-31';ds=habitRangeDays(start,end)}
  const shortDate=d=>new Date(d+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short'});
  const selected=date>=start&&date<=end?date:start;
  const controls='<div class="formgrid"><label class="field">Start date<input type="date" id="habitStart" min="2027-01-01" value="'+esc(start)+'"></label><label class="field">End date<input type="date" id="habitEnd" min="2027-01-01" value="'+esc(end)+'"></label></div><div class="split"><button class="primary" type="button" onclick="applyHabitRange()">Apply date range</button><button class="secondary" type="button" onclick="resetHabitRange()">Reset to January 2027</button></div><p class="subtitle">'+ds.length+' days selected</p>';
  const table='<div class="tablewrap"><table><thead><tr><th>Habit</th>'+ds.map(d=>'<th title="'+esc(d)+'">'+shortDate(d)+'</th>').join('')+'</tr></thead><tbody>'+h.map(x=>'<tr><td>'+esc(x.title)+'</td>'+ds.map(d=>'<td><input type="checkbox" data-habit="'+esc(x.id)+':'+d+'" aria-label="'+esc(x.title+' '+d)+'" '+(x.days?.[d]?'checked':'')+'></td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  return head(specs.habits.title,specs.habits.desc,add('habits'))+card('Choose your date range',controls)+'<div class="columns" style="margin-top:18px">'+card('Habits for '+shortDate(selected),h.length?h.map(x=>habitRow(x,selected)).join(''):empty('Add your first habit.'))+card('Weekly consistency',bars(lastDays(7,selected).filter(d=>d>=start)))+'</div>'+card('Habit tracker · '+shortDate(start)+' '+start.slice(0,4)+' – '+shortDate(end)+' '+end.slice(0,4),table);
}
function applyHabitRange(){
  if(!activeUser)return;
  const start=$('#habitStart').value,end=$('#habitEnd').value,ds=habitRangeDays(start,end);
  if(!ds.length){toast('Choose dates from 1 January 2027, with end on or after start.');return}
  if(ds.length>366){toast('Select at most 366 days.');return}
  state.habitRange={start,end};save();render();toast('Date range updated!');
}
function resetHabitRange(){
  if(!activeUser)return;
  state.habitRange={start:'2027-01-01',end:'2027-01-31'};save();render();toast('January 2027 selected.');
}
function vision(){return head(specs.vision.title,specs.vision.desc,add('vision'))+(state.vision.length?'<div class="grid">'+state.vision.map(x=>'<article class="card vision">'+(x.image&&/^data:image\/(png|jpeg|webp|gif);base64,/.test(x.image)?'<img src="'+esc(x.image)+'" alt="'+esc(x.title)+'">':'<div class="placeholder">✧</div>')+'<span class="pill">'+esc(x.category)+'</span><h2 style="margin-top:12px">'+esc(x.title)+'</h2><p>'+esc(x.notes)+'</p>'+edit('vision',x.id)+'</article>').join('')+'</div>':card('Your dreams belong here',empty('Add a photo, a quote or an affirmation. Make this space yours.'),add('vision')))}
function finance(){let a=tx(),inc=sum(a.filter(x=>x.type==='Income'),x=>x.amount),exp=sum(a.filter(x=>x.type==='Expense'),x=>x.amount),b=Number(state.budgets[month()]||0);return head('Budget & finance','Know where your money goes. Plan for what matters.',add('transactions'))+'<div class="stats">'+stat('Monthly budget',money(b),null,month())+stat('Expenses',money(exp),b?per(exp,b):null,b&&exp>b?'Over budget':'This month')+stat('Income',money(inc),null,'This month')+stat('Net cash flow',money(inc-exp),null,'Income minus expenses')+'</div><div class="columns">'+card('Monthly budget','<form id="budgetForm" class="split"><input name="amount" type="number" min="0" step="0.01" value="'+b+'" aria-label="Monthly budget" required><button class="primary">Set budget</button></form><p class="subtitle">'+(b?money(b-exp)+' remaining':'Set your spending limit.')+'</p>'+categories.map(c=>{let amount=sum(a.filter(x=>x.type==='Expense'&&x.category===c),x=>x.amount),lim=state.limits[month()]?.[c]||0;return '<div class="listrow"><div class="rowbody"><strong>'+c+'</strong><small>'+money(amount)+(lim?' / '+money(lim)+(amount>lim?' · Over limit':''):'')+'</small>'+track(per(amount,lim||exp))+'</div><input style="width:90px" type="number" min="0" data-limit="'+c+'" placeholder="Limit ₹" value="'+(lim||'')+'" aria-label="'+c+' limit"></div>'}).join(''))+card('Needs vs. wants',stat('Needs',money(sum(a.filter(x=>x.type==='Expense'&&x.need==='Need'),x=>x.amount)),null,'Essential spending')+stat('Wants',money(sum(a.filter(x=>x.type==='Expense'&&x.need==='Want'),x=>x.amount)),null,'Optional spending'))+'</div>'+card('Transactions',a.length?a.slice().sort((x,y)=>y.date.localeCompare(x.date)).map(x=>'<div class="listrow"><div class="rowbody"><strong>'+esc(x.title)+'</strong><small>'+esc(x.date+' · '+x.category+' · '+x.need)+'</small></div><span class="price '+(x.type==='Expense'?'negative':'positive')+'">'+(x.type==='Expense'?'−':'+')+money(x.amount)+'</span>'+edit('transactions',x.id)+'</div>').join(''):empty('No transactions in this month.'),add('transactions'))+'<div class="columns" style="margin-top:18px">'+card('Savings goals',state.savings.filter(x=>!x.deadline||fromProjectStart(x.deadline)).length?state.savings.filter(x=>!x.deadline||fromProjectStart(x.deadline)).map(x=>'<div class="listrow"><div class="rowbody"><strong>'+esc(x.title)+'</strong><small>'+money(x.saved)+' of '+money(x.target)+'</small>'+track(per(x.saved,x.target))+'</div>'+edit('savings',x.id)+'</div>').join(''):empty('Save towards something meaningful.'),add('savings'))+card('Wishlist',state.wishlist.length?state.wishlist.map(x=>'<div class="listrow"><div class="rowbody"><strong>'+esc(x.title)+'</strong><small>'+money(x.amount)+' · '+esc(x.notes)+'</small></div>'+edit('wishlist',x.id)+'</div>').join(''):empty('Add something you want to save for.'),add('wishlist'))+'</div>'+card('Monthly financial review',field(['review','What did I learn about spending this month?','textarea'],state.audit[month()]?.finance||'','financeReview'))}
const dailyFields={wellness:[['sleep','Sleep (hours)','number',0,24],['water','Water (glasses)','number',0],['energy','Energy (1–10)','number',1,10],['mood','Mood','select',['','Great','Good','Okay','Low','Difficult']],['movement','Movement (minutes)','number',0],['skincare','Skincare / self-care','textarea'],['notes','How did I feel today?','textarea']],detox:[['screen','Screen time (hours)','number',0,24],['social','Social media (minutes)','number',0],['focus','Focused time (minutes)','number',0],['free','Screen-free time (minutes)','number',0],['notes','What helped me stay focused?','textarea']],journal:[['proud','What did I do well today?','textarea'],['learned','What did I learn?','textarea'],['improve','What could I improve?','textarea'],['grateful','What am I grateful for?','textarea'],['tomorrow','What is my intention for tomorrow?','textarea']]};
function field(f,v='',attr=''){let [name,label,type,a,b]=f,base=' name="'+name+'" '+(attr?'data-daily="'+attr+'"':'')+' aria-label="'+esc(label)+'" ', html;if(type==='textarea')html='<textarea '+base+'>'+esc(v)+'</textarea>';else if(type==='select')html='<select '+base+'>'+a.map(x=>'<option '+(x===v?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select>';else if(type==='file')html='<input '+base+' type="file" accept="image/png,image/jpeg,image/webp,image/gif">';else html='<input '+base+' type="'+type+'" value="'+esc(v)+'" '+(type==='date'?'min="2027-01-01" ':'')+(type==='number'?'step="any" '+(a!==undefined?'min="'+a+'" ':'')+(b!==undefined?'max="'+b+'"':''):a===1?'required':'')+'>';return '<label class="field">'+esc(label)+html+'</label>'}
function daily(k){let titles={wellness:['Health & wellness','Listen to your body. Record what supports your well-being.'],detox:['Digital detox','Make more time for focus and less for endless scrolling.'],journal:['Daily reflection','A quiet moment to reflect, learn and move forward.']},v=state[k][date]||{};return head(...titles[k])+'<div class="columns">'+card(fmtDate(date),'<form id="dailyForm" data-kind="'+k+'">'+dailyFields[k].map(f=>field(f,v[f[0]]??'')).join('')+'<button class="primary">Save '+(k==='journal'?'reflection':'entry')+'</button></form>')+card('Your history',Object.keys(state[k]).filter(fromProjectStart).sort().reverse().length?Object.keys(state[k]).filter(fromProjectStart).sort().reverse().slice(0,15).map(d=>'<div class="listrow"><div class="rowbody"><strong>'+esc(fmtDate(d))+'</strong><small>'+esc(k==='journal'?state[k][d].proud||'Reflection':k==='wellness'?('Sleep: '+(state[k][d].sleep||'—')+' hours'):('Screen time: '+(state[k][d].screen||'—')+' hours'))+'</small></div><button class="secondary" data-date="'+d+'">Open</button></div>').join(''):empty('Your previous entries will appear here.'))+'</div>'}
function audit(){let a=state.audit[month()]||{},rates=a.ratings||areas.map(()=>5),avg=(sum(rates,x=>x)/areas.length).toFixed(1);return head('Monthly life audit','Check in with yourself, without judgment.')+'<div class="columns">'+card('Life areas · '+month(),'<form id="auditForm">'+areas.map((x,i)=>'<div class="audit-row"><label for="rate'+i+'">'+x+'</label><input type="range" id="rate'+i+'" name="r'+i+'" min="1" max="10" value="'+rates[i]+'"><output>'+rates[i]+'/10</output></div>').join('')+'<div class="stat"><div class="stat-label">Overall rating</div><strong id="avg">'+avg+'/10</strong></div>'+field(['reflection','Monthly reflection','textarea'],a.reflection)+field(['next','Next month’s goals','textarea'],a.next)+'<button class="primary">Save audit</button></form>')+card('Previous audits',Object.keys(state.audit).filter(m=>projectMonth(m)&&state.audit[m].ratings).sort().reverse().map(m=>'<div class="listrow"><div class="rowbody"><strong>'+m+'</strong><small>'+ (sum(state.audit[m].ratings,x=>x)/8).toFixed(1)+'/10 overall</small></div><button class="secondary" data-date="'+m+'-01">Open</button></div>').join('')||empty('Your monthly reviews will appear here.'))+'</div>'}
function analytics(){let days=lastDays(7),mg=state.goals.filter(x=>x.date.startsWith(month())),h=state.habits,mdays=lastDays(30),done=mg.filter(x=>x.done).length,ht=sum(h,x=>Object.keys(x.days||{}).filter(d=>mdays.includes(d)&&x.days[d]).length);return head('Progress analytics','See how your small steps add up over time.')+'<div class="stats">'+stat('Monthly goals done',done+'/'+mg.length,per(done,mg.length),month())+stat('Habit consistency',per(ht,h.length*mdays.length)+'%',per(ht,h.length*mdays.length),'Last 30 days')+stat('Small wins',state.wins.filter(x=>fromProjectStart(x.date)).length,null,'Since 1 Jan 2027')+stat('Reflections',Object.keys(state.journal).filter(fromProjectStart).length,null,'Days recorded')+'</div><div class="columns">'+card('Last 7 days',bars(days))+card('2027 goal milestones',state.year.filter(x=>!x.deadline||fromProjectStart(x.deadline)).map(x=>'<div class="listrow"><div class="rowbody"><strong>'+esc(x.title)+'</strong>'+track(x.progress)+'</div><span>'+Number(x.progress||0)+'%</span></div>').join('')||empty('Add yearly goals to see progress.'))+'</div>'+card('Monthly life ratings',Object.keys(state.audit).filter(m=>projectMonth(m)&&state.audit[m].ratings).sort().map(m=>'<div class="listrow"><div class="rowbody"><strong>'+m+'</strong>'+track(sum(state.audit[m].ratings,x=>x)/80*100)+'</div><span>'+(sum(state.audit[m].ratings,x=>x)/8).toFixed(1)+'/10</span></div>').join('')||empty('Complete your first life audit.'))}
const sql=`create table if not exists public.life_os (user_id uuid primary key references auth.users(id) on delete cascade, data jsonb not null, updated_at timestamptz default now());
alter table public.life_os enable row level security;
grant select, insert, update, delete on public.life_os to authenticated;
create policy "Owner only" on public.life_os for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);`;
function settings(){return head('Settings & sync','Manage your private workspace and data.')+'<div class="columns">'+card('Your account','<p class="subtitle">'+esc(session?.user?.email||'')+'</p><p class="subtitle">Your records belong to your account. Changes are saved to Supabase.</p><div class="actions"><button class="secondary" id="pull">Reload cloud data</button><button class="secondary" id="push">Sync now</button><button class="danger" id="logout">Sign out</button></div>')+card('Backup','<p class="subtitle">Export your account data as JSON or import a previous Project 2027 backup. Import replaces the current workspace.</p><div class="actions"><button class="secondary" id="export">Export JSON</button><button class="secondary" id="importBtn">Import JSON</button><input type="file" id="importFile" accept=".json" hidden></div>')+'</div>'}
function render(){let html=page==='home'?dashboard():page==='habits'?habits():page==='vision'?vision():page==='budget'?finance():dailyFields[page]?daily(page):page==='audit'?audit():page==='analytics'?analytics():page==='settings'?settings():basics(page);$('#content').innerHTML=html}
let editing=null;
function openEntry(k,id){let x=state[k].find(e=>e.id===id)||{},s=specs[k];editing={k,id};$('#dialogTitle').textContent=(id?'Edit ':'Add ')+s.sing;$('#fields').innerHTML=s.fields.map(f=>field(f,x[f[0]]??(f[0]==='date'?date:f[0]==='progress'||f[0]==='saved'?0:''))).join('');$('#dialog').showModal()}
function readPhoto(file){return new Promise((resolve,reject)=>{if(file.size>3*1024*1024)return reject(new Error('Choose an image smaller than 3 MB.'));if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type))return reject(new Error('Choose PNG, JPEG, WebP or GIF.'));let r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)})}
$('#entryForm').addEventListener('submit',async e=>{e.preventDefault();let {k,id}=editing,old=state[k].find(x=>x.id===id)||{},f=new FormData(e.target),x={...old,id:id||uid()};try{for(let [key,v] of f){if(v instanceof File){if(v.size)x[key]=await readPhoto(v)}else x[key]=String(v).trim()}if(!x.title){toast('Enter a title.');return}if(k==='goals'||k==='planner')x.date=old.date||date;if((x.date&&!fromProjectStart(x.date))||(x.deadline&&!fromProjectStart(x.deadline))){toast('Choose a date on or after 1 January 2027.');return}if(k==='habits')x.days=old.days||{};if(k==='planner'&&x.end&&x.end<x.time){toast('End time must be after start time.');return}if(k==='transactions'&&Number(x.amount)<=0){toast('Enter a positive amount.');return}if(id)state[k]=state[k].map(y=>y.id===id?x:y);else state[k].push(x);save();$('#dialog').close();render();toast('Entry saved.')}catch(error){toast(error.message)}});
$('#close').onclick=$('#cancel').onclick=()=>$('#dialog').close();$('#menu').onclick=()=>$('#sidebar').classList.toggle('open');$('#date').onchange=e=>{if(e.target.value&&fromProjectStart(e.target.value)){date=e.target.value;render()}else{e.target.value=date;toast('Project 2027 starts on 1 January 2027.');}};
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!activeUser)return;let d=b.dataset;if(d.page)go(d.page);else if(d.add)openEntry(d.add);else if(d.edit){let [k,id]=d.edit.split(':');openEntry(k,id)}else if(d.delete){let [k,id]=d.delete.split(':');if(confirm('Delete this entry?')){state[k]=state[k].filter(x=>x.id!==id);save();render()}}else if(d.date){if(!fromProjectStart(d.date)){toast('Project 2027 starts on 1 January 2027.');return}date=d.date;nav();render()}else if(d.month){let dt=new Date(date+'T12:00');dt.setDate(1);dt.setMonth(dt.getMonth()+Number(d.month));if(!fromProjectStart(day(dt))){toast('Project 2027 starts on 1 January 2027.');return}date=day(dt);nav();render()}else if(b.id==='export'){let url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));let a=document.createElement('a');a.href=url;a.download='project-2027-backup-'+today+'.json';a.click();URL.revokeObjectURL(url)}else if(b.id==='importBtn')$('#importFile').click();else if(b.id==='copySQL'){try{await navigator.clipboard.writeText(sql);toast('SQL copied.')}catch{toast('Select and copy the SQL text.')}}else if(b.id==='logout'){await signOut()}else if(b.id==='push'||b.id==='pull'){try{if(b.id==='push'){await pushCloud();toast('Cloud saved.')}else if(confirm('Reload the latest cloud records?')){await syncQueue;await pullCloud()}render()}catch(err){toast(err.message)}}});
document.addEventListener('change',async e=>{if(!activeUser)return;let el=e.target,d=el.dataset;if(d.toggle){let [k,id]=d.toggle.split(':'),x=state[k].find(x=>x.id===id);x.done=el.checked;save();render()}else if(d.habit){let [id,dt]=d.habit.split(':'),x=state.habits.find(x=>x.id===id);if(!fromProjectStart(dt)||!x)return;(x.days||={})[dt]=el.checked;save();render()}else if(d.limit){(state.limits[month()]||={})[d.limit]=Number(el.value)||0;save();render()}else if(d.daily==='financeReview'){(state.audit[month()]||={}).finance=el.value;save()}else if(el.id==='importFile'&&el.files[0]){try{let x=JSON.parse(await el.files[0].text());if(!Array.isArray(x.goals)||!Array.isArray(x.habits))throw Error('Not a Project 2027 backup.');if(confirm('Replace all current records with this backup?')){state={...blank(),...x};save();render();toast('Backup imported.')}}catch(err){toast(err.message)}}});
document.addEventListener('input',e=>{if(e.target.matches('#auditForm input[type=range]')){e.target.nextElementSibling.value=e.target.value+'/10';$('#avg').textContent=(sum([...document.querySelectorAll('#auditForm input[type=range]')],x=>x.value)/8).toFixed(1)+'/10'}});
document.addEventListener('submit',async e=>{let f=e.target;if(f.id==='entryForm'||f.id==='gateForm'||!activeUser)return;e.preventDefault();let data=Object.fromEntries(new FormData(f));try{if(f.id==='budgetForm'){state.budgets[month()]=Number(data.amount);save();render()}else if(f.id==='dailyForm'){state[f.dataset.kind][date]=data;save();render();toast('Saved.')}else if(f.id==='auditForm'){state.audit[month()]={...state.audit[month()],ratings:areas.map((_,i)=>Number(data['r'+i])),reflection:data.reflection,next:data.next};save();render();toast('Audit saved.')}}catch(err){toast(err.message)}});






// Authentication and account-scoped cloud storage.
function gate(mode='login',message=''){
 gateMode=mode;
 $('#workspace').hidden=true;$('#authGate').hidden=false;
 const recovery=mode==='recovery',reset=mode==='forgot',signup=mode==='signup';
 $('#authTitle').textContent=recovery?'Choose a new password.':reset?'Reset your password.':signup?'Start your journey.':'Welcome back.';
 $('#authSubtitle').textContent=recovery?'Create a new password for your account.':reset?'We’ll send a secure reset link to your email.':signup?'Create your own private life dashboard.':'Sign in to plan, reflect and grow.';
 $('#emailField').hidden=recovery;$('#authEmail').required=!recovery;
 $('#passwordField').hidden=reset;$('#authPassword').required=!reset;
 $('#authPassword').autocomplete=signup||recovery?'new-password':'current-password';
 $('#rememberField').hidden=mode!=='login';
 $('#gateSubmit').textContent=recovery?'Update password':reset?'Send reset link':signup?'Create account':'Sign in';
 $('#authSwitch').textContent=mode==='login'?'Create account':'Back to sign in';
 $('#authForgot').hidden=mode!=='login';$('#authMessage').textContent=message;
 $('#authPassword').value='';
}
function lock(message=''){
 activeUser=null;session=null;state=blank();dirty=false;revision=0;savedRevision=0;loadingUser=null;
 $('#content').replaceChildren();$('#profileName').textContent='My account';
 if($('#dialog').open)$('#dialog').close();
 gate('login',message);
}
async function loadWorkspace(s){
 if(!s?.user?.id||recovering)return;
 const id=s.user.id;
 if(activeUser===id){session=s;return}
 if(loadingUser===id)return;
 lock('Loading your private workspace…');session=s;loadingUser=id;
 try{
   const {data,error}=await db.auth.getUser();
   if(error||data.user?.id!==id)throw Error(error?.message||'Could not verify your account.');
   const {data:row,error:readError}=await db.from('life_os').select('data').eq('user_id',id).maybeSingle();
   if(readError)throw readError;
   if(loadingUser!==id||recovering)return;
   state={...blank(),...(row?.data||{})};activeUser=id;loadingUser=null;page='home';date=projectDate();
   $('#profileName').textContent=s.user.email||'My account';$('#profileInitial').textContent=(s.user.email||'A')[0].toUpperCase();
   $('#saveStatus').textContent='● Cloud synced';$('#authGate').hidden=true;$('#workspace').hidden=false;nav();render();
 }catch(err){lock('Could not load your workspace. '+err.message+' Check setup.sql and sign in again.');}
}
function queueCloud(){
 const owner=activeUser, currentRevision=revision, snapshot=JSON.parse(JSON.stringify(state));
 syncQueue=syncQueue.catch(()=>{}).then(async()=>{
   if(!owner||activeUser!==owner||session?.user?.id!==owner)return;
   const {error}=await db.from('life_os').upsert({user_id:owner,data:snapshot,updated_at:new Date().toISOString()},{onConflict:'user_id'});
   if(error)throw error;
   if(activeUser===owner){savedRevision=Math.max(savedRevision,currentRevision);dirty=savedRevision<revision;$('#saveStatus').textContent=dirty?'● Saving to cloud…':'● Cloud synced'}
 }).catch(err=>{if(activeUser===owner){dirty=true;$('#saveStatus').textContent='● Save failed · retry in settings';toast('Cloud save failed: '+err.message)}});
 return syncQueue;
}
async function pushCloud(){if(!activeUser)throw Error('Sign in first.');await queueCloud();if(dirty)throw Error('Changes are not saved. Try again or export a backup.');}
async function pullCloud(){
 if(!activeUser)throw Error('Sign in first.');if(dirty)throw Error('Save pending changes first or export a backup.');
 const id=activeUser;const {data,error}=await db.from('life_os').select('data').eq('user_id',id).maybeSingle();
 if(error)throw error;if(activeUser!==id)return;state={...blank(),...(data?.data||{})};$('#saveStatus').textContent='● Cloud synced';toast('Cloud data loaded.');
}
async function signOut(){
 if(dirty){try{await pushCloud()}catch(err){toast(err.message+' Export your data before signing out.');return}}
 const {error}=await db.auth.signOut();if(error){toast(error.message);return}lock('You have signed out.');
}
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
const redirect=()=>location.origin+location.pathname;
function authError(err){$('#authMessage').textContent=err?.message||'Something went wrong. Try again.'}
$('#authSwitch').onclick=async()=>{if(recovering&&db){recovering=false;await db.auth.signOut();lock();return}gate(gateMode==='login'?'signup':'login')};
$('#authForgot').onclick=()=>gate('forgot');
$('#gateForm').addEventListener('submit',async e=>{
 e.preventDefault();if(!db)return;
 const mode=gateMode,email=$('#authEmail').value.trim(),password=$('#authPassword').value;
 $('#gateSubmit').disabled=true;$('#authMessage').textContent='Please wait…';
 try{
   if(mode==='forgot'){
      const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:redirect()});if(error)throw error;
      gate('login','If the account exists, check your email for the password reset link.');
   }else if(mode==='signup'){
      const {data,error}=await db.auth.signUp({email,password,options:{emailRedirectTo:redirect()}});if(error)throw error;
      if(!data.session)gate('login','Check your email and confirm your account before signing in.');
      else await loadWorkspace(data.session);
   }else if(mode==='recovery'){
      const {error}=await db.auth.updateUser({password});if(error)throw error;
      recovering=false;await db.auth.signOut();lock('Password updated. Sign in with your new password.');
   }else{
      // Persist the session only when the user chooses Remember me.
      localStorage.setItem('p27-remember-pref',$('#remember').checked?'yes':'no');
      const {data,error}=await db.auth.signInWithPassword({email,password});if(error)throw error;
      await loadWorkspace(data.session);
   }
 }catch(err){authError(err)}finally{$('#gateSubmit').disabled=false}
});
async function initAuth(){
 const cfg=window.PROJECT_2027_CONFIG||{};
 if(!cfg.url||!cfg.publishableKey||cfg.url.includes('YOUR_PROJECT')||cfg.publishableKey.includes('YOUR_')){
   gate('login','Setup needed: open config.js, enter your Supabase Project URL and publishable key, and run setup.sql. Then reload this page.');
   $('#gateSubmit').disabled=true;$('#authSwitch').disabled=true;$('#authForgot').disabled=true;return;
 }
 if(!window.supabase){gate('login','Unable to load Supabase. Check your internet connection and reload.');$('#gateSubmit').disabled=true;return}
 try{
   const url=new URL(cfg.url);
   if(url.protocol!=='https:'||!url.hostname.endsWith('.supabase.co'))throw Error('Use your HTTPS Supabase project URL.');
   if(cfg.publishableKey.startsWith('sb_secret_'))throw Error('Never use a secret or service-role key.');
   if(cfg.publishableKey.includes('.')){
     const payload=JSON.parse(atob(cfg.publishableKey.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
     if(payload.role!=='anon')throw Error('Use the public anon or publishable key.');
   }
   // The SDK manages tokens; no passwords or fake credentials are stored.
   const preferred=()=>localStorage.getItem('p27-remember-pref')!=='no'?localStorage:sessionStorage;
   const storage={getItem:key=>preferred().getItem(key),setItem:(key,value)=>{const target=preferred();target.setItem(key,value);(target===localStorage?sessionStorage:localStorage).removeItem(key)},removeItem:key=>{localStorage.removeItem(key);sessionStorage.removeItem(key)}};
   $('#remember').checked=localStorage.getItem('p27-remember-pref')!=='no';
   recovering=new URLSearchParams(location.hash.slice(1)).get('type')==='recovery';
   db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage,storageKey:'project2027-auth-v2',flowType:'implicit'}});
   db.auth.onAuthStateChange((event,s)=>{
     if(event==='PASSWORD_RECOVERY'){recovering=true;activeUser=null;session=s;state=blank();$('#content').replaceChildren();gate('recovery');return;}
     if(event==='SIGNED_OUT'){recovering=false;lock();return}
     if(s&&!recovering)setTimeout(()=>loadWorkspace(s),0);
     if(!s&&event==='INITIAL_SESSION')lock();
   });
   // Recovery is handled before workspace loading.
   if(recovering)gate('recovery');
 }catch(err){gate('login',err.message);$('#gateSubmit').disabled=true}
}
initAuth();



