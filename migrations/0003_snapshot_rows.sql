-- One row of a Snapshot. `position` is the Sheet row number: information, never identity (D-019).
CREATE TABLE snapshot_rows (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  snapshot_id BIGINT UNSIGNED NOT NULL,
  position INT UNSIGNED NOT NULL,
  row_id VARCHAR(64) NULL,
  cells JSON NOT NULL,
  cell_hashes JSON NOT NULL,
  row_hash CHAR(64) NOT NULL,
  KEY idx_snapshot_rows_snapshot (snapshot_id),
  KEY idx_snapshot_rows_row_id (row_id),
  CONSTRAINT fk_snapshot_rows_snapshot FOREIGN KEY (snapshot_id) REFERENCES snapshots (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
