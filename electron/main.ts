import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { createRequire } from 'node:module'
import os from 'node:os'
import fs from 'node:fs'
import ytDlp from 'yt-dlp-exec'
import ffmpegPath from 'ffmpeg-static'
import ffmpeg from 'fluent-ffmpeg'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const require = createRequire(import.meta.url)

// @ts-ignore
globalThis.__filename = __filename
// @ts-ignore
globalThis.__dirname = __dirname
// @ts-ignore
globalThis.require = require

if (ffmpegPath) {
  ffmpeg.setFfmpegPath(ffmpegPath)
}

// The built directory structure
//
// ├─┬─┬ dist
// │ │ └── index.html
// │ │
// │ ├─┬ dist-electron
// │ │ ├── main.js
// │ │ └── preload.mjs
// │
process.env.APP_ROOT = path.join(__dirname, '..')

// 🚧 Use ['ENV_NAME'] avoid vite:define plugin - Vite@2.x
export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path.join(process.env.APP_ROOT, 'public') : RENDERER_DIST

let win: BrowserWindow | null

function createWindow() {
  win = new BrowserWindow({
    width: 1000,
    height: 800,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#0a0a0a',
      symbolColor: '#ffffff'
    },
    icon: path.join(process.env.VITE_PUBLIC, 'electron-vite.svg'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  })

  // Test active push message to Renderer-process.
  win.webContents.on('did-finish-load', () => {
    win?.webContents.send('main-process-message', (new Date).toLocaleString())
  })

  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL)
  } else {
    win.loadFile(path.join(RENDERER_DIST, 'index.html'))
  }
}

// IPC Handlers
ipcMain.handle('select-folder', async () => {
  const { filePaths } = await dialog.showOpenDialog({
    properties: ['openDirectory']
  })
  return filePaths[0]
})

ipcMain.handle('get-video-info', async (_: any, url: string) => {
  try {
    const info = await ytDlp(url, {
      dumpSingleJson: true,
      noWarnings: true,
      noCheckCertificate: true,
      preferFreeFormats: true,
      youtubeSkipDashManifest: true,
    })

    // Filter useful formats (video + audio or just high quality video)
    // We want to show human-readable resolutions like 1080p, 720p, etc.
    const formats = (info as any).formats
      .filter((f: any) => f.vcodec !== 'none' && f.height)
      .map((f: any) => ({
        id: f.format_id,
        height: f.height,
        ext: f.ext,
        resolution: `${f.height}p`,
        filesize: f.filesize || f.filesize_approx
      }))
      .filter((v: any, i: number, a: any[]) => a.findIndex(t => t.height === v.height) === i)
      .sort((a: any, b: any) => b.height - a.height)

    return {
      title: info.title,
      uploader: info.uploader,
      thumbnail: info.thumbnail,
      duration: info.duration,
      duration_string: (info as any).duration_string,
      formats: formats
    }
  } catch (error) {
    console.error('Error fetching video info:', error)
    throw error
  }
})

ipcMain.handle('download-and-cut', async (event: any, { url, start, end, format, qualityId, customPath }) => {
  const defaultPath = customPath || app.getPath('downloads')
  const { filePath } = await dialog.showSaveDialog({
    title: 'Save Video',
    defaultPath: path.join(defaultPath, `video-${Date.now()}.${format}`),
    filters: [{ name: 'Videos', extensions: [format] }]
  })

  if (!filePath) return null

  const tempFile = path.join(os.tmpdir(), `temp-${Date.now()}.mp4`)

  return new Promise((resolve, reject) => {
    const startTime = parseFloat(start)
    const endTime = parseFloat(end)

    // Optimization: Download ONLY the section needed
    // Format for downloadSections: "*00:00:00-00:00:10"
    const formatTimestamp = (s: number) => {
      const h = Math.floor(s / 3600).toString().padStart(2, '0')
      const m = Math.floor((s % 3600) / 60).toString().padStart(2, '0')
      const sec = Math.floor(s % 60).toString().padStart(2, '0')
      return `${h}:${m}:${sec}`
    }

    const section = `*${formatTimestamp(startTime)}-${formatTimestamp(endTime)}`

    const downloadOptions: any = {
      format: qualityId ? `${qualityId}+bestaudio/best` : 'bestvideo+bestaudio/best',
      output: tempFile,
      noCheckCertificate: true,
      downloadSections: section,
      ffmpegLocation: ffmpegPath,
      // Since we are downloading sections, it might be faster but progress reporting is tricky
    }

    console.log('[yt-dlp] Optimization: Using download-sections:', section)
    event.sender.send('download-progress', 10) // Initial leap

    ytDlp(url, downloadOptions).then(() => {
      console.log('[yt-dlp] Section download finished.')
      event.sender.send('download-progress', 50)

      if (!fs.existsSync(tempFile)) {
        return reject(new Error('İndirilen dosya oluşturulamadı.'))
      }

      // Final processing with FFmpeg (just to ensure correct container/encoding if needed)
      // Since ytdlp already cut it, this will be very fast
      console.log('[FFmpeg] Finalizing file...')
        ; (ffmpeg(tempFile) as any)
          .outputOptions('-c copy') // Just copy streams, no re-encoding = super fast
          .on('start', (cmd: string) => {
            console.log('[FFmpeg] Fast-Copy Command:', cmd)
          })
          .on('progress', (progress: { percent: number }) => {
            // Since it's a copy, progress might be weird. Let's smooth it.
            event.sender.send('download-progress', 50 + (progress.percent || 0) / 2)
          })
          .on('error', (err: Error) => {
            console.error('[FFmpeg] Fatal Error:', err)
            if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile)
            reject(err)
          })
          .on('end', () => {
            console.log('[FFmpeg] Done.')
            if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile)
            event.sender.send('download-progress', 100)
            resolve(filePath)
          })
          .save(filePath)
    }).catch(err => {
      console.error('[yt-dlp] Download failed:', err)
      reject(err)
    })
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
    win = null
  }
})

app.on('activate', () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.whenReady().then(createWindow)
