"use client";
import { useState } from "react";

export type ColorFitAnswer = "color_fit_yes" | "color_fit_no";

/** Asks once whether the result's colors suit the customer, and records the answer as an event. */
export function ColorFit({ text, onAnswer }: {
  text: { fitQuestion: string; fitYes: string; fitNo: string; fitThanks: string };
  onAnswer: (answer: ColorFitAnswer) => void;
}) {
  const [answered, setAnswered] = useState(false);
  if (answered) return <p className="color-fit" role="status">{text.fitThanks}</p>;
  const answer = (value: ColorFitAnswer) => {
    setAnswered(true);
    onAnswer(value);
  };
  return (
    <section className="color-fit" aria-label={text.fitQuestion}>
      <p>{text.fitQuestion}</p>
      <div>
        <button className="action" data-track="fit-yes" onClick={() => answer("color_fit_yes")}>{text.fitYes}</button>
        <button className="text-button" data-track="fit-no" onClick={() => answer("color_fit_no")}>{text.fitNo}</button>
      </div>
    </section>
  );
}
