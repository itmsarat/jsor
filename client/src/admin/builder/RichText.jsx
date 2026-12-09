// محرر نص منسّق صغير: عريض، مائل، تسطير، رابط، قوائم، عنوان
import { useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extensions';
import TextAlign from '@tiptap/extension-text-align';
import { Bold, Italic, Underline, LinkHorizontal, List, ListOrdered, Heading2, Quote, RemoveFormatting,
  TextAlignEnd, TextAlignCenter, TextAlignStart, TextAlignJustify } from 'lucide-react';

const toHtml = (editor) => (editor.isEmpty ? '' : editor.getHTML());

function Btn({ on, onClick, title, children }) {
  return (
    <button type="button" title={title} onMouseDown={(e) => e.preventDefault()} onClick={onClick}
      className={`rounded-md p-1.5 transition ${on ? 'bg-brand-50 text-brand-600' : 'text-slate-500 hover:bg-slate-100'}`}>
      {children}
    </button>
  );
}

export default function RichText({ value, onChange, placeholder = 'اكتب هنا…', minimal = false, className = '', onEditor, extra }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: minimal ? false : { levels: [2, 3] },
        codeBlock: false,
        code: false,
        horizontalRule: false,
        link: { openOnClick: false, autolink: true, protocols: ['https', 'mailto', 'tel'], defaultProtocol: 'https' },
      }),
      Placeholder.configure({ placeholder }),
      TextAlign.configure({ types: ['heading', 'paragraph'], alignments: ['right', 'center', 'left', 'justify'], defaultAlignment: 'right' }),
    ],
    content: value || '',
    editorProps: { attributes: { dir: 'rtl' } },
    onUpdate: ({ editor }) => onChange(toHtml(editor)),
  });

  // لو تغيّرت القيمة من برّا نحدّث المحرر (ما نلمسه وهو قيد الكتابة)
  useEffect(() => {
    if (editor && !editor.isFocused && toHtml(editor) !== (value || '')) editor.commands.setContent(value || '', { emitUpdate: false });
  }, [value, editor]);

  useEffect(() => { if (editor && onEditor) onEditor(editor); }, [editor, onEditor]);

  if (!editor) return null;

  function setLink() {
    const prev = editor.getAttributes('link').href || 'https://';
    const url = window.prompt('الرابط:', prev);
    if (url === null) return;
    if (!url || url === 'https://') editor.chain().focus().unsetLink().run();
    else editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  }

  const c = () => editor.chain().focus();
  return (
    <div className={`rounded-xl border border-slate-200 bg-white transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/10 ${className}`}>
      <div className="flex flex-wrap items-center gap-0.5 border-b border-slate-100 px-1.5 py-1">
        <Btn title="عريض" on={editor.isActive('bold')} onClick={() => c().toggleBold().run()}><Bold size={15} /></Btn>
        <Btn title="مائل" on={editor.isActive('italic')} onClick={() => c().toggleItalic().run()}><Italic size={15} /></Btn>
        <Btn title="تسطير" on={editor.isActive('underline')} onClick={() => c().toggleUnderline().run()}><Underline size={15} /></Btn>
        <Btn title="رابط" on={editor.isActive('link')} onClick={setLink}><LinkHorizontal size={15} /></Btn>
        <span className="mx-1 h-4 w-px bg-slate-200" />
        <Btn title="قائمة نقطية" on={editor.isActive('bulletList')} onClick={() => c().toggleBulletList().run()}><List size={15} /></Btn>
        <Btn title="قائمة مرقّمة" on={editor.isActive('orderedList')} onClick={() => c().toggleOrderedList().run()}><ListOrdered size={15} /></Btn>
        {!minimal && <Btn title="عنوان" on={editor.isActive('heading')} onClick={() => c().toggleHeading({ level: 3 }).run()}><Heading2 size={15} /></Btn>}
        {!minimal && <Btn title="اقتباس" on={editor.isActive('blockquote')} onClick={() => c().toggleBlockquote().run()}><Quote size={15} /></Btn>}
        <span className="mx-1 h-4 w-px bg-slate-200" />
        {[['right', 'محاذاة لليمين', TextAlignEnd], ['center', 'توسيط', TextAlignCenter], ['left', 'محاذاة لليسار', TextAlignStart], ['justify', 'ضبط من الجهتين', TextAlignJustify]].map(([a, t, I]) => (
          <Btn key={a} title={t} on={a === 'right' ? !['center', 'left', 'justify'].some((x) => editor.isActive({ textAlign: x })) : editor.isActive({ textAlign: a })}
            onClick={() => c().setTextAlign(a).run()}><I size={15} /></Btn>
        ))}
        <span className="mx-1 h-4 w-px bg-slate-200" />
        <Btn title="إزالة التنسيق" onClick={() => c().unsetAllMarks().clearNodes().unsetTextAlign().run()}><RemoveFormatting size={15} /></Btn>
      </div>
      {extra && <div className="border-b border-slate-100 bg-slate-50/70 px-2 py-1.5">{extra}</div>}
      <EditorContent editor={editor} className="rich" />
    </div>
  );
}
