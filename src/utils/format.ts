export function formatBytesFr(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 o';
  const ko = 1024;
  const mo = ko * 1024;
  const go = mo * 1024;
  const to = go * 1024;

  if (bytes >= to) return `${(bytes / to).toFixed(2).replace('.', ',')} To`;
  if (bytes >= go) return `${(bytes / go).toFixed(2).replace('.', ',')} Go`;
  if (bytes >= mo) return `${(bytes / mo).toFixed(1).replace('.', ',')} Mo`;
  if (bytes >= ko) return `${(bytes / ko).toFixed(0)} Ko`;
  return `${bytes} o`;
}

export function formatSpeedFr(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '0,0 Mo/s';
  const mo = 1024 * 1024;
  if (bytesPerSec >= mo) {
    return `${(bytesPerSec / mo).toFixed(1).replace('.', ',')} Mo/s`;
  }
  const ko = 1024;
  return `${Math.round(bytesPerSec / ko)} Ko/s`;
}

export function formatEtaFr(remainingBytes: number, speedBytesPerSec: number): string {
  if (remainingBytes <= 0) return 'Terminé';
  if (speedBytesPerSec <= 0) return 'Calcul…';
  const seconds = Math.ceil(remainingBytes / speedBytesPerSec);
  if (seconds < 60) return `Il reste ${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remSec = seconds % 60;
  if (minutes < 60) return `Il reste ${minutes}m ${remSec}s`;
  const hours = Math.floor(minutes / 60);
  const remMin = minutes % 60;
  return `Il reste ${hours}h ${remMin}m`;
}

export function formatRelativeTimeFr(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}
