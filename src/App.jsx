import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import './index.css';

const DEFAULT_SETTINGS = {
  warmup: 10,
  workout: 20,
  rest: 10,
  rounds: 8,
  sets: 3,
  setRest: 30,
  cooldown: 60,
  volume: 3
};

const PHASES = {
  IDLE: 'idle',
  WARMUP: 'warmup',
  WORKOUT: 'workout',
  REST: 'rest',
  SET_REST: 'setRest',
  COOLDOWN: 'cooldown',
  FINISHED: 'finished'
};

const PHASE_NAMES = {
  [PHASES.WARMUP]: 'Warm Up',
  [PHASES.WORKOUT]: 'Workout',
  [PHASES.REST]: 'Rest',
  [PHASES.SET_REST]: 'Set Rest',
  [PHASES.COOLDOWN]: 'Cooldown',
  [PHASES.FINISHED]: 'Finished'
};

const PHASE_COLORS = {
  [PHASES.WARMUP]: '#f39c12',
  [PHASES.WORKOUT]: '#e74c3c',
  [PHASES.REST]: '#2ecc71',
  [PHASES.SET_REST]: '#3498db',
  [PHASES.COOLDOWN]: '#9b59b6',
  [PHASES.FINISHED]: '#ffffff'
};

const formatTime = (seconds) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = n => n.toString().padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
};

const SettingControl = ({ value, onChange, step, isTime }) => {
  const [localValue, setLocalValue] = useState(isTime ? formatTime(value) : value.toString());
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setLocalValue(isTime ? formatTime(value) : value.toString());
    }
  }, [value, isEditing, isTime]);

  const commitChange = () => {
    let newVal = value;
    const str = localValue.trim();
    if (isTime) {
      // Parse "mm:ss" or "hh:mm:ss" or "ss"
      const parts = str.split(':').map(p => parseInt(p, 10));
      if (!parts.some(isNaN)) {
        if (parts.length === 3) newVal = parts[0] * 3600 + parts[1] * 60 + parts[2];
        else if (parts.length === 2) newVal = parts[0] * 60 + parts[1];
        else if (parts.length === 1) newVal = parts[0];
      }
    } else {
      const parsed = parseInt(str, 10);
      if (!isNaN(parsed)) newVal = parsed;
    }
    onChange(Math.max(0, newVal));
    setIsEditing(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.target.blur();
    }
  };

  return (
    <div className="spin-button">
      <button onClick={() => onChange(value - step)} tabIndex="-1">-</button>
      <input 
        className="spin-input"
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        onBlur={commitChange}
        onFocus={(e) => { setIsEditing(true); e.target.select(); }}
        onKeyDown={handleKeyDown}
      />
      <button onClick={() => onChange(value + step)} tabIndex="-1">+</button>
    </div>
  );
};

const VolumeControl = ({ value, onChange }) => {
  return (
    <div className="volume-control">
      {[1, 2, 3, 4, 5].map(v => (
        <button
          key={v}
          onClick={() => onChange(v)}
          className={`volume-btn ${v === value ? 'active' : ''}`}
        >
          {v}
        </button>
      ))}
    </div>
  );
};

// 長さの表示（例: 20s, 1m, 1m30s）
const formatDuration = (seconds) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [h && `${h}h`, m && `${m}m`, s && `${s}s`].filter(Boolean).join('') || '0s';
};

// タイムラインの 1 ブロック
const MenuBlock = ({ phase, sec, note }) => (
  <div className="menu-block" style={{ borderLeftColor: PHASE_COLORS[phase], background: `${PHASE_COLORS[phase]}33` }}>
    <span>
      {PHASE_NAMES[phase]}
      {note && <span className="menu-block-note">{note}</span>}
    </span>
    <span className="menu-block-duration">{formatDuration(sec)}</span>
  </div>
);

// 繰り返しのまとまり（左の括弧線と「× 回数」の見出し）
const MenuGroup = ({ count, unit, sec, children }) => (
  <div className="menu-group">
    <div className="menu-group-header">
      <span>× {count} {unit}</span>
      <span className="menu-block-duration">{formatDuration(sec)}</span>
    </div>
    <div className="menu-group-body">{children}</div>
  </div>
);

