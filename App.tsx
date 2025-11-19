import React, { useState, useEffect, useRef } from 'react';
import { Category, Tool, ToolFormData } from './types';
import { DEFAULT_CATEGORIES, DEFAULT_TOOLS } from './constants';
import { analyzeUrlOrName } from './services/geminiService';
import { Icons } from './components/Icons';
import { ToolCard } from './components/ToolCard';

// --- Helper Components ---

const Modal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ isOpen, onClose, title, children, maxWidth = 'max-w-md' }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className={`bg-[#1e293b] border border-white/10 rounded-3xl w-full ${maxWidth} shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]`}>
        <div className="flex items-center justify-between p-5 border-b border-white/5 bg-white/5 flex-shrink-0">
          <h2 className="text-xl font-bold text-white">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors p-1 rounded-full hover:bg-white/10">
            <Icons.Close size={20} />
          </button>
        </div>
        <div className="p-6 overflow-y-auto custom-scrollbar">
          {children}
        </div>
      </div>
    </div>
  );
};

// --- Main Application ---

const App = () => {
  // -- State --
  const [categories, setCategories] = useState<Category[]>(() => {
    const saved = localStorage.getItem('nexus_categories');
    return saved ? JSON.parse(saved) : DEFAULT_CATEGORIES;
  });

  const [tools, setTools] = useState<Tool[]>(() => {
    const saved = localStorage.getItem('nexus_tools');
    let parsedTools: Tool[] = saved ? JSON.parse(saved) : DEFAULT_TOOLS;
    
    // Data migration: Ensure all tools have isActive property
    if (parsedTools.length > 0 && typeof parsedTools[0].isActive === 'undefined') {
      parsedTools = parsedTools.map(t => ({ ...t, isActive: true }));
    }
    return parsedTools;
  });

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isManageModalOpen, setIsManageModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'tool' | 'category'>('tool');
  const [editingToolId, setEditingToolId] = useState<string | null>(null); // For Edit Mode
  
  // Form State
  const [newCategoryName, setNewCategoryName] = useState('');
  const [toolForm, setToolForm] = useState<ToolFormData>({
    title: '',
    url: '',
    description: '',
    categoryId: categories[0]?.id || '',
  });
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Drag and Drop State
  const dragItem = useRef<string | null>(null);

  // -- Effects --
  useEffect(() => {
    localStorage.setItem('nexus_categories', JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    localStorage.setItem('nexus_tools', JSON.stringify(tools));
  }, [tools]);

  // -- Handlers --

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;

    const newCat: Category = {
      id: `cat_${Date.now()}`,
      name: newCategoryName.trim(),
      icon: '📁' 
    };

    setCategories([...categories, newCat]);
    setNewCategoryName('');
    setIsAddModalOpen(false);
  };

  const handleSubmitTool = (e: React.FormEvent) => {
    e.preventDefault();
    if (!toolForm.title || !toolForm.url) return;

    let finalUrl = toolForm.url;
    if (!finalUrl.startsWith('http')) {
      finalUrl = 'https://' + finalUrl;
    }

    if (editingToolId) {
      // Update existing tool
      setTools(tools.map(t => t.id === editingToolId ? {
        ...t,
        title: toolForm.title,
        url: finalUrl,
        description: toolForm.description || '설명이 없습니다.',
        categoryId: toolForm.categoryId,
      } : t));
    } else {
      // Create new tool
      const newTool: Tool = {
        id: `tool_${Date.now()}`,
        title: toolForm.title,
        url: finalUrl,
        description: toolForm.description || '설명이 없습니다.',
        categoryId: toolForm.categoryId,
        isFavorite: false,
        isActive: true,
        createdAt: Date.now(),
      };
      setTools([newTool, ...tools]);
    }

    resetToolForm();
    setIsAddModalOpen(false);
  };

  const resetToolForm = () => {
    setToolForm({ title: '', url: '', description: '', categoryId: categories[0]?.id || '' });
    setEditingToolId(null);
  };

  const handleEditTool = (tool: Tool) => {
    setToolForm({
      title: tool.title,
      url: tool.url,
      description: tool.description,
      categoryId: tool.categoryId,
    });
    setEditingToolId(tool.id);
    setModalMode('tool');
    setIsAddModalOpen(true);
  };

  const handleDeleteTool = (id: string) => {
    setTools(tools.filter(t => t.id !== id));
  };

  const handleDeleteCategory = (id: string) => {
    if (tools.some(t => t.categoryId === id)) {
      alert('이 카테고리에 포함된 바로가기가 있습니다. 먼저 정리해주세요.');
      return;
    }
    if (confirm('정말 이 카테고리를 삭제하시겠습니까?')) {
      setCategories(categories.filter(c => c.id !== id));
      if (selectedCategory === id) setSelectedCategory('all');
    }
  };

  const handleToggleFavorite = (id: string) => {
    setTools(tools.map(t => t.id === id ? { ...t, isFavorite: !t.isFavorite } : t));
  };

  const handleToggleActive = (id: string) => {
    setTools(tools.map(t => t.id === id ? { ...t, isActive: !t.isActive } : t));
  };

  const handleAiAutoFill = async () => {
    const input = toolForm.url || toolForm.title;
    if (!input) {
      alert("URL을 입력해주세요.");
      return;
    }

    setIsAnalyzing(true);
    const categoryNames = categories.map(c => c.name);
    const result = await analyzeUrlOrName(input, categoryNames);
    setIsAnalyzing(false);

    if (result) {
      let matchedCatId = toolForm.categoryId;
      if (result.suggestedCategory) {
        const found = categories.find(c => c.name === result.suggestedCategory);
        if (found) {
          matchedCatId = found.id;
        } else {
            const fuzzy = categories.find(c => c.name.includes(result.suggestedCategory) || result.suggestedCategory.includes(c.name));
            if(fuzzy) matchedCatId = fuzzy.id;
        }
      }

      setToolForm({
        ...toolForm,
        title: result.title,
        description: result.description,
        url: toolForm.url || (input.startsWith('http') ? input : ''), 
        categoryId: matchedCatId
      });
    } else {
      alert("정보를 가져오지 못했습니다. 직접 입력해주세요.");
    }
  };

  // -- Drag and Drop Handlers --

  const handleDragStart = (e: React.DragEvent, id: string) => {
    // Only allow drag if not searching (to avoid order confusion)
    if (searchQuery) return;
    dragItem.current = id;
    // Set drag effect
    e.dataTransfer.effectAllowed = "move";
    // Optional: set a custom drag image or rely on browser default
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault(); // Necessary to allow dropping
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    const draggedId = dragItem.current;
    
    if (!draggedId || draggedId === targetId) return;

    // Reorder the tools array
    const newTools = [...tools];
    const draggedIndex = newTools.findIndex(t => t.id === draggedId);
    const targetIndex = newTools.findIndex(t => t.id === targetId);

    if (draggedIndex !== -1 && targetIndex !== -1) {
      // Remove dragged item
      const [removed] = newTools.splice(draggedIndex, 1);
      // Insert at target index
      newTools.splice(targetIndex, 0, removed);
      setTools(newTools);
    }
    
    dragItem.current = null;
  };

  // -- Filtering for Dashboard --
  const filteredTools = tools.filter(tool => {
    if (!tool.isActive) return false;

    const matchesCategory = selectedCategory === 'all' 
      ? true 
      : selectedCategory === 'favorites'
        ? tool.isFavorite
        : tool.categoryId === selectedCategory;
    
    const matchesSearch = tool.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          tool.description.toLowerCase().includes(searchQuery.toLowerCase());
    
    return matchesCategory && matchesSearch;
  });

  // Disable drag when searching to prevent confusion
  const isDragEnabled = !searchQuery;

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-200 font-sans selection:bg-pink-500/30">
      
      {/* Header & Nav */}
      <div className="sticky top-0 z-30 bg-[#0f172a]/90 backdrop-blur-xl border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-4">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              {/* Logo */}
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-fuchsia-500 via-purple-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-purple-500/30">
                <Icons.Palette size={22} className="text-white" />
              </div>
              <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-400 via-purple-400 to-indigo-400 tracking-tight">
                AI Palette
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden md:flex relative group">
                <Icons.Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-purple-400 transition-colors" size={18} />
                <input
                  type="text"
                  placeholder="검색..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-64 bg-slate-800/50 border border-white/10 rounded-full py-2 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500/50 focus:bg-slate-800 transition-all"
                />
              </div>
              
              <button
                onClick={() => setIsManageModalOpen(true)}
                className="flex items-center justify-center w-10 h-10 rounded-full bg-slate-800 hover:bg-slate-700 border border-white/5 text-slate-400 hover:text-white transition-all"
                title="도구 관리"
              >
                <Icons.Settings size={20} />
              </button>

              <button
                onClick={() => {
                  resetToolForm();
                  setModalMode('tool');
                  setIsAddModalOpen(true);
                }}
                className="flex items-center gap-2 bg-white text-slate-900 hover:bg-slate-200 px-4 py-2 rounded-full font-bold text-sm transition-all transform active:scale-95"
              >
                <Icons.Plus size={18} />
                <span className="hidden sm:inline">추가</span>
              </button>
            </div>
          </div>

          {/* Categories Scroll */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide -mx-4 px-4 md:mx-0 md:px-0">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`flex-shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-all border ${
                selectedCategory === 'all' 
                  ? 'bg-white text-slate-900 border-white shadow-[0_0_15px_rgba(255,255,255,0.3)]' 
                  : 'bg-slate-800/50 text-slate-400 border-white/5 hover:bg-slate-700 hover:text-white'
              }`}
            >
              전체
            </button>
            <button
              onClick={() => setSelectedCategory('favorites')}
              className={`flex-shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-all border ${
                selectedCategory === 'favorites' 
                  ? 'bg-yellow-400 text-slate-900 border-yellow-400 shadow-[0_0_15px_rgba(250,204,21,0.3)]' 
                  : 'bg-slate-800/50 text-slate-400 border-white/5 hover:bg-slate-700 hover:text-yellow-400'
              }`}
            >
              ★ 즐겨찾기
            </button>
            <div className="w-px h-6 bg-white/10 mx-1 flex-shrink-0"></div>
            {categories.map(cat => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex-shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-all border group relative ${
                  selectedCategory === cat.id 
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.4)]' 
                    : 'bg-slate-800/50 text-slate-400 border-white/5 hover:bg-slate-700 hover:text-white'
                }`}
                onContextMenu={(e) => {
                  e.preventDefault();
                  handleDeleteCategory(cat.id);
                }}
              >
                {cat.name}
              </button>
            ))}
            <button
              onClick={() => {
                setModalMode('category');
                setIsAddModalOpen(true);
              }}
              className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-800/50 border border-white/5 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition-all"
              title="카테고리 추가"
            >
              <Icons.Plus size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <main className="max-w-7xl mx-auto px-4 md:px-8 py-8 pb-32">
        {filteredTools.length > 0 ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-x-4 gap-y-8 sm:gap-x-8 sm:gap-y-10">
            {filteredTools.map(tool => (
              <ToolCard 
                key={tool.id} 
                tool={tool} 
                onDelete={handleDeleteTool}
                onEdit={handleEditTool}
                onToggleFavorite={handleToggleFavorite}
                isDraggable={isDragEnabled}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
              />
            ))}
            {/* Quick Add Placeholder */}
            <button
               onClick={() => {
                resetToolForm();
                setModalMode('tool');
                setIsAddModalOpen(true);
              }}
               className="group flex flex-col items-center gap-3 p-2 rounded-2xl hover:bg-white/5 transition-all duration-300 opacity-60 hover:opacity-100"
            >
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-[2rem] bg-slate-800 border-2 border-dashed border-slate-600 flex items-center justify-center group-hover:border-purple-500 group-hover:text-purple-400 transition-all">
                <Icons.Plus size={30} />
              </div>
              <span className="text-sm font-medium text-slate-500 group-hover:text-slate-300">추가하기</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500 animate-in fade-in zoom-in duration-300">
            <div className="w-20 h-20 bg-slate-800/50 rounded-full flex items-center justify-center mb-6 border border-white/5">
              <Icons.Search size={36} className="opacity-50" />
            </div>
            <p className="text-xl font-bold text-slate-400 mb-2">표시할 도구가 없습니다.</p>
            <button onClick={() => setIsManageModalOpen(true)} className="text-purple-400 hover:text-purple-300 underline text-sm">
              라이브러리에서 도구 추가하기
            </button>
          </div>
        )}
      </main>

      {/* Manage Tools Library Modal */}
      <Modal
        isOpen={isManageModalOpen}
        onClose={() => setIsManageModalOpen(false)}
        title="AI 도구 라이브러리 관리"
        maxWidth="max-w-4xl"
      >
        <div className="space-y-8">
          <p className="text-slate-400 text-sm bg-slate-800/50 p-3 rounded-lg border border-white/5">
            홈 화면에 표시할 AI 도구를 선택하세요. 체크된 항목만 메인 화면에 나타납니다.
          </p>
          
          {categories.map(cat => {
            const catTools = tools.filter(t => t.categoryId === cat.id);
            if (catTools.length === 0) return null;

            return (
              <div key={cat.id} className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2 border-b border-white/5 pb-2">
                  {cat.name}
                  <span className="text-xs font-normal text-slate-500 bg-slate-800 px-2 py-0.5 rounded-full">
                    {catTools.filter(t => t.isActive).length} / {catTools.length}
                  </span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {catTools.map(tool => (
                    <label 
                      key={tool.id}
                      className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all duration-200 ${
                        tool.isActive 
                          ? 'bg-purple-600/10 border-purple-500/30 hover:bg-purple-600/20' 
                          : 'bg-slate-800/50 border-white/5 hover:bg-slate-800'
                      }`}
                    >
                      <input 
                        type="checkbox" 
                        className="w-5 h-5 rounded text-purple-500 focus:ring-purple-500 bg-slate-700 border-slate-600"
                        checked={tool.isActive}
                        onChange={() => handleToggleActive(tool.id)}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-white truncate">{tool.title}</div>
                        <div className="text-xs text-slate-400 truncate">{tool.description}</div>
                      </div>
                      {tool.isFavorite && <Icons.Star size={14} className="text-yellow-400 flex-shrink-0" fill="currentColor" />}
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Modal>

      {/* Add/Edit Tool & Create Category Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={modalMode === 'category' ? '카테고리 생성' : (editingToolId ? '바로가기 수정' : '나만의 바로가기 추가')}
      >
        {modalMode === 'category' ? (
          <form onSubmit={handleAddCategory} className="space-y-5">
            <div>
              <label className="block text-sm font-bold text-slate-400 mb-2">카테고리 이름</label>
              <input
                type="text"
                required
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-purple-500 focus:outline-none transition-all"
                placeholder="예: 디자인, 개발, 글쓰기"
                autoFocus
              />
            </div>
            <button
              type="submit"
              className="w-full bg-purple-600 hover:bg-purple-500 text-white py-3 rounded-xl font-bold transition-all shadow-lg shadow-purple-900/20"
            >
              생성하기
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmitTool} className="space-y-5">
            <div className="space-y-2">
               <label className="block text-sm font-bold text-slate-400">웹사이트 주소 (URL)</label>
               <div className="flex gap-2">
                 <input
                  type="text"
                  value={toolForm.url}
                  onChange={(e) => setToolForm({ ...toolForm, url: e.target.value })}
                  className="flex-1 bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-purple-500 focus:outline-none transition-all"
                  placeholder="https://..."
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleAiAutoFill}
                  disabled={isAnalyzing}
                  className="bg-purple-600/20 hover:bg-purple-600/30 text-purple-400 px-4 rounded-xl font-medium transition-all disabled:opacity-50 flex items-center justify-center min-w-[60px]"
                  title="AI 자동 분석"
                >
                   {isAnalyzing ? <Icons.Grid className="animate-spin" size={20} /> : <Icons.Magic size={20} />}
                </button>
               </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-slate-400 mb-2">이름</label>
                <input
                  type="text"
                  required
                  value={toolForm.title}
                  onChange={(e) => setToolForm({ ...toolForm, title: e.target.value })}
                  className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-purple-500 focus:outline-none transition-all"
                  placeholder="도구 이름"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-400 mb-2">카테고리</label>
                <div className="relative">
                  <select
                    value={toolForm.categoryId}
                    onChange={(e) => setToolForm({ ...toolForm, categoryId: e.target.value })}
                    className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-purple-500 focus:outline-none appearance-none transition-all cursor-pointer"
                  >
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                  <Icons.More className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" size={16} />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-400 mb-2">설명 (선택)</label>
              <textarea
                value={toolForm.description}
                onChange={(e) => setToolForm({ ...toolForm, description: e.target.value })}
                className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-purple-500 focus:outline-none h-20 resize-none transition-all"
                placeholder="간략한 설명..."
              />
            </div>

            <button
              type="submit"
              className="w-full bg-purple-600 hover:bg-purple-500 text-white py-3 rounded-xl font-bold transition-all shadow-lg shadow-purple-900/20"
            >
              {editingToolId ? '수정 완료' : '추가하기'}
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default App;