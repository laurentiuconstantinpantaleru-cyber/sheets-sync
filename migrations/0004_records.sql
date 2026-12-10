-- A record in the Database, identified by its Row id (D-007, D-025).
-- `sheet_row_hash` is the row's content as last seen in the Sheet, used to tell a cleared
-- Row id or a copied row apart (D-025).
CREATE TABLE records (
  row_id VARCHAR(16) NOT NULL PRIMARY KEY,
  tab_name VARCHAR(255) NOT NULL,
  cells JSON NOT NULL,
  row_hash CHAR(64) NOT NULL,
  sheet_row_hash CHAR(64) NOT NULL,
  status ENUM('active', 'pending_deletion') NOT NULL,
  created_sync_run_id BIGINT UNSIGNED NOT NULL,
  updated_sync_run_id BIGINT UNSIGNED NOT NULL,
  KEY idx_records_tab (tab_name),
  CONSTRAINT fk_records_created_run FOREIGN KEY (created_sync_run_id) REFERENCES sync_runs (id),
  CONSTRAINT fk_records_updated_run FOREIGN KEY (updated_sync_run_id) REFERENCES sync_runs (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
