-- The Conflict queue (Database side only; no screen yet).
CREATE TABLE conflicts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  sync_run_id BIGINT UNSIGNED NOT NULL,
  tab_name VARCHAR(255) NOT NULL,
  kind ENUM('row_id_cleared', 'row_id_changed', 'unknown_row_id') NOT NULL,
  row_id VARCHAR(16) NULL,
  position INT UNSIGNED NOT NULL,
  details JSON NOT NULL,
  status ENUM('open', 'resolved') NOT NULL DEFAULT 'open',
  created_at DATETIME(3) NOT NULL,
  KEY idx_conflicts_tab_status (tab_name, status),
  CONSTRAINT fk_conflicts_run FOREIGN KEY (sync_run_id) REFERENCES sync_runs (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
