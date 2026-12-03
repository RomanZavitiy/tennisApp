-- Booking hand-off (2026-12-03): on a club booked through an outside system
-- (tenis4U, twojtenis...), one player of the game says "I'll book the court"
-- and, once done, notes which court. Additive: two nullable columns, null
-- for every existing offer — which reads as before (WILL_BOOK: the author
-- books; ANY: nobody has said yet). No RLS change: sparring_offers has no
-- client-side read policy that would expose them — read on the server only.

-- AlterTable
ALTER TABLE "sparring_offers" ADD COLUMN     "court_booker_id" UUID,
ADD COLUMN     "court_details" VARCHAR(80);

-- CreateIndex
CREATE INDEX "sparring_offers_court_booker_id_idx" ON "sparring_offers"("court_booker_id");

-- AddForeignKey: a deleted account stops being the booker, the game stays.
ALTER TABLE "sparring_offers" ADD CONSTRAINT "sparring_offers_court_booker_id_fkey" FOREIGN KEY ("court_booker_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
