
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { queryMapInfo } from './services/geminiService';
import { Message, LocationState, AppMode, GroundingChunk, RoutePoint, SavedLocation } from './types';
import PlaceCard from './components/PlaceCard';
import RouteSegmentCard from './components/RouteSegmentCard';

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>('chat');
  const [startAddress, setStartAddress] = useState('我的目前位置');
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('theme') === 'dark' || 
             (!localStorage.getItem('theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
    return false;
  });
  
  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>(() => {
    const saved = localStorage.getItem('savedLocations');
    return saved ? JSON.parse(saved) : [];
  });

  const [editingLocation, setEditingLocation] = useState<SavedLocation | null>(null);
  const [isManageModalOpen, setIsManageModalOpen] = useState(false);

  // 語音辨識狀態
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: '您好！我是您的 Gemini 物流導航大師。不論是日常探索或專業配送，我都會自動為您規劃「最短路徑」並考慮台灣順向行駛邏輯。您可以使用右下角的麥克風按鈕進行語音輸入！',
      timestamp: Date.now(),
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [newPointValue, setNewPointValue] = useState('');
  const [location, setLocation] = useState<LocationState>({
    coords: null,
    loading: false,
    error: null,
  });

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem('savedLocations', JSON.stringify(savedLocations));
  }, [savedLocations]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const requestLocation = useCallback(() => {
    setLocation(prev => ({ ...prev, loading: true, error: null }));
    if (!navigator.geolocation) {
      setLocation({ coords: null, loading: false, error: "不支持定位" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => setLocation({ coords: { latitude: p.coords.latitude, longitude: p.coords.longitude }, loading: false, error: null }),
      () => setLocation({ coords: null, loading: false, error: "定位失敗" }),
      { enableHighAccuracy: true }
    );
  }, []);

  useEffect(() => { requestLocation(); }, [requestLocation]);

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("您的瀏覽器不支援語音辨識功能。");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'zh-TW';
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      if (mode === 'delivery') {
        setInputValue(prev => prev ? `${prev}\n${transcript}` : transcript);
      } else {
        setInputValue(prev => prev ? `${prev} ${transcript}` : transcript);
      }
    };

    recognition.start();
    recognitionRef.current = recognition;
  };

  const handleGeminiQuery = async (prompt: string, isUpdate: boolean = false) => {
    setIsTyping(true);
    try {
      const response = await queryMapInfo(prompt, location.coords, mode === 'delivery', startAddress);
      
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const extractedPoints: RoutePoint[] = chunks
        .filter(c => !!c.maps)
        .map((c, i) => ({
          id: `pt-${Date.now()}-${i}`,
          address: c.maps?.title || ''
        }));

      const isActuallyRoute = extractedPoints.length > 1 || mode === 'delivery';

      const assistantMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.text || "抱歉，無法生成推薦方案。",
        timestamp: Date.now(),
        groundingChunks: chunks,
        isRoutePlan: isActuallyRoute,
        points: isActuallyRoute ? extractedPoints : undefined
      };

      setMessages(prev => [...prev, assistantMsg]);
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, {
        id: 'err', role: 'assistant', content: "發生錯誤，請確認網路或 API 設定。", timestamp: Date.now()
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || isTyping) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: mode === 'delivery' ? `[物流起點: ${startAddress}]\n\n待規劃清單:\n${inputValue}` : inputValue,
      timestamp: Date.now(),
    };

    setMessages(prev => [...prev, userMsg]);
    const currentInput = inputValue;
    setInputValue('');
    await handleGeminiQuery(currentInput);
  };

  const toggleSaveLocation = (address: string, name?: string) => {
    setSavedLocations(prev => {
      const exists = prev.find(l => l.address === address);
      if (exists) {
        return prev.filter(l => l.address !== address);
      }
      return [...prev, { id: Date.now().toString(), name: name || address, address }];
    });
  };

  const updateSavedLocation = (updated: SavedLocation) => {
    setSavedLocations(prev => prev.map(loc => loc.id === updated.id ? updated : loc));
    setEditingLocation(null);
  };

  const deleteSavedLocation = (id: string) => {
    setSavedLocations(prev => prev.filter(loc => loc.id !== id));
  };

  const addSavedPointToInput = (address: string) => {
    if (mode === 'delivery') {
      setInputValue(prev => prev ? `${prev}\n${address}` : address);
    } else {
      setInputValue(address);
    }
  };

  const parseSegmentStats = (content: string, index: number) => {
    const regex = /\[時程:\s*(.*?)\s*\|\s*距離:\s*(.*?)\s*\|\s*路況:\s*(.*?)\]/g;
    const matches = Array.from(content.matchAll(regex));
    if (matches[index]) {
      return {
        time: matches[index][1],
        distance: matches[index][2],
        traffic: matches[index][3]
      };
    }
    return undefined;
  };

  const chunkPoints = (points: RoutePoint[]) => {
    const segments: RoutePoint[][] = [];
    for (let i = 0; i < points.length; i += 10) {
      segments.push(points.slice(i, i + 10));
    }
    return segments;
  };

  const handleRemovePoint = (msgId: string, pointId: string) => {
    setMessages(prev => prev.map(m => {
      if (m.id === msgId && m.points) {
        return { ...m, points: m.points.filter(p => p.id !== pointId) };
      }
      return m;
    }));
  };

  const handleMovePoint = (msgId: string, pointId: string, direction: 'up' | 'down') => {
    setMessages(prev => prev.map(m => {
      if (m.id === msgId && m.points) {
        const idx = m.points.findIndex(p => p.id === pointId);
        const newPoints = [...m.points];
        if (direction === 'up' && idx > 0) {
          [newPoints[idx], newPoints[idx - 1]] = [newPoints[idx - 1], newPoints[idx]];
        } else if (direction === 'down' && idx < newPoints.length - 1) {
          [newPoints[idx], newPoints[idx + 1]] = [newPoints[idx + 1], newPoints[idx]];
        }
        return { ...m, points: newPoints };
      }
      return m;
    }));
  };

  const handleUpdatePoint = (msgId: string, pointId: string, newAddress: string) => {
    setMessages(prev => prev.map(m => {
      if (m.id === msgId && m.points) {
        return { 
          ...m, 
          points: m.points.map(p => p.id === pointId ? { ...p, address: newAddress } : p) 
        };
      }
      return m;
    }));
  };

  const handleAddPoint = (msgId: string) => {
    if (!newPointValue.trim()) return;
    setMessages(prev => prev.map(m => {
      if (m.id === msgId && m.points) {
        return { 
          ...m, 
          points: [...m.points, { id: `pt-new-${Date.now()}`, address: newPointValue }] 
        };
      }
      return m;
    }));
    setNewPointValue('');
  };

  const handleRecalculate = async (msgId: string) => {
    const msg = messages.find(m => m.id === msgId);
    if (!msg || !msg.points || msg.points.length === 0) return;
    
    const addresses = msg.points.map(p => p.address).join(', ');
    const prompt = `請根據調整後的順序重新規劃路徑並提供最新路況與交通時間：${addresses}`;
    
    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: `[手動校準最短路徑]\n清單: ${addresses}`,
      timestamp: Date.now(),
    };
    setMessages(prev => [...prev, userMsg]);
    await handleGeminiQuery(prompt, true);
  };

  return (
    <div className="flex flex-col h-screen max-w-5xl mx-auto bg-slate-50 dark:bg-slate-950 shadow-2xl overflow-hidden border-x border-slate-200 dark:border-slate-800 transition-colors duration-300">
      <header className="bg-slate-900 dark:bg-black p-4 text-white shadow-lg z-20">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center justify-between w-full md:w-auto">
            <div className="flex items-center gap-3">
              <div className="bg-orange-600 p-2 rounded-xl shadow-lg">
                <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-orange-400 to-yellow-200">
                  Gemini 物流導航大師
                </h1>
                <p className="text-[10px] text-slate-400 tracking-widest uppercase">Intelligent Route Optimization</p>
              </div>
            </div>
            
            <button onClick={() => setIsDarkMode(!isDarkMode)} className="md:hidden p-2 rounded-lg bg-slate-800 text-yellow-400 hover:bg-slate-700 transition-colors">
              {isDarkMode ? '🌙' : '☀️'}
            </button>
          </div>

          <div className="flex items-center gap-4">
            <button onClick={() => setIsDarkMode(!isDarkMode)} className="hidden md:flex p-2 rounded-lg bg-slate-800 text-yellow-400 hover:bg-slate-700 transition-colors">
              {isDarkMode ? '🌙' : '☀️'}
            </button>

            <div className="flex items-center bg-slate-800 p-1 rounded-full border border-slate-700">
              <button onClick={() => setMode('chat')} className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${mode === 'chat' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}>探索模式</button>
              <button onClick={() => setMode('delivery')} className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${mode === 'delivery' ? 'bg-orange-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}>物流規劃</button>
            </div>
          </div>
        </div>
      </header>

      <main ref={scrollRef} className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 bg-slate-50 dark:bg-slate-950 relative">
        {messages.map((msg, mIdx) => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fadeIn`}>
            <div className={`max-w-[90%] md:max-w-[85%] ${msg.role === 'user' ? 'order-1' : 'order-2'}`}>
              <div className={`p-6 rounded-3xl shadow-sm transition-colors duration-300 ${
                msg.role === 'user' 
                  ? 'bg-blue-700 dark:bg-blue-800 text-white rounded-tr-none' 
                  : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 rounded-tl-none border border-slate-200 dark:border-slate-800'
              }`}>
                {msg.isRoutePlan && msg.role === 'assistant' && (
                  <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="text-orange-600 dark:text-orange-400 font-black text-lg flex items-center gap-3">
                      <div className="animate-pulse w-3 h-3 bg-red-500 rounded-full"></div>
                      最短距離規劃結果
                    </div>
                  </div>
                )}
                
                <div className="text-sm md:text-base whitespace-pre-wrap leading-relaxed prose prose-sm dark:prose-invert max-w-none mb-4">
                  {msg.content.replace(/\[時程:.*?\|.*?\|.*?\]/g, '').trim()}
                </div>
                
                {msg.isRoutePlan && msg.points && msg.points.length > 0 && (
                  <div className="mt-6 space-y-4">
                    {chunkPoints(msg.points).map((segment, sIdx) => (
                      <RouteSegmentCard 
                        key={sIdx} 
                        segmentIndex={sIdx} 
                        points={segment} 
                        startAddress={sIdx === 0 ? startAddress : undefined}
                        stats={parseSegmentStats(msg.content, sIdx)}
                        onRemove={(pId) => handleRemovePoint(msg.id, pId)}
                        onMove={(pId, dir) => handleMovePoint(msg.id, pId, dir)}
                        onUpdate={(pId, newAddr) => handleUpdatePoint(msg.id, pId, newAddr)}
                        onSave={(addr) => toggleSaveLocation(addr)}
                        isSaved={(addr) => !!savedLocations.find(l => l.address === addr)}
                        isEditable={mIdx === messages.length - 1}
                      />
                    ))}

                    {mIdx === messages.length - 1 && (
                      <div className="mt-4 flex flex-col gap-3 p-4 bg-slate-50 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
                        <div className="flex gap-2">
                          <input 
                            type="text"
                            value={newPointValue}
                            onChange={(e) => setNewPointValue(e.target.value)}
                            placeholder="新增臨時站點地址..."
                            className="flex-1 p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm outline-none"
                          />
                          <button onClick={() => handleAddPoint(msg.id)} className="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-sm font-bold hover:bg-slate-300 transition-all">加入</button>
                        </div>
                        <button onClick={() => handleRecalculate(msg.id)} className="w-full py-3 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-sm font-black shadow-lg shadow-orange-500/20 transition-all flex items-center justify-center gap-2">
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                          重新優化最短路徑
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {(!msg.isRoutePlan || (msg.groundingChunks && msg.groundingChunks.length > msg.points?.length!)) && msg.groundingChunks && msg.groundingChunks.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {msg.groundingChunks.map((chunk, idx) => (
                      <PlaceCard 
                        key={idx} 
                        chunk={chunk} 
                        onSave={(n, a) => toggleSaveLocation(a, n)}
                        isSaved={!!savedLocations.find(l => l.address === chunk.maps?.title)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex justify-start items-center gap-4">
            <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800 flex gap-2">
              <div className="w-3 h-3 bg-orange-500 rounded-full animate-bounce"></div>
              <div className="w-3 h-3 bg-orange-500 rounded-full animate-bounce [animation-delay:-0.1s]"></div>
              <div className="w-3 h-3 bg-orange-500 rounded-full animate-bounce [animation-delay:-0.2s]"></div>
            </div>
          </div>
        )}
      </main>

      <footer className="p-4 md:p-6 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-2xl relative">
        {savedLocations.length > 0 && (
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2 px-1">
              <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                ⭐ 常用地點 (預設納入最短距離計算)
              </div>
              <button 
                onClick={() => setIsManageModalOpen(true)}
                className="text-[10px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-widest hover:underline"
              >
                管理常用
              </button>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
              {savedLocations.map(loc => (
                <button
                  key={loc.id}
                  onClick={() => addSavedPointToInput(loc.address)}
                  className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-orange-50 dark:hover:bg-orange-900/20 hover:border-orange-200 dark:hover:border-orange-800 transition-all whitespace-nowrap flex items-center gap-1.5"
                >
                  {loc.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === 'delivery' && (
          <div className="mb-4 p-4 bg-orange-50 dark:bg-slate-800/40 border border-orange-100 dark:border-slate-700 rounded-2xl flex flex-col sm:flex-row items-center gap-3">
            <div className="flex items-center gap-2 text-orange-700 dark:text-orange-400 font-bold text-xs uppercase tracking-tighter shrink-0">
              <span className="flex h-2 w-2 relative"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span><span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500"></span></span>
              起點:
            </div>
            <div className="flex-1 w-full flex gap-2">
              <input type="text" value={startAddress} onChange={(e) => setStartAddress(e.target.value)} placeholder="輸入目前位置或倉庫地址..." className="flex-1 p-2 bg-white dark:bg-slate-950 border border-orange-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-orange-500 dark:text-slate-200 outline-none transition-all" />
              <button onClick={() => setStartAddress('我的目前位置')} className="px-4 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold hover:bg-orange-700 shadow-sm">GPS</button>
            </div>
          </div>
        )}
        
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 relative">
          <div className="relative w-full">
            {mode === 'delivery' ? (
              <textarea 
                value={inputValue} 
                onChange={(e) => setInputValue(e.target.value)} 
                placeholder="貼上送貨清單 (一列一地址)... 系統會自動排列最短路線。" 
                className="w-full h-32 p-4 pr-12 rounded-2xl border-2 border-orange-100 dark:border-slate-700 bg-white dark:bg-slate-950 dark:text-slate-200 focus:border-orange-500 focus:outline-none transition-all resize-none text-sm" 
                disabled={isTyping} 
              />
            ) : (
              <input 
                type="text" 
                value={inputValue} 
                onChange={(e) => setInputValue(e.target.value)} 
                placeholder="搜尋地點或詢問多站點旅遊路線..." 
                className="w-full p-4 pr-12 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 dark:text-slate-200 focus:border-blue-500 focus:outline-none text-sm shadow-sm" 
                disabled={isTyping} 
              />
            )}
            
            {/* 語音按鈕 */}
            <button
              type="button"
              onClick={toggleListening}
              className={`absolute right-3 ${mode === 'delivery' ? 'top-3' : 'top-1/2 -translate-y-1/2'} p-2 rounded-xl transition-all ${
                isListening 
                  ? 'bg-red-500 text-white animate-pulse' 
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-orange-500'
              }`}
              title="語音輸入"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-20a3 3 0 013 3v8a3 3 0 01-3 33 3 0 01-3-3V7a3 3 0 013-3z" />
              </svg>
            </button>
          </div>
          
          <button type="submit" disabled={!inputValue.trim() || isTyping} className={`w-full flex items-center justify-center gap-2 py-4 rounded-2xl font-black text-lg transition-all shadow-xl active:scale-95 ${!inputValue.trim() || isTyping ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600' : mode === 'delivery' ? 'bg-orange-600 text-white hover:bg-orange-700' : 'bg-blue-600 text-white hover:bg-blue-700'}`}>
            {isTyping ? "正在運算最短路徑..." : mode === 'delivery' ? "分析最短路線並導航" : "立即搜尋"}
          </button>
        </form>
      </footer>

      {/* 管理常用地點 Modal */}
      {isManageModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <h3 className="text-lg font-black text-slate-800 dark:text-slate-100">管理常用地點</h3>
              <button 
                onClick={() => { setIsManageModalOpen(false); setEditingLocation(null); }}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-6 max-h-[60vh] overflow-y-auto space-y-4">
              {savedLocations.length === 0 ? (
                <div className="text-center py-8 text-slate-400">目前沒有已儲存的地點。</div>
              ) : (
                savedLocations.map(loc => (
                  <div key={loc.id} className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                    {editingLocation?.id === loc.id ? (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">名稱</label>
                          <input 
                            type="text" 
                            value={editingLocation.name}
                            onChange={(e) => setEditingLocation({...editingLocation, name: e.target.value})}
                            className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm outline-none focus:ring-2 focus:ring-orange-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">地址/座標</label>
                          <input 
                            type="text" 
                            value={editingLocation.address}
                            onChange={(e) => setEditingLocation({...editingLocation, address: e.target.value})}
                            className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm outline-none focus:ring-2 focus:ring-orange-500"
                          />
                        </div>
                        <div className="flex gap-2 pt-2">
                          <button 
                            onClick={() => updateSavedLocation(editingLocation)}
                            className="flex-1 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold shadow-md shadow-orange-500/20"
                          >
                            儲存變更
                          </button>
                          <button 
                            onClick={() => setEditingLocation(null)}
                            className="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold"
                          >
                            取消
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-between items-start gap-4">
                        <div className="flex-1 overflow-hidden">
                          <h4 className="font-bold text-slate-800 dark:text-slate-100 text-sm truncate">{loc.name}</h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{loc.address}</p>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <button 
                            onClick={() => setEditingLocation(loc)}
                            className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-400 hover:text-orange-500 transition-colors"
                          >
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                          </button>
                          <button 
                            onClick={() => deleteSavedLocation(loc.id)}
                            className="p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg text-slate-400 hover:text-red-500 transition-colors"
                          >
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
            <div className="p-6 bg-slate-50 dark:bg-slate-800/30 border-t border-slate-100 dark:border-slate-800">
              <button 
                onClick={() => setIsManageModalOpen(false)}
                className="w-full py-3 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-2xl text-sm font-black shadow-lg"
              >
                完成
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
