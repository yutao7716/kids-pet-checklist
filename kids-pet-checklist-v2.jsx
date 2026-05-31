import { useState, useEffect, useCallback, useRef } from "react";

// ─── 定数 ────────────────────────────────────────────────────────────────────
const DAY_NAMES = ["日", "月", "火", "水", "木", "金", "土"];
const DAY_KEYS  = ["sun","mon","tue","wed","thu","fri","sat"];

const DEFAULT_TASKS = {
  morning: [
    { id:"m1", emoji:"👟", label:"上靴を入れる",   days:["mon","tue","wed","thu","fri"] },
    { id:"m2", emoji:"🍱", label:"お弁当を入れる", days:["mon","tue","wed","thu","fri"] },
    { id:"m3", emoji:"📓", label:"ナフキンを入れる",days:["mon","tue","wed","thu","fri"] },
    { id:"m4", emoji:"📒", label:"連絡帳を確認",   days:["mon","tue","wed","thu","fri"] },
    { id:"m5", emoji:"🖊️", label:"筆箱を確認",     days:["mon","tue","wed","thu","fri","sat"] },
  ],
  evening: [
    { id:"e1", emoji:"📚", label:"ドリルをやる",   days:["mon","tue","wed","thu","fri"] },
    { id:"e2", emoji:"📖", label:"読書（15分）",   days:["mon","tue","wed","thu","fri","sat","sun"] },
    { id:"e3", emoji:"🎒", label:"明日の準備",     days:["mon","tue","wed","thu","fri"] },
    { id:"e4", emoji:"🧼", label:"手洗いうがい",   days:["mon","tue","wed","thu","fri","sat","sun"] },
    { id:"e5", emoji:"🦷", label:"歯みがき",       days:["mon","tue","wed","thu","fri","sat","sun"] },
  ],
};

const GACHA_FOODS = [
  { id:"f1", emoji:"🍎", name:"りんご",     points:10, rarity:"normal",  color:"#FF6B6B" },
  { id:"f2", emoji:"🥕", name:"にんじん",   points:10, rarity:"normal",  color:"#FF9F43" },
  { id:"f3", emoji:"🍙", name:"おにぎり",   points:15, rarity:"normal",  color:"#C8D6E5" },
  { id:"f4", emoji:"🍖", name:"お肉",       points:25, rarity:"rare",    color:"#EE5A24" },
  { id:"f5", emoji:"🐟", name:"おさかな",   points:25, rarity:"rare",    color:"#0984E3" },
  { id:"f6", emoji:"🍰", name:"ケーキ",     points:40, rarity:"super",   color:"#FD79A8" },
  { id:"f7", emoji:"🌟", name:"ほしのえさ", points:60, rarity:"legend",  color:"#FDCB6E" },
];
const RARITY_LABEL = { normal:"ふつう", rare:"レア", super:"スーパー", legend:"レジェンド" };
const RARITY_COLOR = { normal:"#A0AEC0", rare:"#4ECDC4", super:"#FD79A8", legend:"#FDCB6E" };

function rollGacha() {
  const r = Math.random();
  if (r < 0.03) return GACHA_FOODS[6];
  if (r < 0.10) return GACHA_FOODS[5];
  if (r < 0.30) return GACHA_FOODS[Math.random() < 0.5 ? 3 : 4];
  return GACHA_FOODS[Math.floor(Math.random() * 3)];
}

// ─── LocalStorage ユーティリティ ──────────────────────────────────────────────
const STORAGE_KEY = "kids_checklist_v2";
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function saveState(s) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch {}
}

