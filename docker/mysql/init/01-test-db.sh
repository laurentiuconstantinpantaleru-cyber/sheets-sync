#!/bin/sh
# Runs once, when the volume is first created: the database the integration tests use.
set -eu
mysql -uroot -p"$MYSQL_ROOT_PASSWORD" <<SQL
CREATE DATABASE IF NOT EXISTS sheets_sync_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
GRANT ALL PRIVILEGES ON sheets_sync_test.* TO '${MYSQL_USER}'@'%';
SQL
