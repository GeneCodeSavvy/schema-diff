-- ============================================================
-- Generated from schema_neon_new.json
-- ============================================================

-- User (no FK dependencies, must come first)
CREATE TABLE "User" (
  "id"               text                        NOT NULL,
  "email"            text                        NOT NULL,
  "name"             text,
  "image"            text,
  "emailVerified"    boolean                     NOT NULL DEFAULT false,
  "username"         text,
  "credits"          integer                     NOT NULL DEFAULT 0,
  "createdAt"        timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"        timestamp without time zone NOT NULL,
  "stripeCustomerId" text,
  PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_email_key"            ON "User" ("email");
CREATE INDEX         "User_email_idx"            ON "User" ("email");
CREATE UNIQUE INDEX "User_username_key"         ON "User" ("username");
CREATE INDEX         "User_username_idx"         ON "User" ("username");
CREATE UNIQUE INDEX "User_stripeCustomerId_key" ON "User" ("stripeCustomerId");
CREATE INDEX         "User_stripeCustomerId_idx" ON "User" ("stripeCustomerId");

-- Account (FK -> User)
CREATE TABLE "Account" (
  "id"                   text                        NOT NULL,
  "userId"               text                        NOT NULL,
  "type"                 text,
  "providerAccountId"    text,
  "scope"                text,
  "accountId"            text                        NOT NULL,
  "providerId"           text,
  "accessTokenExpiresAt" timestamp without time zone,
  "accessToken"          text,
  "idToken"              text,
  "refreshToken"         text,
  "sessionState"         text,
  "tokenType"            text,
  "createdAt"            timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"            timestamp without time zone NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE UNIQUE INDEX "Account_accountId_key"                  ON "Account" ("accountId");
CREATE UNIQUE INDEX "Account_providerId_providerAccountId_key" ON "Account" ("providerId", "providerAccountId");
CREATE INDEX         "Account_userId_idx"                     ON "Account" ("userId");

-- Session (FK -> User)
CREATE TABLE "Session" (
  "id"        text                        NOT NULL,
  "userId"    text                        NOT NULL,
  "isActive"  boolean                     NOT NULL DEFAULT true,
  "ipAddress" text,
  "userAgent" text,
  "expiresAt" timestamp without time zone NOT NULL,
  "token"     text                        NOT NULL,
  "createdAt" timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp without time zone NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE UNIQUE INDEX "Session_token_key"         ON "Session" ("token");
CREATE INDEX         "Session_userId_idx"        ON "Session" ("userId");
CREATE INDEX         "Session_expiresAt_idx"     ON "Session" ("expiresAt");
CREATE INDEX         "Session_token_isActive_idx" ON "Session" ("token", "isActive");

-- Verification (no FKs)
CREATE TABLE "Verification" (
  "id"         text                        NOT NULL,
  "identifier" text                        NOT NULL,
  "token"      text,
  "value"      text                        NOT NULL,
  "createdAt"  timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt"  timestamp without time zone NOT NULL,
  "updatedAt"  timestamp without time zone,
  PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Verification_identifier_token_key" ON "Verification" ("identifier", "token");
CREATE INDEX         "Verification_expiresAt_idx"        ON "Verification" ("expiresAt");

-- _prisma_migrations
CREATE TABLE "_prisma_migrations" (
  "id"                  varchar(36)               NOT NULL,
  "checksum"            varchar(64)               NOT NULL,
  "finished_at"         timestamp with time zone,
  "migration_name"      varchar(255)              NOT NULL,
  "logs"                text,
  "rolled_back_at"      timestamp with time zone,
  "started_at"          timestamp with time zone  NOT NULL DEFAULT now(),
  "applied_steps_count" integer                   NOT NULL DEFAULT 0,
  PRIMARY KEY ("id")
);
