// تعريف أنواع الأسئلة في المنشئ: الاسم، الأيقونة، القيم الافتراضية
import {
  Type, TextAlignStart, CircleDot, SquareCheck, SquareChevronDown, ToggleLeft, SlidersHorizontal, Star, Gauge,
  ListOrdered, Grid3x3, LayoutGrid, Calendar, Clock, CalendarClock, Hash, Mail, Smartphone, Link, ShieldCheck,
  Heading1, Image, SquarePlay, Minus,
} from 'lucide-react';
import { newId } from '@shared/survey.js';

export const TYPES = {
  short: { label: 'إجابة قصيرة', icon: Type },
  paragraph: { label: 'فقرة', icon: TextAlignStart },
  radio: { label: 'اختيار من متعدد', icon: CircleDot },
  checkbox: { label: 'مربعات اختيار', icon: SquareCheck },
  dropdown: { label: 'قائمة منسدلة', icon: SquareChevronDown },
  yesno: { label: 'نعم / لا', icon: ToggleLeft },
  scale: { label: 'مقياس خطي', icon: SlidersHorizontal },
  rating: { label: 'تقييم بالنجوم', icon: Star },
  nps: { label: 'مؤشر الترشيح NPS', icon: Gauge },
  ranking: { label: 'ترتيب أولويات', icon: ListOrdered },
  grid_radio: { label: 'شبكة اختيار', icon: Grid3x3 },
  grid_checkbox: { label: 'شبكة مربعات', icon: LayoutGrid },
  date: { label: 'تاريخ', icon: Calendar },
  time: { label: 'وقت', icon: Clock },
  datetime: { label: 'تاريخ ووقت', icon: CalendarClock },
  number: { label: 'رقم', icon: Hash },
  email: { label: 'بريد إلكتروني', icon: Mail },
  phone: { label: 'جوال سعودي', icon: Smartphone },
  url: { label: 'رابط', icon: Link },
  consent: { label: 'موافقة / إقرار', icon: ShieldCheck },
  heading: { label: 'عنوان ووصف', icon: Heading1 },
  image: { label: 'صورة', icon: Image },
  video: { label: 'فيديو يوتيوب', icon: SquarePlay },
  divider: { label: 'فاصل', icon: Minus },
};

export const GROUPS = [
  { label: 'نصوص', types: ['short', 'paragraph'] },
  { label: 'اختيارات', types: ['radio', 'checkbox', 'dropdown', 'yesno'] },
  { label: 'مقاييس', types: ['scale', 'rating', 'nps', 'ranking'] },
  { label: 'شبكات', types: ['grid_radio', 'grid_checkbox'] },
  { label: 'بيانات', types: ['email', 'phone', 'number', 'date', 'time', 'datetime', 'url', 'consent'] },
  { label: 'عناصر عرض', types: ['heading', 'image', 'video', 'divider'] },
];

const opts = (...labels) => labels.map((label) => ({ id: newId(), label }));

const DEFAULTS = {
  radio: () => ({ options: opts('الخيار 1') }),
  checkbox: () => ({ options: opts('الخيار 1') }),
  dropdown: () => ({ options: opts('الخيار 1') }),
  ranking: () => ({ options: opts('الخيار 1', 'الخيار 2', 'الخيار 3') }),
  grid_radio: () => ({ rows: opts('الصف 1', 'الصف 2'), cols: opts('ممتاز', 'جيد', 'مقبول') }),
  grid_checkbox: () => ({ rows: opts('الصف 1', 'الصف 2'), cols: opts('العمود 1', 'العمود 2') }),
  scale: () => ({ min: 1, max: 5, minLabel: '', maxLabel: '' }),
  rating: () => ({ max: 5, icon: 'star' }),
  nps: () => ({ minLabel: 'غير محتمل أبداً', maxLabel: 'محتمل جداً' }),
  consent: () => ({ title: 'أقر بصحة البيانات وأوافق على الشروط', consentLabel: 'أوافق', required: true }),
  heading: () => ({ title: 'عنوان' }),
};

export function newItem(type) {
  return { id: newId(), type, title: '', description: '', required: false, ...(DEFAULTS[type]?.() || {}) };
}

// تغيير نوع سؤال مع الاحتفاظ بالعنوان والوصف، والخيارات لو النوع الجديد يستخدمها
const OPTION_TYPES = ['radio', 'checkbox', 'dropdown', 'ranking'];
export function convertItem(item, type) {
  const base = newItem(type);
  const keep = { id: item.id, title: item.title, description: item.description, required: item.required, image: item.image };
  if (OPTION_TYPES.includes(type) && item.options?.length) keep.options = item.options;
  if (type.startsWith('grid_') && item.rows) Object.assign(keep, { rows: item.rows, cols: item.cols });
  if (!keep.title) delete keep.title;
  return { ...base, ...keep };
}

// نسخة جديدة بمعرّفات جديدة (للتكرار)
export function cloneItem(item) {
  const fresh = (list) => list?.map((o) => ({ ...o, id: newId() }));
  const copy = JSON.parse(JSON.stringify(item));
  // التوجيه مربوط بمعرّفات الخيارات، فما ننسخه
  delete copy.jumps;
  return { ...copy, id: newId(), options: fresh(copy.options), rows: fresh(copy.rows), cols: fresh(copy.cols) };
}

export const isOptionType = (t) => OPTION_TYPES.includes(t);
