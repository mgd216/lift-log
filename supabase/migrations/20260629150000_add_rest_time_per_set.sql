-- Migration to add rest_time per set in set_logs and template sets

alter table set_logs add column if not exists rest_time integer; -- rest time in seconds after this set
alter table routine_sets_template add column if not exists rest_time integer; -- rest_time in seconds after this set
