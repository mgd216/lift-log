-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Routines table
create table routines (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users not null,
  name text not null,
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Exercises table
create table exercises (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users, -- null means global default exercise
  name text not null,
  category text,
  body_part text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Workout Logs
create table workout_logs (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users not null,
  routine_id uuid references routines, -- nullable if they just start an empty workout
  start_time timestamp with time zone not null,
  end_time timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Set Logs
create table set_logs (
  id uuid primary key default uuid_generate_v4(),
  workout_log_id uuid references workout_logs on delete cascade not null,
  exercise_id uuid references exercises not null,
  weight numeric,
  reps integer,
  set_order integer not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS
alter table routines enable row level security;
alter table exercises enable row level security;
alter table workout_logs enable row level security;
alter table set_logs enable row level security;

-- Policies
create policy "Users can manage their own routines" on routines for all using (auth.uid() = user_id);
create policy "Users can view global exercises or their own" on exercises for select using (user_id is null or auth.uid() = user_id);
create policy "Users can manage their own exercises" on exercises for all using (auth.uid() = user_id);
create policy "Users can manage their own workout logs" on workout_logs for all using (auth.uid() = user_id);
create policy "Users can manage their own sets" on set_logs for all using (
  exists (select 1 from workout_logs where id = set_logs.workout_log_id and user_id = auth.uid())
);
