import { APP_VERSION_NAME } from './appVersion';

/**
 * Pembaruan otomatis Tanggalan.
 *
 * Alur (tanpa tombol download/install): saat aplikasi dibuka di Android,
 * cek rilis GitHub terbaru -> bila versi lebih baru, unduh APK otomatis di
 * latar belakang -> verifikasi ukuran + SHA-256 -> installer Android terbuka
 * otomatis. Satu-satunya ketukan tersisa adalah konfirmasi install dari
 * Android sendiri. Bila installer ditolak/ditunda, percobaan berikutnya baru
 * dilakukan pada pembukaan aplikasi berikutnya (guard per sesi di App.tsx).
 */

export interface ReleaseInfo {
  version: string;
  apkUrl: string;
  apkName: string;
  apkSize: number;
  sha256Url: string | null;
  notes: string;
  htmlUrl: string;
}

export interface UpdateCache {
  checkedAt: number;
  latest: ReleaseInfo | null;
}

export type UpdatePhase =
  | 'idle'
  | 'checking'
  | 'downloading'
  | 'verifying'
  | 'installer-opened'
  | 'permission-needed'
  | 'signature-mismatch'
  | 'error'
  | 'up-to-date';

export interface UpdateStatus {
  phase: UpdatePhase;
  currentVersion: string;
  latestVersion: string | null;
  progress: number | null; // 0..100 saat mengunduh
  lastCheckedAt: number | null;
  message: string | null;
}

const CACHE_KEY = 'tanggalan_update_check_v1';
// Dulu cek jaringan dibatasi 1x/6 jam; itu membuat rilis baru yang terbit
// setelah cek terakhir tidak terlihat berjam-jam (auto-download terasa mati).
// Sekarang setiap aplikasi dibuka selalu cek jaringan; cache hanya cadangan
// offline dan jalan pintas bila sudah diketahui ada update.
const RELEASES_API = 'https://api.github.com/repos/itsmeferry/Tanggalan/releases?per_page=10';

const CHANNEL_RANK: Record<string, number> = {
  alpha: 0,
  beta: 1,
  rc: 2,
  stable: 3,
};

export interface ParsedVersion {
  parts: [number, number, number];
  channelRank: number;
}

/** Parse "v0.0.2-alpha" / "0.1.0-beta" / "1.0.1-rc" / "1.1.0" / "1.1.0-stable". */
export function parseVersion(raw: string): ParsedVersion | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([a-z]+))?$/i.exec(raw.trim());
  if (!m) return null;
  const channel = (m[4] ?? 'stable').toLowerCase();
  if (!(channel in CHANNEL_RANK)) return null;
  return {
    parts: [Number(m[1]), Number(m[2]), Number(m[3])],
    channelRank: CHANNEL_RANK[channel],
  };
}

/**
 * Bandingkan versi skema Tanggalan: numerik dulu, lalu channel
 * alpha < beta < rc < stable (tanpa suffix = stable).
 * Mengembalikan <0 bila a<b, 0 bila sama, >0 bila a>b. Versi tak dikenal
 * dianggap paling rendah agar tidak pernah memicu update palsu.
 */
export function compareVersions(a: string, b: string): number {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (!pa && !pb) return 0;
  if (!pa) return -1;
  if (!pb) return 1;
  for (let i = 0; i < 3; i++) {
    if (pa.parts[i] !== pb.parts[i]) return pa.parts[i] - pb.parts[i];
  }
  return pa.channelRank - pb.channelRank;
}

export function isNewerVersion(candidate: string, current: string): boolean {
  return compareVersions(candidate, current) > 0;
}

interface GithubAsset {
  name: string;
  browser_download_url: string;
  size: number;
}

interface GithubRelease {
  tag_name: string;
  draft: boolean;
  body: string | null;
  html_url: string;
  assets: GithubAsset[];
}

/** Pilih rilis berversi tertinggi yang punya aset .apk (abaikan draft). */
export function pickLatestRelease(releases: GithubRelease[]): ReleaseInfo | null {
  let best: ReleaseInfo | null = null;
  for (const rel of releases) {
    if (rel.draft) continue;
    const version = rel.tag_name.replace(/^v/i, '');
    if (!parseVersion(version)) continue;
    const apk = rel.assets.find((a) => a.name.toLowerCase().endsWith('.apk'));
    if (!apk) continue;
    const sha = rel.assets.find(
      (a) => a.name.toLowerCase() === `${apk.name.toLowerCase()}.sha256`
    );
    const info: ReleaseInfo = {
      version,
      apkUrl: apk.browser_download_url,
      apkName: apk.name,
      apkSize: apk.size,
      sha256Url: sha?.browser_download_url ?? null,
      notes: (rel.body ?? '').trim(),
      htmlUrl: rel.html_url,
    };
    if (!best || compareVersions(info.version, best.version) > 0) best = info;
  }
  return best;
}

export function loadUpdateCache(): UpdateCache | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UpdateCache;
    if (typeof parsed.checkedAt !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveUpdateCache(cache: UpdateCache): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Abaikan kuota penuh; cek berikutnya akan mengulang dari jaringan.
  }
}

