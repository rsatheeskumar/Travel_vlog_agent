import React, { useState, useEffect } from 'react';
import { PhotoUpload } from './components/PhotoUpload.tsx';
import { DocumentaryPlayer } from './components/DocumentaryPlayer.tsx';
import { TravelPhoto, ProcessStatus, DocumentaryData, VideoFormat, StoryArchetype, AppMode } from './types.ts';
import { analyzePhotos, runDocumentaryAgent, generateVoiceover, decodePCM, generateSocialMetadata } from './services/geminiService.ts';

export default function App() {
  const [appMode, setAppMode] = useState<AppMode | null>(null);
  const [photos, setPhotos] = useState<TravelPhoto[]>([]);
  const [directive, setDirective] = useState('');
  const [format, setFormat] = useState<VideoFormat>(VideoFormat.LANDSCAPE);
  const [archetype, setArchetype] = useState<StoryArchetype>(StoryArchetype.ADVENTURE);
  const [status, setStatus] = useState<ProcessStatus>(ProcessStatus.IDLE);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DocumentaryData | null>(null);
  
  const [intermediateScript, setIntermediateScript] = useState('');
  const [intermediateTimings, setIntermediateTimings] = useState<any[]>([]);
  const [intermediateCitations, setIntermediateCitations] = useState<any[]>([]);

  // Adjust default archetype when mode changes
  useEffect(() => {
    if (appMode === AppMode.TRAVEL) setArchetype(StoryArchetype.ADVENTURE);
    if (appMode === AppMode.LIFE) setArchetype(StoryArchetype.LEGACY);
  }, [appMode]);

  const startAgenticProcess = async () => {
    if (photos.length === 0 || !appMode) return;
    setStatus(ProcessStatus.ANALYZING);
    setError(null);
    try {
      const descriptions = await analyzePhotos(photos, appMode);
      setStatus(ProcessStatus.THINKING);
      const { script, citations, timings } = await runDocumentaryAgent(descriptions, photos, directive, archetype, appMode);
      setIntermediateScript(script);
      setIntermediateTimings(timings);
      setIntermediateCitations(citations);
      setStatus(ProcessStatus.CONFIRMING);
    } catch (err: any) {
      setError(err.message || "Pipeline error.");
      setStatus(ProcessStatus.ERROR);
    }
  };

  const finalizeDocumentary = async () => {
    setStatus(ProcessStatus.POSTING);
    try {
      const socialMetadata = await generateSocialMetadata(intermediateScript, format, archetype);
      setStatus(ProcessStatus.NARRATING);
      const audioData = await generateVoiceover(intermediateScript);
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const audioBuffer = await decodePCM(audioData, audioCtx);
      setResult({
        script: intermediateScript,
        audioBuffer,
        photos,
        citations: intermediateCitations,
        sceneTimings: intermediateTimings,
        format,
        socialMetadata,
        archetype,
        mode: appMode!
      });
      setStatus(ProcessStatus.READY);
    } catch (err: any) {
      setError(err.message || "Finalization error.");
      setStatus(ProcessStatus.ERROR);
    }
  };

  const resetApp = () => {
    setPhotos([]);
    setResult(null);
    setAppMode(null);
    setStatus(ProcessStatus.IDLE);
    setDirective('');
    setError(null);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 md:p-12 max-w-7xl mx-auto relative">
      {/* Absolute Home Button for navigation */}
      {appMode && (
        <button 
          onClick={resetApp}
          className="fixed top-8 right-8 z-50 p-4 bg-zinc-900/50 hover:bg-white hover:text-black rounded-full transition-all border border-zinc-800 shadow-2xl group"
          title="Back to Mode Selection"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
        </button>
      )}

      <header className="text-center mb-16 animate-in">
        <button onClick={resetApp} className="group outline-none">
          <h1 className="text-6xl md:text-9xl font-serif mb-8 tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-white to-zinc-700 group-hover:from-white group-hover:to-white transition-all">
            AgenticLog
          </h1>
        </button>
        <p className="text-zinc-600 text-lg md:text-xl font-light tracking-[0.1em]">
          {appMode === AppMode.TRAVEL ? 'The Travel Memory Vlog Creator' : appMode === AppMode.LIFE ? 'The AI Life Documentary Platform' : 'Autonomous Media Storytelling Engine'}
        </p>
      </header>

      {/* Mode Selection Screen */}
      {!appMode && status === ProcessStatus.IDLE && (
        <div className="grid md:grid-cols-2 gap-8 w-full max-w-4xl animate-in">
          <button 
            onClick={() => setAppMode(AppMode.TRAVEL)}
            className="group relative h-[400px] bg-zinc-950 border border-zinc-900 rounded-[3rem] p-12 text-left hover:border-indigo-500/50 transition-all overflow-hidden"
          >
            <div className="absolute top-0 right-0 p-8">
              <div className="w-12 h-12 bg-indigo-500/10 rounded-full flex items-center justify-center group-hover:bg-indigo-500 transition-colors">
                <svg className="w-6 h-6 text-indigo-400 group-hover:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
              </div>
            </div>
            <div className="h-full flex flex-col justify-end space-y-4">
              <h2 className="text-4xl font-serif italic text-white">Travel Memory Vlog</h2>
              <p className="text-zinc-500 text-sm leading-relaxed">Turn your vacation captures into cinematic documentaries with historical research and landmark insights.</p>
              <div className="text-[10px] uppercase tracking-[0.4em] font-black text-indigo-400">Cinematic Adventure Mode</div>
            </div>
          </button>

          <button 
            onClick={() => setAppMode(AppMode.LIFE)}
            className="group relative h-[400px] bg-zinc-950 border border-zinc-900 rounded-[3rem] p-12 text-left hover:border-amber-500/50 transition-all overflow-hidden"
          >
            <div className="absolute top-0 right-0 p-8">
              <div className="w-12 h-12 bg-amber-500/10 rounded-full flex items-center justify-center group-hover:bg-amber-500 transition-colors">
                <svg className="w-6 h-6 text-amber-400 group-hover:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>
              </div>
            </div>
            <div className="h-full flex flex-col justify-end space-y-4">
              <h2 className="text-4xl font-serif italic text-white">Life Heritage Archive</h2>
              <p className="text-zinc-500 text-sm leading-relaxed">Preserve legacy, childhood, and life milestones. Research era-specific culture and preserve emotions forever.</p>
              <div className="text-[10px] uppercase tracking-[0.4em] font-black text-amber-400">Soulful Legacy Mode</div>
            </div>
          </button>
        </div>
      )}

      {/* Operational Screen */}
      {appMode && status === ProcessStatus.IDLE && (
        <div className="w-full space-y-16 animate-in">
          <PhotoUpload onPhotosSelected={setPhotos} disabled={false} />
          {photos.length > 0 && (
            <div className="max-w-2xl mx-auto space-y-10">
              <div className="space-y-4">
                <label className="text-[10px] uppercase tracking-[0.5em] font-black text-zinc-700 ml-1">Story Archetype</label>
                <div className="grid grid-cols-3 gap-3">
                  {Object.values(StoryArchetype)
                    .filter(a => appMode === AppMode.TRAVEL ? [StoryArchetype.ADVENTURE, StoryArchetype.CULTURAL, StoryArchetype.HIDDEN_GEM].includes(a) : [StoryArchetype.LEGACY, StoryArchetype.MILESTONE, StoryArchetype.DAILY].includes(a))
                    .map((arch) => (
                    <button 
                      key={arch}
                      onClick={() => setArchetype(arch)}
                      className={`py-4 px-2 rounded-2xl font-black text-[9px] uppercase tracking-widest transition-all border ${archetype === arch ? 'bg-white text-black border-white' : 'bg-zinc-950 text-zinc-600 border-zinc-900 hover:border-zinc-700'}`}
                    >
                      {arch}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button onClick={() => setFormat(VideoFormat.LANDSCAPE)} className={`py-5 rounded-full font-black text-[10px] uppercase tracking-widest transition-all ${format === VideoFormat.LANDSCAPE ? 'bg-zinc-800 text-white' : 'bg-zinc-950 text-zinc-700'}`}>Landscape (16:9)</button>
                <button onClick={() => setFormat(VideoFormat.PORTRAIT)} className={`py-5 rounded-full font-black text-[10px] uppercase tracking-widest transition-all ${format === VideoFormat.PORTRAIT ? 'bg-zinc-800 text-white' : 'bg-zinc-950 text-zinc-700'}`}>Vertical (9:16)</button>
              </div>

              <textarea 
                value={directive}
                onChange={(e) => setDirective(e.target.value)}
                placeholder={`Filmmaker's Intent (e.g. ${appMode === AppMode.TRAVEL ? "'Discovering the secrets of Paris'" : "'A nostalgic look at growing up in the 90s'"})...`}
                className="w-full bg-zinc-950 border border-zinc-900 rounded-[2rem] p-8 text-white focus:outline-none focus:border-indigo-500 h-40 resize-none placeholder:text-zinc-800"
              />

              <div className="flex gap-4">
                <button onClick={() => setAppMode(null)} className="bg-zinc-950 text-zinc-700 px-8 py-7 rounded-full font-black text-xs uppercase tracking-[0.5em]">Change Mode</button>
                <button onClick={startAgenticProcess} className={`flex-1 ${appMode === AppMode.TRAVEL ? 'bg-indigo-600' : 'bg-amber-600'} text-white py-7 rounded-full font-black text-sm uppercase tracking-[0.5em] hover:scale-[1.02] transition-all shadow-xl shadow-indigo-500/10`}>
                  Generate Narrative
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {status === ProcessStatus.CONFIRMING && (
        <div className="w-full max-w-4xl mx-auto space-y-12 animate-in py-10">
          <div className="text-center space-y-3">
            <h2 className="text-4xl font-serif italic text-white">Narrative Confirmation</h2>
            <p className="text-zinc-600 text-[10px] uppercase tracking-[0.5em] font-black">AI Crafted Research & Draft</p>
          </div>
          <div className="bg-zinc-900/30 border border-zinc-800/50 rounded-[3rem] p-12 space-y-8">
            <textarea 
              value={intermediateScript}
              onChange={(e) => setIntermediateScript(e.target.value)}
              className="w-full bg-black border border-zinc-800 rounded-3xl p-8 text-zinc-200 text-lg leading-relaxed focus:outline-none focus:border-indigo-500 h-64 resize-none"
            />
            <button onClick={finalizeDocumentary} className="w-full bg-white text-black py-6 rounded-full font-black text-xs uppercase tracking-[0.5em] hover:scale-105 transition-all">Approve Script & Master Video</button>
          </div>
        </div>
      )}

      {(status === ProcessStatus.ANALYZING || status === ProcessStatus.THINKING || status === ProcessStatus.POSTING || status === ProcessStatus.NARRATING) && (
        <div className="flex flex-col items-center py-32 space-y-12">
          <div className="relative w-20 h-20">
            <div className={`absolute inset-0 border-4 border-white/5 rounded-full`} />
            <div className={`absolute inset-0 border-t-4 ${appMode === AppMode.TRAVEL ? 'border-indigo-500' : 'border-amber-500'} rounded-full animate-spin`} />
          </div>
          <div className="text-center space-y-4">
            <h2 className="text-4xl font-serif italic text-white capitalize">{status.toLowerCase()}...</h2>
            <p className="text-zinc-600 text-[10px] uppercase tracking-[0.6em] font-black">Agentic Pipeline Orchestration Active</p>
          </div>
        </div>
      )}

      {status === ProcessStatus.READY && result && (
        <DocumentaryPlayer data={result} onReset={resetApp} />
      )}

      {error && (
        <div className="text-center space-y-8 py-20">
          <div className="bg-red-500/10 border border-red-500/20 p-12 rounded-[3rem] max-w-lg mx-auto">
            <p className="text-red-500 font-bold">{error}</p>
          </div>
          <button onClick={() => setStatus(ProcessStatus.IDLE)} className="text-zinc-600 hover:text-white uppercase tracking-[0.5em] text-[10px] font-black underline">Restart Process</button>
        </div>
      )}
    </div>
  );
}