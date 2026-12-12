-- Each platform has its own initial scan and quota window.
CREATE TABLE IF NOT EXISTS search_progress (
  platform varchar(16) NOT NULL PRIMARY KEY,
  last_id varchar(24) NOT NULL DEFAULT '',
  completed boolean NOT NULL DEFAULT FALSE,
  resume_at bigint NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Keep the latest revision even after delivery so the initial scan cannot enqueue it twice.
CREATE TABLE IF NOT EXISTS search_jobs (
  platform varchar(16) NOT NULL,
  article_id varchar(24) NOT NULL,
  revision bigint NOT NULL DEFAULT 1,
  status varchar(16) NOT NULL DEFAULT 'pending',
  attempts int NOT NULL DEFAULT 0,
  next_at bigint NOT NULL DEFAULT 0,
  result varchar(80) NOT NULL DEFAULT '',
  PRIMARY KEY (platform, article_id),
  KEY due (platform, status, next_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
