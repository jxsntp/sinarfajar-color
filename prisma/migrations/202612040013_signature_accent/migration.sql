-- Sinar Fajar Signature brand refresh: burgundy actions on warm ivory.
-- Changes only the pilot organization, and only while it still has the previous plum accent.
UPDATE "Organization" SET "accent" = '#861E2C' WHERE "slug" = 'sinar-fajar' AND lower("accent") = '#61394c';
