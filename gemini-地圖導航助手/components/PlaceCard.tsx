
import React from 'react';
import { GroundingChunk } from '../types';

interface PlaceCardProps {
  chunk: GroundingChunk;
  onSave?: (name: string, address: string) => void;
  isSaved?: boolean;
}

const PlaceCard: React.FC<PlaceCardProps> = ({ chunk, onSave, isSaved }) => {
  if (!chunk.maps) return null;

  return (
    <div className="flex flex-col p-3 mb-2 bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700 rounded-xl hover:shadow-md transition-all group">
      <div className="flex items-center">
        <a
          href={chunk.maps.uri}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-1 items-center group"
        >
          <div className="bg-blue-50 dark:bg-blue-900/30 p-2 rounded-lg mr-3 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/50 transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-600 dark:text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <div className="flex-1 overflow-hidden">
            <h4 className="font-semibold text-slate-800 dark:text-slate-100 text-sm truncate">{chunk.maps.title}</h4>
            <span className="text-xs text-blue-500 dark:text-blue-400 font-medium">查看地圖 →</span>
          </div>
        </a>
        
        {onSave && (
          <button
            onClick={() => onSave(chunk.maps!.title, chunk.maps!.title)}
            className={`ml-2 p-2 rounded-full transition-all ${
              isSaved ? 'text-yellow-500 bg-yellow-50 dark:bg-yellow-900/20' : 'text-slate-300 hover:text-yellow-400'
            }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill={isSaved ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.382-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
};

export default PlaceCard;