// ─── 日付ユーティリティ ────────────────────────────────────────────────────────
function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
function todayDayKey() { return DAY_KEYS[new Date().getDay()]; }
function getMonthDays(year, month) {
  const days = [];
  const first = new Date(year, month, 1);
  const last  = new Date(year, month+1, 0);
  // 先頭の空白
  for (let i = 0; i < first.getDay(); i++) days.push(null);
  for (let d = 1; d <= last.getDate(); d++) {
    const key = `${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    days.push({ d, key });
  }
  return days;
}

// ─── 初期ステート ─────────────────────────────────────────────────────────────
function buildInitialState() {
  const saved = loadState();
  const today = todayKey();
  const base = {
    petName: "ふわちゃん",
    petIcon: "🐱",
    love: 60,
    gachaTickets: 3,
    inventory: [],
    tasks: DEFAULT_TASKS,
    // { "2025-06-01": { morning: true, evening: true } }
    calendar: {},
    // { "2025-06-01": { m1: true, ... } }
    checked: {},
    lastDate: today,
    totalComplete: 0,
  };
  if (!saved) return base;
  // 日付が変わっていたらチェックをリセット
  const state = { ...base, ...saved };
  if (state.lastDate !== today) {
    state.checked = {};
    state.lastDate = today;
  }
  return state;
}

// ─── PetSVG ──────────────────────────────────────────────────────────────────
function PetSVG({ love, isHappy, isSad }) {
  const bodyColor = love < 30 ? "#BDC3C7" : love < 60 ? "#FFEAA7" : "#FDCB6E";
  const cheekColor = love < 30 ? "transparent" : love < 60 ? "#FFB8B8" : "#FF7675";
  const eyeY = isHappy ? 38 : isSad ? 42 : 40;
  const mouthPath = isHappy ? "M 34 52 Q 40 60 46 52" : isSad ? "M 34 56 Q 40 50 46 56" : "M 34 54 Q 40 56 46 54";
  return (
    <svg viewBox="0 0 80 80" width="130" height="130" style={{ filter:"drop-shadow(0 8px 24px rgba(0,0,0,0.15))" }}>
      <ellipse cx="40" cy="55" rx="22" ry="18" fill={bodyColor}/>
      <circle cx="40" cy="36" r="22" fill={bodyColor}/>
      <ellipse cx="22" cy="18" rx="7" ry="10" fill={bodyColor}/>
      <ellipse cx="58" cy="18" rx="7" ry="10" fill={bodyColor}/>
      <ellipse cx="22" cy="18" rx="4" ry="7" fill="#FFB8D1" opacity="0.8"/>
      <ellipse cx="58" cy="18" rx="4" ry="7" fill="#FFB8D1" opacity="0.8"/>
      <ellipse cx="33" cy={eyeY} rx="4" ry={isHappy?3:4} fill="#2D3436"/>
      <ellipse cx="47" cy={eyeY} rx="4" ry={isHappy?3:4} fill="#2D3436"/>
      <circle cx="34.5" cy={eyeY-1} r="1.5" fill="white"/>
      <circle cx="48.5" cy={eyeY-1} r="1.5" fill="white"/>
      <ellipse cx="28" cy="48" rx="6" ry="4" fill={cheekColor} opacity="0.6"/>
      <ellipse cx="52" cy="48" rx="6" ry="4" fill={cheekColor} opacity="0.6"/>
      <path d={mouthPath} stroke="#2D3436" strokeWidth="2" fill="none" strokeLinecap="round"/>
      {isSad && (<><ellipse cx="28" cy="52" rx="2" ry="3" fill="#74B9FF" opacity="0.8"/><ellipse cx="52" cy="52" rx="2" ry="3" fill="#74B9FF" opacity="0.8"/></>)}
      {isHappy && (<><text x="6" y="22" fontSize="12">✨</text><text x="57" y="14" fontSize="9">⭐</text></>)}
    </svg>
  );
}

function LoveGauge({ love }) {
  const hearts = [];
  const full = Math.floor(love / 20);
  const partial = (love % 20) / 20;
  for (let i = 0; i < 5; i++) {
    hearts.push(i < full ? "❤️" : (i === full && partial > 0.4) ? "🧡" : "🤍");
  }
  return (
    <div style={{ display:"flex", gap:4, justifyContent:"center", fontSize:24 }}>
      {hearts.map((h,i)=><span key={i} style={{ transition:"transform 0.3s", transform:h==="❤️"?"scale(1.15)":"scale(1)" }}>{h}</span>)}
    </div>
  );
}

// ─── ガチャモーダル ────────────────────────────────────────────────────────────
function GachaModal({ result, onFeed, onKeep }) {
  const rc = RARITY_COLOR[result.rarity];
  return (
    <div style={{ position:"fixed",inset:0,zIndex:200,background:"rgba(0,0,0,0.65)",display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(6px)" }}>
      <div style={{ background:"white",borderRadius:28,padding:"32px 28px",textAlign:"center",maxWidth:300,width:"90%",border:`4px solid ${rc}`,boxShadow:`0 0 50px ${rc}88`,animation:"popIn 0.4s cubic-bezier(0.34,1.56,0.64,1)" }}>
        <div style={{ fontSize:11,fontWeight:800,color:rc,letterSpacing:2,marginBottom:8 }}>★ {RARITY_LABEL[result.rarity].toUpperCase()} ★</div>
        <div style={{ fontSize:76,margin:"12px 0",display:"block",animation:"bounce 0.5s ease infinite alternate" }}>{result.emoji}</div>
        <div style={{ fontSize:22,fontWeight:900,color:"#2D3436",marginBottom:4 }}>{result.name}</div>
        <div style={{ fontSize:14,color:"#636E72",marginBottom:24 }}>あげると <strong style={{color:rc}}>+{result.points}pt</strong> もらえるよ！</div>
        <div style={{ display:"flex",gap:10 }}>
          <button onClick={onFeed} style={{ flex:1,padding:"14px",borderRadius:14,border:"none",background:`linear-gradient(135deg,${rc},${rc}BB)`,color:"white",fontWeight:800,fontSize:15,cursor:"pointer",fontFamily:"inherit" }}>🐾 あげる！</button>
          <button onClick={onKeep} style={{ flex:1,padding:"14px",borderRadius:14,border:"2px solid #DFE6E9",background:"white",color:"#636E72",fontWeight:700,fontSize:15,cursor:"pointer",fontFamily:"inherit" }}>もつ</button>
        </div>
      </div>
    </div>
  );
}

// ─── 達成カレンダー ────────────────────────────────────────────────────────────
function CalendarView({ calendar }) {
  const today = new Date();
  const [viewYear, setViewYear]   = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const days = getMonthDays(viewYear, viewMonth);
  const todayK = todayKey();

  const prevMonth = () => { if (viewMonth===0){setViewYear(y=>y-1);setViewMonth(11);}else setViewMonth(m=>m-1); };
  const nextMonth = () => { if (viewMonth===11){setViewYear(y=>y+1);setViewMonth(0);}else setViewMonth(m=>m+1); };

  const getDotColor = (key) => {
    const d = calendar[key];
    if (!d) return null;
    if (d.morning && d.evening) return "#55EFC4";
    if (d.morning || d.evening) return "#FDCB6E";
    return null;
  };

  return (
    <div style={{ background:"white",borderRadius:24,padding:"20px 16px",boxShadow:"0 4px 20px rgba(0,0,0,0.07)" }}>
      {/* ナビ */}
      <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16 }}>
        <button onClick={prevMonth} style={{ width:36,height:36,borderRadius:99,border:"none",background:"#F3F4F6",fontSize:18,cursor:"pointer" }}>‹</button>
        <span style={{ fontWeight:800,fontSize:16,color:"#2D3436" }}>{viewYear}年 {viewMonth+1}月</span>
        <button onClick={nextMonth} style={{ width:36,height:36,borderRadius:99,border:"none",background:"#F3F4F6",fontSize:18,cursor:"pointer" }}>›</button>
      </div>
      {/* 曜日ヘッダ */}
      <div style={{ display:"grid",gridTemplateColumns:"repeat(7,1fr)",marginBottom:6 }}>
        {DAY_NAMES.map((d,i)=>(
          <div key={d} style={{ textAlign:"center",fontSize:11,fontWeight:700,color:i===0?"#FF6B6B":i===6?"#4ECDC4":"#A0AEC0",paddingBottom:4 }}>{d}</div>
        ))}
      </div>
      {/* 日付グリッド */}
      <div style={{ display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:4 }}>
        {days.map((day,i)=>{
          if (!day) return <div key={`e${i}`}/>;
          const isToday = day.key === todayK;
          const dot = getDotColor(day.key);
          return (
            <div key={day.key} style={{ aspectRatio:"1",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",borderRadius:12,background:isToday?"#667EEA22":"transparent",border:isToday?"2px solid #667EEA":"2px solid transparent",position:"relative" }}>
              <span style={{ fontSize:13,fontWeight:isToday?900:500,color:isToday?"#667EEA":"#374151" }}>{day.d}</span>
              {dot && <div style={{ width:6,height:6,borderRadius:99,background:dot,marginTop:1 }}/>}
            </div>
          );
        })}
      </div>
      {/* 凡例 */}
      <div style={{ display:"flex",gap:16,justifyContent:"center",marginTop:14,fontSize:12,color:"#636E72" }}>
        <span><span style={{ display:"inline-block",width:8,height:8,borderRadius:99,background:"#55EFC4",marginRight:4,verticalAlign:"middle" }}/>朝＆夜</span>
        <span><span style={{ display:"inline-block",width:8,height:8,borderRadius:99,background:"#FDCB6E",marginRight:4,verticalAlign:"middle" }}/>どちらか</span>
      </div>
    </div>
  );
}

// ─── タスク編集モーダル ────────────────────────────────────────────────────────
function TaskEditModal({ tasks, scene, onSave, onClose }) {
  const [localTasks, setLocalTasks] = useState(tasks[scene].map(t=>({...t,days:[...t.days]})));
  const [newEmoji,   setNewEmoji]   = useState("📝");
  const [newLabel,   setNewLabel]   = useState("");
  const [editingId,  setEditingId]  = useState(null);

  const toggleDay = (taskId, day) => {
    setLocalTasks(ts => ts.map(t => t.id !== taskId ? t : {
      ...t,
      days: t.days.includes(day) ? t.days.filter(d=>d!==day) : [...t.days, day]
    }));
  };
  const deleteTask = (id) => setLocalTasks(ts => ts.filter(t=>t.id!==id));
  const addTask = () => {
    if (!newLabel.trim()) return;
    const id = `custom_${Date.now()}`;
    setLocalTasks(ts => [...ts, { id, emoji:newEmoji, label:newLabel.trim(), days:["mon","tue","wed","thu","fri"] }]);
    setNewLabel("");
  };

  return (
    <div style={{ position:"fixed",inset:0,zIndex:300,background:"rgba(0,0,0,0.5)",display:"flex",alignItems:"flex-end",backdropFilter:"blur(4px)" }}>
      <div style={{ background:"white",borderRadius:"28px 28px 0 0",padding:"24px 20px 40px",width:"100%",maxHeight:"85vh",overflowY:"auto" }}>
        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20 }}>
          <h2 style={{ margin:0,fontSize:18,fontWeight:900 }}>📋 タスクをへんしゅう</h2>
          <button onClick={onClose} style={{ width:36,height:36,borderRadius:99,border:"none",background:"#F3F4F6",fontSize:20,cursor:"pointer" }}>✕</button>
        </div>

        {/* タスク一覧 */}
        {localTasks.map(task=>(
          <div key={task.id} style={{ background:"#F8F9FA",borderRadius:16,padding:"14px",marginBottom:10 }}>
            <div style={{ display:"flex",alignItems:"center",gap:10,marginBottom:10 }}>
              <span style={{ fontSize:22 }}>{task.emoji}</span>
              <span style={{ flex:1,fontWeight:700,fontSize:15 }}>{task.label}</span>
              <button onClick={()=>deleteTask(task.id)} style={{ width:28,height:28,borderRadius:99,border:"none",background:"#FF6B6B22",color:"#FF6B6B",fontSize:14,cursor:"pointer",fontWeight:800 }}>✕</button>
            </div>
            {/* 曜日トグル */}
            <div style={{ display:"flex",gap:6 }}>
              {DAY_KEYS.map((dk,i)=>(
                <button key={dk} onClick={()=>toggleDay(task.id,dk)} style={{
                  width:32,height:32,borderRadius:99,border:"none",fontWeight:700,fontSize:12,cursor:"pointer",fontFamily:"inherit",
                  background: task.days.includes(dk)?(i===0?"#FF6B6B":i===6?"#4ECDC4":"#667EEA"):"#E5E7EB",
                  color: task.days.includes(dk)?"white":"#9CA3AF",
                  transition:"all 0.15s",
                }}>{DAY_NAMES[i]}</button>
              ))}
            </div>
          </div>
        ))}

        {/* 新規タスク追加 */}
        <div style={{ background:"#F0FDF4",borderRadius:16,padding:"14px",border:"2px dashed #55EFC4",marginTop:16 }}>
          <div style={{ fontWeight:700,fontSize:13,color:"#065F46",marginBottom:10 }}>＋ あたらしいタスク</div>
          <div style={{ display:"flex",gap:8,marginBottom:10 }}>
            <input value={newEmoji} onChange={e=>setNewEmoji(e.target.value)} style={{ width:52,textAlign:"center",fontSize:20,borderRadius:10,border:"2px solid #D1FAE5",padding:"8px 4px",background:"white" }}/>
            <input value={newLabel} onChange={e=>setNewLabel(e.target.value)} placeholder="タスクのなまえ" style={{ flex:1,borderRadius:10,border:"2px solid #D1FAE5",padding:"8px 12px",fontSize:14,fontFamily:"inherit",background:"white" }}/>
          </div>
          <button onClick={addTask} style={{ width:"100%",padding:"10px",borderRadius:12,border:"none",background:"#55EFC4",color:"white",fontWeight:800,fontSize:14,cursor:"pointer",fontFamily:"inherit" }}>追加する</button>
        </div>

        <button onClick={()=>onSave(localTasks)} style={{ width:"100%",marginTop:20,padding:"16px",borderRadius:18,border:"none",background:"linear-gradient(135deg,#667EEA,#764BA2)",color:"white",fontWeight:900,fontSize:16,cursor:"pointer",fontFamily:"inherit" }}>
          💾 保存する
        </button>
      </div>
    </div>
  );
}

// ─── ペット名前編集モーダル ────────────────────────────────────────────────────
function PetNameModal({ currentName, currentIcon, onSave, onClose }) {
  const [name, setName] = useState(currentName);
  const PETS = ["🐱","🐶","🐰","🐻","🦊","🐸","🐼","🐨"];
  const [petIcon, setPetIcon] = useState(currentIcon || "🐱");
  return (
    <div style={{ position:"fixed",inset:0,zIndex:300,background:"rgba(0,0,0,0.5)",display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(4px)" }}>
      <div style={{ background:"white",borderRadius:28,padding:"28px 24px",width:"88%",maxWidth:320,textAlign:"center",animation:"popIn 0.3s ease" }}>
        <div style={{ fontSize:48,marginBottom:8 }}>{petIcon}</div>
        <h2 style={{ margin:"0 0 20px",fontSize:18,fontWeight:900 }}>ペットのなまえ</h2>
        {/* アイコン選択 */}
        <div style={{ display:"flex",gap:8,justifyContent:"center",marginBottom:20,flexWrap:"wrap" }}>
          {PETS.map(p=>(
            <button key={p} onClick={()=>setPetIcon(p)} style={{ width:44,height:44,borderRadius:12,border:petIcon===p?"3px solid #667EEA":"2px solid #E5E7EB",background:petIcon===p?"#EEF2FF":"white",fontSize:22,cursor:"pointer" }}>{p}</button>
          ))}
        </div>
        <input value={name} onChange={e=>setName(e.target.value)} maxLength={10} placeholder="なまえをいれてね"
          style={{ width:"100%",boxSizing:"border-box",padding:"12px 16px",borderRadius:14,border:"2px solid #E5E7EB",fontSize:18,textAlign:"center",fontFamily:"inherit",marginBottom:20 }}/>
        <div style={{ display:"flex",gap:10 }}>
          <button onClick={onClose} style={{ flex:1,padding:"12px",borderRadius:14,border:"2px solid #E5E7EB",background:"white",color:"#636E72",fontWeight:700,fontSize:15,cursor:"pointer",fontFamily:"inherit" }}>キャンセル</button>
          <button onClick={()=>onSave(name||"ふわちゃん", petIcon)} style={{ flex:1,padding:"12px",borderRadius:14,border:"none",background:"linear-gradient(135deg,#667EEA,#764BA2)",color:"white",fontWeight:800,fontSize:15,cursor:"pointer",fontFamily:"inherit" }}>きめる！</button>
        </div>
      </div>
    </div>
  );
}

// ─── メインアプリ ─────────────────────────────────────────────────────────────
export default function App() {
  const [state, setState] = useState(buildInitialState);
  const [scene, setScene]           = useState("morning");
  const [subScene, setSubScene]     = useState(null); // "calendar" | "edit"
  const [gachaResult, setGachaResult] = useState(null);
  const [particles, setParticles]   = useState([]);
  const [feedAnim, setFeedAnim]     = useState(false);
  const [petMood, setPetMood]       = useState("normal");
  const [showPetName, setShowPetName] = useState(false);
  const loveDecayRef = useRef(null);

  // ステート変更時にLocalStorageへ保存
  useEffect(() => { saveState(state); }, [state]);

  // 愛情度の時間減少（60秒ごと -1pt）
  useEffect(() => {
    loveDecayRef.current = setInterval(() => {
      setState(s => {
        const next = Math.max(0, s.love - 1);
        if (next < 30) setPetMood("sad");
        return { ...s, love: next };
      });
    }, 60000);
    return () => clearInterval(loveDecayRef.current);
  }, []);

  // 今日の曜日に合うタスクを取得（scene=petのときはmorningを参照しない）
  const dayKey = todayDayKey();
  const activeScene = scene === "pet" ? "morning" : scene;
  const tasks = (state.tasks[activeScene] || []).filter(t => t.days.includes(dayKey));
  const todayChecked = state.checked[todayKey()] || {};
  const completedCount = tasks.filter(t => todayChecked[t.id]).length;
  const allDone = tasks.length > 0 && completedCount === tasks.length;

  // チェックトグル
  const toggleTask = (id) => {
    const today = todayKey();
    const wasChecked = !!(state.checked[today]?.[id]);
    setState(s => {
      const prevChecked = s.checked[today] || {};
      const newTodayChecked = { ...prevChecked, [id]: !wasChecked };
      // 全完了判定
      const newDone = tasks.filter(t=>newTodayChecked[t.id]).length === tasks.length && tasks.length > 0;
      const prevDone = tasks.filter(t=>prevChecked[t.id]).length === tasks.length && tasks.length > 0;

      // カレンダー更新
      const prevCal = s.calendar[today] || {};
      const newCal  = { ...s.calendar, [today]: { ...prevCal, [scene]: newDone } };

      let tickets = s.gachaTickets;
      if (!wasChecked) tickets += 1;
      if (!prevDone && newDone) { tickets += 2; burst(); }

      return { ...s, checked:{ ...s.checked, [today]:newTodayChecked }, calendar:newCal, gachaTickets:tickets };
    });
  };

  // 紙吹雪
  const burst = () => {
    const p = Array.from({length:18},(_,i)=>({ id:i, emoji:["🎉","⭐","🌟","💛","🎈","🍀"][i%6], x:10+Math.random()*80, delay:Math.random()*0.5 }));
    setParticles(p);
    setTimeout(()=>setParticles([]),2200);
  };

  // ガチャ
  const doGacha = () => {
    if (state.gachaTickets < 1) return;
    setState(s=>({...s, gachaTickets:s.gachaTickets-1}));
    setGachaResult(rollGacha());
  };

  const feedPet = (food) => {
    setState(s=>({...s, love:Math.min(100,s.love+food.points)}));
    setFeedAnim(true); setPetMood("happy");
    setTimeout(()=>{ setFeedAnim(false); setPetMood("normal"); },2000);
    setGachaResult(null);
  };
  const keepFood = (food) => {
    setState(s=>({...s, inventory:[...s.inventory, food]}));
    setGachaResult(null);
  };
  const feedFromInventory = (food, idx) => {
    setState(s=>({...s, love:Math.min(100,s.love+food.points), inventory:s.inventory.filter((_,i)=>i!==idx)}));
    setFeedAnim(true); setPetMood("happy");
    setTimeout(()=>{ setFeedAnim(false); setPetMood("normal"); },2000);
  };
  const saveTaskEdit = (newTaskList) => {
    const targetScene = scene === "pet" ? "morning" : scene;
    setState(s=>({...s, tasks:{...s.tasks,[targetScene]:newTaskList}}));
    setSubScene(null);
  };
  const savePetName = (name, icon) => {
    setState(s=>({...s, petName:name, petIcon:icon}));
    setShowPetName(false);
  };

  const loveColor = state.love < 30 ? "#636E72" : state.love < 60 ? "#FDCB6E" : "#FF7675";
  const bgGrad = scene==="morning"
    ? "linear-gradient(160deg,#FFF9E6 0%,#FFE8CC 100%)"
    : scene==="evening"
    ? "linear-gradient(160deg,#E8F4FD 0%,#D5EFF9 100%)"
    : "linear-gradient(160deg,#FFF0F8 0%,#F3E8FF 100%)";

  // 今月の達成日数
  const thisMonth = `${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,"0")}`;
  const achieveDays = Object.keys(state.calendar).filter(k => k.startsWith(thisMonth) && (state.calendar[k].morning || state.calendar[k].evening)).length;

  return (
    <div style={{ fontFamily:"'Hiragino Maru Gothic ProN','Rounded Mplus 1c','Noto Sans JP',sans-serif", background:bgGrad, minHeight:"100vh", maxWidth:430, margin:"0 auto", paddingBottom:100, position:"relative", overflow:"hidden", transition:"background 0.5s" }}>
      <style>{`
        @keyframes popIn { from{transform:scale(0.5);opacity:0} to{transform:scale(1);opacity:1} }
        @keyframes bounce { from{transform:translateY(0) scale(1)} to{transform:translateY(-12px) scale(1.06)} }
        @keyframes fall { 0%{transform:translateY(-20px) rotate(0deg);opacity:1} 100%{transform:translateY(100vh) rotate(360deg);opacity:0} }
        @keyframes feed { 0%{transform:translateY(0) scale(1);opacity:1} 100%{transform:translateY(-90px) scale(0);opacity:0} }
        @keyframes pulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.07)} }
        @keyframes checkBounce { 0%{transform:scale(0)} 60%{transform:scale(1.35)} 100%{transform:scale(1)} }
        @keyframes slideUp { from{opacity:0;transform:translateY(18px)} to{opacity:1;transform:translateY(0)} }
      `}</style>

      {/* 紙吹雪 */}
      {particles.map(p=>(
        <div key={p.id} style={{ position:"fixed",left:`${p.x}%`,top:"8%",zIndex:500,fontSize:26,pointerEvents:"none",animation:`fall 2s ${p.delay}s ease-in forwards` }}>{p.emoji}</div>
      ))}

      {/* モーダル群 */}
      {gachaResult && <GachaModal result={gachaResult} onFeed={()=>feedPet(gachaResult)} onKeep={()=>keepFood(gachaResult)}/>}
      {subScene==="edit" && <TaskEditModal tasks={state.tasks} scene={scene==="pet"?"morning":scene} onSave={saveTaskEdit} onClose={()=>setSubScene(null)}/>}
      {showPetName && <PetNameModal currentName={state.petName} currentIcon={state.petIcon} onSave={savePetName} onClose={()=>setShowPetName(false)}/>}

      {/* ─── ヘッダー ─── */}
      <div style={{ padding:"22px 20px 0", display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
        <div>
          <div style={{ fontSize:11,color:"#A0AEC0",fontWeight:700,letterSpacing:1 }}>
            {new Date().getMonth()+1}月{new Date().getDate()}日（{DAY_NAMES[new Date().getDay()]}）
          </div>
          <div style={{ fontSize:20,fontWeight:900,color:"#2D3436" }}>
            {scene==="morning"?"🌅 朝のチェック":scene==="evening"?"🌙 夜のチェック":`${state.petIcon} ${state.petName}`}
          </div>
        </div>
        <div style={{ display:"flex",gap:8,alignItems:"center" }}>
          {/* 今月達成バッジ */}
          <div style={{ background:"white",borderRadius:14,padding:"6px 12px",boxShadow:"0 4px 12px rgba(0,0,0,0.08)",textAlign:"center" }}>
            <div style={{ fontSize:10,color:"#A0AEC0",fontWeight:600 }}>今月</div>
            <div style={{ fontSize:16,fontWeight:900,color:"#667EEA" }}>{achieveDays}日</div>
          </div>
          {/* チケット */}
          <div style={{ background:"white",borderRadius:14,padding:"6px 12px",boxShadow:"0 4px 12px rgba(0,0,0,0.08)",textAlign:"center" }}>
            <div style={{ fontSize:10,color:"#A0AEC0",fontWeight:600 }}>ガチャ</div>
            <div style={{ fontSize:16,fontWeight:900,color:"#FD79A8" }}>🎰{state.gachaTickets}</div>
          </div>
        </div>
      </div>

      {/* ─── タブ ─── */}
      <div style={{ display:"flex",margin:"14px 20px 0",background:"rgba(255,255,255,0.6)",borderRadius:18,padding:4 }}>
        {[{key:"morning",label:"🌅 あさ"},{key:"evening",label:"🌙 よる"},{key:"pet",label:`🐾 ペット`}].map(tab=>(
          <button key={tab.key} onClick={()=>{setScene(tab.key);setSubScene(null);}} style={{ flex:1,padding:"11px 0",borderRadius:14,border:"none",background:scene===tab.key?"white":"transparent",fontWeight:scene===tab.key?800:600,color:scene===tab.key?"#2D3436":"#A0AEC0",fontSize:13,cursor:"pointer",fontFamily:"inherit",boxShadow:scene===tab.key?"0 2px 10px rgba(0,0,0,0.1)":"none",transition:"all 0.2s" }}>
            {tab.label}
          </button>
        ))}
      </div>

      {/* ─── チェックリスト画面 ─── */}
      {(scene==="morning"||scene==="evening") && (
        <div style={{ padding:"16px 20px 0",animation:"slideUp 0.3s ease" }}>
          {/* 進捗バー */}
          <div style={{ marginBottom:14 }}>
            <div style={{ display:"flex",justifyContent:"space-between",marginBottom:5 }}>
              <span style={{ fontSize:12,color:"#636E72" }}>きょうのできたこと</span>
              <div style={{ display:"flex",gap:8 }}>
                <span style={{ fontSize:12,fontWeight:800,color:"#667EEA" }}>{completedCount}/{tasks.length}</span>
                {/* 編集ボタン */}
                <button onClick={()=>setSubScene("edit")} style={{ fontSize:11,padding:"2px 8px",borderRadius:99,border:"none",background:"#EEF2FF",color:"#667EEA",cursor:"pointer",fontWeight:700,fontFamily:"inherit" }}>✏️ へんしゅう</button>
              </div>
            </div>
            <div style={{ height:10,background:"#F0F0F0",borderRadius:99,overflow:"hidden" }}>
              <div style={{ height:"100%",borderRadius:99,background:scene==="morning"?"linear-gradient(90deg,#FDCB6E,#E17055)":"linear-gradient(90deg,#74B9FF,#0984E3)",width:`${tasks.length?((completedCount/tasks.length)*100):0}%`,transition:"width 0.4s cubic-bezier(0.34,1.56,0.64,1)" }}/>
            </div>
          </div>

          {/* 今日タスクがない場合 */}
          {tasks.length===0 && (
            <div style={{ textAlign:"center",padding:"40px 0",color:"#A0AEC0" }}>
              <div style={{ fontSize:40,marginBottom:12 }}>🎉</div>
              <div style={{ fontWeight:700,fontSize:16 }}>きょうはおやすみだよ！</div>
            </div>
          )}

          {/* タスクリスト */}
          <div style={{ display:"grid",gap:10 }}>
            {tasks.map((task,i)=>{
              const done = !!(todayChecked[task.id]);
              return (
                <button key={task.id} onClick={()=>toggleTask(task.id)} style={{ display:"flex",alignItems:"center",gap:14,padding:"16px 18px",borderRadius:20,background:done?"white":"rgba(255,255,255,0.75)",border:done?"2.5px solid #55EFC4":"2.5px solid transparent",cursor:"pointer",textAlign:"left",width:"100%",boxShadow:done?"0 4px 16px rgba(85,239,196,0.2)":"0 2px 8px rgba(0,0,0,0.06)",transition:"all 0.25s",fontFamily:"inherit",animation:`slideUp 0.3s ${i*0.05}s both` }}>
                  <span style={{ fontSize:28,flexShrink:0 }}>{task.emoji}</span>
                  <span style={{ flex:1,fontSize:16,fontWeight:700,color:done?"#00B894":"#2D3436",textDecoration:done?"line-through":"none",transition:"all 0.25s" }}>{task.label}</span>
                  <div style={{ width:34,height:34,borderRadius:99,flexShrink:0,background:done?"#55EFC4":"#F0F0F0",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,transition:"all 0.25s",animation:done?"checkBounce 0.4s ease":"none" }}>
                    {done?"✓":""}
                  </div>
                </button>
              );
            })}
          </div>

          {/* 全完了 */}
          {allDone && (
            <div style={{ marginTop:20,background:"linear-gradient(135deg,#55EFC4,#00CEC9)",borderRadius:22,padding:"20px",textAlign:"center",color:"white",animation:"popIn 0.5s cubic-bezier(0.34,1.56,0.64,1)" }}>
              <div style={{ fontSize:38,marginBottom:8 }}>🎉</div>
              <div style={{ fontSize:18,fontWeight:900 }}>ぜんぶできた！</div>
              <div style={{ fontSize:13,opacity:0.9,marginTop:4 }}>ガチャチケット +2まい ゲット！</div>
            </div>
          )}

          {/* 達成カレンダー */}
          <div style={{ marginTop:20 }}>
            <button onClick={()=>setSubScene(subScene==="calendar"?null:"calendar")} style={{ width:"100%",padding:"14px",borderRadius:18,border:"none",background:"white",color:"#667EEA",fontWeight:800,fontSize:15,cursor:"pointer",fontFamily:"inherit",boxShadow:"0 4px 16px rgba(0,0,0,0.07)",marginBottom:subScene==="calendar"?12:0 }}>
              📊 {subScene==="calendar"?"カレンダーをとじる":"達成カレンダーをみる"}
            </button>
            {subScene==="calendar" && <CalendarView calendar={state.calendar}/>}
          </div>

          {/* ガチャボタン */}
          <button onClick={doGacha} disabled={state.gachaTickets<1} style={{ width:"100%",marginTop:14,padding:"18px",borderRadius:20,border:"none",background:state.gachaTickets>0?"linear-gradient(135deg,#FD79A8,#E84393)":"#DFE6E9",color:"white",fontWeight:900,fontSize:18,cursor:state.gachaTickets>0?"pointer":"not-allowed",fontFamily:"inherit",boxShadow:state.gachaTickets>0?"0 6px 20px rgba(253,121,168,0.4)":"none",animation:state.gachaTickets>0?"pulse 2s ease infinite":"none",transition:"all 0.3s" }}>
            🎰 ガチャをまわす！（{state.gachaTickets}まい）
          </button>
        </div>
      )}

      {/* ─── ペット画面 ─── */}
      {scene==="pet" && (
        <div style={{ padding:"16px 20px 0",animation:"slideUp 0.3s ease" }}>
          {/* ペットカード */}
          <div style={{ background:"white",borderRadius:28,padding:"24px 20px",textAlign:"center",boxShadow:"0 8px 32px rgba(0,0,0,0.08)",marginBottom:14,position:"relative",overflow:"hidden" }}>
            <div style={{ position:"absolute",top:0,left:0,right:0,height:6,background:`linear-gradient(90deg,${loveColor},${loveColor}88)` }}/>
            {/* ペット名前 + 編集 */}
            <button onClick={()=>setShowPetName(true)} style={{ background:"#F8F9FA",border:"none",borderRadius:20,padding:"6px 16px",cursor:"pointer",fontFamily:"inherit",marginBottom:12,display:"inline-flex",alignItems:"center",gap:6 }}>
              <span style={{ fontSize:20 }}>{state.petIcon}</span>
              <span style={{ fontWeight:800,fontSize:16,color:"#2D3436" }}>{state.petName}</span>
              <span style={{ fontSize:12,color:"#A0AEC0" }}>✏️</span>
            </button>
            {/* ペット */}
            <div style={{ display:"flex",justifyContent:"center",marginBottom:12,animation:feedAnim?"bounce 0.3s ease infinite":"none",position:"relative" }}>
              <PetSVG love={state.love} isHappy={petMood==="happy"} isSad={petMood==="sad"}/>
              {feedAnim && <div style={{ position:"absolute",top:"30%",left:"55%",fontSize:34,animation:"feed 0.9s ease forwards",pointerEvents:"none" }}>🍴</div>}
            </div>
            <LoveGauge love={state.love}/>
            <div style={{ marginTop:8,fontSize:13,color:"#636E72" }}>
              愛情ポイント：<strong style={{ color:loveColor,fontSize:20 }}>{state.love}</strong>/100
            </div>
            <div style={{ marginTop:6,fontSize:13,color:loveColor,fontWeight:700 }}>
              {state.love>=80?"😄 すごくハッピー！":state.love>=50?"🙂 げんきだよ":state.love>=30?"😐 すこしさびしい…":"😢 おなかすいたよ！"}
            </div>
          </div>

          {/* ガチャ */}
          <button onClick={doGacha} disabled={state.gachaTickets<1} style={{ width:"100%",padding:"16px",borderRadius:18,border:"none",background:state.gachaTickets>0?"linear-gradient(135deg,#FD79A8,#E84393)":"#DFE6E9",color:"white",fontWeight:900,fontSize:16,cursor:state.gachaTickets>0?"pointer":"not-allowed",fontFamily:"inherit",marginBottom:14,boxShadow:state.gachaTickets>0?"0 6px 20px rgba(253,121,168,0.35)":"none",animation:state.gachaTickets>0?"pulse 2s ease infinite":"none" }}>
            🎰 ガチャをまわす！（{state.gachaTickets}まい）
          </button>

          {/* インベントリ */}
          <div style={{ background:"white",borderRadius:20,padding:"16px 18px",boxShadow:"0 4px 16px rgba(0,0,0,0.06)",marginBottom:14 }}>
            <div style={{ fontSize:14,fontWeight:800,color:"#2D3436",marginBottom:12 }}>🎒 もっているご飯</div>
            {state.inventory.length===0
              ? <div style={{ textAlign:"center",color:"#A0AEC0",fontSize:13,padding:"14px 0" }}>ガチャでご飯をゲットしよう！</div>
              : <div style={{ display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8 }}>
                  {state.inventory.map((food,idx)=>(
                    <button key={idx} onClick={()=>feedFromInventory(food,idx)} style={{ padding:"10px 6px",borderRadius:14,border:`2px solid ${RARITY_COLOR[food.rarity]}33`,background:`${RARITY_COLOR[food.rarity]}11`,cursor:"pointer",textAlign:"center",fontFamily:"inherit",transition:"transform 0.15s" }}
                      onMouseDown={e=>e.currentTarget.style.transform="scale(0.92)"}
                      onMouseUp={e=>e.currentTarget.style.transform="scale(1)"}>
                      <div style={{ fontSize:26 }}>{food.emoji}</div>
                      <div style={{ fontSize:9,color:"#636E72",marginTop:3 }}>{food.name}</div>
                      <div style={{ fontSize:9,color:RARITY_COLOR[food.rarity],fontWeight:700 }}>+{food.points}</div>
                    </button>
                  ))}
                </div>
            }
          </div>

          {/* 達成カレンダー（ペットタブ） */}
          <CalendarView calendar={state.calendar}/>
        </div>
      )}

      <div style={{ height:24 }}/>
    </div>
  );
}
