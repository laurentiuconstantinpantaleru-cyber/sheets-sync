-- The Column mapping of each Tab: a header of the Sheet to a field of the app (D-016, D-031).
CREATE TABLE column_mappings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  tab_name VARCHAR(255) NOT NULL,
  header VARCHAR(255) NOT NULL,
  field VARCHAR(64) NOT NULL,
  saved_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_column_mappings_header (tab_name, header),
  UNIQUE KEY uq_column_mappings_field (tab_name, field)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
