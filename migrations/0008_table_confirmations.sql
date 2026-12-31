-- Where each Tab's table ends, confirmed by a person, counted in gaps of empty rows (D-028).
-- Kept as history: the latest confirmation of a Tab counts (D-031).
CREATE TABLE table_confirmations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  tab_name VARCHAR(255) NOT NULL,
  gaps_inside INT UNSIGNED NOT NULL,
  gaps_total INT UNSIGNED NOT NULL,
  gaps JSON NOT NULL,
  confirmed_by VARCHAR(255) NOT NULL,
  confirmed_at DATETIME(3) NOT NULL,
  KEY idx_table_confirmations_tab (tab_name, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
