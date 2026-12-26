window.CityDrive = window.CityDrive || {};

window.CityDrive.CONFIG = {
  ROAD_WIDTH: 22,
  LANE_X: [-7.8, -2.6, 2.6, 7.8],
  CHUNK_LEN: 42,
  CHUNK_COUNT: 12,
  PLAYER_START_X: 2.6,
  MAX_STEER_X: 10.35,
  CURB_X: 9.2,
  WHEEL_RADIUS: 0.36,
  WEATHER_LIST: ['clear', 'rain', 'fog', 'snow', 'storm'],
  WEATHER_NAMES: { clear: 'Ясно', rain: 'Дождь', fog: 'Туман', snow: 'Снег', storm: 'Гроза' },
  WEATHER_ICONS: { clear: '☀️', rain: '🌧', fog: '🌫', snow: '❄️', storm: '⚡' },
  CAM_NAMES: ['Сзади', 'Дальняя', 'Капот', 'Салон'],
  BIOME_NAMES: {
    port: 'Порт', desert: 'Пустыня', neon: 'Неоновый квартал', coast: 'Приморский серпантин',
    city: 'Город',
    fields: 'Поля',
    village: 'Деревня',
    forest: 'Лес',
    mountains: 'Горы',
    tunnel: 'Тоннель',
    bridge: 'Мост',
    broken_bridge: 'Разрушенный мост'
  },
  BIOME_ICONS: {
    port: '⚓', desert: '🏜️', neon: '🌃', coast: '🌊',
    city: '🏙',
    fields: '🌾',
    village: '🏡',
    forest: '🌲',
    mountains: '⛰',
    tunnel: '🚇',
    bridge: '🌉',
    broken_bridge: '🚧'
  },
  CITY_TYPES: [
    { id: 'metropolis', name: 'НОВЫЙ ГОРИЗОНТ', subtitle: 'МЕГАПОЛИС', accent: '#38bdf8', bg: '#0c1a30' },
    { id: 'oldtown', name: 'СТАРОГРАД', subtitle: 'ИСТОРИЧЕСКИЙ ЦЕНТР', accent: '#f59e0b', bg: '#26180a' },
    { id: 'neon', name: 'НЕОН-СИТИ', subtitle: 'КИБЕРКВАРТАЛ', accent: '#e879f9', bg: '#1e0b2e' },
    { id: 'sakura', name: 'САКУРА-СИТИ', subtitle: 'ВОСТОЧНЫЙ КВАРТАЛ', accent: '#fb7185', bg: '#2a0f18' },
    { id: 'oasis', name: 'ОАЗИС-ПЛАЗА', subtitle: 'СОЛНЕЧНЫЙ МОДЕРН', accent: '#fbbf24', bg: '#291c08' },
    { id: 'industrial', name: 'ПОРТ-ИНДАСТРИ', subtitle: 'ДОК-РАЙОН', accent: '#fb923c', bg: '#1c1917' }
  ],
  // Repeating world sequence along Z (meters): 68 chunks * 42m = 2856m
  BIOME_CYCLE_LEN: 14490,
  SHADER_PRESETS: {
    off: { label: 'Выкл', contrast: 1.0, saturation: 1.0, vibrance: 0.0, sharpen: 0.0, vignette: 0.0, chroma: 0.0, lift: 0.0, gain: 1.0, grain: 0.0, bloom: 0.28, tint: [1.0, 1.0, 1.0] },
    natural: { label: 'Натуральный', contrast: 1.12, saturation: 1.12, vibrance: 0.18, sharpen: 0.28, vignette: 0.26, chroma: 0.0012, lift: -0.004, gain: 1.04, grain: 0.0, bloom: 0.28, tint: [1.0, 1.0, 1.0] },
    cinematic: { label: 'Кино', contrast: 1.16, saturation: 0.96, vibrance: 0.22, sharpen: 0.30, vignette: 0.38, chroma: 0.0018, lift: -0.015, gain: 1.05, grain: 0.01, bloom: 0.34, tint: [1.0, 0.99, 0.98] },
    vivid: { label: 'Яркий', contrast: 1.12, saturation: 1.24, vibrance: 0.35, sharpen: 0.34, vignette: 0.24, chroma: 0.0014, lift: 0.0, gain: 1.04, grain: 0.0, bloom: 0.36, tint: [1.02, 1.01, 1.0] },
    driver2: { label: 'Driver 2 (PS1)', contrast: 1.04, saturation: 0.78, vibrance: -0.04, sharpen: 0.12, vignette: 0.36, chroma: 0.0008, lift: 0.015, gain: 0.98, grain: 0.045, bloom: 0.18, tint: [1.03, 0.99, 0.92] },
    driver3: { label: 'Driver 3 (PS2)', contrast: 1.18, saturation: 1.06, vibrance: 0.22, sharpen: 0.28, vignette: 0.30, chroma: 0.0016, lift: -0.01, gain: 1.06, grain: 0.015, bloom: 0.38, tint: [1.08, 1.02, 0.90] },
    outrun: { label: 'OutRun', contrast: 1.14, saturation: 1.32, vibrance: 0.36, sharpen: 0.30, vignette: 0.26, chroma: 0.0022, lift: 0.0, gain: 1.05, grain: 0.01, bloom: 0.48, tint: [1.08, 0.91, 1.12] }
  },
  CAR_PAINTS: [
    { id: 'crimson', hex: 0xe11d48, css: '#e11d48' },
    { id: 'blue', hex: 0x0284c7, css: '#0284c7' },
    { id: 'obsidian', hex: 0x18181b, css: '#18181b' },
    { id: 'pearl', hex: 0xf1f5f9, css: '#f1f5f9' },
    { id: 'emerald', hex: 0x059669, css: '#059669' },
    { id: 'amber', hex: 0xeab308, css: '#eab308' },
    { id: 'violet', hex: 0x7c3aed, css: '#7c3aed' }
  ],
  TRAFFIC_COLORS: [0xf8fafc, 0x334155, 0x94a3b8, 0x1d4ed8, 0xd97706, 0x059669, 0x7c3aed, 0xb91c1c, 0xfacc15],
  IS_MOBILE: (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || window.innerWidth <= 900)
};
