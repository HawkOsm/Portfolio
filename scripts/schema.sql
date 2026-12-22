create table if not exists events (
  id bigserial primary key,
  ts timestamptz not null default now(),
  visit text not null,
  type text not null,
  path text not null,
  target text,
  extra jsonb
);

create index if not exists events_ts_idx on events (ts);
create index if not exists events_visit_idx on events (visit);
