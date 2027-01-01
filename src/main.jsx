import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { where, writeBatch, setDoc, addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import { auth, db, firebaseConfigured } from './firebase';
import { Heart, LayoutDashboard, Wallet, ReceiptText, CheckSquare, BookHeart, LogOut, Plus, ArrowDownLeft, ArrowUpRight, CalendarHeart, Menu, X, Trash2, Check, Clock3, Sparkles, ShieldCheck } from 'lucide-react';
import './style.css';

const WEDDING_DATE = '2028-12-03';
const money = n => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(n || 0));
const dateText = d => d ? new Date(`${d}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Belum ditentukan';
const menus = [
  ['dashboard', 'Ringkasan', LayoutDashboard], ['transactions', 'Tabungan', Wallet], ['budget', 'Anggaran', ReceiptText], ['tasks', 'Persiapan', CheckSquare], ['notes', 'Catatan', BookHeart], ['story','Cerita Kita',Heart]
];
const categories = ['Tempat & gedung', 'Catering', 'Dekorasi', 'Pakaian', 'Cincin', 'Foto & video', 'Rias & makeup', 'Administrasi', 'Transportasi', 'Mahar', 'Undangan & souvenir', 'Honeymoon', 'Lainnya'];

function authError(err) {
  const code = err?.code || '';
  if (code.includes('api-key') || code.includes('configuration')) return 'Konfigurasi Firebase belum valid. Hubungi pengelola situs.';
  if (code === 'auth/network-request-failed') return 'Koneksi terputus. Periksa internet lalu coba lagi.';
  if (code === 'auth/too-many-requests') return 'Terlalu banyak percobaan. Tunggu beberapa saat.';
  if (code === 'auth/operation-not-allowed') return 'Login email dan password belum aktif di Firebase.';
  if (code === 'auth/invalid-email') return 'Periksa format email.';
  if (['auth/invalid-credential','auth/user-not-found','auth/wrong-password'].includes(code)) return 'Email atau password salah.';
  return 'Permintaan gagal (' + (code || 'unknown') + ').';
}

function Night(){
  return <svg className="night" viewBox="0 0 600 720" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stopColor="#350e23"/><stop offset=".55" stopColor="#8c3044"/><stop offset=".8" stopColor="#f2a178"/><stop offset="1" stopColor="#682037"/></linearGradient>
      <radialGradient id="glow"><stop stopColor="#ffe6aa"/><stop offset="1" stopColor="#ffc286" stopOpacity="0"/></radialGradient>
      <path id="leaf" d="M0 0 Q-30 -18 -10 -52 Q12 -20 0 0" fill="#c69266" stroke="#fbd7a0" strokeWidth=".7"/>
      <g id="vine"><path d="M0 0 Q100 -160 28 -358" fill="none" stroke="#e6b589" strokeWidth="2"/>{Array.from({length:13},(_,i)=><g key={i} transform={'translate('+(200*i/13-172*(i/13)**2)+' '+(-320*i/13-38*(i/13)**2)+') rotate('+(28-i*3+(i%2?63:-29))+') scale('+(1-i*.036)+')'}><use href="#leaf"/><path d="M0 0L-10 -45" stroke="#824335"/></g>)}</g>
    </defs>
    <rect width="600" height="720" fill="url(#sky)"/>
    <circle cx="300" cy="509" r="204" fill="url(#glow)"/>
    {Array.from({length:106},(_,i)=><circle key={i} fill="#ffe6ba" cx={i*137%600} cy={i*i*17%490} r={i%5*.32+.35} opacity={.28+i%7*.1}/>)}
    <path d="M0 520Q80 450 174 511T380 510T600 464V720H0" fill="#9e4653"/>
    <path d="M0 493Q80 487 168 542T450 525L600 500V720H0" fill="#72283b"/>
    <path d="M0 556H600V720H0" fill="#bc6360"/>
    {Array.from({length:42},(_,i)=><path key={i} d={'M'+(278+(i*43%100-50)*(.7+i*.05))+' '+(558+i*2.7)+'h'+(16+i*17%50)} stroke="#ffcb8e" opacity=".62"/>)}
    <circle cx="300" cy="463" r="64" fill="#ffe3ad"/>
    <g fill="#310f20">
      <path d="M0 525Q110 621 265 605T600 540V720H0"/>
      <path d="M276 459q-11-24 8-26q17-1 15 14l4 6-5 1q1 9-7 9l-1 8 12 8 2 52-7 7 1 75h-13l-5-65-5 65h-14l3-80-6-1 4-51 16-13z"/>
      <path d="M311 474q-7 1-7-9l-4-2 4-7q2-16 18-12 15 4 9 21l-7 8 12 11-6 32q8 35 75 92l-110 6q10-53 16-99l-5-21-14-7-10-18 5-3 13 14 11 1z"/>
    </g>
    <path d="M327 452Q368 474 374 521T470 590Q387 589 350 520L324 462" fill="#ffdbbc" opacity=".43"/>
    <g opacity=".8"><use href="#vine" transform="translate(24 720) rotate(-7)"/><use href="#vine" transform="translate(575 720) scale(-1 1) rotate(-7)"/></g>
  </svg>
}
function Forever(){
  return <><Night/>{Array.from({length:10},(_,i)=><i key={i} className="petal" style={{left:(i*37%96)+'%',animationDelay:-i*2.3+'s',animationDuration:10+i%6+'s'}}/>)}<div className="vow"><span>OUR JOURNEY TO FOREVER</span><strong>Aldi <em>&amp;</em> Mia</strong><small>03　✧　12　✧　2028</small></div></>
}
function Clock(){
  const [now,tick]=useState(Date.now);
  useEffect(()=>{const id=setInterval(()=>tick(Date.now()),1000);return ()=>clearInterval(id)},[]);
  const n=Math.max(0,Math.floor((Date.parse(WEDDING_DATE+'T00:00:00+07:00')-now)/1000));
  return n ? <div className="clock">{['Hari','Jam','Menit','Detik'].map((name,i)=><div key={name}><b>{String([Math.floor(n/86400),Math.floor(n/3600)%24,Math.floor(n/60)%60,n%60][i]).padStart(2,'0')}</b>{name}</div>)}</div>:<p>Hari bahagia kita telah tiba ♡</p>
}
function Amount({value}){
  const [v,set]=useState(value);
  useEffect(()=>{
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){set(value);return}
    let id; const start=performance.now();
    function frame(t){const k=Math.min(1,Math.max(0,(t-start)/700));set(Math.round(value*(1-(1-k)**3)));if(k<1)id=requestAnimationFrame(frame)}
    id=requestAnimationFrame(frame);return ()=>cancelAnimationFrame(id)
  },[value]);
  return money(v)
}
function Trends({transactions}){
  const start=new Date();
  const months=Array.from({length:6},(_,i)=>new Date(start.getFullYear(),start.getMonth()-5+i,1));
  const totals=[0,0,0], bars=months.map(()=>0);
  for(const t of transactions){
    const date=t.createdAt?.toDate?.();
    const amount=Number(t.amount)||0;
    if(t.kind==='deposit'){
      const name=String(t.contributor||'').trim().toLowerCase();
      totals[name==='aldi'?0:name==='mia'?1:2]+=amount;
    }
    if(date)months.forEach((m,i)=>{if(date<new Date(m.getFullYear(),m.getMonth()+1,1))bars[i]+=t.kind==='deposit'?amount:-amount});
  }
  const sum=totals.reduce((a,b)=>a+b,0),peak=Math.max(1,...bars.map(Math.abs));
  const [index,select]=useState(5);
  return <div className="dashboard-grid insights"><section className="panel"><p className="eyebrow">SALDO BULANAN</p><h3>{months[index].toLocaleString('id-ID',{month:'long',year:'numeric'})} · {money(bars[index])}</h3>
    <div className="chart">{months.map((m,i)=><button key={i} aria-pressed={i===index} onClick={()=>select(i)} title={money(bars[i])}><i style={{height:Math.max(3,Math.abs(bars[i])*84/peak),background:bars[i]<0?'#b84638':undefined}}/>{m.toLocaleString('id-ID',{month:'short'})}</button>)}</div></section>
    <section className="panel"><p className="eyebrow">KONTRIBUSI SETORAN</p><h3>Tabungan kita</h3>{['Aldi','Mia','Bersama / lainnya'].map((name,i)=>{const pct=sum?100*totals[i]/sum:0;return <div className="share" key={name}>{name}<span>{money(totals[i])} · {+pct.toFixed(1)}%</span><div className="progress-track"><div style={{width:pct+'%'}}/></div></div>})}</section></div>
}
function Album({photos}){
  const [busy,setBusy]=useState(false);
  const [view,setView]=useState(null);
  async function change(i,file){
    const ref=doc(db,'notes','wedding-photo-'+i);
    setBusy(true);
    try{
      if(!file){if(confirm('Hapus foto ini dari galeri bersama?'))await deleteDoc(ref);return}
      if(file.size>15000000)throw Error();
      const img=await createImageBitmap(file);
      const c=document.createElement('canvas'),scale=Math.min(1,1000/Math.max(img.width,img.height));
      c.width=Math.max(1,img.width*scale);c.height=Math.max(1,img.height*scale);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();
      const image=c.toDataURL('image/jpeg',.78);
      if(image.length>950000)throw Error();
      await setDoc(ref,{image,uploadedAt:serverTimestamp()});
    }catch{alert('Perubahan gagal. Periksa koneksi dan gunakan foto JPG atau PNG di bawah 15 MB.')}
    finally{setBusy(false)}
  }
  return <section className="panel album"><p className="eyebrow">ALBUM PRIBADI</p><h3>Kenangan kita</h3><p>Foto pertama menjadi sampul di dashboard kalian. Foto disimpan dalam ukuran kecil.</p>
    <div>{photos.map((src,i)=><div key={i}>{src?<><button onClick={()=>setView(src)}><img alt={'Kenangan '+(i+1)} src={src}/></button><button disabled={busy} className="erase" aria-label="Hapus foto" onClick={()=>change(i,null)}><Trash2 size={15}/></button></>:<label><Plus/>{busy?'Menyimpan…':i?'Tambah foto':'Foto sampul'}<input type="file" disabled={busy} accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files[0];e.target.value='';if(f)change(i,f)}}/></label>}</div>)}</div>
    {view&&<ModalShell title="Kenangan kita" onClose={()=>setView(null)}><img alt="Kenangan kita" style={{width:'100%'}} src={view}/></ModalShell>}</section>
}
function Cover(){
  const [photos,setPhotos]=useState(Array(6).fill(null));
  const [error,setError]=useState(false);
  useEffect(()=>{
    const stops=photos.map((_,i)=>onSnapshot(doc(db,'notes','wedding-photo-'+i),s=>setPhotos(old=>old.map((v,j)=>j===i?s.data()?.image||null:v)),()=>setError(true)));
    return ()=>stops.forEach(stop=>stop());
  },[]);
  return <><section className="hero romance"><div className="glints" aria-hidden="true">{Array.from({length:12},(_,i)=><i key={i} style={{left:(5+i*31%90)+"%",top:(7+i*43%82)+"%",animationDelay:-i*.7+"s"}}>✦</i>)}</div><div className="scene">{photos[0]?<img src={photos[0]} alt="Aldi dan Mia"/>:<Night/>}</div><div className="hero-copy"><p className="eyebrow light">OUR JOURNEY TO FOREVER</p><h1>Aldi <em>&amp;</em> Mia</h1><div className="hero-date"><CalendarHeart size={17}/> Minggu, 3 Desember 2028 · WIB</div><Clock/></div></section>
  <div className="gallery-slot">{error?<p>Galeri gagal dimuat. Muat ulang halaman.</p>:<Album photos={photos}/>}</div></>
}

function Login() {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false); const [resetBusy, setResetBusy] = useState(false); const [error, setError] = useState(''); const [message, setMessage] = useState('');
  async function submit(e) { e.preventDefault(); setBusy(true); setError(''); setMessage(''); try { await signInWithEmailAndPassword(auth, email.trim(), password); } catch (err) { setError(authError(err)); } finally { setBusy(false); } }
  async function resetPassword() {
    const address = email.trim();
    setError(''); setMessage('');
    if (!address) { setError('Masukkan alamat email terlebih dahulu, lalu tekan Lupa Password.'); return; }
    setResetBusy(true);
    try {
      await sendPasswordResetEmail(auth, address);
      setMessage('Jika alamat email terdaftar, tautan reset password akan dikirim. Periksa Kotak Masuk dan folder Spam.');
    } catch (err) {
      setError(authError(err));
    } finally { setResetBusy(false); }
  }
  return <main className="login-wrap entrance"><div className="invitation"><div className="portrait"><Forever/></div><section className="login-card"><div className="brand-mark"><Heart size={25}/></div><p className="eyebrow">RUANG PRIBADI KITA</p><h1>OUR WEDDING</h1><p className="muted">Masuk untuk melanjutkan rencana kita.</p><form onSubmit={submit} className="stack"><label>Email<input type="email" value={email} onChange={e=>{setEmail(e.target.value);setMessage('');setError('')}} required placeholder="email@example.com" autoComplete="username"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Masukkan password" autoComplete="current-password"/></label>{error && <p className="error" role="alert">{error}</p>}{message && <p className="success-message" role="status">{message}</p>}<button className="primary" disabled={busy || resetBusy}>{busy ? 'Memeriksa…' : 'Masuk ke OUR WEDDING'}</button><button type="button" className="forgot-btn" onClick={resetPassword} disabled={busy || resetBusy}>{resetBusy ? 'Mengirim tautan…' : 'Lupa Password?'}</button></form><p className="tiny"><ShieldCheck size={14}/> Ruang pribadi yang hanya dapat diakses akun yang diizinkan.</p></section></div></main>;
}

function App() {
  const [user, setUser] = useState(null); const [authReady, setAuthReady] = useState(false); const [page, setPage] = useState('dashboard'); const [mobileOpen, setMobileOpen] = useState(false);
  const [transactions, setTransactions] = useState([]); const [tasks, setTasks] = useState([]); const [notes, setNotes] = useState([]); const [budgets, setBudgets] = useState([]); const [loading, setLoading] = useState(true); const [modal, setModal] = useState(''); const [notice, setNotice] = useState('');
  useEffect(() => { if (!auth) { setAuthReady(true); return; } return onAuthStateChanged(auth, u => { setUser(u); setAuthReady(true); }); }, []);
  const [syncError, setSyncError] = useState('');
  const saving = React.useRef(false);
  const protect = fn => async (...args) => {
    if (saving.current) return false;
    saving.current = true;
    try { await fn(...args); return true; }
    catch (err) { window.alert('Gagal menyimpan perubahan (' + (err.code || 'unknown') + '). Periksa koneksi dan izin akun.'); return false; }
    finally { saving.current = false; }
  };
  useEffect(() => {
    setLoading(true);
    setSyncError('');
    setModal('');
    if (!user) { setTransactions([]); setTasks([]); setNotes([]); setBudgets([]); setPage('dashboard'); return; }
    const sources = {transactions:setTransactions, tasks:setTasks, notes:setNotes, budgets:setBudgets};
    const waiting = new Set(Object.keys(sources));
    const unsubs = Object.entries(sources).map(([name, update]) => {
      const ref = collection(db,name);
      return onSnapshot(name==='budgets' ? ref : query(ref,orderBy('createdAt','desc')), snap => {
        update(snap.docs.map(d=>({...d.data(),id:d.id})));
        waiting.delete(name);
        if (!waiting.size) setLoading(false);
      }, err => setSyncError(err.code==='permission-denied' ? 'Akses data ditolak. Periksa akun pemilik dan aturan Firestore.' : 'Gagal memuat data ('+err.code+').'));
    });
    return () => unsubs.forEach(stop=>stop());
  }, [user]);
  const deposits = transactions.filter(t=>t.kind==='deposit').reduce((a,t)=>a+Number(t.amount||0),0);
  const expenses = transactions.filter(t=>t.kind==='expense').reduce((a,t)=>a+Number(t.amount||0),0);
  const balance = deposits-expenses; const target = Number(budgets.find(b=>b.id==='wedding-target')?.amount || 0); const progress = target ? Math.max(0, Math.min(100, Math.floor(balance/target*100))) : 0;
  const remainingDays = Math.max(0, Math.ceil((new Date(`${WEDDING_DATE}T00:00:00`).getTime()-new Date().setHours(0,0,0,0))/86400000));
  const showNotice = msg => { setNotice(msg); setTimeout(()=>setNotice(''),2800); };
  const [draft,setDraft]=useState({});
  function openTransaction(item={}){
    setDraft(item);
    setModal('transaction');
  }
  async function changeTransaction(data,original=draft){
    const batch=writeBatch(db);
    const ref=original.id?doc(db,'transactions',original.id):doc(collection(db,'transactions'));
    const stamp=serverTimestamp();
    const values=data?{...data,amount:Number(data.amount)}:original;
    if(!data)batch.delete(ref);
    else if(original.id)batch.update(ref,{...values,updatedAt:stamp});
    else batch.set(ref,{...values,createdAt:stamp});
    batch.set(doc(collection(db,'activity_logs')),{action:!data?'transaction_deleted':original.id?'transaction_updated':'transaction_added',transactionId:ref.id,detail:values.kind+': '+values.description,amount:values.amount,createdAt:stamp});
    await batch.commit();
    setModal('');setDraft({});showNotice(data?'Transaksi disimpan.':'Transaksi dihapus.');
  }
  async function addTask(title) { await addDoc(collection(db,'tasks'),{title,done:false,createdAt:serverTimestamp()}); showNotice('Checklist ditambahkan.'); }
  async function toggleTask(task) { await updateDoc(doc(db,'tasks',task.id),{done:!task.done,updatedAt:serverTimestamp()}); }
  async function removeTask(task) { await deleteDoc(doc(db,'tasks',task.id)); }
  async function addNote(title, body) { await addDoc(collection(db,'notes'),{title,body,createdAt:serverTimestamp()}); setModal(''); showNotice('Catatan disimpan.'); }
  async function saveTarget(amount) { const ref=doc(db,'budgets','wedding-target'); await setDoc(ref,{amount:Number(amount),label:'Target dana pernikahan'},{merge:true}); setModal(''); showNotice('Target dana diperbarui.'); }
  if (!firebaseConfigured) return <SetupNotice/>;
  if (!authReady) return <div className="center-state">Menyiapkan ruang OUR WEDDING…</div>;
  if (!user) return <Login/>;
  return <div className="app-shell"><aside className={`sidebar ${mobileOpen?'open':''}`}><div className="side-brand"><div className="brand-mark small"><Heart size={19}/></div><div><b>OUR WEDDING</b><span>Aldi &amp; Mia</span></div><button className="icon-btn mobile-close" onClick={()=>setMobileOpen(false)}><X/></button></div><div className="side-label">MENU UTAMA</div><nav>{menus.map(([id,label,Icon])=><button key={id} className={`nav-item ${page===id?'active':''}`} onClick={()=>{setPage(id);window.scrollTo(0,0);setMobileOpen(false)}}><Icon size={18}/>{label}</button>)}</nav><div className="sidebar-bottom"><div className="date-pill"><CalendarHeart size={17}/><div><span>Hari pernikahan</span><b>03 Desember 2028</b></div></div><button className="nav-item logout" onClick={()=>signOut(auth)}><LogOut size={18}/>Keluar</button></div></aside>
  {mobileOpen && <div className="scrim" onClick={()=>setMobileOpen(false)}/>}
  <main className="main-area"><header className="topbar"><button className="icon-btn mobile-menu" onClick={()=>setMobileOpen(true)}><Menu/></button><div><p className="eyebrow">CATATAN PERJALANAN KITA</p><h2>{menus.find(m=>m[0]===page)?.[1] || 'Ringkasan'}</h2></div><div className="top-heart"><Heart size={18}/><span>Aldi &amp; Mia</span></div></header>
  {syncError ? <div role="alert">{syncError} <button onClick={()=>location.reload()}>Coba lagi</button> <button onClick={()=>signOut(auth)}>Keluar</button></div> : loading ? <div className="center-state">Memuat data…</div> : <>
  {page==='dashboard' && <Dashboard balance={balance} deposits={deposits} expenses={expenses} target={target} progress={progress} days={remainingDays} tasks={tasks} transactions={transactions} onPage={setPage} onTarget={()=>setModal('target')}/>}
  {page==='transactions' && <Transactions transactions={transactions} onAdd={()=>openTransaction()} onEdit={openTransaction} onDelete={protect(item=>changeTransaction(null,item))}/>}
  {page==='budget' && <Budget onPay={openTransaction} protect={protect} budgets={budgets} transactions={transactions} target={target} onTarget={()=>setModal('target')}/>}
  {page==='story' && <Story protect={protect}/>}
  {page==='tasks' && <Tasks tasks={tasks} onAdd={protect(addTask)} onToggle={protect(toggleTask)} onRemove={protect(removeTask)}/>}
  {page==='notes' && <Notes notes={notes} onAdd={()=>setModal('note')}/>}
  </>}
  <footer>OUR WEDDING <span>•</span> Dibangun dengan cinta, direncanakan bersama.</footer></main>
  {notice && <div className="toast">{notice}</div>}
  {modal==='transaction' && <TransactionModal initial={draft} onClose={()=>setModal('')} onSave={protect(changeTransaction)}/>}
  {modal==='note' && <NoteModal onClose={()=>setModal('')} onSave={protect(addNote)}/>}
  {modal==='target' && <TargetModal current={target} onClose={()=>setModal('')} onSave={protect(saveTarget)}/>}
  </div>;
}

function SetupNotice(){return <main className="login-wrap"><section className="login-card setup-card"><div className="brand-mark"><Heart/></div><h1>OUR WEDDING</h1><h2>Konfigurasi Firebase belum lengkap</h2><p className="muted">Salin <b>.env.example</b> menjadi <b>.env.local</b>, lalu isi konfigurasi aplikasi web dari Firebase Console. Panduan lengkap tersedia di README.</p><div className="setup-steps"><span>1. Buat proyek Firebase</span><span>2. Aktifkan Authentication Email/Password dan Firestore</span><span>3. Isi variabel VITE_FIREBASE_*</span><span>4. Terapkan firestore.rules sebelum digunakan</span></div></section></main>}
function Dashboard({balance,deposits,expenses,target,progress,days,tasks,transactions,onPage,onTarget}) {const done=tasks.filter(t=>t.done).length;return <div className="content wedding"><Cover/><Profiles/><Planner target={target} balance={balance} progress={progress} onTarget={onTarget}/>
  <div className="section-heading"><div><p className="eyebrow">PERJALANAN KITA</p><h3>Ringkasan persiapan</h3></div><span className="live-tag">03 · 12 · 2028</span></div>
  <div className="stat-grid"><Stat label="Tabungan tersedia" value={<Amount value={balance}/>} icon={Wallet} tone="gold"/><Stat label="Total setoran" value={money(deposits)} icon={ArrowDownLeft} tone="green"/><Stat label="Total pengeluaran" value={money(expenses)} icon={ArrowUpRight} tone="rose"/></div>
  <Trends transactions={transactions}/>
  <div className="dashboard-grid"><section className="panel savings-panel"><div className="panel-head"><div><p className="eyebrow">IMPIAN BERSAMA</p><h3>Target dana pernikahan</h3></div><button className="text-btn" onClick={onTarget}>Atur target</button></div>{target>0?<><div className="target-amount">{money(balance)} <small>/ {money(target)}</small></div><div className="progress-track"><div style={{width:`${progress}%`}}/></div><div className="progress-foot"><b>{progress}% tercapai</b><span>{money(Math.max(0,target-balance))} lagi</span></div></>:<div className="empty-inline"><p>Belum ada target dana.</p><button className="secondary" onClick={onTarget}>Tentukan target pertama</button></div>}<div className="savings-note"><Sparkles size={17}/> Setoran fleksibel — setiap kontribusi berarti.</div></section>
  <section className="panel checklist-panel"><div className="panel-head"><div><p className="eyebrow">LANGKAH KECIL</p><h3>Persiapan pernikahan</h3></div><button className="text-btn" onClick={()=>onPage('tasks')}>Lihat semua</button></div><div className="task-progress"><b>{done} dari {tasks.length}</b><span>selesai</span></div><div className="progress-track"><div style={{width:`${tasks.length?done/tasks.length*100:0}%`}}/></div>{tasks.slice(0,3).map(t=><div className="mini-task" key={t.id}><span className={t.done?'check-dot done':'check-dot'}>{t.done?'✓':''}</span><span className={t.done?'completed':''}>{t.title}</span></div>)}{!tasks.length&&<p className="muted small-text">Checklist persiapan akan muncul di sini.</p>}</section></div>
  <section className="panel recent-panel"><div className="panel-head"><div><p className="eyebrow">CATATAN TERBARU</p><h3>Aktivitas tabungan</h3></div><button className="text-btn" onClick={()=>onPage('transactions')}>Lihat riwayat</button></div>{transactions.slice(0,4).length?transactions.slice(0,4).map(t=><TransactionRow key={t.id} t={t}/>):<div className="empty-state">Belum ada transaksi. Mulai catat setoran pertama kalian.</div>}</section></div>}
function Stat({label,value,icon:Icon,tone}){return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={19}/></div><span>{label}</span><b>{value}</b></div>}
function TransactionRow({t}){return <div className="transaction-row"><div className={`transaction-icon ${t.kind}`} >{t.kind==='deposit'?<ArrowDownLeft size={18}/>:<ArrowUpRight size={18}/>}</div><div className="transaction-info"><b>{t.description}</b><span>{t.contributor||'Bersama'}{t.category?` • ${t.category}`:''}</span></div><strong className={t.kind==='deposit'?'positive':'negative'}>{t.kind==='deposit'?'+':'−'}{money(t.amount)}</strong></div>}
function Transactions({transactions,onAdd,onEdit,onDelete}){return <div className="content"><div className="page-intro"><div><p className="eyebrow">TRANSPARAN & TERCATAT</p><h3>Tabungan bersama</h3><p>Catat setiap setoran dan pengeluaran agar perjalanan dana tetap jelas.</p></div><button className="primary add-btn" onClick={onAdd}><Plus size={17}/> Tambah transaksi</button></div><section className="panel">{transactions.length?transactions.map(t=><div className="ledger" key={t.id}><TransactionRow t={t}/><div><time>{t.createdAt?.toDate?.().toLocaleDateString('id-ID',{timeZone:'Asia/Jakarta'})}</time><button className="text-btn" onClick={()=>onEdit(t)}>Edit</button><button className="text-btn" onClick={()=>{if(confirm('Hapus '+t.description+' ('+money(t.amount)+')? Saldo akan dihitung ulang.'))onDelete(t)}}>Hapus</button></div></div>):<div className="empty-state">Belum ada transaksi. Tambahkan setoran atau pengeluaran pertama.</div>}</section></div>}
function todayWIB(){
  return new Date(Date.now()+7*3600000).toISOString().slice(0,10);
}
function savingPlan(target,balance,date){
  const month=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7));
  const months=date>=WEDDING_DATE?0:Math.max(1,month(WEDDING_DATE)-month(date));
  const gap=Math.max(0,target-balance);
  const monthly=months?Math.ceil(gap/months):0;
  return {months,gap,monthly};
}
function Planner({target,balance,onTarget,progress}){
  const [date,setDate]=useState(todayWIB);
  useEffect(()=>{const timer=setInterval(()=>setDate(todayWIB()),30000);return ()=>clearInterval(timer)},[]);
  const {months,gap,monthly}=savingPlan(target,balance,date);
  return <section className="royal">
    <div className="dial" style={{'--filled':progress+'%'}}><b>{progress}%</b></div>
    <div><p className="eyebrow">RENCANA TABUNGAN</p>
    <h3>{!target?'Tentukan target saldo':!gap?'Target saldo tercapai':!months?'Tanggal target sudah tiba':money(monthly)+' / bulan'}</h3>
    {target>0&&gap>0&&<p>Kurang {money(gap)} dari target saldo. {months>0&&<>Dibagi {months} kali, mulai bulan ini {date.slice(0,7)==='2028-12'?'sebelum hari H':'hingga November 2028'}. Pengeluaran mengurangi saldo.</>}</p>}
    {monthly>0&&<p>Jika dibagi rata · Aldi {money(Math.ceil(monthly/2))} · Mia {money(Math.floor(monthly/2))}</p>}
    </div><button className="secondary" onClick={onTarget}>Atur target</button>
  </section>
}
function Profiles(){
  const [pictures,set]=useState({});
  const [busy,lock]=useState(false);
  useEffect(()=>{
    const stops=['Aldi','Mia'].map(name=>onSnapshot(doc(db,'notes','portrait-'+name),s=>set(prev=>({...prev,[name]:s.data()?.image||''})),()=>set(prev=>({...prev,[name]:null}))));
    return ()=>stops.forEach(f=>f());
  },[]);
  async function save(name,file){
    const ref=doc(db,'notes','portrait-'+name);
    lock(true);
    try{
      if(!file){if(confirm('Hapus foto profil '+name+'?'))await deleteDoc(ref);return}
      if(file.size>15000000)throw Error();
      const img=await createImageBitmap(file);
      const size=Math.min(img.width,img.height);
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=360;
      canvas.getContext('2d').drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,360,360);
      img.close();
      await setDoc(ref,{image:canvas.toDataURL('image/jpeg',.86)});
    }catch{alert('Foto gagal disimpan. Periksa koneksi dan gunakan JPG atau PNG di bawah 15 MB.')}
    finally{lock(false)}
  }
  return <div className="portraits">{['Aldi','Mia'].map(name=><div key={name}><label>
    {pictures[name]?<img src={pictures[name]} alt=""/>:name[0]}
    <input type="file" aria-label={'Pilih foto '+name} accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e=>{const file=e.target.files[0];e.target.value='';if(file)save(name,file)}}/>
    </label><span>{name}<small>{pictures[name]===null?'Gagal dimuat':busy?'Menyimpan…':pictures[name]?'Ganti foto':'Pilih foto'}</small></span>
    {pictures[name]&&<button aria-label={'Hapus foto '+name} onClick={()=>save(name)} disabled={busy}><X size={14}/></button>}</div>)}</div>
}
function Story({protect}){
  const [events,set]=useState([]),[error,fail]=useState(false),[draft,edit]=useState(null);
  useEffect(()=>onSnapshot(query(collection(db,'notes'),where('type','==','milestone')),s=>set(s.docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>a.date.localeCompare(b.date))),()=>fail(true)),[]);
  const save=protect(async e=>{
    const data={...Object.fromEntries(new FormData(e.currentTarget)),type:'milestone'};
    if(draft.id)await updateDoc(doc(db,'notes',draft.id),data);
    else await addDoc(collection(db,'notes'),data);
    edit(null);
  });
  return <div className="content"><div className="page-intro"><div><p className="eyebrow">ALDI &amp; MIA</p><h3>Perjalanan cinta kita</h3><p>Simpan momen kecil dan hari besar dalam satu cerita.</p></div>
    <button className="primary" onClick={()=>edit({})}>Tambah momen</button></div>
    {error?<p role="alert">Cerita gagal dimuat.</p>:!events.length&&<p>Mulai dari hari pertama kalian bertemu.</p>}
    <div className="timeline">{events.map(item=><article className="panel" key={item.id}><time>{dateText(item.date)}</time><h3>{item.title}</h3><p>{item.body}</p><button className="text-btn" onClick={()=>edit(item)}>Edit</button> <button className="text-btn" onClick={()=>confirm('Hapus momen ini?')&&protect(()=>deleteDoc(doc(db,'notes',item.id)))()}>Hapus</button></article>)}</div>
    {draft&&<ModalShell title="Momen kita" onClose={()=>edit(null)}><form className="stack" onSubmit={e=>{e.preventDefault();save(e)}}><label>Tanggal<input required type="date" name="date" defaultValue={draft.date||todayWIB()}/></label><label>Judul<input name="title" required pattern=".*[^ ].*" maxLength="120" defaultValue={draft.title}/></label><label>Cerita<textarea name="body" rows="5" maxLength="5000" defaultValue={draft.body}/></label><button className="primary">Simpan momen</button></form></ModalShell>}
  </div>
}
function Budget({budgets,transactions,target,onTarget,onPay,protect}){
  const [draft,edit]=useState(null);
  const rows=categories.map(name=>{
    const plan=budgets.find(b=>b.id==='plan-'+name);
    const estimate=Number(plan?.estimate||0);
    const paid=transactions.filter(t=>t.kind==='expense'&&(t.category||'Lainnya')===name).reduce((sum,t)=>sum+Number(t.amount),0);
    return {name,estimate,paid,due:plan?.due||'',left:estimate-paid};
  });
  const total=rows.reduce((sum,r)=>sum+r.estimate,0);
  const save=protect(async e=>{
    const values=new FormData(e.currentTarget);
    await setDoc(doc(db,'budgets','plan-'+draft.name),{estimate:Number(values.get('estimate')),due:values.get('due')});
    edit(null);
  });
  return <div className="content"><div className="page-intro"><div><p className="eyebrow">ANGGARAN PERNIKAHAN</p><h3>Estimasi {money(total)}</h3><p>Target saldo {money(target)} · Total dibayar {money(rows.reduce((sum,r)=>sum+r.paid,0))}</p><p>DP dan pelunasan otomatis masuk ke pengeluaran. Catat sekali saja.</p></div><button className="primary" onClick={onTarget}>Atur target</button></div>
    <div className="plans">{rows.map(r=><section className="panel" key={r.name}><div className="panel-head"><h3>{r.name}</h3><button className="text-btn" onClick={()=>edit(r)}>Atur</button></div>
      <p>Estimasi <b>{r.estimate?money(r.estimate):'Belum diatur'}</b></p><p>Dibayar <b>{money(r.paid)}</b></p>
      <strong>{!r.estimate?'Belum ada estimasi':r.left<0?'Lebih '+money(-r.left):!r.left?'Lunas':'Sisa '+money(r.left)}</strong>
      {r.due&&r.left>0&&<p>{r.due<todayWIB()?'Lewat tempo':'Jatuh tempo'} · {dateText(r.due)}</p>}
      <button className="secondary" onClick={()=>onPay({kind:'expense',category:r.name,description:'Pembayaran '+r.name})}>Catat pembayaran</button></section>)}</div>
    {draft&&<ModalShell title={draft.name} onClose={()=>edit(null)}><form className="stack" onSubmit={e=>{e.preventDefault();save(e)}}><label>Estimasi (Rp)<input name="estimate" type="number" min="0" required defaultValue={draft.estimate||''}/></label><label>Jatuh tempo<input name="due" type="date" defaultValue={draft.due}/></label><button className="primary">Simpan anggaran</button></form></ModalShell>}
  </div>
}

function Tasks({tasks,onAdd,onToggle,onRemove}){const [title,setTitle]=useState('');return <div className="content"><div className="page-intro"><div><p className="eyebrow">SATU PER SATU KITA SIAPKAN</p><h3>Checklist persiapan</h3><p>Centang setiap hal yang sudah selesai.</p></div></div><form className="add-task" onSubmit={e=>{e.preventDefault();if(title.trim()){onAdd(title.trim()).then(ok=>{if(ok)setTitle(current=>current===title?'':current)})}}}><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Tambahkan persiapan baru…"/><button className="primary"><Plus size={17}/> Tambah</button></form><section className="panel task-list">{tasks.length?tasks.map(t=><div className="task-row" key={t.id}><button className={`task-check ${t.done?'checked':''}`} onClick={()=>onToggle(t)}>{t.done&&<Check size={15}/>}</button><span className={t.done?'completed':''}>{t.title}</span><button className="icon-btn danger" onClick={()=>onRemove(t)} aria-label="Hapus checklist"><Trash2 size={16}/></button></div>):<div className="empty-state">Belum ada checklist. Tambahkan persiapan pertama kalian.</div>}</section></div>}
function Notes({notes,onAdd}){return <div className="content"><div className="page-intro"><div><p className="eyebrow">HAL-HAL KECIL YANG BERARTI</p><h3>Catatan pasangan</h3><p>Simpan ide, kesepakatan, dan hal yang ingin kalian ingat.</p></div><button className="primary add-btn" onClick={onAdd}><Plus size={17}/> Tulis catatan</button></div><div className="notes-grid">{notes.map(n=><article className="panel note-card" key={n.id}><div className="note-heart">♡</div><h4>{n.title}</h4><p>{n.body}</p></article>)}{!notes.length&&<div className="panel empty-state">Belum ada catatan. Simpan ide pertama kalian di sini.</div>}</div></div>}
function ModalShell({title,children,onClose}){return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><section className="modal"><div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose}><X/></button></div>{children}</section></div>}
function TransactionModal({initial,onClose,onSave}){
  const [kind,setKind]=useState(initial.kind||'deposit'),[amount,setAmount]=useState(initial.amount||''),[description,setDescription]=useState(initial.description||''),[contributor,setContributor]=useState(initial.contributor||''),[category,setCategory]=useState(initial.category||'');
  return <ModalShell title={initial.id?'Edit transaksi':'Tambah transaksi'} onClose={onClose}><form className="stack" onSubmit={e=>{e.preventDefault();onSave({kind,amount,description:description.trim(),contributor:contributor.trim(),category:kind==='expense'?category:''})}}><div className="segmented"><button type="button" className={kind==='deposit'?'selected':''} onClick={()=>setKind('deposit')}>Setoran</button><button type="button" className={kind==='expense'?'selected':''} onClick={()=>setKind('expense')}>Pengeluaran</button></div><label>Nominal (IDR)<input type="number" min="1" step="1" required value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Contoh: 500000"/></label><label>Keterangan<input required value={description} onChange={e=>setDescription(e.target.value)} placeholder="Contoh: Setoran tabungan bulan ini"/></label><label>Atas nama<input value={contributor} onChange={e=>setContributor(e.target.value)} list="partners" placeholder="Aldi, Mia, atau Bersama"/><datalist id="partners"><option value="Aldi"/><option value="Mia"/><option value="Bersama"/></datalist></label>{kind==='expense'&&<label>Kategori<select value={category} onChange={e=>setCategory(e.target.value)} required><option value="">Pilih kategori</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>}<div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Batal</button><button className="primary">Simpan transaksi</button></div></form></ModalShell>}
function NoteModal({onClose,onSave}){const [title,setTitle]=useState(''),[body,setBody]=useState('');return <ModalShell title="Catatan baru" onClose={onClose}><form className="stack" onSubmit={e=>{e.preventDefault();onSave(title.trim(),body.trim())}}><label>Judul<input required value={title} onChange={e=>setTitle(e.target.value)} placeholder="Contoh: Ide dekorasi"/></label><label>Isi catatan<textarea required rows="5" value={body} onChange={e=>setBody(e.target.value)} placeholder="Tulis ide atau kesepakatan kalian…"/></label><div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Batal</button><button className="primary">Simpan catatan</button></div></form></ModalShell>}
function TargetModal({current,onClose,onSave}){const [amount,setAmount]=useState(current?String(current):'');return <ModalShell title="Target dana pernikahan" onClose={onClose}><form className="stack" onSubmit={e=>{e.preventDefault();onSave(amount)}}><p className="muted">Tentukan total dana yang ingin kalian kumpulkan bersama.</p><label>Target dana (IDR)<input type="number" min="1" step="1" required value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Contoh: 100000000"/></label><div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Batal</button><button className="primary">Simpan target</button></div></form></ModalShell>}

createRoot(document.getElementById('root')).render(<App/>);


