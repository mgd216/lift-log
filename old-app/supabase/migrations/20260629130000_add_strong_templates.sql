-- Migration to save templates and template sets for the Strong templates feature

-- Create routine_exercises join table or layout configuration
-- The initial routines table just had: id, user_id, name, notes, created_at
-- We need to store standard exercises & sets templates inside routines/templates!

create table if not exists routine_exercises_template (
  id uuid primary key default uuid_generate_v4(),
  routine_id uuid references routines on delete cascade not null,
  exercise_id uuid references exercises on delete cascade not null,
  set_order integer not null, -- order of the exercise in the routine
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists routine_sets_template (
  id uuid primary key default uuid_generate_v4(),
  routine_exercise_id uuid references routine_exercises_template on delete cascade not null,
  set_order integer not null, -- order of the set in this exercise
  set_type text default 'normal' check (set_type in ('normal', 'warmup', 'drop', 'failure', 'warm_up')),
  weight numeric,
  reps integer,
  rpe numeric check (rpe >= 1 and rpe <= 10),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS
alter table routine_exercises_template enable row level security;
alter table routine_sets_template enable row level security;

-- Policies
create policy "Users can manage exercises templates in their routines" on routine_exercises_template for all using (
  exists (select 1 from routines where id = routine_exercises_template.routine_id and user_id = auth.uid())
);

create policy "Users can manage sets templates in their routines" on routine_sets_template for all using (
  exists (
    select 1 from routine_exercises_template ret
    join routines r on ret.routine_id = r.id
    where ret.id = routine_sets_template.routine_exercise_id and r.user_id = auth.uid()
  )
);
