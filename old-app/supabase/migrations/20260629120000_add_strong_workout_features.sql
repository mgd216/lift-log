-- Migration to add advanced logging metrics from Strong app

-- Add set_type column to set_logs
alter table set_logs add column if not exists set_type text default 'normal' check (set_type in ('normal', 'warmup', 'drop', 'failure', 'warm_up'));
alter table set_logs add column if not exists rpe numeric check (rpe >= 1 and rpe <= 10);
alter table set_logs add column if not exists completed boolean default false;

-- Add workout master notes & exercise notes tables
alter table workout_logs add column if not exists notes text; -- Master Workout Note

-- Table for exercise-specific notes (per workout log entry)
create table if not exists workout_exercise_notes (
  id uuid primary key default uuid_generate_v4(),
  workout_log_id uuid references workout_logs on delete cascade not null,
  exercise_id uuid references exercises on delete cascade not null,
  note text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Table for pinned/persistent exercise notes
create table if not exists pinned_exercise_notes (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users not null,
  exercise_id uuid references exercises on delete cascade not null,
  note text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (user_id, exercise_id)
);

-- Turn on row level security
alter table workout_exercise_notes enable row level security;
alter table pinned_exercise_notes enable row level security;

-- Setup policies
create policy "Users can manage their own workout exercise notes" on workout_exercise_notes for all using (
  exists (select 1 from workout_logs where id = workout_exercise_notes.workout_log_id and user_id = auth.uid())
);

create policy "Users can manage their own pinned exercise notes" on pinned_exercise_notes for all using (
  auth.uid() = user_id
);
