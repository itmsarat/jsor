-- تسريع التحقق من «إجابة وحدة لكل بريد»
create index if not exists responses_survey_email_idx
  on public.responses (survey_id, lower(respondent_email))
  where respondent_email is not null;