// メニューを縦のタイムラインで表示する。ラウンド・セットの繰り返しは 1 つにまとめる
// （流れは handlePhaseTransition と同じ。Rest は各セットの最後のラウンドの後、Set Rest は最後のセットの後には入らない）
const MenuPreview = ({ settings: s }) => {
  const rounds = Math.max(1, s.rounds);
  const sets = Math.max(1, s.sets);
  const hasRest = s.rest > 0 && rounds > 1;
  const hasSetRest = s.setRest > 0 && sets > 1;
  const setSec = rounds * s.workout + (hasRest ? (rounds - 1) * s.rest : 0);
  const setsSec = sets * setSec + (hasSetRest ? (sets - 1) * s.setRest : 0);
  const total = s.warmup + setsSec + s.cooldown;

  // 1 セット分の中身
  const roundBody = (
    <>
      {s.workout > 0 && <MenuBlock phase={PHASES.WORKOUT} sec={s.workout} />}
      {hasRest && <MenuBlock phase={PHASES.REST} sec={s.rest} note="not after last" />}
    </>
  );
  const setBody = (
    <>
      {rounds > 1 ? <MenuGroup count={rounds} unit="Rounds" sec={setSec}>{roundBody}</MenuGroup> : roundBody}
      {hasSetRest && <MenuBlock phase={PHASES.SET_REST} sec={s.setRest} note="not after last" />}
    </>
  );

  return (
    <div className="glass-panel menu-preview">
      <div className="menu-preview-header">
        <span>Menu</span>
        <span className="menu-preview-total">Total {formatTime(total)}</span>
      </div>
      {total > 0 ? (
        <div className="menu-timeline">
          {s.warmup > 0 && <MenuBlock phase={PHASES.WARMUP} sec={s.warmup} />}
          {setSec > 0 && (sets > 1 ? <MenuGroup count={sets} unit="Sets" sec={setsSec}>{setBody}</MenuGroup> : setBody)}
          {s.cooldown > 0 && <MenuBlock phase={PHASES.COOLDOWN} sec={s.cooldown} />}
        </div>
      ) : (
        <div className="menu-preview-empty">No phases</div>
      )}
    </div>
  );
};

// 残り時間の円形プログレス（App の外で定義し、描画ごとに作り直されないようにする）
const ProgressCircle = ({ timeLeft, totalTime, color }) => {
  const radius = 140;
  const stroke = 12;
  const normalizedRadius = radius - stroke * 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset = totalTime > 0 ? circumference - (timeLeft / totalTime) * circumference : 0;

  return (
    <div className="progress-container">
      <svg
        height={radius * 2}
        width={radius * 2}
        className="progress-svg"
      >
        <circle
          stroke="rgba(255, 255, 255, 0.1)"
          fill="transparent"
          strokeWidth={stroke}
          r={normalizedRadius}
          cx={radius}
          cy={radius}
        />
        <circle
          stroke={color}
          fill="transparent"
          strokeDasharray={circumference + ' ' + circumference}
          style={{ strokeDashoffset, transition: 'stroke-dashoffset 0.5s linear, stroke 0.3s ease' }}
          strokeWidth={stroke}
          strokeLinecap="round"
          r={normalizedRadius}
          cx={radius}
          cy={radius}
        />
      </svg>
      <div className="progress-content">
        <div className="timer-display">
          {formatTime(timeLeft)}
        </div>
      </div>
    </div>
  );
};

