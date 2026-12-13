-- The kiosk's "how likely are you to recommend Sinar Fajar" answer uses a 1–10 scale; other feedback stays 1–5.
ALTER TABLE "Feedback" DROP CONSTRAINT "Feedback_rating_check";
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_rating_check"
  CHECK ((subject = 'recommend' AND rating BETWEEN 1 AND 10) OR (subject <> 'recommend' AND rating BETWEEN 1 AND 5));
