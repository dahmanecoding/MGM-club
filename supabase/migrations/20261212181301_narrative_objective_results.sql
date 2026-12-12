-- Existing point-scored matches keep both scores. Narrative battleplans
-- use an explicit winner (or draw) and do not invent a numeric score.
-- The participant/RLS rules and the winner and campaign triggers are unchanged.
alter table public.match_results
  alter column points_a drop not null,
  alter column points_b drop not null,
  add constraint match_results_score_pair check (
    (points_a is not null and points_b is not null)
    or (is_path_to_glory and points_a is null and points_b is null)
  );
