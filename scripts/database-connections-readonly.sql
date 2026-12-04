-- Read-only production diagnostics. Use an already authorized operator role, not jobfray_app.
-- No query text, passwords, connection strings, or customer documents are selected.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
SELECT clock_timestamp() AS captured_at, current_database() AS database,
       current_user AS diagnostic_role, version() AS postgres_version;
SELECT rolname, rolconnlimit, rolcanlogin, rolsuper
FROM pg_roles WHERE rolname IN ('jobfray_app', current_user);
SELECT datname, datconnlimit FROM pg_database WHERE datname=current_database();
SELECT current_setting('max_connections')::integer AS server_max_connections,
       current_setting('superuser_reserved_connections')::integer AS superuser_reserved,
       COALESCE(current_setting('reserved_connections',true),'0')::integer AS other_reserved;
SELECT usename, datname, application_name, backend_type, state, count(*) AS sessions
FROM pg_stat_activity GROUP BY usename,datname,application_name,backend_type,state
ORDER BY usename,datname,application_name,backend_type,state;
SELECT pid, application_name, backend_start, state, wait_event_type, wait_event,
       clock_timestamp()-state_change AS state_age,
       CASE WHEN xact_start IS NOT NULL THEN clock_timestamp()-xact_start END AS transaction_age,
       CASE WHEN state='active' THEN clock_timestamp()-query_start END AS active_query_age
FROM pg_stat_activity WHERE usename='jobfray_app' ORDER BY backend_start,pid;
SELECT r.rolconnlimit AS role_limit, count(a.pid) AS current_role_sessions,
       CASE WHEN r.rolconnlimit>=0 THEN r.rolconnlimit-count(a.pid) END AS role_slots_remaining,
       count(a.pid) FILTER (WHERE a.state LIKE 'idle in transaction%') AS idle_in_transaction,
       count(a.pid) FILTER (WHERE a.state='idle') AS idle_pooled,
       count(a.pid) FILTER (WHERE a.state='active') AS active
FROM pg_roles r LEFT JOIN pg_stat_activity a ON a.usename=r.rolname
WHERE r.rolname='jobfray_app' GROUP BY r.rolconnlimit;
COMMIT;
