// ترويسة مصغّرة بهوية البرنامج (تُستخدم في البطاقات والمعاينة)
import { headerStyle, resolveTheme } from '../theme.js';

export default function ProgramBanner({ program, height = 'h-24', children }) {
  const theme = resolveTheme(program?.theme);
  return (
    <div className={`relative ${height} overflow-hidden`} style={headerStyle(theme, program?.cover_url)}>
      {program?.logo_url && (
        <div className="absolute bottom-3 right-3 flex h-14 w-14 items-center justify-center rounded-xl bg-white p-1.5 shadow-md">
          <img src={program.logo_url} alt="" className="max-h-full max-w-full object-contain" />
        </div>
      )}
      {children}
    </div>
  );
}
