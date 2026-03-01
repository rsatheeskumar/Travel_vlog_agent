import React, { useState, useEffect, useRef } from 'react';
import { DocumentaryData, SceneTiming, VideoFormat, AppMode } from '../types.ts';

interface DocumentaryPlayerProps {
  data: DocumentaryData;
  onReset: () => void;
}

export const DocumentaryPlayer: React.FC<DocumentaryPlayerProps> = ({ data, onReset }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [progress, setProgress] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [showSharePanel, setShowSharePanel] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const animationFrameRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const imagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  
  const LETTERBOX_HEIGHT = data.format === VideoFormat.LANDSCAPE ? 90 : 140;
  const TEXT_STAY_DURATION = data.mode === AppMode.TRAVEL ? 1.5 : 2.5; // Travel stays shorter
  const FADE_DURATION = 0.8;

  useEffect(() => {
    data.photos.forEach(p => {
      const img = new Image();
      img.src = p.url;
      imagesRef.current.set(p.id, img);
    });
  }, [data.photos]);

  const getPhotoForTime = (elapsed: number) => {
    let accumulated = 0;
    const totalTiming = data.sceneTimings.reduce((acc, t) => acc + t.durationSeconds, 0);
    const duration = data.audioBuffer?.duration || totalTiming;
    const factor = duration / totalTiming;

    for (const timing of data.sceneTimings) {
      const actualDuration = timing.durationSeconds * factor;
      if (elapsed < accumulated + actualDuration) {
        return { 
          id: timing.photoId, 
          progressInScene: (elapsed - accumulated) / actualDuration 
        };
      }
      accumulated += actualDuration;
    }
    const last = data.sceneTimings[data.sceneTimings.length - 1];
    return { id: last?.photoId, progressInScene: 1 };
  };

  const drawFrame = (elapsed: number, duration: number) => {
    const canvas = canvasRef.current;
    if (!canvas || !data.audioBuffer) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { id, progressInScene } = getPhotoForTime(elapsed);
    const currentImg = imagesRef.current.get(id);

    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (currentImg && currentImg.complete) {
      const imgAspect = currentImg.width / currentImg.height;
      const canvasAspect = canvas.width / canvas.height;
      let drawW, drawH;
      if (imgAspect > canvasAspect) {
        drawH = canvas.height;
        drawW = canvas.height * imgAspect;
      } else {
        drawW = canvas.width;
        drawH = canvas.width / imgAspect;
      }
      const scale = 1.05 + progressInScene * 0.15;
      const w = drawW * scale;
      const h = drawH * scale;
      const x = (canvas.width - w) / 2;
      const y = (canvas.height - h) / 2;
      ctx.drawImage(currentImg, x, y, w, h);
    }

    // Dynamic Theming
    const primaryColor = data.mode === AppMode.TRAVEL ? '#6366f1' : '#f59e0b'; // Indigo vs Amber
    const brandingText = data.mode === AppMode.TRAVEL ? 'TRAVEL VLOG // DISCOVERY SERIES' : 'LIFELOG // HERITAGE SERIES';

    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, canvas.width, LETTERBOX_HEIGHT);
    ctx.fillRect(0, canvas.height - LETTERBOX_HEIGHT, canvas.width, LETTERBOX_HEIGHT);

    const fontSize = data.format === VideoFormat.LANDSCAPE ? 18 : 22;
    ctx.font = `500 ${fontSize}px "Inter", sans-serif`;
    ctx.letterSpacing = "1.5px";
    
    const cleanScript = data.script.replace(/\[mood:.*?\]/g, '').trim();
    const words = cleanScript.split(' ');
    const maxWidth = canvas.width * 0.75;
    const allLines: string[] = [];
    let currentLine = '';

    for (const word of words) {
      if (ctx.measureText(currentLine + word).width > maxWidth) {
        allLines.push(currentLine.trim());
        currentLine = word + ' ';
      } else {
        currentLine += word + ' ';
      }
    }
    allLines.push(currentLine.trim());

    const numWindows = Math.ceil(allLines.length / 2);
    const windowDuration = duration / numWindows;
    const currentWindowIndex = Math.min(Math.floor(elapsed / windowDuration), numWindows - 1);
    const displayLines = allLines.slice(currentWindowIndex * 2, (currentWindowIndex * 2) + 2);

    const windowElapsed = elapsed % windowDuration;
    let alpha = 1.0;
    if (windowElapsed < 0.3) alpha = windowElapsed / 0.3;
    else if (windowElapsed > TEXT_STAY_DURATION) alpha = Math.max(0, 1 - (windowElapsed - TEXT_STAY_DURATION) / FADE_DURATION);

    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    displayLines.forEach((line, i) => {
      const yCenter = canvas.height - (LETTERBOX_HEIGHT / 2);
      const yOffset = (displayLines.length === 1) ? 0 : (i === 0 ? -12 : 12);
      ctx.fillText(line.toUpperCase(), canvas.width / 2, yCenter + yOffset);
    });
    ctx.globalAlpha = 1.0;

    ctx.font = '700 10px "Inter", sans-serif';
    ctx.fillStyle = primaryColor;
    ctx.globalAlpha = 0.6;
    ctx.letterSpacing = '5px';
    ctx.fillText(`${brandingText} // ${data.archetype.toUpperCase()}`, canvas.width / 2, LETTERBOX_HEIGHT / 2);
    ctx.globalAlpha = 1.0;

    if (isPlaying) {
      animationFrameRef.current = requestAnimationFrame(() => {
        if (!audioContextRef.current) return;
        const currentElapsed = audioContextRef.current.currentTime - startTimeRef.current;
        drawFrame(currentElapsed, duration);
        const p = (currentElapsed / duration) * 100;
        setProgress(Math.min(p, 100));
        if (p >= 100) handleStop();
      });
    }
  };

  const handleStart = async (record: boolean = false) => {
    if (!data.audioBuffer) return;
    setDownloadUrl(null);
    setProgress(0);
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    audioContextRef.current = ctx;
    if (ctx.state === 'suspended') await ctx.resume();
    const source = ctx.createBufferSource();
    source.buffer = data.audioBuffer;
    if (record && canvasRef.current) {
      const canvasStream = canvasRef.current.captureStream(30);
      const audioDest = ctx.createMediaStreamDestination();
      source.connect(audioDest);
      source.connect(ctx.destination);
      const recorder = new MediaRecorder(new MediaStream([...canvasStream.getVideoTracks(), ...audioDest.stream.getAudioTracks()]), { 
        mimeType: 'video/webm;codecs=vp9,opus',
        videoBitsPerSecond: 10000000 
      });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => setDownloadUrl(URL.createObjectURL(new Blob(chunks, { type: 'video/webm' })));
      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } else {
      source.connect(ctx.destination);
    }
    startTimeRef.current = ctx.currentTime;
    sourceRef.current = source;
    setIsPlaying(true);
    drawFrame(0, data.audioBuffer.duration);
  };

  const handleStop = () => {
    setIsPlaying(false);
    setIsRecording(false);
    if (recorderRef.current?.state !== 'inactive') recorderRef.current?.stop();
    if (sourceRef.current) try { sourceRef.current.stop(); } catch(e) {}
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
  };

  const canvasWidth = data.format === VideoFormat.LANDSCAPE ? 1280 : 720;
  const canvasHeight = data.format === VideoFormat.LANDSCAPE ? 720 : 1280;

  return (
    <div className="w-full max-w-5xl mx-auto space-y-12 animate-in relative pb-20">
      <div className={`relative rounded-[3rem] overflow-hidden bg-black border border-zinc-800/30 shadow-3xl group mx-auto ${data.format === VideoFormat.PORTRAIT ? 'max-w-[420px]' : 'max-w-full'}`}>
        <canvas ref={canvasRef} width={canvasWidth} height={canvasHeight} className="w-full h-auto block bg-black" />
        {!isPlaying && progress === 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/95 backdrop-blur-3xl z-50">
            <div className="text-center space-y-12 px-8">
              <div className="space-y-3">
                <div className={`w-12 h-1 mx-auto rounded-full mb-6 ${data.mode === AppMode.TRAVEL ? 'bg-indigo-500' : 'bg-amber-500'}`} />
                <h3 className="text-5xl font-serif italic text-white tracking-tight">Final Edit Ready</h3>
                <p className="text-zinc-500 text-[10px] uppercase tracking-[0.6em] font-black">Mode: {data.mode} Creator</p>
              </div>
              <div className="flex flex-col items-center justify-center gap-5">
                <button onClick={() => handleStart(false)} className="group bg-white text-black px-16 py-6 rounded-full font-black text-sm uppercase tracking-widest hover:scale-105 transition-all flex items-center gap-3 w-full justify-center shadow-2xl">
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                  Screen Premiere
                </button>
                <button onClick={() => handleStart(true)} className="bg-zinc-900 text-zinc-400 border border-zinc-800 px-12 py-6 rounded-full font-black text-sm uppercase tracking-widest hover:bg-zinc-800 hover:text-white transition-all w-full">
                  Master 4K Video
                </button>
              </div>
            </div>
          </div>
        )}
        {isRecording && (
          <div className={`absolute top-10 left-10 flex items-center gap-4 px-6 py-3 rounded-full animate-pulse z-50 shadow-2xl ${data.mode === AppMode.TRAVEL ? 'bg-indigo-600' : 'bg-amber-600'}`}>
            <div className="w-2.5 h-2.5 bg-white rounded-full" />
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white">Rendering Asset...</span>
          </div>
        )}
      </div>

      <div className="flex flex-col md:flex-row justify-between items-center gap-8 px-10">
        <button onClick={onReset} className="text-zinc-700 hover:text-white uppercase tracking-[0.5em] text-[9px] font-black transition-all border-b border-transparent hover:border-zinc-500 pb-1">
          Archive Project
        </button>
        <div className="flex items-center gap-4">
          {downloadUrl && (
            <>
              <button onClick={() => setShowSharePanel(true)} className={`${data.mode === AppMode.TRAVEL ? 'bg-indigo-600 hover:bg-indigo-500' : 'bg-amber-600 hover:bg-amber-500'} text-white px-8 py-4 rounded-full font-black text-[10px] uppercase tracking-[0.2em] transition-all shadow-xl shadow-indigo-500/10`}>
                Direct Social Post
              </button>
              <a href={downloadUrl} download="output.webm" className="bg-white text-black px-8 py-4 rounded-full font-black text-[10px] uppercase tracking-[0.2em] transition-all hover:scale-105">
                Download
              </a>
            </>
          )}
        </div>
      </div>

      {showSharePanel && data.socialMetadata && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 backdrop-blur-3xl p-6 animate-in">
          <div className="bg-[#0c0c0c] border border-zinc-800/50 rounded-[4rem] max-w-2xl w-full p-16 space-y-10 relative overflow-hidden shadow-3xl">
            <div className={`absolute top-0 left-0 w-full h-1 ${data.mode === AppMode.TRAVEL ? 'bg-indigo-500' : 'bg-amber-500'}`} />
            <div className="flex justify-between items-start">
              <div>
                <h4 className={`text-[10px] font-black uppercase tracking-[0.5em] mb-3 ${data.mode === AppMode.TRAVEL ? 'text-indigo-500' : 'text-amber-500'}`}>Social Strategy Agent</h4>
                <h3 className="text-4xl font-serif italic text-white tracking-tight">Vlog Ready</h3>
              </div>
              <button onClick={() => setShowSharePanel(false)} className="text-zinc-700 hover:text-white transition-colors">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M6 18L18 6M6 6l12 12"/></svg>
              </button>
            </div>
            <div className="space-y-8">
              <div className="bg-zinc-900/30 p-10 rounded-[2.5rem] border border-zinc-800/50 space-y-8">
                <div className="space-y-2">
                  <label className="text-[9px] uppercase tracking-[0.4em] font-black text-zinc-600">Generated Title</label>
                  <p className="text-white text-xl font-bold font-serif italic">{data.socialMetadata.title}</p>
                </div>
                <div className="space-y-2">
                  <label className="text-[9px] uppercase tracking-[0.4em] font-black text-zinc-600">Caption Body</label>
                  <p className="text-zinc-400 text-sm leading-relaxed font-light">{data.socialMetadata.description}</p>
                </div>
                <div className="flex flex-wrap gap-3">
                  {data.socialMetadata.hashtags.map((tag, i) => (
                    <span key={i} className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${data.mode === AppMode.TRAVEL ? 'bg-indigo-500/10 text-indigo-400' : 'bg-amber-500/10 text-amber-400'}`}>{tag}</span>
                  ))}
                </div>
              </div>
            </div>
            <div className="space-y-4">
              <button onClick={() => setShowSharePanel(false)} className="w-full bg-white text-black py-7 rounded-full font-black text-[11px] uppercase tracking-[0.5em] hover:bg-zinc-200 transition-all shadow-2xl">
                Post to {data.socialMetadata.platform}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};