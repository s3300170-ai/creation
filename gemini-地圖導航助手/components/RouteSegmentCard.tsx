
import React, { useState } from 'react';
import { RoutePoint } from '../types';

interface RouteSegmentCardProps {
  segmentIndex: number;
  points: RoutePoint[];
  startAddress?: string;
  stats?: {
    time?: string;
    distance?: string;
    traffic?: string;
  };
  onRemove: (id: string) => void;
  onMove: (id: string, direction: 'up' | 'down') => void;
  onUpdate: (id: string, newAddress: string) => void;
  onSave?: (address: string) => void;
  isSaved?: (address: string) => boolean;
  isEditable: boolean;
}

const RouteSegmentCard: React.FC<RouteSegmentCardProps> = ({ 
  segmentIndex, 
  points, 
  startAddress, 
  stats, 
  onRemove, 
  onMove,
  onUpdate,
  onSave,
  isSaved,
  isEditable 
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  if (points.length === 0) return null;

  const generateMultiPointUrl = () => {
    const baseUrl = "https://www.google.com/maps/dir/";
    const start = (segmentIndex === 0 && startAddress) ? [encodeURIComponent(startAddress)] : [];
    const pointsEncoded = points
      .map(p => encodeURIComponent(p.address))
      .filter(p => p !== '');
    const allPoints = [...start, ...pointsEncoded].join('/');
    return `${baseUrl}${allPoints}`;
  };

  const getTrafficColor = (status?: string) => {
    if (!status) return 'text-slate-500';
    const s = status.toLowerCase();
    if (s.includes('擁擠') || s.includes('塞車') || s.includes('緩慢') || s.includes('heavy')) return 'text-red-500';
    if (s.includes('順暢') || s.includes('clear')) return 'text-green-500';
    return 'text-orange-500';
  };

  const startEditing = (point: RoutePoint) => {
    setEditingId(point.id);
    setEditValue(point.address);
  };

  const saveEdit = (id: string) => {
    if (editValue.trim()) {
      onUpdate(id, editValue.trim());
    }
    setEditingId(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm mb-6 transition-all hover:shadow-lg border-l-4 border-l-orange-500">
      {/* 交通摘要數據 */}
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="flex items-center gap-1.5 px-3 py-1 bg-orange-50 dark:bg-orange-900/20 rounded-full border border-orange-100 dark:border-orange-800">
          <span className="text-[10px] font-black text-orange-600 dark:text-orange-400 uppercase tracking-tight flex items-center gap-1">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"></path></svg>
            台灣道路順向優化
          </span>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1 bg-blue-50 dark:bg-blue-900/20 rounded-full border border-blue-100 dark:border-blue-800">
          <span className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-tight">最短距離規劃</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mb-5 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-slate-900 rounded-lg shadow-sm border border-slate-100 dark:border-slate-800">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-xs font-bold dark:text-slate-200">{stats?.time || "正在運算"}</span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-slate-900 rounded-lg shadow-sm border border-slate-100 dark:border-slate-800">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
          </svg>
          <span className="text-xs font-bold dark:text-slate-200">{stats?.distance || "計算中"}</span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-slate-900 rounded-lg shadow-sm border border-slate-100 dark:border-slate-800">
          <span className="relative flex h-2 w-2">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${stats?.traffic ? 'bg-green-400' : 'bg-slate-400'}`}></span>
            <span className={`relative inline-flex rounded-full h-2 w-2 ${stats?.traffic ? 'bg-green-500' : 'bg-slate-500'}`}></span>
          </span>
          <span className={`text-xs font-bold ${getTrafficColor(stats?.traffic)}`}>{stats?.traffic || "同步路況中"}</span>
        </div>
      </div>

      <div className="flex justify-between items-center mb-4">
        <h4 className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
          <span className="bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black">
            {segmentIndex + 1}
          </span>
          第 {segmentIndex + 1} 階段
        </h4>
        <div className="flex items-center gap-1.5">
           <span className="text-[10px] bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 px-2 py-0.5 rounded-full font-bold">地址已驗證</span>
           <span className="text-xs text-slate-400 font-medium">({points.length} 站)</span>
        </div>
      </div>
      
      <div className="space-y-2 mb-6 relative">
        <div className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-slate-100 dark:bg-slate-800"></div>
        {segmentIndex === 0 && startAddress && (
          <div className="flex items-start gap-3 text-sm text-blue-600 dark:text-blue-400 font-bold relative z-10 px-1 py-1 group">
            <div className="w-6 h-6 bg-blue-50 dark:bg-blue-900/30 rounded-full flex items-center justify-center border border-blue-200 dark:border-blue-800 shrink-0">🚩</div>
            <div className="flex-1 flex items-center justify-between overflow-hidden">
              <span className="truncate py-0.5">起點：{startAddress}</span>
              {onSave && (
                <button 
                  onClick={() => onSave(startAddress)}
                  className={`opacity-0 group-hover:opacity-100 transition-opacity p-1 shrink-0 ${isSaved?.(startAddress) ? 'text-yellow-500' : 'text-slate-300'}`}
                >
                  <svg className="h-4 w-4" fill={isSaved?.(startAddress) ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.382-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>
                </button>
              )}
            </div>
          </div>
        )}
        {points.map((point, i) => (
          <div key={point.id} className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-400 relative z-10 p-1 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 group transition-all">
            <div className="w-6 h-6 bg-white dark:bg-slate-900 rounded-full flex items-center justify-center border border-slate-200 dark:border-slate-800 text-[10px] font-mono shadow-sm shrink-0">
              {i + 1}
            </div>
            
            <div className="flex-1 flex items-center gap-2 overflow-hidden">
              {editingId === point.id ? (
                <div className="flex-1 flex items-center gap-2">
                  <input
                    type="text"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && saveEdit(point.id)}
                    autoFocus
                    className="flex-1 bg-white dark:bg-slate-900 border border-orange-300 dark:border-orange-800 rounded-lg px-2 py-0.5 text-sm outline-none shadow-sm focus:ring-2 focus:ring-orange-500/20"
                  />
                  <button onClick={() => saveEdit(point.id)} className="text-green-600 hover:text-green-700 p-1 transition-colors">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  </button>
                  <button onClick={cancelEdit} className="text-slate-400 hover:text-red-500 p-1 transition-colors">
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
              ) : (
                <>
                  <span className="truncate py-0.5 dark:text-slate-200">{point.address}</span>
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5 text-green-500 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                </>
              )}
            </div>
            
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
              {editingId !== point.id && (
                <>
                  {onSave && (
                    <button 
                      onClick={() => onSave(point.address)}
                      className={`p-1 ${isSaved?.(point.address) ? 'text-yellow-500' : 'text-slate-300 hover:text-yellow-400'}`}
                    >
                      <svg className="h-4 w-4" fill={isSaved?.(point.address) ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.382-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>
                    </button>
                  )}
                  {isEditable && (
                    <>
                      <button onClick={() => startEditing(point)} className="p-1 hover:text-blue-500 transition-colors" title="修改地址"><svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg></button>
                      <button onClick={() => onMove(point.id, 'up')} className="p-1 hover:text-orange-500 transition-colors"><svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" /></svg></button>
                      <button onClick={() => onMove(point.id, 'down')} className="p-1 hover:text-orange-500 transition-colors"><svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg></button>
                      <button onClick={() => onRemove(point.id)} className="p-1 hover:text-red-500 transition-colors"><svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      <button
        onClick={() => window.open(generateMultiPointUrl(), '_blank')}
        className="w-full flex items-center justify-center gap-3 bg-orange-600 dark:bg-orange-500 hover:bg-orange-700 dark:hover:bg-orange-400 text-white font-black py-5 rounded-2xl transition-all shadow-xl shadow-orange-500/20 active:scale-95 group"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 group-hover:rotate-12 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
        </svg>
        開始智慧配送導航
      </button>
    </div>
  );
};

export default RouteSegmentCard;
