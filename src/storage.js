import {emptyTables, privateBackup} from "./core";

const databaseName = "bloom-individual-2026";
let connection;

function openDatabase() {
  if (connection) return connection;
  connection = new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("workspace");
      request.result.createObjectStore("backups", {keyPath: "id", autoIncrement: true});
    };
    request.onblocked = () => reject(new Error("Cierra las otras pestañas de Bloom para abrir el almacenamiento."));
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  return connection;
}

export async function readState() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction("workspace").objectStore("workspace").get("current");
    request.onsuccess = () => resolve(request.result ?? {revision: 0, tables: emptyTables()});
    request.onerror = () => reject(request.error);
  });
}

export async function saveState(tables, expectedRevision, label = "Guardado automático") {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["workspace", "backups"], "readwrite");
    const store = tx.objectStore("workspace");
    const backups = tx.objectStore("backups");
    const at = new Date().toISOString();
    const revision = expectedRevision + 1;
    let conflict = false;
    tx.onabort = () => reject(conflict ? new Error("Otra pestaña guardó cambios. Descarga una copia de tu borrador y vuelve a abrir Bloom.") : tx.error);
    tx.oncomplete = () => resolve({revision, at});
    const lookup = store.get("current");
    lookup.onsuccess = () => {
      const current = lookup.result;
      if ((current?.revision ?? 0) !== expectedRevision) {
        conflict = true;
        tx.abort();
        return;
      }
      store.put({revision, at, tables}, "current");
      if (current) {
        const last = backups.openCursor(null, "prev");
        last.onsuccess = () => {
          const recent = last.result?.value;
          if (label === "Guardado automático" && recent && Date.now() - Date.parse(recent.createdAt) < 300000) return;
          backups.add({...privateBackup(current.tables), label, sourceSavedAt: current.at});
          const keys = backups.getAllKeys();
          keys.onsuccess = () => keys.result.slice(0, -12).forEach(key => backups.delete(key));
        };
      }
    };
  });
}

export async function listBackups() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction("backups").objectStore("backups").getAll();
    request.onsuccess = () => resolve(request.result.reverse());
    request.onerror = () => reject(request.error);
  });
}

export function download(name, data, mime) {
  const url = URL.createObjectURL(new Blob([data], {type:mime}));
  const anchor = Object.assign(document.createElement("a"), {href:url, download:name});
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const encode = value => btoa(Array.from(new Uint8Array(value), byte => String.fromCharCode(byte)).join(""));
const decode = value => Uint8Array.from(atob(value), char => char.charCodeAt(0));
const iterations = 600000;

async function backupKey(passphrase, salt) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",iterations,salt}, material, {name:"AES-GCM",length:256}, false, ["encrypt","decrypt"]);
}

export async function encryptBackup(backup, passphrase) {
  if (passphrase.length < 14) throw new Error("Usa una contraseña de copia de al menos 14 caracteres.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await backupKey(passphrase, salt);
  const bytes = await crypto.subtle.encrypt({name:"AES-GCM",iv}, key, new TextEncoder().encode(JSON.stringify(backup)));
  return {format:"bloom-backup-encrypted",version:1,salt:encode(salt),iv:encode(iv),ciphertext:encode(bytes)};
}

export async function decryptBackup(backup, passphrase) {
  if (backup.version !== 1 || typeof backup.ciphertext !== "string") throw new Error("Esta copia cifrada no es compatible.");
  try {
    const key = await backupKey(passphrase, decode(backup.salt));
    const bytes = await crypto.subtle.decrypt({name:"AES-GCM",iv:decode(backup.iv)}, key, decode(backup.ciphertext));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error("No se pudo descifrar la copia. Revisa la contraseña y el archivo.");
  }
}
