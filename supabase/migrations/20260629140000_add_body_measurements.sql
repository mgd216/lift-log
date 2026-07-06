-- Migration for body measurements feature

create table if not exists body_measurements (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users not null,
  measurement_type text not null, -- e.g. 'Weight', 'Body Fat', 'Chest', 'Biceps (L)', 'Biceps (R)', 'Waist', 'Hips', 'Thighs (L)', 'Thighs (R)', 'Calves (L)', 'Calves (R)', 'Shoulders', 'Neck'
  value numeric not null,
  measured_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS
alter table body_measurements enable row level security;

-- Policies
create policy "Users can manage their own body measurements" on body_measurements for all using (
  auth.uid() = user_id
);
