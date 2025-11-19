import React, { useState } from 'react';
import { Tool } from '../types';
import { Icons } from './Icons';

interface ToolCardProps {
  tool: Tool;
  onDelete: (id: string) => void;
  onEdit: (tool: Tool) => void;
  onToggleFavorite: (id: string) => void;
  // Drag & Drop Props
  isDraggable: boolean;
  onDragStart: (e: React.DragEvent, id: string) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent, targetId: string) => void;
}

export const ToolCard: React.FC<ToolCardProps> = ({ 
  tool, 
  onDelete, 
  onEdit,
  onToggleFavorite,
  isDraggable,
  onDragStart,
  onDragOver,
  onDrop
}) => {
  const faviconUrl = `https://www.google.com/s2/favicons?domain=${tool.url}&sz=256`;
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div
      draggable={isDraggable}
      onDragStart={(e) => onDragStart(e, tool.id)}
      onDragOver={onDragOver}
      onDrop={(e) => onDrop(e, tool.id)}
      className={`group flex flex-col items-center gap-3 p-2 rounded-2xl transition-all duration-300 relative ${isDraggable ? 'cursor-grab active:cursor-grabbing' : ''}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Icon Container */}
      <a 
        href={tool.url} 
        target="_blank" 
        rel="noopener noreferrer"
        className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-[2rem] bg-slate-800/80 backdrop-blur-md border border-white/5 shadow-lg flex items-center justify-center overflow-hidden group-hover:scale-105 group-hover:shadow-indigo-500/20 group-hover:border-indigo-500/30 transition-all duration-300"
        onClick={(e) => {
          // Prevent link click if we are just finishing a drag (optional safety, but usually handled by browser)
        }}
      >
        <img 
          src={faviconUrl} 
          alt={tool.title} 
          className="w-10 h-10 sm:w-12 sm:h-12 object-contain transition-transform duration-300"
          onError={(e) => {
            (e.target as HTMLImageElement).src = 'https://via.placeholder.com/64/334155/FFFFFF?text=' + tool.title.charAt(0);
          }}
        />
        
        {/* Overlay Action Buttons - Only visible on hover */}
        <div className={`absolute inset-0 bg-black/60 flex items-center justify-center gap-1 transition-opacity duration-200 ${isHovered ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
           <button 
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleFavorite(tool.id);
            }}
            className={`p-1.5 rounded-full transition-transform hover:scale-110 ${tool.isFavorite ? 'text-yellow-400 bg-yellow-400/20' : 'text-slate-300 bg-white/10 hover:bg-white/20'}`}
            title="즐겨찾기"
          >
            <Icons.Star size={14} fill={tool.isFavorite ? "currentColor" : "none"} />
          </button>
          
          <button 
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onEdit(tool);
            }}
            className="p-1.5 rounded-full text-slate-300 bg-white/10 hover:bg-blue-500/20 hover:text-blue-400 transition-transform hover:scale-110"
            title="수정"
          >
            <Icons.Edit size={14} />
          </button>

          <button 
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if(confirm('삭제하시겠습니까?')) onDelete(tool.id);
            }}
            className="p-1.5 rounded-full text-slate-300 bg-white/10 hover:bg-red-500/20 hover:text-red-400 transition-transform hover:scale-110"
            title="삭제"
          >
            <Icons.Trash size={14} />
          </button>
        </div>
      </a>

      {/* Title */}
      <div className="text-center w-full px-1">
        <h3 className="font-medium text-slate-200 text-sm sm:text-base truncate leading-tight group-hover:text-indigo-300 transition-colors">
          {tool.title}
        </h3>
      </div>

      {/* Description Tooltip */}
      {isHovered && tool.description && (
        <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 z-50 w-48 p-2 bg-slate-900 border border-white/10 rounded-lg shadow-xl text-xs text-slate-300 text-center pointer-events-none animate-in fade-in zoom-in-95 duration-150 hidden sm:block">
           {tool.description}
           <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-slate-900 border-t border-l border-white/10 rotate-45"></div>
        </div>
      )}
    </div>
  );
};