function App() {
  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('intervalTimerSettings');
      return saved ? JSON.parse(saved) : DEFAULT_SETTINGS;
    } catch (e) {
      return DEFAULT_SETTINGS;
    }
  });

  const [profiles, setProfiles] = useState(() => {
    try {
      const saved = localStorage.getItem('intervalTimerProfiles');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [profileName, setProfileName] = useState('');
  const [status, setStatus] = useState(PHASES.IDLE);
  const [timeLeft, setTimeLeft] = useState(0);
  const [totalTime, setTotalTime] = useState(0);
  const [currentRound, setCurrentRound] = useState(1);
  const [currentSet, setCurrentSet] = useState(1);
  const [isRunning, setIsRunning] = useState(false);
  
  const workerRef = useRef(null);
  // 実行中は現在のフェーズが終わる時刻（ms）。一時停止中は null
  const endAtRef = useRef(null);
  // 一時停止中の残り時間（ms）。1 秒未満の端数も保持して再開時に引き継ぐ
  const remainingMsRef = useRef(0);
  const audioContext = useRef(null);
  const wakeLock = useRef(null);
  // ポップアウト（Document PiP）のウィンドウ。開いている間はタイマー表示をポータルで描画する
  const [pipWindow, setPipWindow] = useState(null);
  const isPipActive = pipWindow !== null;

  // Initialize Web Worker for background timing
  useEffect(() => {
    const workerCode = `
      let timer = null;
      self.onmessage = (e) => {
        if (e.data === 'start') {
          if (timer) clearInterval(timer);
          timer = setInterval(() => self.postMessage('tick'), 100);
        } else if (e.data === 'stop') {
          if (timer) clearInterval(timer);
          timer = null;
        }
      };
    `;
    const blob = new Blob([workerCode], { type: 'application/javascript' });
    const workerUrl = URL.createObjectURL(blob);
    workerRef.current = new Worker(workerUrl);

    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
      }
      URL.revokeObjectURL(workerUrl);
    };
  }, []);

  // 終了時刻から残り秒数を計算して反映する（同じ値なら React が再描画を省く）
  const syncTime = () => {
    if (endAtRef.current === null) return;
    setTimeLeft(Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000)));
  };

  // タブに戻ったときにすぐ表示を合わせる
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') syncTime();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  useEffect(() => {
    localStorage.setItem('intervalTimerSettings', JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem('intervalTimerProfiles', JSON.stringify(profiles));
  }, [profiles]);

  useEffect(() => {
    return () => {
      if (wakeLock.current) wakeLock.current.release();
    };
  }, []);

  const initAudio = () => {
    if (!audioContext.current) {
      audioContext.current = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioContext.current.state === 'suspended') {
      audioContext.current.resume();
    }
  };

  const requestWakeLock = async () => {
    if ('wakeLock' in navigator) {
      try {
        wakeLock.current = await navigator.wakeLock.request('screen');
      } catch (err) {
        console.error('Wake Lock failed:', err);
      }
    }
  };

  // Audio helper
  const playSound = (freq, duration, type = 'sine', startTime = null) => {
    initAudio();
    if (!audioContext.current) return;
    const ctx = audioContext.current;
    const start = startTime || ctx.currentTime;
    
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    // Map 1-5 to actual gain. 1 = 0.1, 5 = 0.5
    const volumes = [0.1, 0.2, 0.3, 0.4, 0.5];
    const gainValue = volumes[(settings.volume || 3) - 1];

    osc.type = type;
    osc.frequency.value = freq;
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start(start);
    gain.gain.setValueAtTime(gainValue, start);
    gain.gain.exponentialRampToValueAtTime(0.00001, start + duration);
    osc.stop(start + duration);
  };

  const playTick = () => playSound(880, 0.1);
  const playDoubleTick = () => {
    if (!audioContext.current) return;
    const now = audioContext.current.currentTime;
    playSound(880, 0.08, 'sine', now);
    playSound(880, 0.08, 'sine', now + 0.15);
  };
  const playFinished = () => playSound(440, 0.8, 'square');

  // Timer tick logic using Web Worker for background stability
  // 0 秒のフェーズが続いてもラウンド・セットの変化で次へ進めるよう、それらも依存に含める
  useEffect(() => {
    if (isRunning && timeLeft > 0) {
      workerRef.current.onmessage = syncTime;
      workerRef.current.postMessage('start');
    } else if (isRunning && timeLeft === 0) {
      workerRef.current.postMessage('stop');
      handlePhaseTransition();
    } else {
      workerRef.current.postMessage('stop');
    }

    return () => {
      if (workerRef.current) workerRef.current.postMessage('stop');
    };
  }, [isRunning, timeLeft, status, currentRound, currentSet]);

  // Handle countdown sounds
  useEffect(() => {
    if (isRunning && timeLeft > 0) {
      // 5-minute multiples, 1-minute mark, and final 5 seconds countdown
      const isFiveMinMultiple = timeLeft % 300 === 0;
      const isOneMin = timeLeft === 60;
      const isCountdown = timeLeft <= 5;

      if (isFiveMinMultiple || isOneMin) {
        playDoubleTick();
      } else if (isCountdown) {
        playTick();
      }
    } else if (isRunning && timeLeft === 0 && status !== PHASES.IDLE && status !== PHASES.FINISHED) {
      playFinished();
    }
  }, [timeLeft, isRunning]);

  const handlePhaseTransition = () => {
    if (status === PHASES.WARMUP) {
      startWorkout();
    } else if (status === PHASES.WORKOUT) {
      if (currentRound < settings.rounds) {
        if (settings.rest > 0) {
          startPhase(PHASES.REST, settings.rest);
        } else {
           nextRound();
        }
      } else {
        finishSet();
      }
    } else if (status === PHASES.REST) {
      nextRound();
    } else if (status === PHASES.SET_REST) {
      nextSet();
    } else if (status === PHASES.COOLDOWN) {
      finishTotal();
    }
  };

  const startPhase = (phase, time) => {
    setStatus(phase);
    setTimeLeft(time);
    setTotalTime(time);
    remainingMsRef.current = time * 1000;
    endAtRef.current = Date.now() + time * 1000;
  };

  const startWorkout = () => {
    startPhase(PHASES.WORKOUT, settings.workout);
  };

  const nextRound = () => {
    setCurrentRound(r => r + 1);
    startWorkout();
  };

  const finishSet = () => {
    if (currentSet < settings.sets) {
       if (settings.setRest > 0) {
         startPhase(PHASES.SET_REST, settings.setRest);
       } else {
         nextSet();
       }
    } else {
       startCooldown();
    }
  };

  const nextSet = () => {
    setCurrentSet(s => s + 1);
    setCurrentRound(1);
    startWorkout();
  };

  const startCooldown = () => {
    if (settings.cooldown > 0) {
      startPhase(PHASES.COOLDOWN, settings.cooldown);
    } else {
      finishTotal();
    }
  };

  const finishTotal = () => {
    setIsRunning(false);
    setStatus(PHASES.FINISHED);
    endAtRef.current = null;
    // 終了音は最後のフェーズが 0 秒になった時点で鳴っているので、ここでは鳴らさない
    if (wakeLock.current) wakeLock.current.release();
  };

  const handleStart = () => {
    initAudio();
    requestWakeLock();
    setCurrentRound(1);
    setCurrentSet(1);
    if (settings.warmup > 0) {
      startPhase(PHASES.WARMUP, settings.warmup);
    } else {
      startWorkout();
    }
    setIsRunning(true);
  };

  // 一時停止は残り時間を ms 単位で保存し、再開時にそこから終了時刻を計算し直す
  const togglePause = () => {
    if (isRunning) {
      remainingMsRef.current = Math.max(0, endAtRef.current - Date.now());
      endAtRef.current = null;
      setIsRunning(false);
    } else {
      initAudio();
      endAtRef.current = Date.now() + remainingMsRef.current;
      setIsRunning(true);
    }
  };

  const handleReset = () => {
    setIsRunning(false);
    setStatus(PHASES.IDLE);
    setTimeLeft(0);
    setCurrentRound(1);
    setCurrentSet(1);
    endAtRef.current = null;
    if (wakeLock.current) wakeLock.current.release();
  };

  const updateSetting = (key, val) => {
    setSettings(prev => ({...prev, [key]: Math.max(0, val)}));
  };

  const handleSaveProfile = () => {
    if (!profileName.trim()) return;
    const newProfile = {
      id: Date.now().toString(),
      name: profileName.trim(),
      settings: { ...settings }
    };
    setProfiles([...profiles, newProfile]);
    setProfileName('');
    alert('Profile saved!');
  };

  const handleLoadProfile = (profile) => {
    setSettings(profile.settings);
  };

  const handleDeleteProfile = (id) => {
    if(window.confirm('Delete this profile?')) {
      setProfiles(profiles.filter(p => p.id !== id));
    }
  };

  // タイマー画面を離れたら（リセット・完了）ポップアウトも閉じる
  useEffect(() => {
    if (pipWindow && (status === PHASES.IDLE || status === PHASES.FINISHED)) {
      pipWindow.close();
    }
  }, [status, pipWindow]);

  const togglePip = async () => {
    if (!window.documentPictureInPicture) {
      alert('Your browser does not support Document Picture-in-Picture.');
      return;
    }

    if (pipWindow) {
      pipWindow.close();
      return;
    }

    try {
      const win = await window.documentPictureInPicture.requestWindow({
        width: 400,
        height: 560,
      });

      // スタイルをコピーする
      [...document.styleSheets].forEach((styleSheet) => {
        try {
          if (styleSheet.cssRules) {
            const newStyle = win.document.createElement('style');
            [...styleSheet.cssRules].forEach((rule) => {
              newStyle.appendChild(win.document.createTextNode(rule.cssText));
            });
            win.document.head.appendChild(newStyle);
          } else if (styleSheet.href) {
            const newLink = win.document.createElement('link');
            newLink.rel = 'stylesheet';
            newLink.href = styleSheet.href;
            win.document.head.appendChild(newLink);
          }
        } catch (e) {
          console.error('Error copying styles to PiP window:', e);
        }
      });
      win.document.body.classList.add('pip-body');

      // 閉じられたらメイン画面に表示を戻す
      win.addEventListener('pagehide', () => setPipWindow(null));
      setPipWindow(win);
    } catch (err) {
      console.error('Failed to enter PiP:', err);
    }
  };

  const renderSetting = (key, label, step = 5) => (
    <div key={key} className="setting-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
      <span style={{ fontWeight: 500 }}>{label}</span>
      <SettingControl 
        value={settings[key]} 
        onChange={(v) => updateSetting(key, v)} 
        step={step} 
        isTime={key !== 'rounds' && key !== 'sets'} 
      />
    </div>
  );

  if (status === PHASES.IDLE || status === PHASES.FINISHED) {
    return (
      <div className="container">
        <h1 style={{ textAlign: 'center', marginBottom: '20px', background: '-webkit-linear-gradient(45deg, #e94560, #0f3460)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', fontSize: '2.5rem' }}>Interval Timer</h1>
        
        <div className="glass-panel" style={{ marginBottom: '20px' }}>
          {renderSetting('warmup', 'Warmup Time')}
          {renderSetting('workout', 'Workout Time')}
          {renderSetting('rest', 'Rest Time')}
          {renderSetting('rounds', 'Rounds', 1)}
          {renderSetting('sets', 'Sets', 1)}
          {renderSetting('setRest', 'Set Rest')}
          {renderSetting('cooldown', 'Cooldown')}
          <div className="setting-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '15px' }}>
            <span style={{ fontWeight: 500 }}>Alert Volume</span>
            <VolumeControl 
              value={settings.volume} 
              onChange={(v) => {
                updateSetting('volume', v);
                initAudio(); // Initialize audio if not already done
                // Brief preview sound
                setTimeout(() => playTick(), 50);
              }} 
            />
          </div>
        </div>

        <MenuPreview settings={settings} />

        <button
          onClick={handleStart}
          style={{ width: '100%', fontSize: '1.2rem', padding: '15px', background: 'linear-gradient(to right, #e94560, #ff6b6b)' }}
        >
          {status === PHASES.FINISHED ? 'Restart' : 'Start Workout'}
        </button>  
        
        {status === PHASES.FINISHED && (
             <div style={{textAlign: 'center', marginTop: 20, fontSize: '1.5rem', fontWeight: 'bold'}}>
               Workout Complete!
             </div>
        )}

        {/* Profile Management Section */}
        <div className="glass-panel" style={{ marginTop: '30px' }}>
          <h3 style={{marginBottom: '10px', fontSize: '1.2rem'}}>Save / Load Preset</h3>
          <div style={{display: 'flex', gap: '10px', marginBottom: '20px'}}>
            <input 
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="Preset Name"
              style={{
                flex: 1, 
                padding: '10px', 
                borderRadius: '8px', 
                border: '1px solid rgba(255,255,255,0.2)', 
                background: 'rgba(0,0,0,0.3)', 
                color: 'white',
                fontFamily: 'inherit'
              }}
            />
            <button 
               onClick={handleSaveProfile}
               style={{background: '#0984e3', minWidth: '80px'}}
            >
              Save
            </button>
          </div>
          
          <div style={{display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '200px', overflowY: 'auto'}}>
            {profiles.length === 0 && <div style={{opacity: 0.5, textAlign: 'center', padding: '10px'}}>No saved presets</div>}
            {profiles.map(p => (
               <div key={p.id} style={{
                   display: 'flex', 
                   justifyContent: 'space-between', 
                   alignItems: 'center', 
                   background: 'rgba(255,255,255,0.05)', 
                   padding: '10px 15px', 
                   borderRadius: '8px'
               }}>
                 <span style={{fontWeight: 500}}>{p.name}</span>
                 <div style={{display: 'flex', gap: '8px'}}>
                   <button onClick={() => handleLoadProfile(p)} style={{padding: '5px 12px', fontSize: '0.9rem', background: '#00b894'}}>Load</button>
                    <button onClick={() => handleDeleteProfile(p.id)} style={{padding: '5px 12px', fontSize: '0.9rem', background: '#d63031'}}>Del</button>
                 </div>
               </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // タイマー表示。ポップアウト中はポップアウトのウィンドウにポータルで描画する
  const timerPanel = (
    <div className="glass-panel timer-panel" style={{ borderTop: `5px solid ${PHASE_COLORS[status]}` }}>
      <h2 style={{ fontSize: '1.5rem', textTransform: 'uppercase', letterSpacing: '2px', color: PHASE_COLORS[status], marginBottom: '20px' }}>
        {PHASE_NAMES[status]}
      </h2>

      <ProgressCircle
        timeLeft={timeLeft}
        totalTime={totalTime}
        color={PHASE_COLORS[status]}
      />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
        <div>
          <div style={{ fontSize: '0.8rem', opacity: 0.7 }}>ROUND</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{currentRound} / {settings.rounds}</div>
        </div>
        <div>
          <div style={{ fontSize: '0.8rem', opacity: 0.7 }}>SET</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold' }}>{currentSet} / {settings.sets}</div>
        </div>
      </div>

      {!isPipActive && (
        <div style={{ marginBottom: '30px' }}>
          <div style={{ fontSize: '0.8rem', opacity: 0.7, marginBottom: '10px' }}>VOLUME</div>
          <VolumeControl
            value={settings.volume}
            onChange={(v) => {
              updateSetting('volume', v);
              initAudio();
              setTimeout(() => playTick(), 50);
            }}
          />
        </div>
      )}

      {/* 一時停止・リセットはポップアウト内でも操作できる */}
      <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
        <button onClick={togglePause} style={{ flex: 1, minWidth: '100px', backgroundColor: isRunning ? '#e74c3c' : '#2ecc71' }}>
          {isRunning ? 'Pause' : 'Resume'}
        </button>
        <button onClick={handleReset} style={{ flex: 1, minWidth: '100px', backgroundColor: '#7f8c8d' }}>
          Reset
        </button>
        {!isPipActive && window.documentPictureInPicture && (
          <button
            onClick={togglePip}
            style={{ flex: '1 1 100%', marginTop: '10px', backgroundColor: '#34495e', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
          >
            <span>Pop-out Timer</span>
            <span style={{ fontSize: '0.8rem' }}>📺</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="container" style={{ justifyContent: 'center' }}>
      {isPipActive ? (
        <>
          {createPortal(timerPanel, pipWindow.document.body)}
          <div className="glass-panel" style={{ textAlign: 'center' }}>
            <div style={{ marginBottom: '15px', color: PHASE_COLORS[status], fontWeight: 700 }}>
              {PHASE_NAMES[status]} · {formatTime(timeLeft)}
            </div>
            <div style={{ opacity: 0.7, marginBottom: '15px' }}>The timer is shown in the pop-out window.</div>
            <button onClick={togglePip} style={{ backgroundColor: '#34495e' }}>Return Timer Here</button>
          </div>
        </>
      ) : timerPanel}
    </div>
  );
}

export default App;
