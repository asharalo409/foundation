-- মানবসেবা ফাউন্ডেশন: Home ট্যাবের তহবিল সংগ্রহ প্রগ্রেস বার সেটিংস কলাম
alter table if exists public.settings
  add column if not exists goal_title text default 'তহবিল সংগ্রহের লক্ষ্যমাত্রা',
  add column if not exists target_amount numeric default 200000,
  add column if not exists collected_amount numeric,
  add column if not exists target_goal numeric default 200000,
  add column if not exists current_collection numeric;

update public.settings
set
  goal_title = coalesce(goal_title, 'তহবিল সংগ্রহের লক্ষ্যমাত্রা'),
  target_amount = coalesce(target_amount, target_goal, 200000),
  target_goal = coalesce(target_goal, target_amount, 200000)
where id = 1;
