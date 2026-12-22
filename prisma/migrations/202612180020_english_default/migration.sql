-- English is the company's language (2026-12-18). New organizations start in English; existing rows are not changed here.
ALTER TABLE "Organization" ALTER COLUMN "locale" SET DEFAULT 'en-US';
