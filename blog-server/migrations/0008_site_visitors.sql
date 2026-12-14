CREATE TABLE IF NOT EXISTS site_visitors (
  visitorId CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  firstVisitAt DATETIME(6) NOT NULL,
  lastActiveAt DATETIME(6) NOT NULL,
  PRIMARY KEY (visitorId),
  KEY idx_visitors_active (lastActiveAt)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS site_daily_visitors (
  visitDate DATE NOT NULL,
  visitorId CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  PRIMARY KEY (visitDate, visitorId)
) ENGINE=InnoDB;
