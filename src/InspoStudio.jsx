import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clapperboard,
  Film,
  Image as ImageIcon,
  Instagram,
  KeyRound,
  Link2,
  Loader2,
  Music,
  Sparkles,
  StickyNote,
  Trophy,
  Wand2,
  X,
} from 'lucide-react';
import { analyzeMoodboard, Anthropic } from './lib/claude.js';
import { extractVideoFrames, fileToImageDataUrl } from './lib/media.js';

const DIRECTION_PRESETS = [
  { id: 'groove', label: 'Groove Socials classic', prompt: 'Stay in the Groove Socials lane: Hip Hop, R&B and Funk from the 1970s to the 2000s. Nostalgic, groove-based, danceable.' },
  { id: 'any', label: 'Any genre / era', prompt: 'Any genre or era is fair game — follow the board wherever it leads.' },
  { id: 'lyrical', label: 'Slow & lyrical', prompt: 'Lean slower and more lyrical — songs with space for musicality, waves and storytelling.' },
  { id: 'hype', label: 'High energy', prompt: 'Lean high-energy — songs that hit hard, with clear accents and drops to choreograph to.' },
];

let nextId = 1;
const uid = () => `item-${nextId++}`;

function searchUrls(song) {
  const q = encodeURIComponent(`${song.title} ${song.artist}`);
  return {
    spotify: `https://open.spotify.com/search/${q}`,
    youtube: `https://www.youtube.com/results?search_query=${q}`,
  };
}

