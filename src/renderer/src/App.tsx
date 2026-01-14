import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
    Scissors,
    Download,
    Settings,
    Play,
    X,
    ChevronDown,
    Youtube,
    Info,
    CheckCircle2,
    AlertCircle
} from 'lucide-react'

function App() {
    const [url, setUrl] = useState('')
    const [loading, setLoading] = useState(false)
    const [videoInfo, setVideoInfo] = useState<any>(null)
    const [range, setRange] = useState({ start: 0, end: 60 })
    const [format, setFormat] = useState('mp4')
    const [qualityId, setQualityId] = useState('')
    const [isDownloading, setIsDownloading] = useState(false)
    const [progress, setProgress] = useState(0)
    const [showSettings, setShowSettings] = useState(false)
    const [status, setStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null)
    const [customPath, setCustomPath] = useState('')

    const handleSelectFolder = async () => {
        try {
            const path = await window.ipcRenderer.invoke('select-folder')
            if (path) setCustomPath(path)
        } catch (error) {
            console.error('Folder selection failed:', error)
        }
    }

    const handleFetch = async () => {
        if (!url) return
        setLoading(true)
        setStatus(null)
        try {
            const info = await window.ipcRenderer.invoke('get-video-info', url)
            setVideoInfo(info)
            setRange({ start: 0, end: Math.min(info.duration, 60) })
            if (info.formats && info.formats.length > 0) {
                setQualityId(info.formats[0].id)
            }
        } catch (error: any) {
            setStatus({ type: 'error', message: 'Video bilgileri alınamadı: ' + error.message })
        } finally {
            setLoading(false)
        }
    }

    const handleDownload = async () => {
        if (!videoInfo || isDownloading) return
        setIsDownloading(true)
        setProgress(0)
        setStatus(null)

        try {
            const result = await window.ipcRenderer.invoke('download-and-cut', {
                url,
                start: range.start.toString(),
                end: range.end.toString(),
                format,
                qualityId,
                customPath
            })

            if (result) {
                setStatus({ type: 'success', message: 'Dosya başarıyla kaydedildi: ' + result })
            }
        } catch (error: any) {
            console.error('Download error:', error)
            setStatus({ type: 'error', message: 'İndirme hatası: ' + error.message })
        } finally {
            setIsDownloading(false)
            setProgress(0)
        }
    }

    useEffect(() => {
        const handleProgress = (_: any, p: number) => setProgress(p)
        window.ipcRenderer.on('download-progress', handleProgress)
        return () => {
            window.ipcRenderer.off('download-progress', handleProgress)
        }
    }, [])

    const formatTime = (seconds: number) => {
        const h = Math.floor(seconds / 3600)
        const m = Math.floor((seconds % 3600) / 60)
        const s = Math.floor(seconds % 60)
        return `${h > 0 ? h + ':' : ''}${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
    }

    return (
        <div className="min-h-screen bg-[#0a0a0a] text-white selection:bg-primary/30 font-sans">
            {/* Background Decor */}
            <div className="fixed inset-0 overflow-hidden pointer-events-none">
                <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] bg-primary/10 blur-[120px] rounded-full" />
                <div className="absolute -bottom-[10%] -right-[10%] w-[40%] h-[40%] bg-primary/5 blur-[120px] rounded-full" />
            </div>

            <div className="relative max-w-5xl mx-auto px-6 py-8">
                {/* Header */}
                <header className="flex items-center justify-between mb-12">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
                            <Scissors className="w-5 h-5 text-white" />
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight">VDCutter</h1>
                    </div>
                    <button
                        onClick={() => setShowSettings(true)}
                        className="p-3 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 transition-colors"
                    >
                        <Settings className="w-5 h-5 text-white/60" />
                    </button>
                </header>

                {/* URL Input Area */}
                <section className="mb-10">
                    <div className="relative group">
                        <Youtube className="absolute left-5 top-1/2 -translate-y-1/2 w-6 h-6 text-white/20 group-focus-within:text-primary transition-colors" />
                        <input
                            type="text"
                            placeholder="YouTube Video URL'sini Yapıştırın..."
                            value={url}
                            onChange={(e) => setUrl(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleFetch()}
                            className="w-full h-16 pl-14 pr-36 bg-white/5 border border-white/10 rounded-2xl outline-none focus:border-primary/50 focus:bg-white/10 transition-all placeholder:text-white/20"
                        />
                        <button
                            onClick={handleFetch}
                            disabled={loading}
                            className="absolute right-2 top-2 h-12 px-6 bg-primary text-white font-bold rounded-xl shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 flex items-center gap-2"
                        >
                            {loading ? (
                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                <Play className="w-4 h-4 fill-current" />
                            )}
                            {loading ? 'Yükleniyor...' : 'Getir'}
                        </button>
                    </div>
                </section>

                {/* Feedback Messages */}
                <AnimatePresence>
                    {status && (
                        <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className={`mb-8 p-4 rounded-2xl border flex items-center gap-3 ${status.type === 'success'
                                ? 'bg-green-500/10 border-green-500/20 text-green-400'
                                : 'bg-red-500/10 border-red-500/20 text-red-400'
                                }`}
                        >
                            {status.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                            <p className="text-sm font-medium">{status.message}</p>
                            <button onClick={() => setStatus(null)} className="ml-auto p-1 hover:bg-white/5 rounded-lg transition-colors">
                                <X className="w-4 h-4" />
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Video Editor Content */}
                {videoInfo && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="grid lg:grid-cols-[1fr,320px] gap-8"
                    >
                        {/* Main Editor Panel */}
                        <div className="bg-white/5 border border-white/10 rounded-[32px] p-8 backdrop-blur-xl">
                            <div className="flex gap-6 mb-10">
                                <div className="relative w-56 aspect-video rounded-2xl overflow-hidden shadow-2xl shrink-0">
                                    <img src={videoInfo.thumbnail} className="w-full h-full object-cover" alt="" />
                                    <div className="absolute inset-0 bg-black/20" />
                                </div>
                                <div className="flex-1 pt-2">
                                    <h2 className="text-xl font-semibold line-clamp-2 mb-2 leading-tight">{videoInfo.title}</h2>
                                    <div className="flex items-center gap-3 text-white/40 text-sm">
                                        <span className="flex items-center gap-1.5">
                                            <Info className="w-4 h-4" /> {videoInfo.duration_string}
                                        </span>
                                        <span className="w-1 h-1 bg-white/20 rounded-full" />
                                        <span>{videoInfo.uploader}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Range Selector */}
                            <div className="space-y-10">
                                <div className="flex items-center justify-between text-sm font-bold tracking-wider uppercase">
                                    <div className="px-4 py-2 bg-white/5 rounded-lg border border-white/10 text-white/40">
                                        <span className="mr-3 text-white/20 font-medium">Bşl:</span>
                                        {formatTime(range.start)}
                                    </div>
                                    <div className="px-5 py-2.5 bg-primary/10 rounded-xl border border-primary/20 text-primary flex items-center gap-2">
                                        <Scissors className="w-4 h-4" />
                                        {formatTime(range.end - range.start)}
                                    </div>
                                    <div className="px-4 py-2 bg-white/5 rounded-lg border border-white/10 text-white/40">
                                        <span className="mr-3 text-white/20 font-medium">Bitiş:</span>
                                        {formatTime(range.end)}
                                    </div>
                                </div>

                                <div className="relative h-14 bg-white/5 rounded-2xl border border-white/10 flex items-center px-6">
                                    <div className="relative w-full h-1.5 bg-white/10 rounded-full">
                                        <div
                                            className="absolute h-full bg-primary rounded-full shadow-[0_0_15px_rgba(255,0,0,0.5)]"
                                            style={{
                                                left: `${(range.start / videoInfo.duration) * 100}%`,
                                                width: `${((range.end - range.start) / videoInfo.duration) * 100}%`
                                            }}
                                        />

                                        <input
                                            type="range"
                                            min="0"
                                            max={videoInfo.duration}
                                            value={range.start}
                                            onChange={(e) => setRange({ ...range, start: Math.min(parseInt(e.target.value), range.end - 1) })}
                                            className="absolute inset-0 w-full appearance-none bg-transparent pointer-events-none z-20 [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:border-4 [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:shadow-lg"
                                        />
                                        <input
                                            type="range"
                                            min="0"
                                            max={videoInfo.duration}
                                            value={range.end}
                                            onChange={(e) => setRange({ ...range, end: Math.max(parseInt(e.target.value), range.start + 1) })}
                                            className="absolute inset-0 w-full appearance-none bg-transparent pointer-events-none z-20 [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:w-6 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:border-4 [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:shadow-lg"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Controls Sidebar */}
                        <aside className="flex flex-col gap-6">
                            <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 space-y-6">
                                <div className="space-y-3">
                                    <label className="text-[11px] font-bold text-white/30 tracking-widest uppercase ml-1">Kailte</label>
                                    <div className="relative">
                                        <select
                                            value={qualityId}
                                            onChange={(e) => setQualityId(e.target.value)}
                                            className="w-full appearance-none bg-white/5 border border-white/10 rounded-xl px-4 py-3.5 outline-none focus:border-primary/50 transition-colors cursor-pointer text-sm"
                                        >
                                            {videoInfo.formats.map((f: any) => (
                                                <option key={f.id} value={f.id} className="bg-[#1a1a1a]">
                                                    {f.resolution} ({f.ext}) {f.filesize ? `~${Math.round(f.filesize / (1024 * 1024))}MB` : ''}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-white/40" />
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <label className="text-[11px] font-bold text-white/30 tracking-widest uppercase ml-1">Format</label>
                                    <div className="relative">
                                        <select
                                            value={format}
                                            onChange={(e) => setFormat(e.target.value)}
                                            className="w-full appearance-none bg-white/5 border border-white/10 rounded-xl px-4 py-3.5 outline-none focus:border-primary/50 transition-colors cursor-pointer text-sm"
                                        >
                                            <option value="mp4" className="bg-[#1a1a1a]">MP4 (Varsayılan)</option>
                                            <option value="mkv" className="bg-[#1a1a1a]">MKV (Kaypsız)</option>
                                        </select>
                                        <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-white/40" />
                                    </div>
                                </div>

                                <div className="pt-2">
                                    <button
                                        onClick={handleDownload}
                                        disabled={isDownloading}
                                        className="w-full py-4 bg-primary text-white font-bold rounded-2xl shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 relative overflow-hidden group"
                                    >
                                        {isDownloading ? (
                                            <div className="flex flex-col items-center justify-center gap-1">
                                                <span className="text-xs opacity-60">İŞLENİYOR</span>
                                                <span className="text-lg">%{Math.round(progress)}</span>
                                            </div>
                                        ) : (
                                            <div className="flex items-center justify-center gap-3">
                                                <Download className="w-5 h-5 group-hover:translate-y-0.5 transition-transform" />
                                                <span>Kes ve İndir</span>
                                            </div>
                                        )}
                                        {isDownloading && (
                                            <div
                                                className="absolute bottom-0 left-0 h-1 bg-white/40 transition-all duration-300"
                                                style={{ width: `${progress}%` }}
                                            />
                                        )}
                                    </button>
                                </div>
                            </div>

                            <div className="p-6 bg-white/5 border border-white/10 rounded-[32px]">
                                <div className="flex items-start gap-3">
                                    <AlertCircle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                                    <p className="text-[11px] text-white/50 leading-relaxed">
                                        İşlem süresi video kalitesine ve uzunluğuna bağlı olarak değişiklik gösterebilir.
                                    </p>
                                </div>
                            </div>
                        </aside>
                    </motion.div>
                )}
            </div>

            {/* Settings Dialog */}
            <AnimatePresence>
                {showSettings && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setShowSettings(false)}
                            className="absolute inset-0 bg-black/80 backdrop-blur-md"
                        />
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0, y: 20 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.9, opacity: 0, y: 20 }}
                            className="relative w-full max-w-md bg-[#161616] border border-white/10 rounded-[32px] p-10 shadow-2xl"
                        >
                            <div className="flex items-center justify-between mb-8">
                                <h3 className="text-2xl font-bold">Ayarlar</h3>
                                <button
                                    onClick={() => setShowSettings(false)}
                                    className="p-2 hover:bg-white/5 rounded-xl transition-colors"
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>

                            <div className="space-y-8">
                                <div className="space-y-3">
                                    <label className="text-[11px] font-bold text-white/30 tracking-widest uppercase ml-1">İndirme Konumu</label>
                                    <div className="flex gap-2">
                                        <div className="flex-1 px-5 py-4 bg-white/5 border border-white/10 rounded-2xl text-sm text-white/60 truncate">
                                            {customPath || 'Sistem İndirilenler Klasörü'}
                                        </div>
                                        <button
                                            onClick={handleSelectFolder}
                                            className="px-4 bg-white/10 hover:bg-white/20 rounded-2xl transition-all text-xs font-bold"
                                        >
                                            Değiştir
                                        </button>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <label className="text-[11px] font-bold text-white/30 tracking-widest uppercase ml-1">Hakkında</label>
                                    <div className="p-6 bg-white/5 border border-white/10 rounded-2xl space-y-4">
                                        <div className="flex items-center gap-4">
                                            <div className="p-2.5 bg-primary/10 rounded-xl">
                                                <Scissors className="w-5 h-5 text-primary" />
                                            </div>
                                            <div>
                                                <div className="font-bold">VDCutter Pro</div>
                                                <div className="text-xs text-white/30">Versiyon 1.0.0 (Stable)</div>
                                            </div>
                                        </div>
                                        <p className="text-sm text-white/50 leading-relaxed">
                                            Electron ve React ile geliştirilmiş, yt-dlp ve FFmpeg tabanlı profesyonel video kesme aracı.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <button
                                onClick={() => setShowSettings(false)}
                                className="w-full mt-10 py-4 bg-white/10 hover:bg-white/20 text-white font-bold rounded-2xl transition-all"
                            >
                                Kapat
                            </button>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    )
}

export default App
