// Đường dẫn audio hệ thống dùng chung giọng Nam Minh (vi-VN-NamMinhNeural, -8%) trên Supabase Storage
const SYSTEM_AUDIO_BASE =
  'https://jzqfajkdexgzjybftjuz.supabase.co/storage/v1/object/public/vuon-quyen-media/audios/system';

export const SYSTEM_AUDIO = {
  correct: `${SYSTEM_AUDIO_BASE}/correct.mp3`,
  wrong: `${SYSTEM_AUDIO_BASE}/wrong.mp3`,
  safePromptActive: `${SYSTEM_AUDIO_BASE}/safe-prompt-active.mp3`,
  safePromptDone: `${SYSTEM_AUDIO_BASE}/safe-prompt-done.mp3`,
  safeZonePark: `${SYSTEM_AUDIO_BASE}/safe-zone-park.mp3`,
  safeZoneNeighborhood: `${SYSTEM_AUDIO_BASE}/safe-zone-neighborhood.mp3`,
  eggNextLevel: `${SYSTEM_AUDIO_BASE}/egg-next-level.mp3`,
  eggGuide: `${SYSTEM_AUDIO_BASE}/egg-guide.mp3`,
  careDone: `${SYSTEM_AUDIO_BASE}/care-done.mp3`,
} as const;
