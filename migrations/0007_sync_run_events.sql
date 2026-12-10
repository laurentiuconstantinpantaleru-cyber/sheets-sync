-- The Sync run's log: what happened to which row.
CREATE TABLE sync_run_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sync_run_id BIGINT UNSIGNED NOT NULL,
  tab_name VARCHAR(255) NOT NULL,
  kind VARCHAR(64) NOT NULL,
  row_id VARCHAR(16) NULL,
  position INT UNSIGNED NULL,
  details JSON NULL,
  KEY idx_sync_run_events_run (sync_run_id),
  CONSTRAINT fk_sync_run_events_run FOREIGN KEY (sync_run_id) REFERENCES sync_runs (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
