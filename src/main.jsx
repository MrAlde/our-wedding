import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { writeBatch, setDoc, addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import { auth, db, firebaseConfigured } from './firebase';
import { Heart, LayoutDashboard, Wallet, ReceiptText, CheckSquare, BookHeart, LogOut, Plus, ArrowDownLeft, ArrowUpRight, CalendarHeart, Menu, X, Trash2, Check, Clock3, Sparkles, ShieldCheck } from 'lucide-react';
import './style.css';

const WEDDING_DATE = '2028-12-03';
const money = n => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(n || 0));
const dateText = d => d ? new Date(`${d}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Belum ditentukan';
const menus = [
  ['dashboard', 'Ringkasan', LayoutDashboard], ['transactions', 'Tabungan', Wallet], ['budget', 'Anggaran', ReceiptText], ['tasks', 'Persiapan', CheckSquare], ['notes', 'Catatan', BookHeart]
];
const categories = ['Tempat & gedung', 'Catering', 'Dekorasi', 'Pakaian', 'Cincin', 'Foto & video', 'Rias & makeup', 'Administrasi', 'Transportasi', 'Lainnya'];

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
  return <main className="login-wrap"><section className="login-card"><div className="brand-mark"><Heart size={25}/></div><p className="eyebrow">RUANG CERITA KITA</p><h1>OUR WEDDING</h1><p className="muted">Satu perjalanan, satu tujuan, menuju hari bahagia.</p><form onSubmit={submit} className="stack"><label>Email<input type="email" value={email} onChange={e=>{setEmail(e.target.value);setMessage('');setError('')}} required placeholder="email@example.com" autoComplete="username"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Masukkan password" autoComplete="current-password"/></label>{error && <p className="error" role="alert">{error}</p>}{message && <p className="success-message" role="status">{message}</p>}<button className="primary" disabled={busy || resetBusy}>{busy ? 'Memeriksa…' : 'Masuk ke OUR WEDDING'}</button><button type="button" className="forgot-btn" onClick={resetPassword} disabled={busy || resetBusy}>{resetBusy ? 'Mengirim tautan…' : 'Lupa Password?'}</button></form><p className="tiny"><ShieldCheck size={14}/> Ruang pribadi yang hanya dapat diakses akun yang diizinkan.</p></section></main>;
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
  const balance = deposits-expenses; const target = Number(budgets.find(b=>b.id==='wedding-target')?.amount || 0); const progress = target ? Math.max(0, Math.min(100, Math.round(balance/target*100))) : 0;
  const remainingDays = Math.max(0, Math.ceil((new Date(`${WEDDING_DATE}T00:00:00`).getTime()-new Date().setHours(0,0,0,0))/86400000));
  const showNotice = msg => { setNotice(msg); setTimeout(()=>setNotice(''),2800); };
  async function addTransaction(data) { const batch=writeBatch(db); batch.set(doc(collection(db,'transactions')), {...data, amount:Number(data.amount), createdAt:serverTimestamp()}); batch.set(doc(collection(db,'activity_logs')),{action:'transaction_added',detail:`${data.kind}: ${data.description}`,amount:Number(data.amount),createdAt:serverTimestamp()}); await batch.commit(); setModal(''); showNotice('Transaksi berhasil disimpan.'); }
  async function addTask(title) { await addDoc(collection(db,'tasks'),{title,done:false,createdAt:serverTimestamp()}); showNotice('Checklist ditambahkan.'); }
  async function toggleTask(task) { await updateDoc(doc(db,'tasks',task.id),{done:!task.done,updatedAt:serverTimestamp()}); }
  async function removeTask(task) { await deleteDoc(doc(db,'tasks',task.id)); }
  async function addNote(title, body) { await addDoc(collection(db,'notes'),{title,body,createdAt:serverTimestamp()}); setModal(''); showNotice('Catatan disimpan.'); }
  async function saveTarget(amount) { const ref=doc(db,'budgets','wedding-target'); await setDoc(ref,{amount:Number(amount),label:'Target dana pernikahan'},{merge:true}); setModal(''); showNotice('Target dana diperbarui.'); }
  if (!firebaseConfigured) return <SetupNotice/>;
  if (!authReady) return <div className="center-state">Menyiapkan ruang OUR WEDDING…</div>;
  if (!user) return <Login/>;
  return <div className="app-shell"><aside className={`sidebar ${mobileOpen?'open':''}`}><div className="side-brand"><div className="brand-mark small"><Heart size={19}/></div><div><b>OUR WEDDING</b><span>Menuju hari bahagia</span></div><button className="icon-btn mobile-close" onClick={()=>setMobileOpen(false)}><X/></button></div><div className="side-label">MENU UTAMA</div><nav>{menus.map(([id,label,Icon])=><button key={id} className={`nav-item ${page===id?'active':''}`} onClick={()=>{setPage(id);setMobileOpen(false)}}><Icon size={18}/>{label}</button>)}</nav><div className="sidebar-bottom"><div className="date-pill"><CalendarHeart size={17}/><div><span>Hari pernikahan</span><b>03 Desember 2028</b></div></div><button className="nav-item logout" onClick={()=>signOut(auth)}><LogOut size={18}/>Keluar</button></div></aside>
  {mobileOpen && <div className="scrim" onClick={()=>setMobileOpen(false)}/>}
  <main className="main-area"><header className="topbar"><button className="icon-btn mobile-menu" onClick={()=>setMobileOpen(true)}><Menu/></button><div><p className="eyebrow">CATATAN PERJALANAN KITA</p><h2>{menus.find(m=>m[0]===page)?.[1] || 'Ringkasan'}</h2></div><div className="top-heart"><Heart size={18}/><span>Our forever starts here</span></div></header>
  {syncError ? <div role="alert">{syncError} <button onClick={()=>location.reload()}>Coba lagi</button> <button onClick={()=>signOut(auth)}>Keluar</button></div> : loading ? <div className="center-state">Memuat data…</div> : <>
  {page==='dashboard' && <Dashboard balance={balance} deposits={deposits} expenses={expenses} target={target} progress={progress} days={remainingDays} tasks={tasks} transactions={transactions} onPage={setPage} onTarget={()=>setModal('target')}/>}
  {page==='transactions' && <Transactions transactions={transactions} onAdd={()=>setModal('transaction')}/>}
  {page==='budget' && <Budget budgets={budgets} transactions={transactions} target={target} onTarget={()=>setModal('target')}/>}
  {page==='tasks' && <Tasks tasks={tasks} onAdd={protect(addTask)} onToggle={protect(toggleTask)} onRemove={protect(removeTask)}/>}
  {page==='notes' && <Notes notes={notes} onAdd={()=>setModal('note')}/>}
  </>}
  <footer>OUR WEDDING <span>•</span> Dibangun dengan cinta, direncanakan bersama.</footer></main>
  {notice && <div className="toast">{notice}</div>}
  {modal==='transaction' && <TransactionModal onClose={()=>setModal('')} onSave={protect(addTransaction)}/>}
  {modal==='note' && <NoteModal onClose={()=>setModal('')} onSave={protect(addNote)}/>}
  {modal==='target' && <TargetModal current={target} onClose={()=>setModal('')} onSave={protect(saveTarget)}/>}
  </div>;
}

function SetupNotice(){return <main className="login-wrap"><section className="login-card setup-card"><div className="brand-mark"><Heart/></div><h1>OUR WEDDING</h1><h2>Konfigurasi Firebase belum lengkap</h2><p className="muted">Salin <b>.env.example</b> menjadi <b>.env.local</b>, lalu isi konfigurasi aplikasi web dari Firebase Console. Panduan lengkap tersedia di README.</p><div className="setup-steps"><span>1. Buat proyek Firebase</span><span>2. Aktifkan Authentication Email/Password dan Firestore</span><span>3. Isi variabel VITE_FIREBASE_*</span><span>4. Terapkan firestore.rules sebelum digunakan</span></div></section></main>}
function Dashboard({balance,deposits,expenses,target,progress,days,tasks,transactions,onPage,onTarget}) {const done=tasks.filter(t=>t.done).length;return <div className="content"><section className="hero"><div className="hero-copy"><p className="eyebrow light">OUR STORY • OUR FUTURE</p><h1>Menuju hari<br/><em>bahagia.</em></h1><p>Setiap langkah kecil hari ini membawa kita lebih dekat ke hari yang kita impikan.</p><div className="hero-date"><CalendarHeart size={17}/> Sabtu, 3 Desember 2028</div></div><div className="countdown"><span>HARI MENUJU PERNIKAHAN</span><strong>{days}</strong><small>hari lagi ♡</small></div><div className="hero-flower">✿</div></section>
  <div className="section-heading"><div><p className="eyebrow">PERJALANAN KITA</p><h3>Ringkasan persiapan</h3></div><span className="live-tag"><i/> Tersinkron</span></div>
  <div className="stat-grid"><Stat label="Tabungan tersedia" value={money(balance)} icon={Wallet} tone="gold"/><Stat label="Total setoran" value={money(deposits)} icon={ArrowDownLeft} tone="green"/><Stat label="Total pengeluaran" value={money(expenses)} icon={ArrowUpRight} tone="rose"/></div>
  <div className="dashboard-grid"><section className="panel savings-panel"><div className="panel-head"><div><p className="eyebrow">IMPIAN BERSAMA</p><h3>Target dana pernikahan</h3></div><button className="text-btn" onClick={onTarget}>Atur target</button></div>{target>0?<><div className="target-amount">{money(balance)} <small>/ {money(target)}</small></div><div className="progress-track"><div style={{width:`${progress}%`}}/></div><div className="progress-foot"><b>{progress}% tercapai</b><span>{money(Math.max(0,target-balance))} lagi</span></div></>:<div className="empty-inline"><p>Belum ada target dana.</p><button className="secondary" onClick={onTarget}>Tentukan target pertama</button></div>}<div className="savings-note"><Sparkles size={17}/> Setoran fleksibel — setiap kontribusi berarti.</div></section>
  <section className="panel checklist-panel"><div className="panel-head"><div><p className="eyebrow">LANGKAH KECIL</p><h3>Persiapan pernikahan</h3></div><button className="text-btn" onClick={()=>onPage('tasks')}>Lihat semua</button></div><div className="task-progress"><b>{done} dari {tasks.length}</b><span>selesai</span></div><div className="progress-track"><div style={{width:`${tasks.length?done/tasks.length*100:0}%`}}/></div>{tasks.slice(0,3).map(t=><div className="mini-task" key={t.id}><span className={t.done?'check-dot done':'check-dot'}>{t.done?'✓':''}</span><span className={t.done?'completed':''}>{t.title}</span></div>)}{!tasks.length&&<p className="muted small-text">Checklist persiapan akan muncul di sini.</p>}</section></div>
  <section className="panel recent-panel"><div className="panel-head"><div><p className="eyebrow">CATATAN TERBARU</p><h3>Aktivitas tabungan</h3></div><button className="text-btn" onClick={()=>onPage('transactions')}>Lihat riwayat</button></div>{transactions.slice(0,4).length?transactions.slice(0,4).map(t=><TransactionRow key={t.id} t={t}/>):<div className="empty-state">Belum ada transaksi. Mulai catat setoran pertama kalian.</div>}</section></div>}
function Stat({label,value,icon:Icon,tone}){return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={19}/></div><span>{label}</span><b>{value}</b></div>}
function TransactionRow({t}){return <div className="transaction-row"><div className={`transaction-icon ${t.kind}`} >{t.kind==='deposit'?<ArrowDownLeft size={18}/>:<ArrowUpRight size={18}/>}</div><div className="transaction-info"><b>{t.description}</b><span>{t.contributor||'Bersama'}{t.category?` • ${t.category}`:''}</span></div><strong className={t.kind==='deposit'?'positive':'negative'}>{t.kind==='deposit'?'+':'−'}{money(t.amount)}</strong></div>}
function Transactions({transactions,onAdd}){return <div className="content"><div className="page-intro"><div><p className="eyebrow">TRANSPARAN & TERCATAT</p><h3>Tabungan bersama</h3><p>Catat setiap setoran dan pengeluaran agar perjalanan dana tetap jelas.</p></div><button className="primary add-btn" onClick={onAdd}><Plus size={17}/> Tambah transaksi</button></div><section className="panel">{transactions.length?transactions.map(t=><TransactionRow key={t.id} t={t}/>):<div className="empty-state">Belum ada transaksi. Tambahkan setoran atau pengeluaran pertama.</div>}</section></div>}
function Budget({budgets,transactions,target,onTarget}){const spends=transactions.filter(t=>t.kind==='expense').reduce((a,t)=>{a[t.category||'Lainnya']=(a[t.category||'Lainnya']||0)+Number(t.amount||0);return a;},{});return <div className="content"><div className="page-intro"><div><p className="eyebrow">RENCANA DANA</p><h3>Anggaran pernikahan</h3><p>Pantau target dana dan pengeluaran berdasarkan kategori.</p></div><button className="primary add-btn" onClick={onTarget}>Atur target dana</button></div><section className="panel budget-total"><span>Target dana keseluruhan</span><b>{target?money(target):'Belum ditentukan'}</b><small>Pengeluaran tercatat: {money(Object.values(spends).reduce((a,b)=>a+b,0))}</small></section><section className="budget-grid">{categories.map(c=><div className="panel budget-card" key={c}><span>{c}</span><b>{money(spends[c]||0)}</b><small>Pengeluaran tercatat</small></div>)}</section></div>}
function Tasks({tasks,onAdd,onToggle,onRemove}){const [title,setTitle]=useState('');return <div className="content"><div className="page-intro"><div><p className="eyebrow">SATU PER SATU KITA SIAPKAN</p><h3>Checklist persiapan</h3><p>Centang setiap hal yang sudah selesai.</p></div></div><form className="add-task" onSubmit={e=>{e.preventDefault();if(title.trim()){onAdd(title.trim()).then(ok=>{if(ok)setTitle(current=>current===title?'':current)})}}}><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Tambahkan persiapan baru…"/><button className="primary"><Plus size={17}/> Tambah</button></form><section className="panel task-list">{tasks.length?tasks.map(t=><div className="task-row" key={t.id}><button className={`task-check ${t.done?'checked':''}`} onClick={()=>onToggle(t)}>{t.done&&<Check size={15}/>}</button><span className={t.done?'completed':''}>{t.title}</span><button className="icon-btn danger" onClick={()=>onRemove(t)} aria-label="Hapus checklist"><Trash2 size={16}/></button></div>):<div className="empty-state">Belum ada checklist. Tambahkan persiapan pertama kalian.</div>}</section></div>}
function Notes({notes,onAdd}){return <div className="content"><div className="page-intro"><div><p className="eyebrow">HAL-HAL KECIL YANG BERARTI</p><h3>Catatan pasangan</h3><p>Simpan ide, kesepakatan, dan hal yang ingin kalian ingat.</p></div><button className="primary add-btn" onClick={onAdd}><Plus size={17}/> Tulis catatan</button></div><div className="notes-grid">{notes.map(n=><article className="panel note-card" key={n.id}><div className="note-heart">♡</div><h4>{n.title}</h4><p>{n.body}</p></article>)}{!notes.length&&<div className="panel empty-state">Belum ada catatan. Simpan ide pertama kalian di sini.</div>}</div></div>}
function ModalShell({title,children,onClose}){return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><section className="modal"><div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose}><X/></button></div>{children}</section></div>}
function TransactionModal({onClose,onSave}){const [kind,setKind]=useState('deposit'),[amount,setAmount]=useState(''),[description,setDescription]=useState(''),[contributor,setContributor]=useState(''),[category,setCategory]=useState('');return <ModalShell title="Tambah transaksi" onClose={onClose}><form className="stack" onSubmit={e=>{e.preventDefault();onSave({kind,amount,description:description.trim(),contributor:contributor.trim(),category:kind==='expense'?category:''})}}><div className="segmented"><button type="button" className={kind==='deposit'?'selected':''} onClick={()=>setKind('deposit')}>Setoran</button><button type="button" className={kind==='expense'?'selected':''} onClick={()=>setKind('expense')}>Pengeluaran</button></div><label>Nominal (IDR)<input type="number" min="1" step="1" required value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Contoh: 500000"/></label><label>Keterangan<input required value={description} onChange={e=>setDescription(e.target.value)} placeholder="Contoh: Setoran tabungan bulan ini"/></label><label>Atas nama<input value={contributor} onChange={e=>setContributor(e.target.value)} placeholder="Nama penyetor / pihak"/></label>{kind==='expense'&&<label>Kategori<select value={category} onChange={e=>setCategory(e.target.value)} required><option value="">Pilih kategori</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>}<div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Batal</button><button className="primary">Simpan transaksi</button></div></form></ModalShell>}
function NoteModal({onClose,onSave}){const [title,setTitle]=useState(''),[body,setBody]=useState('');return <ModalShell title="Catatan baru" onClose={onClose}><form className="stack" onSubmit={e=>{e.preventDefault();onSave(title.trim(),body.trim())}}><label>Judul<input required value={title} onChange={e=>setTitle(e.target.value)} placeholder="Contoh: Ide dekorasi"/></label><label>Isi catatan<textarea required rows="5" value={body} onChange={e=>setBody(e.target.value)} placeholder="Tulis ide atau kesepakatan kalian…"/></label><div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Batal</button><button className="primary">Simpan catatan</button></div></form></ModalShell>}
function TargetModal({current,onClose,onSave}){const [amount,setAmount]=useState(current?String(current):'');return <ModalShell title="Target dana pernikahan" onClose={onClose}><form className="stack" onSubmit={e=>{e.preventDefault();onSave(amount)}}><p className="muted">Tentukan total dana yang ingin kalian kumpulkan bersama.</p><label>Target dana (IDR)<input type="number" min="1" step="1" required value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Contoh: 100000000"/></label><div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Batal</button><button className="primary">Simpan target</button></div></form></ModalShell>}

createRoot(document.getElementById('root')).render(<App/>);