export async function fetchLatestRelease(): Promise<ReleaseInfo | null> {
  const res = await fetch(RELEASES_API, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  const data = (await res.json()) as GithubRelease[];
  return pickLatestRelease(data);
}

async function fetchExpectedSha256(release: ReleaseInfo): Promise<string | null> {
  if (!release.sha256Url) return null;
  try {
    const res = await fetch(release.sha256Url);
    if (!res.ok) return null;
    const text = await res.text();
    const m = /[0-9a-fA-F]{64}/.exec(text);
    return m ? m[0].toLowerCase() : null;
  } catch {
    return null;
  }
}

// --- Bridge native (Capacitor plugin TanggalanUpdate) ---

interface NativeUpdatePlugin {
  getAppInfo(): Promise<{ versionName: string; versionCode: number; canInstall: boolean }>;
  downloadAndInstall(options: {
    url: string;
    fileName: string;
    sha256: string | null;
    size: number;
    versionName?: string;
  }): Promise<{ status: string }>;
  addListener(
    eventName: 'downloadProgress',
    listener: (event: { progress: number }) => void
  ): Promise<{ remove: () => Promise<void> }>;
}

export function getNativeUpdatePlugin(): NativeUpdatePlugin | null {
  const cap = (window as unknown as { Capacitor?: { Plugins?: Record<string, unknown> } })
    .Capacitor;
  const plugin = cap?.Plugins?.TanggalanUpdate as NativeUpdatePlugin | undefined;
  return plugin ?? null;
}

/**
 * Jalankan satu siklus update otomatis. Dipanggil sekali saat aplikasi
 * dibuka (guard sesi ada di pemanggil). Gagal diam-diam saat offline:
 * status 'error' hanya untuk ditampilkan di Pengaturan, tanpa loop.
 */
export async function runAutoUpdate(
  onStatus: (status: UpdateStatus) => void
): Promise<void> {
  const plugin = getNativeUpdatePlugin();
  if (!plugin) return; // Web/PWA: tidak ada installer Android, lewati diam-diam.

  let currentVersion = APP_VERSION_NAME;
  try {
    const info = await plugin.getAppInfo();
    if (info.versionName) currentVersion = info.versionName;
  } catch {
    // Pakai konstanta versi web sebagai cadangan.
  }

  const cache = loadUpdateCache();
  const base: UpdateStatus = {
    phase: 'checking',
    currentVersion,
    latestVersion: cache?.latest?.version ?? null,
    progress: null,
    lastCheckedAt: cache?.checkedAt ?? null,
    message: null,
  };
  onStatus(base);

  let latest: ReleaseInfo | null = cache?.latest ?? null;
  const cachedHasUpdate = latest !== null && isNewerVersion(latest.version, currentVersion);
  if (!cachedHasUpdate) {
    // Selalu cek jaringan tiap aplikasi dibuka agar rilis baru langsung
    // terunduh otomatis. Gagal jaringan: pakai cache terakhir bila ada.
    try {
      latest = await fetchLatestRelease();
      saveUpdateCache({ checkedAt: Date.now(), latest });
    } catch {
      if (!latest) {
        onStatus({
          ...base,
          phase: 'error',
          message: 'Gagal mengecek update (offline?). Akan dicoba lagi saat aplikasi dibuka berikutnya.',
        });
        return;
      }
    }
  }

  const checkedAt = loadUpdateCache()?.checkedAt ?? cache?.checkedAt ?? Date.now();
  if (!latest || !isNewerVersion(latest.version, currentVersion)) {
    onStatus({
      ...base,
      phase: 'up-to-date',
      latestVersion: latest?.version ?? currentVersion,
      lastCheckedAt: checkedAt,
      message: null,
    });
    return;
  }

  onStatus({
    ...base,
    phase: 'downloading',
    latestVersion: latest.version,
    progress: 0,
    lastCheckedAt: checkedAt,
    message: `Mengunduh Tanggalan v${latest.version}…`,
  });

  let listener: { remove: () => Promise<void> } | null = null;
  try {
    listener = await plugin.addListener('downloadProgress', (event) => {
      onStatus({
        ...base,
        phase: event.progress >= 100 ? 'verifying' : 'downloading',
        latestVersion: latest.version,
        progress: event.progress,
        lastCheckedAt: checkedAt,
        message:
          event.progress >= 100
            ? `Memverifikasi Tanggalan v${latest.version}…`
            : `Mengunduh Tanggalan v${latest.version}… ${event.progress}%`,
      });
    });
    const sha256 = await fetchExpectedSha256(latest);
    await plugin.downloadAndInstall({
      url: latest.apkUrl,
      fileName: latest.apkName,
      sha256,
      size: latest.apkSize,
      versionName: latest.version,
    });
    onStatus({
      ...base,
      phase: 'installer-opened',
      latestVersion: latest.version,
      progress: 100,
      lastCheckedAt: checkedAt,
      message: `Installer Tanggalan v${latest.version} dibuka. Ketuk Install untuk menyelesaikan update.`,
    });
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    if (code === 'INSTALL_PERMISSION') {
      onStatus({
        ...base,
        phase: 'permission-needed',
        latestVersion: latest.version,
        lastCheckedAt: checkedAt,
        message:
          'Izinkan Tanggalan menginstall aplikasi di pengaturan Android yang terbuka, lalu buka lagi Tanggalan — update lanjut otomatis.',
      });
    } else if (code === 'SIGNATURE_MISMATCH') {
      onStatus({
        ...base,
        phase: 'signature-mismatch',
        latestVersion: latest.version,
        lastCheckedAt: checkedAt,
        message:
          'Update tidak bisa dipasang di atas versi lama karena tanda tangan berbeda. Ekspor acara (.ics) di Pengaturan, uninstall Tanggalan sekali, pasang versi terbaru, lalu impor lagi .ics-nya.',
      });
    } else {
      onStatus({
        ...base,
        phase: 'error',
        latestVersion: latest.version,
        lastCheckedAt: checkedAt,
        message: 'Unduhan update gagal. Akan dicoba lagi otomatis saat aplikasi dibuka berikutnya.',
      });
    }
  } finally {
    if (listener) {
      try {
        await listener.remove();
      } catch {
        // Abaikan.
      }
    }
  }
}
