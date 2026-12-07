// اتصال الواجهة بالخادم + حفظ جلسة الدخول
const TOKEN_KEY = 'masarat_admin_token';

export const session = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(message, status, data = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request(method, url, body) {
  const headers = { 'Content-Type': 'application/json' };
  const token = session.get();
  if (token) headers.Authorization = 'Bearer ' + token;

  let res;
  try {
    res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError('تعذر الاتصال بالخادم. تحقق من الإنترنت.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && url !== '/api/admin/login') {
    session.clear();
    window.dispatchEvent(new Event('masarat:logout'));
  }
  if (!res.ok) throw new ApiError(data.error || 'حدث خطأ غير متوقع.', res.status, data);
  return data;
}

export const api = {
  get: (url) => request('GET', url),
  post: (url, body = {}) => request('POST', url, body),
  put: (url, body = {}) => request('PUT', url, body),
  del: (url) => request('DELETE', url),
};

// يقرأ ملف صورة ويرفعه، ويرجع الرابط
export async function uploadImageFile(file, folder) {
  if (file.size > 3 * 1024 * 1024) throw new ApiError('حجم الصورة أكبر من 3 ميجا.', 400);
  const dataUrl = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new ApiError('تعذر قراءة الملف.', 400));
    r.readAsDataURL(file);
  });
  const { url } = await api.post('/api/admin/uploads', { dataUrl, folder });
  return url;
}