export default function InspoStudio() {
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('inspo_api_key') || '');
  const [keyPanelOpen, setKeyPanelOpen] = useState(() => !localStorage.getItem('inspo_api_key'));
  const [items, setItems] = useState([]);
  const [busyFiles, setBusyFiles] = useState(0);
  const [noteDraft, setNoteDraft] = useState('');
  const [linkDraft, setLinkDraft] = useState('');
  const [linkCaption, setLinkCaption] = useState('');
  const [preset, setPreset] = useState(() => localStorage.getItem('inspo_preset') || 'groove');
  const [extraDirection, setExtraDirection] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('inspo_preset', preset);
  }, [preset]);

  const saveKey = (value) => {
    setApiKey(value);
    if (value) localStorage.setItem('inspo_api_key', value);
    else localStorage.removeItem('inspo_api_key');
  };

  const addFiles = useCallback(async (fileList) => {
    const files = Array.from(fileList);
    setError('');
    for (const file of files) {
      setBusyFiles((n) => n + 1);
      try {
        if (file.type.startsWith('image/')) {
          const dataUrl = await fileToImageDataUrl(file);
          setItems((prev) => [...prev, { id: uid(), type: 'image', name: file.name, dataUrl }]);
        } else if (file.type.startsWith('video/')) {
          const frames = await extractVideoFrames(file);
          setItems((prev) => [...prev, { id: uid(), type: 'video', name: file.name, frames }]);
        } else {
          setError(`"${file.name}" isn't an image or video file.`);
        }
      } catch (e) {
        setError(e.message);
      } finally {
        setBusyFiles((n) => n - 1);
      }
    }
  }, []);

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
  };

  const addNote = () => {
    const text = noteDraft.trim();
    if (!text) return;
    setItems((prev) => [...prev, { id: uid(), type: 'note', text }]);
    setNoteDraft('');
  };

  const addLink = () => {
    const url = linkDraft.trim();
    if (!url) return;
    setItems((prev) => [...prev, { id: uid(), type: 'link', url, caption: linkCaption.trim() }]);
    setLinkDraft('');
    setLinkCaption('');
  };

  const removeItem = (id) => setItems((prev) => prev.filter((i) => i.id !== id));

  const visualCount = items.filter((i) => i.type === 'image' || i.type === 'video').length;
  const canAnalyze = apiKey && items.length > 0 && !analyzing && busyFiles === 0;

  const runAnalysis = async () => {
    setAnalyzing(true);
    setError('');
    setResult(null);
    const presetPrompt = DIRECTION_PRESETS.find((p) => p.id === preset)?.prompt || '';
    const direction = [presetPrompt, extraDirection.trim()].filter(Boolean).join(' ');
    try {
      const analysis = await analyzeMoodboard({ apiKey, items, direction });
      setResult(analysis);
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) {
        setError('That API key was rejected — double-check it and try again.');
        setKeyPanelOpen(true);
      } else if (e instanceof Anthropic.RateLimitError) {
        setError('Rate limited — wait a minute and try again.');
      } else if (e instanceof Anthropic.APIConnectionError) {
        setError('Could not reach the Claude API — check your connection and try again.');
      } else if (e instanceof Anthropic.APIError) {
        setError(`The Claude API returned an error (${e.status}): ${e.message}`);
      } else {
        setError(e.message || 'Something went wrong analyzing the board.');
      }
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-rose-500 selection:text-white">
      {/* Header */}
      <header className="sticky top-0 z-50 backdrop-blur-lg bg-slate-950/75 border-b border-purple-500/10 px-4 md:px-8 py-4">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
            <a href="#" className="p-2 rounded-full hover:bg-slate-800 transition" title="Back to Groove Socials">
              <ArrowLeft className="w-4 h-4 text-slate-400" />
            </a>
            <span className="text-lg md:text-xl font-black bg-gradient-to-r from-purple-400 via-rose-400 to-amber-400 bg-clip-text text-transparent tracking-tight">
              INSPO STUDIO
            </span>
            <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-950/40 text-purple-300 border border-purple-500/20">
              by Groove Socials
            </span>
          </div>
          <button
            onClick={() => setKeyPanelOpen((v) => !v)}
            className={`px-4 py-2 text-xs font-bold rounded-full border transition flex items-center gap-2 ${apiKey ? 'border-emerald-500/30 text-emerald-300 bg-emerald-500/10' : 'border-amber-500/40 text-amber-300 bg-amber-500/10'}`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            {apiKey ? 'API key set' : 'Set API key'}
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 md:px-8 py-10 space-y-10">
        {/* Intro */}
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-950/30 border border-purple-500/20 text-purple-300 text-[11px] font-bold tracking-widest uppercase">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Inspiration → Song
          </div>
          <h1 className="text-3xl md:text-5xl font-black tracking-tight leading-tight">
            Build a moodboard.{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-rose-400 to-amber-300">
              Get your song.
            </span>
          </h1>
          <p className="text-sm md:text-base text-slate-400 font-light">
            Drop in photos, video clips (saved reels work great), notes and links. The studio reads the vibe and
            suggests songs to choreograph to — with BPMs and a starting idea for each.
          </p>
        </div>

        {/* API key panel */}
        {keyPanelOpen && (
          <div className="max-w-2xl mx-auto p-6 rounded-3xl bg-slate-900/80 border border-amber-500/20 space-y-3">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
              <KeyRound className="w-4 h-4" /> Claude API key
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              The studio talks to Claude directly from your browser — there's no server. Paste an Anthropic API key
              (from{' '}
              <a href="https://platform.claude.com/" target="_blank" rel="noopener noreferrer" className="underline text-purple-300">
                platform.claude.com
              </a>
              ). It's stored only in this browser, never uploaded anywhere else.
            </p>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => saveKey(e.target.value)}
              placeholder="sk-ant-..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm font-mono focus:outline-none focus:border-purple-500"
            />
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* LEFT: moodboard builder */}
          <section className="space-y-5">
            <h2 className="text-sm font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
              <Clapperboard className="w-4 h-4 text-purple-400" /> Your moodboard
            </h2>

            {/* Drop zone */}
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-3xl border-2 border-dashed p-8 text-center transition ${dragOver ? 'border-rose-400 bg-rose-500/10' : 'border-slate-700 bg-slate-900/40 hover:border-purple-500/50'}`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                multiple
                className="hidden"
                onChange={(e) => { if (e.target.files?.length) addFiles(e.target.files); e.target.value = ''; }}
              />
              <div className="flex justify-center gap-3 mb-3 text-slate-500">
                <ImageIcon className="w-6 h-6" />
                <Film className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-300">Drop photos & video clips here, or click to browse</p>
              <p className="text-xs text-slate-500 mt-1">
                Videos are sampled into frames in your browser — a saved/downloaded reel (.mp4) works perfectly.
              </p>
              {busyFiles > 0 && (
                <p className="text-xs text-purple-300 mt-2 flex items-center justify-center gap-1.5">
                  <Loader2 className="w-3 h-3 animate-spin" /> processing {busyFiles} file{busyFiles > 1 ? 's' : ''}…
                </p>
              )}
            </div>

            {/* Note + link inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl bg-slate-900/60 border border-white/5 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                  <StickyNote className="w-3.5 h-3.5 text-amber-400" /> Add a note
                </div>
                <textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder='e.g. "golden hour, slow-motion, feels like coming home"'
                  rows={2}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-purple-500 resize-none"
                />
                <button onClick={addNote} disabled={!noteDraft.trim()} className="w-full py-2 text-xs font-bold rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 transition">
                  Add note
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/60 border border-white/5 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                  <Instagram className="w-3.5 h-3.5 text-rose-400" /> Add a link
                </div>
                <input
                  value={linkDraft}
                  onChange={(e) => setLinkDraft(e.target.value)}
                  placeholder="https://www.instagram.com/reel/…"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-purple-500"
                />
                <input
                  value={linkCaption}
                  onChange={(e) => setLinkCaption(e.target.value)}
                  placeholder="What's in it? (links can't be opened — describe it)"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-purple-500"
                />
                <button onClick={addLink} disabled={!linkDraft.trim()} className="w-full py-2 text-xs font-bold rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 transition">
                  Add link
                </button>
                <p className="text-[10px] text-slate-500 leading-snug">
                  Tip: for the strongest read, save the reel and drop the video file above — the studio can actually see it that way.
                </p>
              </div>
            </div>

            {/* Board grid */}
            {items.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {items.map((item) => (
                  <div key={item.id} className="relative group rounded-2xl overflow-hidden border border-white/5 bg-slate-900/60">
                    <button
                      onClick={() => removeItem(item.id)}
                      className="absolute top-2 right-2 z-10 p-1 rounded-full bg-slate-950/80 text-slate-300 opacity-0 group-hover:opacity-100 transition"
                      title="Remove"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    {item.type === 'image' && (
                      <img src={item.dataUrl} alt={item.name} className="w-full h-32 object-cover" />
                    )}
                    {item.type === 'video' && (
                      <div className="relative">
                        <img src={item.frames[0]} alt={item.name} className="w-full h-32 object-cover" />
                        <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-slate-950/80 text-[10px] font-bold text-rose-300 flex items-center gap-1">
                          <Film className="w-3 h-3" /> {item.frames.length} frames
                        </span>
                      </div>
                    )}
                    {item.type === 'note' && (
                      <div className="h-32 p-3 text-xs text-amber-100/90 italic leading-snug overflow-hidden bg-gradient-to-br from-amber-500/10 to-slate-900">
                        "{item.text}"
                      </div>
                    )}
                    {item.type === 'link' && (
                      <div className="h-32 p-3 text-xs space-y-1 overflow-hidden bg-gradient-to-br from-rose-500/10 to-slate-900">
                        <Link2 className="w-4 h-4 text-rose-300" />
                        <div className="text-rose-200 break-all leading-snug">{item.url}</div>
                        {item.caption && <div className="text-slate-400 italic">"{item.caption}"</div>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Direction */}
            <div className="p-5 rounded-3xl bg-slate-900/60 border border-white/5 space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Direction</div>
              <div className="flex flex-wrap gap-2">
                {DIRECTION_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setPreset(p.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${preset === p.id ? 'bg-gradient-to-r from-purple-600 to-rose-600 border-transparent text-white' : 'border-slate-700 text-slate-400 hover:border-purple-500/50'}`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <input
                value={extraDirection}
                onChange={(e) => setExtraDirection(e.target.value)}
                placeholder='Anything else? e.g. "for a 1-minute solo, clean lyrics only"'
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-purple-500"
              />
            </div>

            {/* Analyze */}
            <button
              onClick={runAnalysis}
              disabled={!canAnalyze}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-purple-600 via-rose-600 to-amber-500 text-white font-extrabold text-base flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed transition shadow-xl shadow-purple-500/20"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" /> Reading your moodboard…
                </>
              ) : (
                <>
                  <Wand2 className="w-5 h-5" /> Find my song
                </>
              )}
            </button>
            {!apiKey && items.length > 0 && (
              <p className="text-xs text-amber-300 text-center">Set your API key (top right) to analyze the board.</p>
            )}
            {visualCount === 0 && items.length > 0 && (
              <p className="text-xs text-slate-500 text-center">
                Works with notes alone, but adding a photo or clip gives a much stronger read.
              </p>
            )}
            {error && (
              <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm">{error}</div>
            )}
          </section>

          {/* RIGHT: results */}
          <section className="space-y-5">
            <h2 className="text-sm font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
              <Music className="w-4 h-4 text-rose-400" /> The read
            </h2>

            {!result && !analyzing && (
              <div className="rounded-3xl border border-white/5 bg-slate-900/40 p-10 text-center text-slate-500 text-sm">
                Your mood analysis and song suggestions will land here.
              </div>
            )}

            {analyzing && (
              <div className="rounded-3xl border border-purple-500/20 bg-slate-900/60 p-10 text-center space-y-3">
                <Loader2 className="w-8 h-8 animate-spin text-purple-400 mx-auto" />
                <p className="text-sm text-slate-300 font-semibold">Studying the board…</p>
                <p className="text-xs text-slate-500">Colour, light, motion, era cues — then matching songs to it.</p>
              </div>
            )}

            {result && (
              <div className="space-y-4">
                {/* Mood card */}
                <div className="p-6 rounded-3xl bg-gradient-to-br from-purple-950/40 to-slate-900/80 border border-purple-500/20 space-y-3">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-purple-300">Mood read</div>
                  <p className="text-sm text-slate-200 leading-relaxed">{result.mood.summary}</p>
                  <div className="text-xs text-slate-400">
                    <span className="font-bold text-amber-300">Energy:</span> {result.mood.energy}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {result.mood.movement_qualities.map((q, i) => (
                      <span key={`q-${i}`} className="px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-200 text-[11px] font-semibold">
                        {q}
                      </span>
                    ))}
                    {result.mood.keywords.map((k, i) => (
                      <span key={`k-${i}`} className="px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 text-[11px]">
                        {k}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Songs */}
                {result.songs.map((song, i) => {
                  const urls = searchUrls(song);
                  return (
                    <div
                      key={`song-${i}`}
                      className={`p-5 rounded-3xl border space-y-3 ${song.is_top_pick ? 'bg-gradient-to-br from-amber-500/10 to-slate-900/80 border-amber-500/30' : 'bg-slate-900/60 border-white/5'}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          {song.is_top_pick && (
                            <div className="text-[10px] font-black uppercase tracking-widest text-amber-300 flex items-center gap-1 mb-1">
                              <Trophy className="w-3 h-3" /> Top pick
                            </div>
                          )}
                          <div className="font-extrabold text-white text-base leading-tight">{song.title}</div>
                          <div className="text-sm text-slate-400">{song.artist}</div>
                        </div>
                        <div className="text-right text-[11px] text-slate-500 shrink-0">
                          <div>{song.year} · {song.genre}</div>
                          <div className="font-mono text-purple-300">{song.bpm} BPM</div>
                        </div>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        <span className="font-bold text-purple-300">Why it fits: </span>{song.why_it_fits}
                      </p>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        <span className="font-bold text-rose-300">Choreo starting point: </span>{song.choreo_idea}
                      </p>
                      <div className="flex gap-2 pt-1">
                        <a href={urls.spotify} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 transition">
                          Find on Spotify
                        </a>
                        <a href={urls.youtube} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 transition">
                          Find on YouTube
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>

      <footer className="border-t border-white/5 py-8 px-4 text-center text-xs text-slate-500">
        Inspo Studio · a Groove Socials tool · your moodboard and API key stay in your browser
      </footer>
    </div>
  );
}
