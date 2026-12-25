-- D1 write economy (2026-12-25): agent_activity_started (0028) duplicates
-- agent_activity_recent (0022) exactly -- same table, same columns, same
-- order. Every agent_activity insert/update paid an extra index row write
-- against the free daily rows-written cap for zero read benefit. Dropping
-- the duplicate is idempotent and loses no data; 0028 recreates it earlier
-- in the same deploy list and this file drops it again afterwards.
DROP INDEX IF EXISTS agent_activity_started;
