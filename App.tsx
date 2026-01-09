
import React, { useState, useEffect, useRef } from 'react';
import { ImageSize, AspectRatio, Preset, GenerationHistory } from './types';
import { generateImage } from './services/geminiService';

// Icons
const SearchIcon = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>;
const PlusIcon = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>;
const DownloadIcon = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>;
const HistoryIcon = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const TrashIcon = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>;
const CloseIcon = () => <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>;
const SparklesIcon = () => <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-7.714 2.143L11 21l-2.286-6.857L1 12l7.714-2.143L11 3z" /></svg>;

// Fixed aistudio declaration to use interface augmentation correctly
declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

const DEFAULT_PRESETS: Preset[] = [
  { id: '1', name: 'Cyberpunk', prompt: 'neon lights, high-tech, futuristic city, cinematic atmosphere, 8k, photorealistic' },
  { id: '2', name: 'Studio Portrait', prompt: 'soft professional lighting, bokeh, clean minimalist background, ultra-detailed skin textures' },
  { id: '3', name: 'Ink Wash', prompt: 'traditional chinese ink wash painting style, elegant strokes, high contrast black and white' },
  { id: '4', name: 'Vaporwave', prompt: '80s retro aesthetic, pink and teal colors, lo-fi vibes, glitch art' }
];

