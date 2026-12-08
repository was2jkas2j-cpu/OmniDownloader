import { DownloadCategory } from '../types/downloader';

export interface MediaPresetCard {
  presetId: string;
  filename: string;
  category: DownloadCategory;
  badgeLabel: string;
  sizeDisplay: string;
  description: string;
  imageSrc: string;
  accentColor: 'blue' | 'emerald' | 'amber' | 'purple';
}

export const USER_PROFILE = {
  name: 'Alexandre Martin',
  tier: 'Pro · Cloud Sync',
  avatarSrc: '/src/assets/images/avatar_alexandre_martin_1795725649625.jpg',
};

export const SITE_ASSETS = {
  heroImage: '/src/assets/images/hero_omnidownloader_site_1796709486205.jpg',
  desktopImage: '/src/assets/images/software_desktop_preview_1796709486853.jpg',
};

export const MEDIA_PRESETS: MediaPresetCard[] = [
  {
    presetId: 'nature_drones',
    filename: 'Nature_Drones_4K.mov',
    category: 'video',
    badgeLabel: 'Vidéo 4K',
    sizeDisplay: '24,0 Mo',
    description: 'Séquence brute de test en résolution 4K UHD encodée en ProRes haute fidélité.',
    imageSrc: '/src/assets/images/media_nature_drones_1795725649523.jpg',
    accentColor: 'blue',
  },
  {
    presetId: 'audiophile_flac',
    filename: 'Audiophile_Test_Suite.flac',
    category: 'audio',
    badgeLabel: 'Audio FLAC',
    sizeDisplay: '14,0 Mo',
    description: 'Pistes audio de référence non compressées 24-bit / 192 kHz qualité studio.',
    imageSrc: '/src/assets/images/media_audiophile_flac_1795725651149.jpg',
    accentColor: 'emerald',
  },
  {
    presetId: 'ubuntu_iso',
    filename: 'Ubuntu_24.04_LTS_Desktop.iso',
    category: 'iso',
    badgeLabel: 'Image ISO',
    sizeDisplay: '36,0 Mo',
    description: 'Image disque système officielle LTS avec support étendu et vérification SHA-256.',
    imageSrc: '/src/assets/images/media_ubuntu_iso_1795725650647.jpg',
    accentColor: 'amber',
  },
  {
    presetId: 'design_specs',
    filename: 'Design_System_Specs_2025.pdf',
    category: 'doc',
    badgeLabel: 'Documentation',
    sizeDisplay: '6,0 Mo',
    description: 'Spécifications techniques complètes, directives d’architecture et grilles typographiques.',
    imageSrc: '/src/assets/images/media_design_specs_1795725651273.jpg',
    accentColor: 'purple',
  },
];

export const QUICK_SAMPLE_LINKS = [
  {
    label: 'YouTube / Twitch',
    samplePresetId: 'cyberpunk_trailer',
    hint: 'Flux média HD/4K (aperçu local rapide)',
    colorClass: 'text-blue-400',
  },
  {
    label: 'GitHub Releases',
    sampleUrl: 'https://github.com/jqlang/jq/releases/latest',
    hint: 'Résolution automatique de la dernière release GitHub (.zip)',
    colorClass: 'text-amber-400',
  },
  {
    label: 'Archive Lossless',
    samplePresetId: 'daft_punk_flac',
    hint: 'Flux audio haute définition sans perte',
    colorClass: 'text-emerald-400',
  },
  {
    label: 'HTTPS Direct / CDN',
    sampleUrl: 'https://www.rfc-editor.org/rfc/rfc9110.txt',
    hint: 'Spécification HTTP RFC 9110 via HTTPS réel',
    colorClass: 'text-purple-400',
  },
];
