-- One execution of the Sync (CONTEXT.md: Sync run).
CREATE TABLE sync_runs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  trigger_source VARCHAR(32) NOT NULL,
  status ENUM('running', 'succeeded', 'failed') NOT NULL,
  started_at DATETIME(3) NOT NULL,
  finished_at DATETIME(3) NULL,
  error_message TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