export default function App() {
  const [prompt, setPrompt] = useState('');
  const [refImages, setRefImages] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [history, setHistory] = useState<GenerationHistory[]>([]);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showPresetModal, setShowPresetModal] = useState(false);
  const [selectedSize, setSelectedSize] = useState<ImageSize>(ImageSize.K1);
  const [selectedRatio, setSelectedRatio] = useState<AspectRatio>(AspectRatio.S1_1);
  const [selectedModel, setSelectedModel] = useState<'gemini-3-pro-image-preview' | 'gemini-2.5-flash-image'>('gemini-3-pro-image-preview');
  const [presets, setPresets] = useState<Preset[]>(() => {
    const saved = localStorage.getItem('nb-presets');
    return saved ? JSON.parse(saved) : DEFAULT_PRESETS;
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem('nb-presets', JSON.stringify(presets));
  }, [presets]);

  useEffect(() => {
    const checkKey = async () => {
      if (typeof window.aistudio !== 'undefined' && window.aistudio.hasSelectedApiKey) {
        const hasKey = await window.aistudio.hasSelectedApiKey();
        if (!hasKey) await window.aistudio.openSelectKey();
      }
    };
    checkKey();

    // Global Paste Support
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        // Fix: Use DataTransferItem type to access 'type' property
        const item = items[i];
        if (item.type.indexOf('image') !== -1) {
          const blob = item.getAsFile();
          if (blob) {
            const reader = new FileReader();
            // Fix: Cast blob to Blob type for reader.readAsDataURL
            reader.onloadend = () => setRefImages(prev => [...prev, reader.result as string]);
            reader.readAsDataURL(blob as Blob);
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  const handleGenerate = async () => {
    if (!prompt.trim() && refImages.length === 0) return;
    setIsGenerating(true);
    setResultImage(null);
    try {
      const imageUrl = await generateImage(prompt, refImages, { 
        size: selectedSize, 
        aspectRatio: selectedRatio,
      });
      setResultImage(imageUrl);
      const newEntry = { id: Date.now().toString(), url: imageUrl, prompt, timestamp: Date.now() };
      setHistory(prev => [newEntry, ...prev].slice(0, 50));
    } catch (error: any) {
      if (error?.message?.includes('Requested entity') && window.aistudio?.openSelectKey) await window.aistudio.openSelectKey();
      else alert("Generation failed: " + error.message);
    } finally { setIsGenerating(false); }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files) {
      Array.from(files).forEach(f => {
        if (f.type.startsWith('image/')) {
          const r = new FileReader();
          // Fix: Ensure file is treated as Blob
          r.onloadend = () => setRefImages(prev => [...prev, r.result as string]);
          r.readAsDataURL(f as Blob);
        }
      });
    }
  };

  const addPreset = () => {
    if (!prompt) return;
    const name = window.prompt("Preset Name?");
    if (name) setPresets([...presets, { id: Date.now().toString(), name, prompt }]);
  };

  return (
    <div className="flex h-screen w-full bg-[#050507] text-zinc-100 overflow-hidden">
      
      {/* Sidebar Controls */}
      <div className="w-[420px] border-r border-zinc-800 p-8 flex flex-col h-full bg-[#09090b] overflow-y-auto custom-scrollbar">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center font-black text-white">N</div>
          <h2 className="text-xl font-black uppercase tracking-widest text-zinc-300">Nano Pro Studio</h2>
        </div>

        {/* Reference Image Section */}
        <div className="mb-6 space-y-3">
          <div className="flex justify-between items-center">
            <label className="text-[10px] font-black text-zinc-600 uppercase tracking-[0.2em]">Reference Assets ({refImages.length})</label>
            <button 
              onClick={() => setShowHistoryModal(true)}
              className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition-colors"
            >
              <HistoryIcon /> From History
            </button>
          </div>
          
          <div 
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className="flex gap-3 overflow-x-auto pb-4 custom-scrollbar"
          >
            {refImages.map((img, idx) => (
              <div key={idx} className="relative flex-shrink-0 w-20 h-20 rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950 group">
                <img src={img} className="w-full h-full object-cover" />
                <button 
                  onClick={() => setRefImages(prev => prev.filter((_, i) => i !== idx))}
                  className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-red-500"
                >
                  <TrashIcon />
                </button>
              </div>
            ))}
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="flex-shrink-0 w-20 h-20 rounded-xl border-2 border-dashed border-zinc-800 flex flex-col items-center justify-center text-zinc-600 hover:border-indigo-500 hover:text-indigo-400 transition-all bg-zinc-950/50"
            >
              <PlusIcon />
              <span className="text-[8px] font-bold mt-1">UPLOAD</span>
            </button>
          </div>
          <input type="file" ref={fileInputRef} className="hidden" accept="image/*" multiple onChange={(e) => {
            const files = e.target.files;
            if (files) Array.from(files).forEach(f => {
               const r = new FileReader(); r.onloadend = () => setRefImages(prev => [...prev, r.result as string]); r.readAsDataURL(f as Blob);
            });
            e.target.value = '';
          }} />
          <p className="text-[9px] text-zinc-700 font-bold uppercase text-center italic">Paste (Ctrl+V) or Drag images here</p>
        </div>

        {/* Prompt Input */}
        <div className="flex-1 flex flex-col min-h-[200px]">
          <div className="flex justify-between items-center mb-2">
            <label className="text-[10px] font-black text-zinc-600 uppercase tracking-widest">Visionary Prompt</label>
            <div className="flex gap-2">
              <button onClick={addPreset} className="text-[9px] font-bold text-zinc-500 hover:text-indigo-400 transition-colors">SAVE PRESET</button>
              <button onClick={() => setShowPresetModal(true)} className="px-2 py-0.5 bg-zinc-800 rounded text-[10px] font-bold text-indigo-400 border border-indigo-500/20">LIBRARY</button>
            </div>
          </div>
          <textarea 
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Type your creative vision..."
            className="w-full flex-1 p-5 rounded-2xl bg-zinc-950 border border-zinc-800 focus:border-indigo-500/50 outline-none resize-none text-sm leading-relaxed text-zinc-300 placeholder:text-zinc-700 shadow-inner"
          />
        </div>

        {/* Global Settings UI */}
        <div className="mt-8 space-y-6 bg-zinc-950/50 p-6 rounded-3xl border border-zinc-800">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-zinc-600 uppercase tracking-widest">Model</label>
              <select 
                value={selectedModel} 
                onChange={(e) => setSelectedModel(e.target.value as any)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl py-2 px-3 text-[10px] font-black outline-none focus:border-indigo-500/50"
              >
                <option value="gemini-3-pro-image-preview">NanoBanana Pro (3.0)</option>
                <option value="gemini-2.5-flash-image">NanoBanana Lite (2.5)</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-zinc-600 uppercase tracking-widest">Size</label>
              <div className="flex bg-zinc-900 rounded-xl p-1 border border-zinc-800">
                {[ImageSize.K1, ImageSize.K2, ImageSize.K4].map(size => (
                  <button key={size} onClick={() => setSelectedSize(size)} className={`flex-1 py-1.5 text-[9px] font-black rounded-lg transition-all ${selectedSize === size ? 'bg-indigo-600 text-white shadow-lg' : 'text-zinc-500 hover:text-zinc-300'}`}>{size}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-zinc-600 uppercase tracking-widest">Aspect Ratio</label>
            <div className="grid grid-cols-5 gap-2">
              {Object.values(AspectRatio).map(ratio => (
                <button key={ratio} onClick={() => setSelectedRatio(ratio)} className={`py-2 text-[9px] font-black rounded-lg border transition-all ${selectedRatio === ratio ? 'bg-indigo-600/10 border-indigo-600 text-indigo-400' : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:border-zinc-600'}`}>
                  {ratio}
                </button>
              ))}
            </div>
          </div>

          <button 
            onClick={handleGenerate}
            disabled={isGenerating || (!prompt && refImages.length === 0)}
            className={`w-full py-4 rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-2xl transition-all active:scale-95 flex items-center justify-center gap-3 ${isGenerating ? 'bg-zinc-800 text-zinc-600 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-500 text-white'}`}
          >
            {isGenerating ? <div className="w-4 h-4 border-2 border-zinc-600 border-t-zinc-400 rounded-full animate-spin" /> : <SparklesIcon />}
            {isGenerating ? "Synthesizing..." : "Initiate Forge"}
          </button>
        </div>
      </div>

      {/* Result Display Area */}
      <div className="flex-1 flex items-center justify-center p-12 relative bg-[#050507]">
        <div className="absolute inset-0 opacity-20 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at center, #4f46e5 0%, transparent 70%)' }}></div>
        
        {resultImage ? (
          <div className="relative group animate-in zoom-in duration-500 max-w-full max-h-full">
            <img src={resultImage} className="max-w-full max-h-[85vh] rounded-[40px] shadow-[0_40px_100px_rgba(0,0,0,0.8)] border border-white/5" alt="Generated result" />
            <button 
               onClick={() => {
                 const link = document.createElement('a');
                 link.href = resultImage;
                 link.download = `nano-forge-${Date.now()}.png`;
                 link.click();
               }}
               className="absolute top-6 right-6 bg-zinc-900/80 backdrop-blur-xl p-4 rounded-2xl opacity-0 group-hover:opacity-100 transition-all border border-white/10 hover:bg-white hover:text-black shadow-2xl"
            >
               <DownloadIcon />
            </button>
          </div>
        ) : (
          <div className="text-zinc-800 flex flex-col items-center gap-8 text-center max-w-sm opacity-30 select-none">
            <div className="w-32 h-32 rounded-[40px] border-4 border-dashed border-zinc-900 flex items-center justify-center bg-zinc-950 shadow-2xl">
               <SearchIcon />
            </div>
            <div>
              <h3 className="text-zinc-500 font-black uppercase tracking-[0.4em] text-xl mb-4">Forge Engine Ready</h3>
              <p className="text-xs font-medium leading-relaxed italic text-zinc-600">Combine text and images to manifest high-fidelity professional outputs.</p>
            </div>
          </div>
        )}
      </div>

      {/* History Archive Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-8 bg-black/95 backdrop-blur-2xl">
          <div className="bg-[#09090b] border border-zinc-800 rounded-[50px] w-full max-w-6xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-10 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/20">
              <h3 className="text-2xl font-black text-white uppercase tracking-tighter">Forge History</h3>
              <button onClick={() => setShowHistoryModal(false)} className="bg-zinc-800 text-zinc-400 p-4 rounded-full hover:bg-white hover:text-black transition-all shadow-xl"><CloseIcon /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-10 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 custom-scrollbar">
              {history.map(item => (
                <div key={item.id} className="group relative aspect-square rounded-[32px] overflow-hidden border border-zinc-800 bg-zinc-950 shadow-2xl">
                  <img src={item.url} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                  <div className="absolute inset-0 bg-black/80 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center gap-4 p-6 transition-all duration-300">
                     <p className="text-[8px] text-zinc-400 line-clamp-2 text-center italic">{item.prompt}</p>
                     <div className="flex gap-2 w-full">
                        <button onClick={() => { setRefImages(prev => [...prev, item.url]); setShowHistoryModal(false); }} className="flex-1 bg-indigo-600 py-3 rounded-xl text-[9px] font-black uppercase hover:bg-indigo-500">Add to Refs</button>
                        <button onClick={() => { setResultImage(item.url); setPrompt(item.prompt); setShowHistoryModal(false); }} className="flex-1 bg-zinc-700 py-3 rounded-xl text-[9px] font-black uppercase hover:bg-zinc-600">View</button>
                     </div>
                  </div>
                </div>
              ))}
              {history.length === 0 && <div className="col-span-full py-40 text-center text-zinc-800 font-black uppercase tracking-widest">No entries found</div>}
            </div>
          </div>
        </div>
      )}

      {/* Presets Modal */}
      {showPresetModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-8 bg-black/80 backdrop-blur-lg">
          <div className="bg-[#0c0c0e] border border-zinc-800 rounded-[40px] w-full max-w-xl shadow-2xl flex flex-col overflow-hidden max-h-[80vh]">
            <div className="p-8 border-b border-zinc-800 flex justify-between items-center">
              <h3 className="text-lg font-black text-white uppercase tracking-widest">Creative Library</h3>
              <button onClick={() => setShowPresetModal(false)} className="text-zinc-500 hover:text-white transition-colors"><CloseIcon /></button>
            </div>
            <div className="p-8 flex-1 overflow-y-auto custom-scrollbar space-y-4">
              {presets.map(p => (
                <div key={p.id} className="p-6 rounded-3xl bg-zinc-950/50 border border-zinc-800 hover:border-indigo-500/40 hover:bg-indigo-500/[0.03] transition-all group flex justify-between items-start">
                  <div className="cursor-pointer flex-1" onClick={() => { setPrompt(p.prompt); setShowPresetModal(false); }}>
                    <div className="text-xs font-black text-zinc-100 uppercase tracking-widest group-hover:text-indigo-400 transition-colors">{p.name}</div>
                    <div className="text-[10px] text-zinc-500 italic mt-2 line-clamp-2 leading-relaxed">{p.prompt}</div>
                  </div>
                  <button onClick={() => setPresets(presets.filter(pr => pr.id !== p.id))} className="text-zinc-800 hover:text-red-500 p-2"><TrashIcon /></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
