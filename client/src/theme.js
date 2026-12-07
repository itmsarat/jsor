// هوية البرامج والاستبيانات: القيم الافتراضية والخيارات
export const FONTS = ['Cairo', 'Tajawal', 'IBM Plex Sans Arabic', 'Almarai', 'Noto Kufi Arabic'];

export const HEADERS = [
  { id: 'pattern', label: 'نقوش' },
  { id: 'gradient', label: 'تدرّج' },
  { id: 'solid', label: 'لون واحد' },
  { id: 'cover', label: 'صورة غلاف' },
];

export const PRESETS = [
  { name: 'أخضر مسارات', primary: '#1A613F', secondary: '#48E091', background: '#F6F9F7' },
  { name: 'أزرق', primary: '#1E3A8A', secondary: '#60A5FA', background: '#F5F8FF' },
  { name: 'بنفسجي', primary: '#5B21B6', secondary: '#C4B5FD', background: '#F8F6FF' },
  { name: 'عنّابي', primary: '#881337', secondary: '#FDA4AF', background: '#FFF7F8' },
  { name: 'برتقالي', primary: '#C2410C', secondary: '#FDBA74', background: '#FFF8F3' },
  { name: 'رمادي داكن', primary: '#1F2937', secondary: '#9CA3AF', background: '#F7F7F8' },
];

export const DEFAULT_THEME = {
  primary: '#1A613F',
  secondary: '#48E091',
  background: '#F6F9F7',
  text: '#1F2937',
  font: 'Cairo',
  header: 'pattern',
};

// يدمج: الافتراضي ← هوية البرنامج ← تخصيص الاستبيان
export const resolveTheme = (...layers) => Object.assign({}, DEFAULT_THEME, ...layers.filter(Boolean));

export function headerStyle(theme, coverUrl) {
  const { primary, secondary, header } = theme;
  if (header === 'cover' && coverUrl) {
    return {
      backgroundImage: `linear-gradient(to top, ${primary}e6, ${primary}66), url("${coverUrl}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    };
  }
  if (header === 'solid') return { background: primary };
  if (header === 'gradient') return { background: `linear-gradient(135deg, ${primary}, ${secondary})` };
  return {
    backgroundColor: primary,
    backgroundImage: `radial-gradient(${secondary}55 1px, transparent 1px), radial-gradient(${secondary}55 1px, transparent 1px)`,
    backgroundSize: '28px 28px',
    backgroundPosition: '0 0, 14px 14px',
  };
}
