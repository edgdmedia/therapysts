-- Practice homepage template + reviews switch: one layout per practice
-- (classic/welcome/team/menu/story), reviews on the homepage only when switched on,
-- and an optional hosted hero photo for the Story layout.
ALTER TABLE "Tenant" ADD COLUMN "homeLayoutKey" TEXT NOT NULL DEFAULT 'classic';
ALTER TABLE "Tenant" ADD COLUMN "showReviewsOnHome" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Tenant" ADD COLUMN "homeHeroImageUrl" TEXT;
