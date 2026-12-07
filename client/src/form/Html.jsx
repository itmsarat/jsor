// يعرض نص منسّق (من المحرر) بعد تنظيفه من أي كود ضار
import DOMPurify from 'dompurify';

DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

export const isBlankHtml = (html) => !html || !String(html).replace(/<[^>]*>/g, '').trim();

export default function Html({ html, className = '' }) {
  if (isBlankHtml(html)) return null;
  return <div className={`rich ${className}`} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }} />;
}
