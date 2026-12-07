-- حذف الترشيحات التجريبية (بطلب صاحب المشروع)
delete from public.candidates
where name = 'تجربة الإيميل - احذفني'
   or (name = 'يسي' and organization = 'سير');
