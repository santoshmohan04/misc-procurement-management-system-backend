import { isCelebrateError } from "celebrate";

export const validationHandler = (err, req, res, next) => {
  if (isCelebrateError(err)) {
    const details = [...err.details.values()].flatMap((entry) =>
      entry.details.map((detail) => detail.message),
    );
    return res
      .status(400)
      .json({ success: false, message: "Validation failed", details });
  }
  if (err.name === "CastError" || err.name === "ValidationError")
    return res.status(400).json({ success: false, message: "Invalid input." });
  if (err.status)
    return res
      .status(err.status)
      .json({ success: false, message: err.message });
  return next(err);
};
