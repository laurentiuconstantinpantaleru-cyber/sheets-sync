-- Every Row id the app ever issued: an id is never issued twice (D-025).
CREATE TABLE issued_row_ids (
  row_id VARCHAR(16) NOT NULL PRIMARY KEY,
  tab_name VARCHAR(255) NOT NULL,
  sync_run_id BIGINT UNSIGNED NOT NULL,
  issued_at DATETIME(3) NOT NULL,
  CONSTRAINT fk_issued_row_ids_run FOREIGN KEY (sync_run_id) REFERENCES sync_runs (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
