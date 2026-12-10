-- The state of one Tab recorded at a Sync run (D-019).
CREATE TABLE snapshots (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sync_run_id BIGINT UNSIGNED NOT NULL,
  tab_name VARCHAR(255) NOT NULL,
  headers JSON NOT NULL,
  row_count INT UNSIGNED NOT NULL,
  empty_rows_skipped INT UNSIGNED NOT NULL,
  UNIQUE KEY uq_snapshots_run_tab (sync_run_id, tab_name),
  CONSTRAINT fk_snapshots_sync_run FOREIGN KEY (sync_run_id) REFERENCES sync_runs (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
