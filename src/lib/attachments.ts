import type { EventAttachment } from './events';

/**
 * Isi berkas lampiran acara (poin 4): metadata (nama/ukuran/tipe/id) tetap
 * di acara seperti sebelumnya, isi berkasnya disimpan sebagai Blob di
 * IndexedDB perangkat ini, dikunci oleh `EventAttachment.id`. Tanpa server,
 * tanpa akun: berkas tidak pernah meninggalkan perangkat kecuali pengguna
 * sendiri membuka/mengunduh/membagikannya.
 *
 * Lampiran lama/impor .ics hanya punya metadata (isi tidak ikut), jadi
 * `getAttachmentBlob` mengembalikan null untuknya dan UI wajib jujur soal
 * itu, bukan berpura-pura bisa membuka.
 */

export const ATTACHMENT_DB_NAME = 'tanggalan-attachments';
export const ATTACHMENT_STORE = 'blobs';
/** Batas wajar per berkas supaya kuota IndexedDB ponsel tidak jebol diam-diam. */
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
export const MAX_ATTACHMENTS_PER_EVENT = 10;

export interface StoredAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  addedAt: string;
  blob: Blob;
}

/** Alasan berkas ditolak, atau null bila boleh disimpan. Murni, bisa dites. */
export function attachmentRejectReason(
  file: { name: string; size: number },
  currentCount: number
): string | null {
  if (!file.name.trim()) return 'Nama berkas kosong.';
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return `"${file.name}" lebih dari 25 MB, tidak disimpan.`;
  }
  if (currentCount >= MAX_ATTACHMENTS_PER_EVENT) {
    return `Maksimal ${MAX_ATTACHMENTS_PER_EVENT} lampiran per acara.`;
  }
  return null;
}

export function newAttachmentId(): string {
  return `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di perangkat ini.'));
      return;
    }
    const req = indexedDB.open(ATTACHMENT_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(ATTACHMENT_STORE)) {
        db.createObjectStore(ATTACHMENT_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Gagal membuka penyimpanan lampiran.'));
  });
}

function tx<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(ATTACHMENT_STORE, mode);
        const req = run(transaction.objectStore(ATTACHMENT_STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () =>
          reject(req.error ?? new Error('Operasi lampiran gagal.'));
        transaction.oncomplete = () => db.close();
        transaction.onerror = () => db.close();
      })
  );
}

/** Simpan isi berkas; metadata yang dikembalikan siap ditempel ke acara. */
export async function storeAttachmentFile(file: File): Promise<EventAttachment> {
  const id = newAttachmentId();
  const record: StoredAttachment = {
    id,
    name: file.name,
    type: file.type || 'application/octet-stream',
    size: file.size,
    addedAt: new Date().toISOString(),
    blob: file,
  };
  await tx('readwrite', (store) => store.put(record));
  return { id, name: file.name, size: file.size, type: file.type || undefined };
}

export async function getStoredAttachment(
  id: string | undefined
): Promise<StoredAttachment | null> {
  if (!id) return null;
  const found = await tx<StoredAttachment | undefined>('readonly', (store) => store.get(id));
  return found ?? null;
}

export async function hasAttachmentBlob(id: string | undefined): Promise<boolean> {
  return (await getStoredAttachment(id)) !== null;
}

export async function deleteAttachmentBlob(id: string | undefined): Promise<void> {
  if (!id) return;
  await tx('readwrite', (store) => store.delete(id));
}

/**
 * Salin isi berkas ke id baru (dipakai saat satu kejadian dipisah dari seri,
 * supaya menghapus lampiran di satu acara tidak merusak acara lainnya).
 * Mengembalikan false bila isi sumber tidak ada (metadata saja).
 */
export async function copyAttachmentBlob(fromId: string, toId: string): Promise<boolean> {
  const found = await getStoredAttachment(fromId);
  if (!found) return false;
  await tx('readwrite', (store) => store.put({ ...found, id: toId }));
  return true;
}

export interface AttachmentActionResult {
  ok: boolean;
  reason?: 'missing' | 'blocked' | 'error';
  message?: string;
}

/**
 * Buka isi berkas dengan penanganan error aman agar tidak ada kegagalan senyap.
 */
export async function openAttachmentSafe(att: EventAttachment): Promise<AttachmentActionResult> {
  try {
    const stored = await getStoredAttachment(att.id);
    if (!stored) {
      return {
        ok: false,
        reason: 'missing',
        message: `Isi "${att.name}" tidak tersimpan di perangkat ini (hanya nama berkasnya).`,
      };
    }
    const url = URL.createObjectURL(stored.blob);
    const opened = window.open(url, '_blank', 'noopener');
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    if (!opened) {
      return {
        ok: false,
        reason: 'blocked',
        message: `Penampil "${att.name}" diblokir. Gunakan tombol Unduh.`,
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: 'error',
      message: `Gagal membuka lampiran "${att.name}". Coba unduh ulang.`,
    };
  }
}

/**
 * Unduh isi berkas dengan penanganan error aman agar tidak ada kegagalan senyap.
 */
export async function downloadAttachmentSafe(att: EventAttachment): Promise<AttachmentActionResult> {
  try {
    const stored = await getStoredAttachment(att.id);
    if (!stored) {
      return {
        ok: false,
        reason: 'missing',
        message: `Isi "${att.name}" tidak tersimpan di perangkat ini (hanya nama berkasnya).`,
      };
    }
    const url = URL.createObjectURL(stored.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = att.name || stored.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: 'error',
      message: `Gagal mengunduh lampiran "${att.name}".`,
    };
  }
}

/**
 * Buka isi berkas di tab/aplikasi penampil. Mengembalikan false bila isi
 * tidak tersimpan di perangkat ini atau jendela diblokir, supaya pemanggil
 * bisa menawarkan unduh sebagai gantinya.
 */
export async function openAttachment(att: EventAttachment): Promise<boolean> {
  return (await openAttachmentSafe(att)).ok;
}

/** Unduh isi berkas dengan nama aslinya. False bila isi tidak ada di perangkat. */
export async function downloadAttachment(att: EventAttachment): Promise<boolean> {
  return (await downloadAttachmentSafe(att)).ok;
}
